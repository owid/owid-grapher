import { describe, it, expect, beforeEach } from "vitest"
import { getAdminTestEnv } from "./testEnv.js"
import {
    ChartConfigsTableName,
    GrapherInterface,
    IndicatorsBeforePreProcessing,
    MultiDimDataPagesTableName,
    MultiDimRedirectsTableName,
    MultiDimViewDimensionsTableName,
    MultiDimXChartConfigsTableName,
    NarrativeChartsTableName,
    VariablesTableName,
    View,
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

describe("Multi-dim views", { timeout: 20000 }, () => {
    const totalView: View<IndicatorsBeforePreProcessing> = {
        config: { title: "Total energy use" },
        dimensions: { metric: "total" },
        indicators: { y: variableId },
    }
    const perCapitaView: View<IndicatorsBeforePreProcessing> = {
        config: { title: "Energy use per capita" },
        dimensions: { metric: "per_capita" },
        indicators: { y: otherVariableId },
    }

    async function upsertMultiDim(
        views: View<IndicatorsBeforePreProcessing>[]
    ): Promise<void> {
        await env.request({
            method: "PUT",
            path: `/multi-dims/${encodeURIComponent(catalogPath)}`,
            body: JSON.stringify({ config: multiDimConfig(views) }),
        })
    }

    /** Maps each view's id (e.g. "metric=total") to its chart config id. */
    async function getViewConfigIds(): Promise<Record<string, string>> {
        const rows = await env
            .testKnex(MultiDimXChartConfigsTableName)
            .select("viewId", "chartConfigId")
        return Object.fromEntries(
            rows.map((row) => [row.viewId, row.chartConfigId])
        )
    }

    async function getConfig(chartConfigId: string): Promise<GrapherInterface> {
        const row = await env
            .testKnex(ChartConfigsTableName)
            .where({ id: chartConfigId })
            .first()
        return JSON.parse(row.config)
    }

    beforeEach(async () => {
        await seedDatasetAndVariables(env)
    })

    it("creates a config row and a dimensions row per view", async () => {
        await upsertMultiDim([totalView, perCapitaView])

        expect(await env.getCount(MultiDimXChartConfigsTableName)).toBe(2)
        expect(await env.getCount(ChartConfigsTableName)).toBe(2)
        expect(await env.getCount(MultiDimViewDimensionsTableName)).toBe(2)

        const viewConfigIds = await getViewConfigIds()
        expect(Object.keys(viewConfigIds).sort()).toEqual([
            "metric=per_capita",
            "metric=total",
        ])

        const config = await getConfig(viewConfigIds["metric=total"])
        expect(config.title).toBe("Total energy use")
        expect(config.dimensions).toEqual([{ property: "y", variableId }])
    })

    it("migrates view configs to the latest schema version", async () => {
        const outdatedView = {
            ...totalView,
            config: {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.005.json",
                ...totalView.config,
                // hideLegend was renamed to hideSeriesLabels in version 010
                hideLegend: true,
            } as GrapherInterface,
        }
        await upsertMultiDim([outdatedView])

        const viewConfigIds = await getViewConfigIds()
        const config = await getConfig(viewConfigIds["metric=total"])
        expect(config.$schema).toBe(latestGrapherConfigSchema)
        expect(config.hideSeriesLabels).toBe(true)
        expect(config).not.toHaveProperty("hideLegend")
    })

    it("keeps a view's map indicator as a map dimension through an indicator config change", async () => {
        const otherCatalogPath = "grapher/test/energy#per_capita"
        await env
            .testKnex(VariablesTableName)
            .where({ id: otherVariableId })
            .update({ catalogPath: otherCatalogPath })
        await upsertMultiDim([
            {
                ...totalView,
                indicators: {
                    y: [variableId, otherVariableId],
                    map: otherCatalogPath,
                },
            },
        ])
        const expectedDimensions = [
            { property: "y", variableId },
            { property: "y", variableId: otherVariableId },
            { property: "map", variableId: otherVariableId },
        ]

        const viewConfigIds = await getViewConfigIds()
        const viewConfigId = viewConfigIds["metric=total"]
        expect((await getConfig(viewConfigId)).dimensions).toEqual(
            expectedDimensions
        )

        await env.request({
            method: "PUT",
            path: `/variables/${variableId}/grapherConfigETL`,
            body: JSON.stringify({
                $schema: latestGrapherConfigSchema,
                note: "Indicator note",
            }),
        })
        const remergedConfig = await getConfig(viewConfigId)
        expect(remergedConfig.note).toBe("Indicator note")
        expect(remergedConfig.dimensions).toEqual(expectedDimensions)
    })

    it("rejects a view config that declares no schema version", async () => {
        const { grapherConfigSchema: _omitted, ...configWithoutSchema } =
            multiDimConfig([totalView]) as { grapherConfigSchema: string }
        const response = await fetch(
            `${env.baseUrl}/multi-dims/${encodeURIComponent(catalogPath)}`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${env.apiKey}`,
                },
                body: JSON.stringify({ config: configWithoutSchema }),
            }
        )

        expect(response.status).toBe(400)
        expect(await env.getCount(MultiDimDataPagesTableName)).toBe(0)
    })

    it("rejects a view config with an unknown key", async () => {
        const viewWithUnknownKey = {
            ...totalView,
            config: { ...totalView.config, hideLegend: true },
        }
        const response = await env.request({
            method: "PUT",
            path: `/multi-dims/${encodeURIComponent(catalogPath)}`,
            body: JSON.stringify({
                config: multiDimConfig([viewWithUnknownKey]),
            }),
            expectStatus: 400,
        })
        expect(response.error.message).toContain("/hideLegend")
        expect(await env.getCount(MultiDimDataPagesTableName)).toBe(0)
    })

    describe("dimensions that don't apply to a view", () => {
        // Per capita doesn't apply to the share of energy from renewables
        const dimensions = [
            {
                name: "Metric",
                slug: "metric",
                choices: [
                    { name: "Energy use", slug: "use" },
                    { name: "Share from renewables", slug: "renewables" },
                ],
            },
            {
                name: "Per capita",
                slug: "per_capita",
                choices: [
                    { name: "Total", slug: "total" },
                    { name: "Per person", slug: "per_person" },
                ],
            },
        ]
        const views: View<IndicatorsBeforePreProcessing>[] = [
            {
                dimensions: { metric: "use", per_capita: "total" },
                indicators: { y: variableId },
            },
            {
                dimensions: { metric: "use", per_capita: "per_person" },
                indicators: { y: otherVariableId },
            },
            {
                dimensions: { metric: "renewables", per_capita: null },
                indicators: { y: variableId },
            },
        ]

        it("accepts null and leaves it out of the view id", async () => {
            await env.request({
                method: "PUT",
                path: `/multi-dims/${encodeURIComponent(catalogPath)}`,
                body: JSON.stringify({
                    config: { ...multiDimConfig(views), dimensions },
                }),
            })
            expect(Object.keys(await getViewConfigIds()).sort()).toEqual([
                "metric=renewables",
                "metric=use__per_capita=per_person",
                "metric=use__per_capita=total",
            ])
        })

        it("rejects null that isn't decided by the dimensions to its left", async () => {
            const response = await env.request({
                method: "PUT",
                path: `/multi-dims/${encodeURIComponent(catalogPath)}`,
                body: JSON.stringify({
                    config: {
                        ...multiDimConfig(views),
                        dimensions: [...dimensions].reverse(),
                    },
                }),
                expectStatus: 400,
            })
            expect(response.error.message).toContain(
                'Dimension "per_capita" is null in only some of the views'
            )
            expect(await env.getCount(MultiDimDataPagesTableName)).toBe(0)
        })

        it("keeps chartConfigId, redirects, and narrative charts when a placeholder choice becomes null", async () => {
            const dimensionsWithNan = [
                dimensions[0],
                {
                    ...dimensions[1],
                    choices: [
                        ...dimensions[1].choices,
                        { name: "Not applicable", slug: "nan" },
                    ],
                },
            ]
            const viewsWithNan: View<IndicatorsBeforePreProcessing>[] = [
                views[0],
                views[1],
                {
                    dimensions: { metric: "renewables", per_capita: "nan" },
                    indicators: { y: variableId },
                },
            ]

            await env.request({
                method: "PUT",
                path: `/multi-dims/${encodeURIComponent(catalogPath)}`,
                body: JSON.stringify({
                    config: {
                        ...multiDimConfig(viewsWithNan),
                        dimensions: dimensionsWithNan,
                    },
                }),
            })

            const multiDim = await env
                .testKnex(MultiDimDataPagesTableName)
                .where({ catalogPath })
                .first()
            const beforeRow = await env
                .testKnex(MultiDimXChartConfigsTableName)
                .where({ viewId: "metric=renewables__per_capita=nan" })
                .first()

            // Attach both a redirect and a narrative chart to the view whose
            // dimension will become null
            await env.testKnex(MultiDimRedirectsTableName).insert({
                source: "/grapher/legacy-renewables",
                multiDimId: multiDim.id,
                viewConfigId: beforeRow.chartConfigId,
            })
            const { narrativeChartId } = await env.request({
                method: "POST",
                path: "/narrative-charts",
                body: JSON.stringify({
                    type: "multiDim",
                    name: "renewables-narrative",
                    parentChartConfigId: beforeRow.chartConfigId,
                    config: {
                        $schema: latestGrapherConfigSchema,
                        selectedEntityNames: ["France"],
                    },
                }),
            })

            // Migrate the placeholder "nan" choice to null
            await env.request({
                method: "PUT",
                path: `/multi-dims/${encodeURIComponent(catalogPath)}`,
                body: JSON.stringify({
                    config: { ...multiDimConfig(views), dimensions },
                }),
            })

            const afterRow = await env
                .testKnex(MultiDimXChartConfigsTableName)
                .where({ viewId: "metric=renewables" })
                .first()
            expect(afterRow.id).toBe(beforeRow.id)
            expect(afterRow.chartConfigId).toBe(beforeRow.chartConfigId)

            // Stored view dimensions update in place so redirects emit clean URLs
            const viewDimensionsRow = await env
                .testKnex(MultiDimViewDimensionsTableName)
                .where({ chartConfigId: beforeRow.chartConfigId })
                .first()
            expect(JSON.parse(viewDimensionsRow.dimensions)).toEqual({
                metric: "renewables",
                per_capita: null,
            })

            // The narrative chart stays linked and drops the now-null dimension
            // from its stored parent query params while keeping custom params
            const narrativeChart = await env
                .testKnex(NarrativeChartsTableName)
                .where({ id: narrativeChartId })
                .first()
            expect(narrativeChart.parentMultiDimXChartConfigId).toBe(
                beforeRow.id
            )
            const queryParams = JSON.parse(
                narrativeChart.queryParamsForParentChart
            )
            expect(queryParams.metric).toBe("renewables")
            expect(queryParams.country).toBe("~FRA")
            expect(queryParams).not.toHaveProperty("per_capita")
        })

        it("does not guess when multiple existing views collapse into one null view", async () => {
            const initialViews: View<IndicatorsBeforePreProcessing>[] = [
                {
                    dimensions: { metric: "use", per_capita: "total" },
                    indicators: { y: variableId },
                },
                {
                    dimensions: { metric: "use", per_capita: "per_person" },
                    indicators: { y: otherVariableId },
                },
                {
                    dimensions: { metric: "renewables", per_capita: "total" },
                    indicators: { y: variableId },
                },
                {
                    dimensions: {
                        metric: "renewables",
                        per_capita: "per_person",
                    },
                    indicators: { y: otherVariableId },
                },
            ]

            await env.request({
                method: "PUT",
                path: `/multi-dims/${encodeURIComponent(catalogPath)}`,
                body: JSON.stringify({
                    config: { ...multiDimConfig(initialViews), dimensions },
                }),
            })
            const before = await getViewConfigIds()

            // Attach a redirect to one of the two collapsing views
            const multiDim = await env
                .testKnex(MultiDimDataPagesTableName)
                .where({ catalogPath })
                .first()
            await env.testKnex(MultiDimRedirectsTableName).insert({
                source: "/grapher/legacy-renewables-total",
                multiDimId: multiDim.id,
                viewConfigId: before["metric=renewables__per_capita=total"],
            })

            // Collapsing both renewables views into a single per_capita=null
            // view is ambiguous, so it fails cleanly instead of guessing
            const response = await env.request({
                method: "PUT",
                path: `/multi-dims/${encodeURIComponent(catalogPath)}`,
                body: JSON.stringify({
                    config: { ...multiDimConfig(views), dimensions },
                }),
                expectStatus: 409,
            })
            expect(response.error.message).toContain(
                "metric=renewables__per_capita=total"
            )

            // Without the redirect, the collapse succeeds with a fresh config id
            await env.testKnex(MultiDimRedirectsTableName).delete()
            await env.request({
                method: "PUT",
                path: `/multi-dims/${encodeURIComponent(catalogPath)}`,
                body: JSON.stringify({
                    config: { ...multiDimConfig(views), dimensions },
                }),
            })

            const after = await getViewConfigIds()
            expect(after["metric=renewables"]).not.toBe(
                before["metric=renewables__per_capita=total"]
            )
            expect(after["metric=renewables"]).not.toBe(
                before["metric=renewables__per_capita=per_person"]
            )
        })
    })

    it("drops the config row of a removed view and keeps the rest", async () => {
        await upsertMultiDim([totalView, perCapitaView])
        const before = await getViewConfigIds()

        await upsertMultiDim([totalView])

        const after = await getViewConfigIds()
        expect(Object.keys(after)).toEqual(["metric=total"])
        // The surviving view keeps its config id, which is a public identity
        expect(after["metric=total"]).toBe(before["metric=total"])
        expect(await env.getCount(ChartConfigsTableName)).toBe(1)

        // multi_dim_view_dimensions rows are never deleted, for analytics: the row
        // for the removed view deliberately outlives the config it names, so a
        // GA event carrying that config id can still be resolved.
        expect(await env.getCount(MultiDimViewDimensionsTableName)).toBe(2)
    })

    it("re-merges view configs when the indicator's ETL config changes", async () => {
        await upsertMultiDim([totalView, perCapitaView])
        const viewConfigIds = await getViewConfigIds()

        // The multi-dim was created before the indicator had a config, so this only
        // reaches the views through the propagation path
        await env.request({
            method: "PUT",
            path: `/variables/${variableId}/grapherConfigETL`,
            body: JSON.stringify({
                $schema: latestGrapherConfigSchema,
                note: "Indicator note",
                hasMapTab: true,
            }),
        })

        // The view built on that indicator inherits the new keys…
        const config = await getConfig(viewConfigIds["metric=total"])
        expect(config.note).toBe("Indicator note")
        expect(config.hasMapTab).toBe(true)
        // …without losing what the multi-dim itself authored
        expect(config.title).toBe("Total energy use")

        // The other view is built on a different indicator and is untouched
        const otherConfig = await getConfig(viewConfigIds["metric=per_capita"])
        expect(otherConfig).not.toHaveProperty("note")
        expect(otherConfig.title).toBe("Energy use per capita")

        // Propagation updates the rows in place rather than replacing them
        expect(await getViewConfigIds()).toEqual(viewConfigIds)
    })

    it("propagates an indicator config change to an mdim without grapherConfigSchema", async () => {
        await upsertMultiDim([totalView])
        const viewConfigIds = await getViewConfigIds()

        const row = await env
            .testKnex(MultiDimDataPagesTableName)
            .where({ catalogPath })
            .first()
        const { grapherConfigSchema: _omitted, ...configWithoutSchema } =
            JSON.parse(row.config)
        await env
            .testKnex(MultiDimDataPagesTableName)
            .where({ catalogPath })
            .update({ config: JSON.stringify(configWithoutSchema) })

        await env.request({
            method: "PUT",
            path: `/variables/${variableId}/grapherConfigETL`,
            body: JSON.stringify({
                $schema: latestGrapherConfigSchema,
                note: "Indicator note",
            }),
        })

        const config = await getConfig(viewConfigIds["metric=total"])
        expect(config.note).toBe("Indicator note")
        expect(config.title).toBe("Total energy use")
    })
})
