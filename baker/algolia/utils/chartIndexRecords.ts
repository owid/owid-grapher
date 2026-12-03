import { ChartRecord } from "@ourworldindata/types"
import * as db from "../../../db/db.js"
import { getChartsRecords } from "./charts.js"
import { createBaseIndexingContext } from "./context.js"
import { getExplorerViewRecords } from "./explorerViews.js"
import { getMultiDimViewRecords } from "./mdimViews.js"

/**
 * Builds the records of the charts index (charts, explorer views and
 * multi-dim views), independent of the search engine they are sent to.
 *
 * Engine-specific steps stay with each indexer: Algolia scales and boosts
 * their `score` and shrinks them to its size limit; both add the
 * featured-metric (FM) copies.
 */
export async function getChartIndexRecords(
    trx: db.KnexReadonlyTransaction
): Promise<ChartRecord[]> {
    // Create shared base context once for all record getters
    const baseContext = await createBaseIndexingContext(trx)
    const explorerViews = await getExplorerViewRecords(trx, {
        skipGrapherViews: true,
        baseContext,
    })
    const multiDimViews = await getMultiDimViewRecords(trx, { baseContext })
    const grapherViews = await getChartsRecords(trx, { baseContext })
    return [...explorerViews, ...multiDimViews, ...grapherViews]
}
