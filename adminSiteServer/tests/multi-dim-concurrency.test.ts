import { describe, it, expect, beforeEach, vi } from "vitest"
import { getAdminTestEnv } from "./testEnv.js"
import {
    ChartConfigsTableName,
    IndicatorsBeforePreProcessing,
    MultiDimDataPagesTableName,
    MultiDimXChartConfigsTableName,
    View,
} from "@ourworldindata/types"
import {
    multiDimConfig,
    seedDatasetAndVariables,
    variableId,
} from "./fixtures.js"
import { saveGrapherConfigToR2ByUuid } from "../../serverUtils/r2/chartConfigR2Helpers.js"

vi.mock(
    import("../../serverUtils/r2/chartConfigR2Helpers.js"),
    async (importOriginal) => ({
        ...(await importOriginal()),
        saveGrapherConfigToR2ByUuid: vi.fn(async () => undefined),
        saveMultiDimConfigToR2: vi.fn(async () => undefined),
        deleteGrapherConfigsFromR2ByUuid: vi.fn(async () => undefined),
    })
)

const env = getAdminTestEnv()

/** Returns a function whose calls all wait until it has been called `count` times */
function barrier(count: number): () => Promise<void> {
    let arrived = 0
    let release: () => void
    const allArrived = new Promise<void>((resolve) => (release = resolve))
    return async () => {
        arrived++
        if (arrived === count) release()
        await allArrived
    }
}

describe("Concurrent multi-dim upserts", { timeout: 20000 }, () => {
    const view: View<IndicatorsBeforePreProcessing> = {
        config: { title: "Total energy use" },
        dimensions: { metric: "total" },
        indicators: { y: variableId },
    }

    async function upsertMultiDim(
        catalogPath: string,
        views: View<IndicatorsBeforePreProcessing>[] = [view]
    ): Promise<void> {
        await env.request({
            method: "PUT",
            path: `/multi-dims/${encodeURIComponent(catalogPath)}`,
            body: JSON.stringify({ config: multiDimConfig(views) }),
        })
    }

    beforeEach(async () => {
        vi.clearAllMocks()
        await seedDatasetAndVariables(env)
    })

    // A locking read of a catalogPath that isn't in the table yet would lock
    // the gap it falls into, and both upserts would then deadlock inserting
    // into that gap. These catalogPaths share a gap in an empty table.
    it.each([
        {
            scenario: "two new multi-dims",
            catalogPaths: ["wash/latest/sanitation#a", "wash/latest/hygiene#b"],
        },
        {
            scenario: "the same new multi-dim twice (an ETL retry)",
            catalogPaths: [
                "wash/latest/sanitation#a",
                "wash/latest/sanitation#a",
            ],
        },
    ])("creates $scenario without deadlocking", async ({ catalogPaths }) => {
        // Each upsert saves its view's new config to R2 before it inserts the
        // multi-dim's row. Holding both there makes the upserts overlap, the
        // way parallel ETL requests do.
        vi.mocked(saveGrapherConfigToR2ByUuid).mockImplementation(barrier(2))

        await Promise.all(catalogPaths.map((path) => upsertMultiDim(path)))

        const rows = await env
            .testKnex(MultiDimDataPagesTableName)
            .select("catalogPath")
            .orderBy("catalogPath")
        expect(rows.map((row) => row.catalogPath)).toEqual(
            [...new Set(catalogPaths)].sort()
        )
    })

    it("serializes concurrent updates of an existing multi-dim without orphaning view configs", async () => {
        const catalogPath = "wash/latest/sanitation#a"
        await upsertMultiDim(catalogPath)

        const replacementView: View<IndicatorsBeforePreProcessing> = {
            ...view,
            dimensions: { metric: "per_capita" },
        }

        // Hold the first update while it owns the row lock so the second
        // update starts its transaction and blocks on SELECT ... FOR UPDATE.
        // Once the first commits, the second must see the newly committed view
        // rather than a stale snapshot, so it reuses the chart config instead
        // of creating a duplicate and orphaning the first one.
        let notifyFirstLocked: () => void
        const firstLocked = new Promise<void>(
            (resolve) => (notifyFirstLocked = resolve)
        )
        let releaseFirst: () => void
        const allowFirstToContinue = new Promise<void>(
            (resolve) => (releaseFirst = resolve)
        )
        vi.mocked(saveGrapherConfigToR2ByUuid).mockImplementationOnce(
            async () => {
                notifyFirstLocked()
                await allowFirstToContinue
            }
        )

        const firstUpdate = upsertMultiDim(catalogPath, [replacementView])
        await firstLocked
        const secondUpdate = upsertMultiDim(catalogPath, [replacementView])
        await new Promise((resolve) => setTimeout(resolve, 150))
        releaseFirst!()

        await Promise.all([firstUpdate, secondUpdate])

        const chartConfigs = await env
            .testKnex(ChartConfigsTableName)
            .select("id")
        const xConfigs = await env
            .testKnex(MultiDimXChartConfigsTableName)
            .select("viewId", "chartConfigId")

        expect(xConfigs).toHaveLength(1)
        expect(xConfigs[0].viewId).toBe("metric=per_capita")
        expect(chartConfigs.map((c) => c.id)).toEqual([
            xConfigs[0].chartConfigId,
        ])
    })
})
