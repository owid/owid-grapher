import * as _ from "lodash-es"
import {
    codeToEntityName,
    generateSelectedEntityNamesParam,
    GrapherState,
    legacyToCurrentGrapherQueryParams,
    parseGrapherQueryParams,
} from "@ourworldindata/grapher"
import { isNotErrorValue, OwidTable } from "@ourworldindata/core-table"
import { EntityName, Time, TimeBound } from "@ourworldindata/types"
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
 *   naturally ask for a subset. An infinite time bound stands for `earliest`
 *   or `latest`, which apply per entity: `time=latest` gives each entity's
 *   most recent row with a value for one of the chart's y indicators.
 */
export type DownloadRows =
    | { type: "full" }
    | { type: "chartView" }
    | {
          type: "urlFilters"
          entityNames?: EntityName[]
          time?: { start: TimeBound; end: TimeBound }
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

    let time: { start: TimeBound; end: TimeBound } | undefined
    if (timeParam !== undefined) {
        // A single time snaps among the requested entities' times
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

/**
 * Resolves a valid `time` param against the requested entities' data.
 * `earliest` and `latest` stay infinite bounds, resolved per entity when the
 * rows are filtered.
 */
function resolveTimeParam(
    table: OwidTable,
    timeParam: string
): { start: TimeBound; end: TimeBound } | undefined {
    if (!table.timeRange) return undefined
    const [start, end] = getTimeDomainFromQueryString(timeParam)

    // A single year snaps to the closest one with data, as Grapher does, so
    // `time=2015` works for data recorded every other year. Ranges are exact,
    // including a range whose ends are equal (`time=2015..2015`).
    if (!timeParam.includes("..") && Number.isFinite(start)) {
        const closest = findClosestTime(table.timeColumn.uniqTimesAsc, start)
        if (closest !== undefined) return { start: closest, end: closest }
    }
    return { start, end }
}

/**
 * Each entity's earliest and latest time with a value in one of the given
 * columns, collected in one pass. The download also has rows that only hold
 * other indicators, e.g. a population column going back to 10,000 BCE, and
 * those shouldn't count as the entity's latest data.
 */
function timeRangeByEntity(
    table: OwidTable,
    valueSlugs: string[]
): Map<EntityName, [Time, Time]> {
    const entityNames = table.entityNameColumn.valuesIncludingErrorValues
    const times = table.timeColumn.valuesIncludingErrorValues
    const valueColumns = valueSlugs
        .filter((slug) => table.has(slug))
        .map((slug) => table.get(slug).valuesIncludingErrorValues)
    const ranges = new Map<EntityName, [Time, Time]>()
    for (let i = 0; i < times.length; i++) {
        if (
            valueColumns.length > 0 &&
            !valueColumns.some((values) => isNotErrorValue(values[i]))
        )
            continue
        const entityName = entityNames[i] as EntityName
        const time = times[i] as Time
        const range = ranges.get(entityName)
        if (!range) ranges.set(entityName, [time, time])
        else {
            if (time < range[0]) range[0] = time
            if (time > range[1]) range[1] = time
        }
    }
    return ranges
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
        // `earliest` and `latest` are each entity's own, so
        // `country=~USA~IND&time=latest` gives both countries' most recent
        // data even if it ends in different years
        const rangeByEntity =
            Number.isFinite(start) && Number.isFinite(end)
                ? undefined
                : timeRangeByEntity(table, grapherState.yColumnSlugs)
        const entityNames = table.entityNameColumn.valuesIncludingErrorValues
        // Not filterByTimeRange, which re-sorts the rows by time
        table = table.columnFilter(
            table.timeColumn.slug,
            (value, index) => {
                const time = value as Time
                if (!rangeByEntity) return time >= start && time <= end
                // An entity without values for the y indicators has no
                // earliest or latest time
                const range = rangeByEntity.get(
                    entityNames[index] as EntityName
                )
                if (!range) return false
                const [minTime, maxTime] = range
                return (
                    time >= timeFromTimebounds(start, minTime, maxTime) &&
                    time <= timeFromTimebounds(end, minTime, maxTime)
                )
            },
            `Keep only rows with time between ${start} and ${end}`
        )
    }
    return table
}
