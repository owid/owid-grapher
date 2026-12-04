import * as _ from "lodash-es"
import {
    GrapherState,
    legacyToCurrentGrapherQueryParams,
    parseGrapherQueryParams,
} from "@ourworldindata/grapher"
import { OwidTable } from "@ourworldindata/core-table"
import { EntityName, TimeBounds } from "@ourworldindata/types"
import {
    getTimeDomainFromQueryString,
    timeFromTimebounds,
} from "@ourworldindata/utils"
import { getGrapherFilters } from "./urlTools.js"

/**
 * Which rows a data download (CSV, ZIP) contains.
 *
 * - `full`: every entity and time point, ignoring the chart's state.
 * - `chartView`: what the chart displays for the given query params
 *   (`csvType=filtered`). It depends on the active tab and chart type: a map
 *   gives a single year for all countries, a line chart the selected entities
 *   over the chart's time range.
 * - `urlFilters`: the full data, restricted only by the `country` and/or `time`
 *   params given in the URL. A dimension the URL doesn't restrict stays
 *   complete. This is what a download without `csvType` returns when the URL
 *   has a `country` or `time` param, since that's how scripts and agents
 *   naturally ask for a subset.
 */
export type DownloadTableRequest =
    | { type: "full" }
    | { type: "chartView" }
    | {
          type: "urlFilters"
          /** The migrated `country` param and the entities it names */
          country?: { param: string; entityNames: EntityName[] }
          /** The `time` param and the bounds it parses to */
          time?: { param: string; bounds: TimeBounds }
      }

export function parseDownloadTableRequest(
    searchParams: URLSearchParams
): DownloadTableRequest {
    const csvType = searchParams.get("csvType")
    if (csvType === "filtered") return { type: "chartView" }
    // Any other explicit value (`full` or an unknown one) keeps the full data
    if (csvType !== null) return { type: "full" }

    // Read country and time the way Grapher does, including legacy formats
    // (e.g. `year=` or `+`-delimited countries)
    const params = legacyToCurrentGrapherQueryParams(
        "?" + searchParams.toString()
    )
    const parsed = parseGrapherQueryParams(params)

    const country =
        parsed.country.status === "valid" &&
        parsed.country.value.length > 0 &&
        params.country
            ? { param: params.country, entityNames: parsed.country.value }
            : undefined
    const time =
        parsed.time.status === "valid"
            ? {
                  param: parsed.time.value,
                  bounds: getTimeDomainFromQueryString(parsed.time.value),
              }
            : undefined

    if (!country && !time) return { type: "full" }
    return { type: "urlFilters", country, time }
}

export function getTableForDownloadRequest(
    grapherState: GrapherState,
    request: DownloadTableRequest
): OwidTable {
    if (request.type === "full") return grapherState.tableForDownload
    if (request.type === "chartView")
        return grapherState.filteredTableForDownload

    let table = grapherState.tableForDownload
    if (request.country)
        table = table.filterByEntityNames(request.country.entityNames)
    const timeRange = table.timeRange
    if (request.time && timeRange) {
        // `earliest` and `latest` refer to the time range of the requested
        // entities, so `country=~ISL&time=latest` gives Iceland's most recent
        // year even if other countries have more recent data
        const [minTime, maxTime] = timeRange
        const [start, end] = request.time.bounds.map((bound) =>
            timeFromTimebounds(bound, minTime, maxTime)
        )
        // Not filterByTimeRange, which re-sorts the rows by time
        table = table.columnFilter(
            table.timeColumn.slug,
            (time) => (time as number) >= start && (time as number) <= end,
            `Keep only rows with time between ${start} and ${end}`
        )
    }
    return table
}

/**
 * The query params that shaped a download, as listed in its readme and
 * metadata. Only params that changed which rows were downloaded are included.
 */
export function getActiveDownloadFilters(
    searchParams: URLSearchParams,
    multiDimAvailableDimensions?: string[]
): Record<string, string> | undefined {
    const request = parseDownloadTableRequest(searchParams)
    // The chart's view depends on all of its params
    if (request.type === "chartView")
        return getGrapherFilters(searchParams, multiDimAvailableDimensions)

    if (!searchParams.size) return undefined
    // A multi-dim's dimension params pick the view whose data is downloaded
    const filters: Record<string, string> = _.pick(
        Object.fromEntries(searchParams),
        multiDimAvailableDimensions ?? []
    )
    if (request.type === "urlFilters") {
        if (request.country) filters.country = request.country.param
        if (request.time) filters.time = request.time.param
    }
    return filters
}
