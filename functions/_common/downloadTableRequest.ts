import * as _ from "lodash-es"
import {
    codeToEntityName,
    generateSelectedEntityNamesParam,
    GrapherState,
    legacyToCurrentGrapherQueryParams,
    parseGrapherQueryParams,
} from "@ourworldindata/grapher"
import { OwidTable } from "@ourworldindata/core-table"
import { EntityName, Time } from "@ourworldindata/types"
import {
    findClosestTime,
    getTimeDomainFromQueryString,
    timeFromTimebounds,
} from "@ourworldindata/utils"
import { StatusError } from "itty-router"
import { getGrapherFilters } from "./urlTools.js"

/**
 * Which rows a data download (CSV, ZIP, readme, metadata) describes, resolved
 * once per request against the chart's data.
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
export type DownloadRows =
    | { type: "full" }
    | { type: "chartView" }
    | {
          type: "urlFilters"
          entityNames?: EntityName[]
          time?: { start: Time; end: Time }
      }

export interface DownloadRequest {
    rows: DownloadRows
    /**
     * The query params that shaped the download, as listed in its readme and
     * metadata: only params that changed which rows were downloaded.
     */
    activeFilters?: Record<string, string>
}

const COUNTRY_HINT =
    'Pass entity names as they appear in the chart, or ISO codes, joined with "~", e.g. country=~USA~FRA.'
const TIME_HINT =
    "Use a year (time=2020), a range (time=2000..2020), a date (time=2020-01-31), latest or earliest, e.g. time=2000..latest."

/**
 * Throws a 400 for a `country` or `time` param that can't be applied in the
 * inferred (no `csvType`) case, since a header-only or unfiltered CSV would
 * read as an answer.
 */
export function resolveDownloadRequest(
    grapherState: GrapherState,
    searchParams: URLSearchParams,
    multiDimAvailableDimensions?: string[]
): DownloadRequest {
    const csvType = searchParams.get("csvType")
    const withFilters = (
        rows: DownloadRows,
        filters: Record<string, string> | undefined
    ): DownloadRequest => ({
        rows,
        activeFilters: _.isEmpty(filters) ? undefined : filters,
    })

    // The chart's view depends on all of its params
    if (csvType === "filtered")
        return withFilters(
            { type: "chartView" },
            getGrapherFilters(searchParams, multiDimAvailableDimensions)
        )

    // A multi-dim's dimension params pick the view whose data is downloaded
    const activeFilters: Record<string, string> = _.pick(
        Object.fromEntries(searchParams),
        multiDimAvailableDimensions ?? []
    )

    // Any other explicit value (`full` or an unknown one) keeps the full data
    if (csvType !== null) return withFilters({ type: "full" }, activeFilters)

    // Read country and time the way Grapher does, including legacy formats
    // (e.g. `year=` or `+`-delimited countries)
    const params = legacyToCurrentGrapherQueryParams(
        "?" + searchParams.toString()
    )
    const parsed = parseGrapherQueryParams(params)
    const countryEntityNames =
        parsed.country.status === "valid" && parsed.country.value.length > 0
            ? parsed.country.value
            : undefined
    if (parsed.time.status === "invalid")
        throw new StatusError(
            400,
            `time=${parsed.time.rawValue}: invalid time. ${TIME_HINT}`
        )
    const timeParam =
        parsed.time.status === "valid" ? parsed.time.value : undefined
    if (!countryEntityNames && timeParam === undefined)
        return withFilters({ type: "full" }, activeFilters)

    const table = grapherState.tableForDownload
    let entityNames: EntityName[] | undefined
    if (countryEntityNames) {
        const rawCountry = searchParams.get("country") ?? ""
        entityNames = resolveCountryParam(table, rawCountry, countryEntityNames)
        activeFilters.country = generateSelectedEntityNamesParam(entityNames)
    }

    let time: { start: Time; end: Time } | undefined
    if (timeParam !== undefined) {
        // Time is resolved against the requested entities' data
        const requestedTable = entityNames
            ? table.filterByEntityNames(entityNames)
            : table
        time = resolveTimeParam(requestedTable, timeParam)
        activeFilters.time = timeParam
    }

    return withFilters({ type: "urlFilters", entityNames, time }, activeFilters)
}

function resolveCountryParam(
    table: OwidTable,
    rawCountry: string,
    parsedEntityNames: EntityName[]
): EntityName[] {
    const available = table.availableEntityNameSet

    // A value without `~` is in Grapher's legacy format, where `+` separates
    // entities. Re-encoding the decoded params ("?" + searchParams.toString())
    // turns spaces into `+`, and clients like Python's requests send a
    // literal `+`, so `country=United%20States` would name "United" and
    // "States". Read the whole value as one name or code first.
    if (!rawCountry.includes("~")) {
        const wholeValue = codeToEntityName(rawCountry.trim())
        if (available.has(wholeValue)) return [wholeValue]
    }

    // A partial match is an error too: rows that silently lack one of the
    // requested countries read as "no data for that country"
    const unmatched = parsedEntityNames.filter((name) => !available.has(name))
    if (unmatched.length > 0)
        throw new StatusError(
            400,
            `country=${rawCountry}: this chart has no data for ${unmatched
                .map((name) => `"${name}"`)
                .join(", ")}. ${COUNTRY_HINT}`
        )
    return parsedEntityNames
}

/** Resolves a valid `time` param against the requested entities' data */
function resolveTimeParam(
    table: OwidTable,
    timeParam: string
): { start: Time; end: Time } | undefined {
    const timeRange = table.timeRange
    if (!timeRange) return undefined
    const [minTime, maxTime] = timeRange
    const [startBound, endBound] = getTimeDomainFromQueryString(timeParam)

    // `earliest` and `latest` refer to the requested entities' data, so
    // `country=~ISL&time=latest` gives Iceland's most recent year even if
    // other countries have more recent data
    const start = timeFromTimebounds(startBound, minTime, maxTime)
    const end = timeFromTimebounds(endBound, minTime, maxTime)

    // A single time snaps to the closest one with data, as Grapher does, so
    // `time=2015` works for data recorded every other year. Ranges are exact,
    // including a range whose ends are equal (`time=2015..2015`).
    if (!timeParam.includes("..")) {
        const closest = findClosestTime(table.timeColumn.uniqTimesAsc, start)
        if (closest !== undefined) return { start: closest, end: closest }
    }
    return { start, end }
}

export function getTableForDownload(
    grapherState: GrapherState,
    rows: DownloadRows
): OwidTable {
    if (rows.type === "full") return grapherState.tableForDownload
    if (rows.type === "chartView") return grapherState.filteredTableForDownload

    let table = grapherState.tableForDownload
    if (rows.entityNames) table = table.filterByEntityNames(rows.entityNames)
    if (rows.time) {
        const { start, end } = rows.time
        // Not filterByTimeRange, which re-sorts the rows by time
        table = table.columnFilter(
            table.timeColumn.slug,
            (time) => (time as number) >= start && (time as number) <= end,
            `Keep only rows with time between ${start} and ${end}`
        )
    }
    return table
}
