import {
    BAKED_GRAPHER_URL,
    GRAPHER_DYNAMIC_THUMBNAIL_URL,
} from "../../settings/clientSettings.mjs"
import { DatasetDownloadFormat, DatasetTable } from "@ourworldindata/types"

export const SECTION_IDS = {
    about: "about",
    indicators: "indicators",
    charts: "charts",
    sources: "sources",
    changelog: "changelog",
    reuse: "reuse",
    download: "download",
    advancedDownload: "advanced-download",
} as const

export function grapherUrl(
    grapherPath: string,
    params: Record<string, string>
): string {
    const [slug, query = ""] = grapherPath.split("?")
    const searchParams = new URLSearchParams(query)
    for (const [key, value] of Object.entries(params)) {
        searchParams.set(key, value)
    }
    const queryStr = searchParams.toString()
    return `${BAKED_GRAPHER_URL}/${slug}${queryStr ? `?${queryStr}` : ""}`
}

export function chartThumbnailUrl(grapherPath: string, tab?: string): string {
    const [slug, query = ""] = grapherPath.split("?")
    const searchParams = new URLSearchParams(query)
    if (tab) searchParams.set("tab", tab)
    searchParams.set("imType", "thumbnail")
    return `${GRAPHER_DYNAMIC_THUMBNAIL_URL}/${slug}.png?${searchParams.toString()}`
}

export function matchesQuery(
    query: string,
    ...fields: (string | undefined)[]
): boolean {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean)
    if (terms.length === 0) return true
    const haystack = fields.filter(Boolean).join(" ").toLowerCase()
    return terms.every((term) => haystack.includes(term))
}

/** Anchor id of a source's row in the "Sources and Processing" section */
export function sourceAnchorId(sourceIndex: number): string {
    return `source-${sourceIndex}`
}

/** Id of a chart's entry in the list of the charts section */
export function chartItemId(chartIndex: number): string {
    return `chart-item-${chartIndex}`
}

/**
 * Puts a chart at the top of the charts list, which has its own scrollbar.
 * Not scrollIntoView: that would also scroll the page, and clash with the
 * page scroll to the charts section that follows.
 */
export function scrollChartListTo(chartIndex: number): void {
    const item = document.getElementById(chartItemId(chartIndex))
    const list = item?.closest(".dataset-page-charts__list-wrapper")
    if (!item || !list) return
    list.scrollTop +=
        item.getBoundingClientRect().top - list.getBoundingClientRect().top
}

export function scrollToSection(id: string): void {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" })
}

export const FORMAT_NAMES: Record<DatasetDownloadFormat, string> = {
    csv: "CSV",
    xlsx: "Excel",
    parquet: "Parquet",
}

/** e.g. 9081888 -> "9.1 MB" */
export function formatFileSize(sizeBytes: number): string {
    if (sizeBytes < 1e3) return `${sizeBytes} B`
    if (sizeBytes < 1e6) return `${Math.round(sizeBytes / 1e3)} KB`
    return `${(sizeBytes / 1e6).toFixed(1)} MB`
}

/** e.g. ["country", "year"] -> "country and year" */
function joinWithAnd(items: string[]): string {
    if (items.length <= 2) return items.join(" and ")
    return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`
}

/** What a row of the table is, for the download sections */
export function describeTableRows(table: DatasetTable): string {
    if (!table.primaryKey)
        return "The whole table, with every indicator as a column."
    return `One row per ${joinWithAnd(table.primaryKey)}, with every indicator as a column.`
}
