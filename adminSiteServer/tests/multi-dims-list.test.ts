import { describe, it, expect, beforeEach } from "vitest"
import { getAdminTestEnv } from "./testEnv.js"
import {
    AnalyticsGrapherViewsTableName,
    ContentGraphLinkType,
    ImagesTableName,
    MultiDimDataPagesTableName,
    MultiDimRedirectsTableName,
    MultiDimXChartConfigsTableName,
    PostsGdocsLinksTableName,
    PostsGdocsTableName,
    StaticVizTableName,
} from "@ourworldindata/types"
import { latestGrapherConfigSchema } from "@ourworldindata/grapher"
import {
    catalogPath,
    multiDimConfig,
    otherVariableId,
    seedDatasetAndVariables,
    variableId,
} from "./fixtures.js"

const env = getAdminTestEnv()

const SLUG = "energy-use"

const ENERGY_USE_CONFIG = {
    ...multiDimConfig([
        {
            dimensions: { metric: "total" },
            indicators: { y: variableId },
        },
        {
            dimensions: { metric: "per_capita" },
            indicators: { y: otherVariableId },
        },
    ]),
    topicTags: ["Energy", "Climate Change"],
}

async function pushEnergyUseConfig(): Promise<number> {
    const { id } = await env.request({
        method: "PUT",
        path: `/multi-dims/${encodeURIComponent(catalogPath)}`,
        body: JSON.stringify({ config: ENERGY_USE_CONFIG }),
    })
    return id
}

async function createMultiDim(): Promise<number> {
    const id = await pushEnergyUseConfig()
    await env.request({
        method: "PATCH",
        path: `/multi-dims/${id}`,
        body: JSON.stringify({ published: true, slug: SLUG }),
    })
    return id
}

async function seedNarrativeChartFromAView(): Promise<void> {
    const view = await env.testKnex(MultiDimXChartConfigsTableName).first()
    await env.request({
        method: "POST",
        path: "/narrative-charts",
        body: JSON.stringify({
            type: "multiDim",
            name: "narrative-chart-from-a-view",
            parentChartConfigId: view.chartConfigId,
            config: {
                $schema: latestGrapherConfigSchema,
                title: "Narrative title",
            },
        }),
    })
}

async function seedGdocLinkingTo({
    id,
    target,
    published = true,
    type = "article",
    linkType = ContentGraphLinkType.Grapher,
}: {
    id: string
    target: string
    published?: boolean
    type?: string
    linkType?: ContentGraphLinkType
}): Promise<void> {
    await env.testKnex(PostsGdocsTableName).insert({
        id,
        slug: id,
        content: JSON.stringify({ title: id, type }),
        published: published ? 1 : 0,
        publishedAt: published ? new Date("2026-01-01") : null,
        createdAt: new Date("2026-01-01"),
    })
    await env.testKnex(PostsGdocsLinksTableName).insert({
        sourceId: id,
        target,
        linkType,
        componentType: "chart",
        text: "",
        queryString: "",
        hash: "",
    })
}

async function seedStaticVizOf(grapherSlug: string): Promise<void> {
    const [imageId] = await env.testKnex(ImagesTableName).insert({
        filename: "static-viz.png",
        originalWidth: 800,
        originalHeight: 600,
        cloudflareId: "static-viz-cloudflare-id",
        hash: "static-viz-hash",
    })
    await env.testKnex(StaticVizTableName).insert({
        name: "static-viz",
        imageId,
        grapherSlug,
    })
}

async function listedMultiDim(id: number): Promise<{ id: number }> {
    const { multiDims } = await env.fetchJson("/multi-dims.json")
    return multiDims.find((mdim: { id: number }) => mdim.id === id)
}

describe("Listing multi-dims", { timeout: 20000 }, () => {
    beforeEach(async () => {
        await seedDatasetAndVariables(env)
    })

    it("reads the dimensions, tags and views from its config", async () => {
        const id = await createMultiDim()

        expect(await listedMultiDim(id)).toMatchObject({
            id,
            catalogPath,
            slug: SLUG,
            title: "Energy use",
            published: true,
            dimensionNames: ["Metric"],
            tags: ["Energy", "Climate Change"],
            mdimViews: 2,
            isDataExplorer: false,
        })
    })

    it("credits who last changed and published it", async () => {
        const id = await createMultiDim()

        expect(await listedMultiDim(id)).toMatchObject({
            lastEditedBy: "Admin",
            publishedBy: "Admin",
            publishedAt: expect.any(String),
        })
    })

    it("doesn't credit pushing an unchanged config", async () => {
        const id = await createMultiDim()
        await env
            .testKnex(MultiDimDataPagesTableName)
            .where({ id })
            .update({ lastEditedByUserId: null })

        await pushEnergyUseConfig()

        expect(await listedMultiDim(id)).toMatchObject({ lastEditedBy: null })
    })

    it("flags one presented as a data explorer", async () => {
        const { id } = await env.request({
            method: "PUT",
            path: `/multi-dims/${encodeURIComponent(catalogPath)}`,
            body: JSON.stringify({
                config: {
                    ...multiDimConfig([
                        {
                            dimensions: { metric: "total" },
                            indicators: { y: variableId },
                        },
                    ]),
                    presentation: {
                        pageType: "data-explorer",
                        explorerSubtitle: "Energy use by metric",
                    },
                },
            }),
        })
        expect(await listedMultiDim(id)).toMatchObject({
            isDataExplorer: true,
        })
    })

    it("counts its readers, narrative charts and references", async () => {
        const id = await createMultiDim()
        await env.testKnex(AnalyticsGrapherViewsTableName).insert({
            day: new Date("2026-10-01"),
            grapher_slug: SLUG,
            views_7d: 70,
            views_14d: 140,
            views_365d: 3650,
        })
        await seedNarrativeChartFromAView()
        await seedGdocLinkingTo({ id: "published-article", target: SLUG })
        await env.testKnex(MultiDimRedirectsTableName).insert({
            source: "/grapher/old-energy-use",
            multiDimId: id,
        })
        await seedGdocLinkingTo({
            id: "article-with-old-link",
            target: "old-energy-use",
        })
        await seedStaticVizOf(SLUG)

        expect(await listedMultiDim(id)).toMatchObject({
            viewsPerDay: 10,
            narrativeChartsCount: 1,
            referencesCount: 3,
        })
    })

    it("doesn't count drafts, fragments or explorer links as references", async () => {
        const id = await createMultiDim()
        await seedGdocLinkingTo({
            id: "draft-article",
            target: SLUG,
            published: false,
        })
        await seedGdocLinkingTo({
            id: "a-fragment",
            target: SLUG,
            type: "fragment",
        })
        await seedGdocLinkingTo({
            id: "explorer-link",
            target: SLUG,
            linkType: ContentGraphLinkType.Explorer,
        })

        expect(await listedMultiDim(id)).toMatchObject({ referencesCount: 0 })
    })

    it("lists a draft without a slug or tags, with nothing counted", async () => {
        const { id } = await env.request({
            method: "PUT",
            path: `/multi-dims/${encodeURIComponent(catalogPath)}`,
            body: JSON.stringify({
                config: multiDimConfig([
                    {
                        dimensions: { metric: "total" },
                        indicators: { y: variableId },
                    },
                ]),
            }),
        })
        expect(await listedMultiDim(id)).toMatchObject({
            slug: null,
            published: false,
            publishedAt: null,
            publishedBy: null,
            tags: [],
            viewsPerDay: 0,
            narrativeChartsCount: 0,
            referencesCount: 0,
        })
    })
})
