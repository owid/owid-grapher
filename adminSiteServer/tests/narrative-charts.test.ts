import { describe, it, expect } from "vitest"
import { getAdminTestEnv } from "./testEnv.js"
import {
    ChartConfigsTableName,
    ChartsTableName,
    ContentGraphLinkType,
    GrapherInterface,
    MapRegionName,
    MultiDimXChartConfigsTableName,
    NarrativeChartsTableName,
    PostsGdocsLinksTableName,
    PostsGdocsTableName,
} from "@ourworldindata/types"
import {
    defaultGrapherConfig,
    latestGrapherConfigSchema,
} from "@ourworldindata/grapher"
import { mergeGrapherConfigs } from "@ourworldindata/utils"
import { makeNarrativeChartPatchConfig } from "../../adminSiteClient/narrativeChartConfig.js"
import {
    catalogPath,
    multiDimConfig,
    seedDatasetAndVariables,
    variableId,
} from "./fixtures.js"
import type { NarrativeChartResponse } from "../apiRoutes/narrativeCharts.js"

const env = getAdminTestEnv()

async function readStoredConfig(configId: string): Promise<GrapherInterface> {
    const row = await env
        .testKnex(ChartConfigsTableName)
        .where({ id: configId })
        .first()
    return JSON.parse(row.config)
}

describe("Narrative charts API", { timeout: 20000 }, () => {
    const parentChartConfig: GrapherInterface = {
        $schema: latestGrapherConfigSchema,
        slug: "parent-chart",
        title: "Parent title",
        subtitle: "Parent subtitle",
        chartTypes: ["LineChart"],
        selectedEntityNames: ["France"],
    }

    // What the narrative chart editor submits: the parent's config with a
    // single override. Everything else should be inherited, not stored.
    const narrativeChartConfig: GrapherInterface = {
        ...parentChartConfig,
        title: "Narrative title",
    }

    const testMultiDimConfig = multiDimConfig([
        {
            config: { title: "Total energy use" },
            dimensions: { metric: "total" },
            indicators: { y: variableId },
        },
    ])

    async function createParentChart(): Promise<{
        chartId: number
        config: GrapherInterface
    }> {
        const { chartId } = await env.request({
            method: "POST",
            path: "/charts",
            body: JSON.stringify(parentChartConfig),
        })
        const config = await env.fetchJson(`/charts/${chartId}.config.json`)
        return { chartId, config }
    }

    async function createNarrativeChart(
        parentChartId: number,
        config: GrapherInterface = narrativeChartConfig
    ): Promise<number> {
        const { narrativeChartId } = await env.request({
            method: "POST",
            path: "/narrative-charts",
            body: JSON.stringify({
                type: "chart",
                name: "test-narrative-chart",
                parentChartId,
                config,
            }),
        })
        return narrativeChartId
    }

    function getNarrativeChart(
        id: number
    ): Promise<
        Omit<NarrativeChartResponse, "updatedAt"> & { updatedAt: string }
    > {
        return env.fetchJson(`/narrative-charts/${id}.config.json`)
    }

    it("creates a narrative chart from a parent chart", async () => {
        const { chartId, config: parentConfig } = await createParentChart()
        const narrativeChartId = await createNarrativeChart(chartId)

        expect(await env.getCount(NarrativeChartsTableName)).toBe(1)
        // two config rows each for the parent chart and the narrative chart
        expect(await env.getCount(ChartConfigsTableName)).toBe(4)

        const narrativeChart = await getNarrativeChart(narrativeChartId)
        expect(narrativeChart.parentType).toBe("chart")
        expect(narrativeChart.parentConfigFull).toEqual(parentConfig)

        // The authored layer keeps the override, and the props that are always
        // persisted so a parent edit can never move them — even though they are
        // identical to the parent's here
        expect(narrativeChart.configPatch).toMatchObject({
            title: "Narrative title",
            chartTypes: ["LineChart"],
            selectedEntityNames: ["France"],
        })
        // …but not what it inherits, nor the props narrative charts never own
        expect(narrativeChart.configPatch).not.toHaveProperty("subtitle")
        for (const prop of ["id", "isPublished", "slug", "version"]) {
            expect(narrativeChart.configPatch).not.toHaveProperty(prop)
        }

        // The served config is the authored layer over the parent: the title
        // is the narrative chart's, the subtitle comes from the parent, and the
        // time/tab/focus props come from the default layer via the props that
        // are always persisted
        expect(narrativeChart.configFull).toEqual({
            $schema: latestGrapherConfigSchema,
            title: "Narrative title",
            subtitle: "Parent subtitle",
            chartTypes: ["LineChart"],
            selectedEntityNames: ["France"],
            tab: "chart",
            minTime: "earliest",
            maxTime: "latest",
            focusedSeriesNames: [],
        })
    })

    it("creates a narrative chart from a multi-dim view", async () => {
        await seedDatasetAndVariables(env)
        await env.request({
            method: "PUT",
            path: `/multi-dims/${encodeURIComponent(catalogPath)}`,
            body: JSON.stringify({ config: testMultiDimConfig }),
        })
        const view = await env.testKnex(MultiDimXChartConfigsTableName).first()

        const { narrativeChartId } = await env.request({
            method: "POST",
            path: "/narrative-charts",
            body: JSON.stringify({
                type: "multiDim",
                name: "test-narrative-chart-from-view",
                parentChartConfigId: view.chartConfigId,
                config: {
                    $schema: latestGrapherConfigSchema,
                    title: "Narrative title",
                    chartTypes: ["LineChart"],
                    selectedEntityNames: [],
                },
            }),
        })

        const narrativeChart = await getNarrativeChart(narrativeChartId)
        expect(narrativeChart.parentType).toBe("multiDim")
        expect(narrativeChart.configFull).toEqual({
            $schema: latestGrapherConfigSchema,
            title: "Narrative title",
            // inherited from the view, which got it from the multi-dim config
            dimensions: [{ property: "y", variableId }],
            chartTypes: ["LineChart"],
            selectedEntityNames: [],
            tab: "chart",
            minTime: "earliest",
            maxTime: "latest",
            focusedSeriesNames: [],
        })
    })

    describe("on the map tab", () => {
        async function createMapNarrativeChart(
            parentMap: GrapherInterface["map"],
            narrativeMap?: GrapherInterface["map"]
        ): Promise<{
            configPatch: GrapherInterface
            queryParamsForParentChart: Record<string, string>
        }> {
            const mapParentConfig: GrapherInterface = {
                ...parentChartConfig,
                hasMapTab: true,
                tab: "map",
                map: parentMap,
            }
            const { chartId } = await env.request({
                method: "POST",
                path: "/charts",
                body: JSON.stringify(mapParentConfig),
            })
            const parentConfig: GrapherInterface = await env.fetchJson(
                `/charts/${chartId}.config.json`
            )
            const editorPatch = makeNarrativeChartPatchConfig(
                mergeGrapherConfigs(defaultGrapherConfig, {
                    ...parentConfig,
                    title: "Narrative title",
                    map: { ...parentConfig.map, ...narrativeMap },
                }),
                mergeGrapherConfigs(defaultGrapherConfig, parentConfig)
            )
            const narrativeChartId = await createNarrativeChart(
                chartId,
                editorPatch
            )
            const row = await env
                .testKnex(NarrativeChartsTableName)
                .where({ id: narrativeChartId })
                .first()
            return {
                configPatch: (await getNarrativeChart(narrativeChartId))
                    .configPatch,
                queryParamsForParentChart: JSON.parse(
                    row.queryParamsForParentChart
                ),
            }
        }

        it("pins the map time it inherits alongside its own map changes, and links the parent to it", async () => {
            const { configPatch, queryParamsForParentChart } =
                await createMapNarrativeChart(
                    { time: 2015 },
                    { region: MapRegionName.Africa }
                )

            expect(configPatch.map).toMatchObject({
                region: "Africa",
                time: 2015,
            })
            expect(queryParamsForParentChart.time).toBe("2015")
        })

        it("pins the latest map time when none is authored", async () => {
            const { configPatch, queryParamsForParentChart } =
                await createMapNarrativeChart(undefined)

            expect(configPatch.map?.time).toBe("latest")
            expect(queryParamsForParentChart.time).toBe("latest")
        })
    })

    it("migrates an outdated narrative chart config before storing it", async () => {
        const { chartId } = await createParentChart()

        const narrativeChartId = await createNarrativeChart(chartId, {
            ...narrativeChartConfig,
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.009.json",
            hideLegend: true,
        } as GrapherInterface)

        const row = await env
            .testKnex(NarrativeChartsTableName)
            .where({ id: narrativeChartId })
            .first()
        for (const configId of [row.patchConfigId, row.chartConfigId]) {
            const config = await readStoredConfig(configId)
            expect(config.$schema).toBe(latestGrapherConfigSchema)
            expect(config.hideSeriesLabels).toBe(true)
            expect(config).not.toHaveProperty("hideLegend")
        }
    })

    it("rejects a narrative chart config with an unknown key", async () => {
        const { chartId } = await createParentChart()

        const response = await env.request({
            method: "POST",
            path: "/narrative-charts",
            body: JSON.stringify({
                type: "chart",
                name: "test-narrative-chart-invalid",
                parentChartId: chartId,
                config: { ...narrativeChartConfig, hideLegend: true },
            }),
            expectStatus: 400,
        })
        expect(response.error.message).toContain("/hideLegend")
        expect(await env.getCount(NarrativeChartsTableName)).toBe(0)
    })

    it("updates a narrative chart in place", async () => {
        const { chartId } = await createParentChart()
        const narrativeChartId = await createNarrativeChart(chartId)
        const before = await getNarrativeChart(narrativeChartId)

        await env.request({
            method: "PUT",
            path: `/narrative-charts/${narrativeChartId}`,
            body: JSON.stringify({
                config: { ...narrativeChartConfig, title: "Updated title" },
            }),
        })

        const after = await getNarrativeChart(narrativeChartId)
        expect(after.chartConfigId).toBe(before.chartConfigId)
        expect(after.configFull.title).toBe("Updated title")
        expect(await env.getCount(ChartConfigsTableName)).toBe(4)
    })

    it("rejects an update with an unknown key, changing nothing", async () => {
        const { chartId } = await createParentChart()
        const narrativeChartId = await createNarrativeChart(chartId)
        const before = await getNarrativeChart(narrativeChartId)

        const response = await env.request({
            method: "PUT",
            path: `/narrative-charts/${narrativeChartId}`,
            body: JSON.stringify({
                config: { ...narrativeChartConfig, hideLegend: true },
            }),
            expectStatus: 400,
        })
        expect(response.error.message).toContain("/hideLegend")

        const after = await getNarrativeChart(narrativeChartId)
        expect(after.configPatch).toEqual(before.configPatch)
        expect(after.configFull).toEqual(before.configFull)
    })

    it("migrates an outdated update before storing it", async () => {
        const { chartId } = await createParentChart()
        const narrativeChartId = await createNarrativeChart(chartId)

        await env.request({
            method: "PUT",
            path: `/narrative-charts/${narrativeChartId}`,
            body: JSON.stringify({
                config: {
                    ...narrativeChartConfig,
                    $schema:
                        "https://files.ourworldindata.org/schemas/grapher-schema.009.json",
                    hideLegend: true,
                },
            }),
        })

        const row = await env
            .testKnex(NarrativeChartsTableName)
            .where({ id: narrativeChartId })
            .first()
        const config = await readStoredConfig(row.patchConfigId)
        expect(config.$schema).toBe(latestGrapherConfigSchema)
        expect(config.hideSeriesLabels).toBe(true)
        expect(config).not.toHaveProperty("hideLegend")
    })

    it("does not re-merge a narrative chart when its parent chart changes", async () => {
        const { chartId } = await createParentChart()
        const narrativeChartId = await createNarrativeChart(chartId)

        await env.request({
            method: "PUT",
            path: `/charts/${chartId}`,
            body: JSON.stringify({
                ...parentChartConfig,
                subtitle: "Updated parent subtitle",
            }),
        })

        const narrativeChart = await getNarrativeChart(narrativeChartId)
        expect(narrativeChart.parentConfigFull.subtitle).toBe(
            "Updated parent subtitle"
        )
        expect(narrativeChart.configFull.subtitle).toBe("Parent subtitle")
    })

    it("deletes a narrative chart and its configs", async () => {
        const { chartId } = await createParentChart()
        const narrativeChartId = await createNarrativeChart(chartId)
        expect(await env.getCount(ChartConfigsTableName)).toBe(4)

        await env.request({
            method: "DELETE",
            path: `/narrative-charts/${narrativeChartId}`,
        })

        expect(await env.getCount(NarrativeChartsTableName)).toBe(0)
        // Only the parent chart's two config rows are left
        expect(await env.getCount(ChartConfigsTableName)).toBe(2)
    })

    describe("deleting the parent chart", () => {
        // A gdoc that embeds the narrative chart, as recorded at gdoc save time
        async function seedGdocEmbeddingNarrativeChart(
            published: boolean
        ): Promise<void> {
            const id = "gdoc-embedding-narrative-chart"
            await env.testKnex(PostsGdocsTableName).insert({
                id,
                slug: "article-with-narrative-chart",
                content: JSON.stringify({ title: "Article", type: "article" }),
                published: published ? 1 : 0,
                publishedAt: published ? new Date("2026-01-01") : null,
                createdAt: new Date("2026-01-01"),
            })
            await env.testKnex(PostsGdocsLinksTableName).insert({
                sourceId: id,
                target: "test-narrative-chart",
                linkType: ContentGraphLinkType.NarrativeChart,
                componentType: "narrative-chart",
                text: "",
                queryString: "",
                hash: "",
            })
        }

        it("deletes narrative charts only used in unpublished content along with it", async () => {
            const { chartId } = await createParentChart()
            await createNarrativeChart(chartId)
            await seedGdocEmbeddingNarrativeChart(false)

            // The admin client only asks for confirmation in this case
            const { references } = await env.fetchJson(
                `/charts/${chartId}.references.json`
            )
            expect(references.narrativeCharts).toMatchObject([
                {
                    name: "test-narrative-chart",
                    publishedIn: [],
                },
            ])

            await env.request({
                method: "DELETE",
                path: `/charts/${chartId}`,
            })

            expect(await env.getCount(ChartsTableName)).toBe(0)
            expect(await env.getCount(NarrativeChartsTableName)).toBe(0)
            expect(await env.getCount(ChartConfigsTableName)).toBe(0)
        })

        it("deletes nothing when a narrative chart is used in published content", async () => {
            const { chartId } = await createParentChart()
            await createNarrativeChart(chartId)
            await seedGdocEmbeddingNarrativeChart(true)

            // The admin client refuses to delete the chart in this case
            const { references } = await env.fetchJson(
                `/charts/${chartId}.references.json`
            )
            expect(references.narrativeCharts).toMatchObject([
                {
                    name: "test-narrative-chart",
                    publishedIn: ["article-with-narrative-chart"],
                },
            ])

            const response = await env.request({
                method: "DELETE",
                path: `/charts/${chartId}`,
                expectStatus: 400,
            })

            expect(response.error.message).toContain(
                "article-with-narrative-chart"
            )
            expect(await env.getCount(ChartsTableName)).toBe(1)
            expect(await env.getCount(NarrativeChartsTableName)).toBe(1)
            expect(await env.getCount(ChartConfigsTableName)).toBe(4)
        })
    })
})
