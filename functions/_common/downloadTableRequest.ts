import * as _ from "lodash-es"
import {
    codeToEntityName,
    generateSelectedEntityNamesParam,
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
import { StatusError } from "itty-router"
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
          country?: CountryFilter
          /** The `time` param and the bounds it parses to */
          time?: { param: string; bounds: TimeBounds }
      }

interface CountryFilter {
    /** The `country` param as given, for error messages */
    raw: string
    /** The entities it names, read the way Grapher reads it */
    entityNames: EntityName[]
    /**
     * Without a `~`, Grapher reads the param in the legacy format, which
     * splits it on spaces (`+`), so `country=United%20States` names "United"
     * and "States". This is the whole value read as one name or code, used
     * instead when the chart has that entity.
     */
    wholeValue?: EntityName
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

    const rawCountry = searchParams.get("country") ?? ""
    const country =
        parsed.country.status === "valid" && parsed.country.value.length > 0
            ? {
                  raw: rawCountry,
                  entityNames: parsed.country.value,
                  wholeValue: rawCountry.includes("~")
                      ? undefined
                      : codeToEntityName(rawCountry.trim()),
              }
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
    if (request.country) {
        const entityNames = resolveCountryFilter(grapherState, request.country)
        const available = new Set(table.availableEntityNames)
        const unmatched = entityNames.filter((name) => !available.has(name))
        // A partial match is an error too: rows that silently lack one of the
        // requested countries read as "no data for that country"
        if (unmatched.length > 0)
            throw new StatusError(
                400,
                `country=${request.country.raw}: this chart has no data for ${unmatched
                    .map((name) => `"${name}"`)
                    .join(
                        ", "
                    )}. Pass entity names as they appear in the chart, or ISO codes, joined with "~", e.g. country=~USA~FRA.`
            )
        table = table.filterByEntityNames(entityNames)
    }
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

function resolveCountryFilter(
    grapherState: GrapherState,
    country: CountryFilter
): EntityName[] {
    const { wholeValue } = country
    if (
        wholeValue !== undefined &&
        grapherState.tableForDownload.availableEntityNames.includes(wholeValue)
    )
        return [wholeValue]
    return country.entityNames
}

/**
 * The query params that shaped a download, as listed in its readme and
 * metadata. Only params that changed which rows were downloaded are included.
 */
export function getActiveDownloadFilters(
    grapherState: GrapherState,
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
        if (request.country)
            filters.country = generateSelectedEntityNamesParam(
                resolveCountryFilter(grapherState, request.country)
            )
        if (request.time) filters.time = request.time.param
    }
    return filters
}
