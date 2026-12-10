import { describe, it, expect, beforeEach, vi } from "vitest"
import { getAdminTestEnv } from "./testEnv.js"
import {
    ChartsTableName,
    R2GrapherConfigDirectory,
} from "@ourworldindata/types"
import { latestGrapherConfigSchema } from "@ourworldindata/grapher"
import {
    deleteGrapherConfigFromR2,
    saveGrapherConfigToR2,
} from "../../serverUtils/r2/chartConfigR2Helpers.js"
import { setChartPublished } from "./fixtures.js"

vi.mock(
    import("../../serverUtils/r2/chartConfigR2Helpers.js"),
    async (importOriginal) => ({
        ...(await importOriginal()),
        saveGrapherConfigToR2: vi.fn(async () => undefined),
        deleteGrapherConfigFromR2: vi.fn(async () => undefined),
    })
)

const env = getAdminTestEnv()

describe("Chart configs stored by slug", { timeout: 15000 }, () => {
    const slug = "chart-stored-by-slug"
    const config = {
        $schema: latestGrapherConfigSchema,
        slug,
        title: "Chart stored by slug",
        chartTypes: ["LineChart"],
    }

    async function createDraft(): Promise<number> {
        const response = await env.request({
            method: "POST",
            path: "/charts",
            body: JSON.stringify(config),
        })
        return response.chartId
    }

    async function saveConfig(chartId: number, title: string): Promise<void> {
        await env.request({
            method: "PUT",
            path: `/charts/${chartId}`,
            body: JSON.stringify({ ...config, title }),
        })
    }

    function getBySlugWrites(): { filename: string; title: string }[] {
        return vi
            .mocked(saveGrapherConfigToR2)
            .mock.calls.filter(
                ([, directory]) =>
                    directory ===
                    R2GrapherConfigDirectory.publishedGrapherBySlug
            )
            .map(([storedConfig, , filename]) => ({
                filename,
                title: JSON.parse(storedConfig).title,
            }))
    }

    function getBySlugDeletes(): string[] {
        return vi
            .mocked(deleteGrapherConfigFromR2)
            .mock.calls.filter(
                ([directory]) =>
                    directory ===
                    R2GrapherConfigDirectory.publishedGrapherBySlug
            )
            .map(([, filename]) => filename)
    }

    beforeEach(() => {
        vi.mocked(saveGrapherConfigToR2).mockClear()
        vi.mocked(deleteGrapherConfigFromR2).mockClear()
    })

    it("writes no object for a draft's save", async () => {
        const chartId = await createDraft()
        await saveConfig(chartId, "Edited draft")

        expect(getBySlugWrites()).toEqual([])
    })

    it("writes the rendered config when a draft is published", async () => {
        const chartId = await createDraft()
        await saveConfig(chartId, "Title at publish")
        vi.mocked(saveGrapherConfigToR2).mockClear()

        await setChartPublished(env, chartId, true)

        expect(getBySlugWrites()).toEqual([
            { filename: `${slug}.json`, title: "Title at publish" },
        ])
    })

    it("writes nothing when an already published chart is published", async () => {
        const chartId = await createDraft()
        await setChartPublished(env, chartId, true)
        vi.mocked(saveGrapherConfigToR2).mockClear()

        await setChartPublished(env, chartId, true)

        expect(getBySlugWrites()).toEqual([])
    })

    it("rewrites the object when a published chart is saved", async () => {
        const chartId = await createDraft()
        await setChartPublished(env, chartId, true)
        vi.mocked(saveGrapherConfigToR2).mockClear()

        await saveConfig(chartId, "Edited after publish")

        expect(getBySlugWrites()).toEqual([
            { filename: `${slug}.json`, title: "Edited after publish" },
        ])
    })

    it("deletes the object when the chart is unpublished", async () => {
        const chartId = await createDraft()
        await setChartPublished(env, chartId, true)

        await setChartPublished(env, chartId, false)

        expect(getBySlugDeletes()).toEqual([`${slug}.json`])
        const row = await env
            .testKnex(ChartsTableName)
            .where("id", chartId)
            .first()
        expect(row.published).toBe(0)
    })

    async function patchChart(
        chartId: number,
        body: Record<string, unknown>,
        expectStatus?: number
    ): Promise<void> {
        await env.request({
            method: "PATCH",
            path: `/charts/${chartId}`,
            body: JSON.stringify(body),
            expectStatus,
        })
    }

    async function getRedirectSlugs(chartId: number): Promise<string[]> {
        const rows = await env
            .testKnex("chart_slug_redirects")
            .where("chart_id", chartId)
        return rows.map((row) => row.slug)
    }

    async function getRenderedConfig(
        chartId: number
    ): Promise<{ slug: string; version: number }> {
        return await env.fetchJson(`/charts/${chartId}.config.json`)
    }

    it("moves a published chart to its new slug through PATCH", async () => {
        const chartId = await createDraft()
        await setChartPublished(env, chartId, true)
        vi.mocked(saveGrapherConfigToR2).mockClear()

        await patchChart(chartId, { slug: "patched-slug" })

        expect((await getRenderedConfig(chartId)).slug).toBe("patched-slug")
        expect(await getRedirectSlugs(chartId)).toEqual([slug])
        expect(getBySlugDeletes()).toEqual([`${slug}.json`])
        expect(getBySlugWrites()).toEqual([
            { filename: "patched-slug.json", title: config.title },
        ])
    })

    it("publishes a draft under the slug it is renamed to in the same PATCH", async () => {
        const chartId = await createDraft()

        await patchChart(chartId, { slug: "renamed-draft", published: true })

        expect((await getRenderedConfig(chartId)).slug).toBe("renamed-draft")
        expect(await getRedirectSlugs(chartId)).toEqual([])
        expect(getBySlugDeletes()).toEqual([])
        expect(getBySlugWrites()).toEqual([
            { filename: "renamed-draft.json", title: config.title },
        ])
    })

    it("changes nothing when PATCH renames to another chart's slug", async () => {
        const chartId = await createDraft()
        await setChartPublished(env, chartId, true)
        await env.request({
            method: "POST",
            path: "/charts",
            body: JSON.stringify({ ...config, slug: "other-chart" }),
        })
        vi.mocked(saveGrapherConfigToR2).mockClear()

        await patchChart(chartId, { slug: "other-chart" }, 400)

        expect((await getRenderedConfig(chartId)).slug).toBe(slug)
        expect(await getRedirectSlugs(chartId)).toEqual([])
        expect(getBySlugDeletes()).toEqual([])
        expect(getBySlugWrites()).toEqual([])
    })

    it("saves nothing when PATCH sends the chart's current slug", async () => {
        const chartId = await createDraft()
        await setChartPublished(env, chartId, true)
        vi.mocked(saveGrapherConfigToR2).mockClear()

        await patchChart(chartId, { slug })

        expect((await getRenderedConfig(chartId)).version).toBe(1)
        expect(getBySlugWrites()).toEqual([])
    })
})
