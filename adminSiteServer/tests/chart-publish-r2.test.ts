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

    async function setPublished(
        chartId: number,
        published: boolean
    ): Promise<void> {
        await env.request({
            method: "PATCH",
            path: `/charts/${chartId}`,
            body: JSON.stringify({ published }),
        })
    }

    async function saveConfig(chartId: number, title: string): Promise<void> {
        await env.request({
            method: "PUT",
            path: `/charts/${chartId}`,
            body: JSON.stringify({ ...config, title }),
        })
    }

    function bySlugWrites(): { filename: string; title: string }[] {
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

    function bySlugDeletes(): string[] {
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

        expect(bySlugWrites()).toEqual([])
    })

    it("writes the rendered config when a draft is published", async () => {
        const chartId = await createDraft()
        await saveConfig(chartId, "Title at publish")
        vi.mocked(saveGrapherConfigToR2).mockClear()

        await setPublished(chartId, true)

        expect(bySlugWrites()).toEqual([
            { filename: `${slug}.json`, title: "Title at publish" },
        ])
    })

    it("writes nothing when an already published chart is published", async () => {
        const chartId = await createDraft()
        await setPublished(chartId, true)
        vi.mocked(saveGrapherConfigToR2).mockClear()

        await setPublished(chartId, true)

        expect(bySlugWrites()).toEqual([])
    })

    it("rewrites the object when a published chart is saved", async () => {
        const chartId = await createDraft()
        await setPublished(chartId, true)
        vi.mocked(saveGrapherConfigToR2).mockClear()

        await saveConfig(chartId, "Edited after publish")

        expect(bySlugWrites()).toEqual([
            { filename: `${slug}.json`, title: "Edited after publish" },
        ])
    })

    it("deletes the object when the chart is unpublished", async () => {
        const chartId = await createDraft()
        await setPublished(chartId, true)

        await setPublished(chartId, false)

        expect(bySlugDeletes()).toEqual([`${slug}.json`])
        const row = await env
            .testKnex(ChartsTableName)
            .where("id", chartId)
            .first()
        expect(row.published).toBe(0)
    })
})
