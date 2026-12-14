import {
    ChartRecord,
    ChartRecordType,
    DbPlainFeaturedMetricWithParentTagName,
} from "@ourworldindata/types"
import { topicPickList, topicPickOrder, Url } from "@ourworldindata/utils"
import { makeFeaturedMetricKey } from "../algolia/utils/shared.js"

/** The pick lists a chart is on (see `topicPicks.ts` in utils) */
export interface ChartPicks {
    pickedFor: string[]
    pickOrder: string[]
}

/** The key `makeFeaturedMetricKey` gives the record's own URL */
export const recordPickKey = (record: ChartRecord): string =>
    makeFeaturedMetricKey(
        record.type === ChartRecordType.ExplorerView ? "explorer" : "grapher",
        record.slug,
        record.queryParams
    )

/** The key of the record a featured metric's URL points to, if it points to a chart, a multi-dim view or an explorer view */
export function featuredMetricKey(url: string): string | undefined {
    const parsed = Url.fromURL(url)
    if (!parsed.slug || (!parsed.isExplorer && !parsed.isGrapher))
        return undefined
    return makeFeaturedMetricKey(
        parsed.isExplorer ? "explorer" : "grapher",
        parsed.slug,
        parsed.queryStr
    )
}

/**
 * Each chart's places on the topics' pick lists (the admin's featured
 * metrics), by `recordPickKey`. Only the lists editors made: a topic without
 * an income group's list falls back to its default list when searched,
 * not here. Logs each featured metric whose chart isn't in `records`.
 */
export function topicPicksByRecordKey(
    featuredMetrics: DbPlainFeaturedMetricWithParentTagName[],
    records: ChartRecord[]
): Map<string, ChartPicks> {
    const recordKeys = new Set(records.map(recordPickKey))
    const picks = new Map<string, ChartPicks>()
    for (const fm of featuredMetrics) {
        const key = featuredMetricKey(fm.url)
        if (!key || !recordKeys.has(key)) {
            console.error(`Featured metric "${fm.url}" not found in records`)
            continue
        }
        const entry = picks.get(key) ?? { pickedFor: [], pickOrder: [] }
        const list = topicPickList(fm.parentTagName, fm.incomeGroup)
        // Two URLs that differ only in the order of their query parameters
        // make the same record: keep its first place on the list
        if (entry.pickedFor.includes(list)) continue
        entry.pickedFor.push(list)
        entry.pickOrder.push(
            topicPickOrder(fm.parentTagName, fm.incomeGroup, fm.ranking)
        )
        picks.set(key, entry)
    }
    // Sorted, so the rows' content doesn't depend on the table's order
    for (const entry of picks.values()) {
        entry.pickedFor.sort()
        entry.pickOrder.sort()
    }
    return picks
}
