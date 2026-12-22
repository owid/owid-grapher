import { describe, it, expect, beforeEach } from "vitest"
import { getAdminTestEnv } from "./testEnv.js"
import {
    AnalyticsChartViewsTableName,
    AnalyticsGrapherViewsTableName,
    IndicatorsBeforePreProcessing,
    MultiDimDataPagesTableName,
    MultiDimXChartConfigsTableName,
    View,
} from "@ourworldindata/types"
import { latestGrapherConfigSchema } from "@ourworldindata/grapher"
import { knexReadonlyTransaction, TransactionCloseMode } from "../../db/db.js"
import { checkDatasetVariablesInUse } from "../../db/model/Dataset.js"
import {
    catalogPath,
    multiDimConfig,
    seedDataset,
    setChartPublished,
} from "./fixtures.js"

const env = getAdminTestEnv()

describe("Dataset usage", { timeout: 20000 }, () => {
    // The y and x ids share a prefix with the unused indicator, so a textual
    // match on `"id":1` would wrongly count them as uses of the unused dataset
    const unusedDatasetId = 1
    const unusedVariableId = 1
    const yDatasetId = 2
    const yVariableId = 13
    const xDatasetId = 3
    const xVariableId = 14

    async function multiDimCount(datasetId: number): Promise<number> {
        const { usageDetails } = await knexReadonlyTransaction(
            (trx) => checkDatasetVariablesInUse(trx, datasetId),
            TransactionCloseMode.KeepOpen,
            env.testKnex
        )
        return usageDetails.multiDimCount
    }

    beforeEach(async () => {
        await seedDataset(env, unusedDatasetId, [unusedVariableId])
        await seedDataset(env, yDatasetId, [yVariableId])
        await seedDataset(env, xDatasetId, [xVariableId])

        const view: View<IndicatorsBeforePreProcessing> = {
            config: {
                title: "GDP vs. energy use",
                chartTypes: ["ScatterPlot"],
            },
            dimensions: { metric: "total" },
            indicators: { y: yVariableId, x: xVariableId },
        }
        await env.request({
            method: "PUT",
            path: `/multi-dims/${encodeURIComponent(catalogPath)}`,
            body: JSON.stringify({ config: multiDimConfig([view]) }),
        })
    })

    it("counts a multi-dim page whose views plot the dataset on y", async () => {
        expect(await multiDimCount(yDatasetId)).toBe(1)
    })

    it("counts a multi-dim page that uses the dataset only on x", async () => {
        expect(await multiDimCount(xDatasetId)).toBe(1)
    })

    it("ignores indicators whose ids only share a prefix", async () => {
        expect(await multiDimCount(unusedDatasetId)).toBe(0)
    })

    it("counts each chart and view once and sums only the latest analytics snapshots", async ({
        onTestFinished,
    }) => {
        const { chartId } = await env.request({
            method: "POST",
            path: "/charts",
            body: JSON.stringify({
                $schema: latestGrapherConfigSchema,
                slug: "energy",
                title: "Energy",
                chartTypes: ["LineChart"],
                dimensions: [{ property: "y", variableId: yVariableId }],
            }),
        })
        await setChartPublished(env, chartId, true)
        const { chartConfigId, multiDimId } = await env
            .testKnex(MultiDimXChartConfigsTableName)
            .first()
        await env
            .testKnex(MultiDimDataPagesTableName)
            .where({ id: multiDimId })
            .update({ published: true, slug: "new" })

        const counts = { views_7d: 0, views_14d: 0 }
        await env.testKnex(AnalyticsGrapherViewsTableName).insert([
            {
                ...counts,
                grapher_slug: "energy",
                day: "2026-01-01",
                views_365d: 3650,
            },
            {
                ...counts,
                grapher_slug: "energy",
                day: "2026-01-02",
                views_365d: 365,
            },
        ])
        // The shared test cleanup doesn't cover analytics_chart_views.
        onTestFinished(async () => {
            await env
                .testKnex(AnalyticsChartViewsTableName)
                .where({ view_config_id: chartConfigId })
                .delete()
        })
        const view = {
            ...counts,
            type: "multidim",
            view_config_id: chartConfigId,
        }
        await env.testKnex(AnalyticsChartViewsTableName).insert([
            { ...view, chart_slug: "old", day: "2026-01-02", views_365d: 3650 },
            { ...view, chart_slug: "old", day: "2026-01-03", views_365d: 730 },
            { ...view, chart_slug: "new", day: "2026-01-03", views_365d: 1095 },
        ])

        const { datasets } = await env.fetchJson("/datasets.json")
        expect(datasets).toContainEqual(
            expect.objectContaining({
                id: yDatasetId,
                isPrivate: false,
                nonRedistributable: false,
                numCharts: 1,
                numMultiDimViews: 1,
                viewsPerDay: 6,
            })
        )
    })
})
