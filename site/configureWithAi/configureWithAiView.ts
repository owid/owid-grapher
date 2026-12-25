import { runInAction } from "mobx"
import {
    EXTRA_SORT_INDEX,
    generateSelectedEntityNamesParam,
    GrapherState,
    type DataTableColumnFilter,
    type DataTableExtraColumn,
} from "@ourworldindata/grapher"
import {
    GrapherQueryParams,
    MultiDimDimensionChoices,
    SortOrder,
} from "@ourworldindata/types"

/** Mirrors ViewfinderView in functions/api/configure-with-ai/viewfinder.ts */
export interface ConfigureWithAiView {
    label: string
    note: string | null
    /** The view stands in for something the data doesn't have */
    closestMatch: boolean
    /** Written by code: how a ranked view's countries were picked, or how many shown have data */
    facts: string | null
    options?: MultiDimDimensionChoices
    tab: string
    entities: string[]
    time: string | null
    mapRegion: string | null
    tableSort: {
        column:
            | "value"
            | "change"
            | "relativeChange"
            | "entity"
            | "population"
            | "gdpPerCapita"
            | "gdp"
        order: "asc" | "desc"
    } | null
    /** The table's extra columns; set only on the table that checks a ranking */
    extraColumns?: DataTableExtraColumn[]
    /** "countries" only for the table that checks a ranking */
    tableFilter: "selection" | "countries" | null
    /** Filters on the table's columns; set only on the table that checks a ranking */
    columnFilters?: CheckTableFilter[]
    /** Written by code: how the view was picked, as labelled rows (source, countries, ranking) */
    steps?: { label: string; text: string }[]
    /** The table that shows how a ranking was done */
    checkTable?: CheckTable | null
    /** A table view's first rows, for its preview */
    tablePreview?: {
        year: number
        rows: { entity: string; value: number | null }[]
        total: number
    } | null
}

/** Mirrors CheckTableFilter in functions/api/configure-with-ai/viewfinder.ts */
export type CheckTableFilter =
    | { kind: "continent"; continent: string }
    | {
          kind: "threshold"
          column: "value" | "change" | "relativeChange"
          op: "gt" | "lt"
          value: number
      }
    | {
          /** On a metric the table can add after the data, e.g. population */
          kind: "extra"
          column: "population" | "gdpPerCapita" | "gdp"
          op: "gt" | "lt"
          value: number
      }

/** Mirrors CheckTable in functions/api/configure-with-ai/viewfinder.ts */
export interface CheckTable {
    time: string
    tableSort: {
        column:
            | "value"
            | "change"
            | "relativeChange"
            | "population"
            | "gdpPerCapita"
            | "gdp"
        order: "asc" | "desc"
    }
    /** The extra columns the table shows: the one sorted by and any filtered on */
    extraColumns?: DataTableExtraColumn[]
    tableFilter: "countries"
    columnFilters: CheckTableFilter[]
    /** The first this many rows are the countries the view shows */
    n: number
    /** The table's first rows, for a peek under the view: the sorted column's value */
    rows?: { entity: string; value: number }[]
    /** What the sorted column holds, e.g. "Change, 2000–2024" */
    column?: string
}

/** The view that checks a ranking: every country in the table, filtered and sorted as the ranking was */
export function checkTableView(
    view: ConfigureWithAiView
): ConfigureWithAiView | null {
    const check = view.checkTable
    if (!check) return null
    return {
        ...view,
        tab: "table",
        time: check.time,
        mapRegion: null,
        tableSort: check.tableSort,
        tableFilter: check.tableFilter,
        columnFilters: check.columnFilters,
        extraColumns: check.extraColumns,
        checkTable: null,
    }
}

const isTimeRange = (time: string | null): boolean =>
    !!time?.includes("..") && !/^(\S+)\.\.\1$/.test(time)

/** A view's column filters in the data table's terms */
export function viewToColumnFilters(
    view: ConfigureWithAiView
): DataTableColumnFilter[] {
    if (view.tab !== "table") return []
    const isRange = isTimeRange(view.time)
    return (view.columnFilters ?? []).map((filter) =>
        filter.kind === "continent" || filter.kind === "extra"
            ? filter
            : {
                  kind: "threshold" as const,
                  dimIndex: 0,
                  columnKey: (filter.column === "change"
                      ? "delta"
                      : filter.column === "relativeChange"
                        ? "deltaRatio"
                        : isRange
                          ? "end"
                          : "single") as NonNullable<DataTableColumnKey>,
                  op: filter.op,
                  value: filter.value,
              }
    )
}

export function viewToGrapherQueryParams(
    view: ConfigureWithAiView
): GrapherQueryParams {
    const params: GrapherQueryParams = { tab: view.tab }
    if (view.time) params.time = view.time
    if (view.mapRegion) params.region = view.mapRegion
    // Always set, so an MDim view switch doesn't keep the previous filter
    params.tableFilter = view.tableFilter ?? "all"
    if (view.entities.length)
        params.country = generateSelectedEntityNamesParam(view.entities)
    return params
}

type DataTableColumnKey = NonNullable<
    GrapherState["dataTableSort"]
>["columnKey"]

export function viewToDataTableSort(
    view: ConfigureWithAiView
): GrapherState["dataTableSort"] {
    if (view.tab !== "table" || !view.tableSort) return undefined
    const { column, order } = view.tableSort
    // Sorted by one of the extra columns, such as population
    if (
        column === "population" ||
        column === "gdpPerCapita" ||
        column === "gdp"
    )
        return {
            dimIndex: EXTRA_SORT_INDEX,
            columnKey: undefined,
            order: order === "asc" ? SortOrder.asc : SortOrder.desc,
            extraColumn: column,
        }
    const isRange = isTimeRange(view.time)
    const columnKey =
        column === "entity"
            ? undefined
            : column === "change"
              ? "delta"
              : column === "relativeChange"
                ? "deltaRatio"
                : isRange
                  ? "end"
                  : "single"
    return {
        dimIndex: column === "entity" ? -1 : 0,
        // The string enums PointColumnKey/RangeColumnKey aren't exported
        columnKey: columnKey as DataTableColumnKey,
        order: order === "asc" ? SortOrder.asc : SortOrder.desc,
    }
}

/**
 * The additional metrics a view's table shows: the default (region) plus
 * any metric it filters on, so every filter is on a column the reader sees
 */
export function viewToExtraColumns(
    view: ConfigureWithAiView
): DataTableExtraColumn[] | undefined {
    const filtered = (view.columnFilters ?? []).flatMap((filter) =>
        filter.kind === "extra" ? [filter.column] : []
    )
    const wanted = [
        ...(view.extraColumns ?? []).filter((c) => c !== "region"),
        ...filtered,
    ]
    if (view.tab !== "table" || !wanted.length) return undefined
    return ["region", ...new Set(wanted)]
}

/** Applies a view to a single-chart Grapher (MDim pages switch the view first) */
export function applyViewToGrapherState(
    grapherState: GrapherState,
    view: ConfigureWithAiView
): void {
    runInAction(() => {
        grapherState.clearQueryParams()
        grapherState.populateFromQueryParams(viewToGrapherQueryParams(view))
        grapherState.dataTableSort = viewToDataTableSort(view)
        grapherState.dataTableColumnFilters = viewToColumnFilters(view)
        grapherState.dataTableExtraColumns = viewToExtraColumns(view)
    })
}

/** Sets the table sort and filters an MDim view asks for, before the page switches to its combination */
export function applyTableSortToGrapherState(
    grapherState: GrapherState,
    view: ConfigureWithAiView
): void {
    runInAction(() => {
        grapherState.dataTableSort = viewToDataTableSort(view)
        grapherState.dataTableColumnFilters = viewToColumnFilters(view)
        grapherState.dataTableExtraColumns = viewToExtraColumns(view)
    })
}

export interface GrapherSnapshot {
    params: Partial<GrapherQueryParams>
    dataTableSort: GrapherState["dataTableSort"]
    dataTableColumnFilters: DataTableColumnFilter[]
    dataTableExtraColumns: GrapherState["dataTableExtraColumns"]
}

/** The parts of a Grapher's view that a reader or a view can change */
export function snapshotGrapherState(
    grapherState: GrapherState
): GrapherSnapshot {
    return {
        params: { ...grapherState.changedParams },
        dataTableSort: grapherState.dataTableSort,
        dataTableColumnFilters: grapherState.dataTableColumnFilters,
        dataTableExtraColumns: grapherState.dataTableExtraColumns,
    }
}

export function restoreGrapherState(
    grapherState: GrapherState,
    snapshot: GrapherSnapshot
): void {
    runInAction(() => {
        grapherState.clearQueryParams()
        grapherState.populateFromQueryParams(snapshot.params)
        grapherState.dataTableSort = snapshot.dataTableSort
        grapherState.dataTableColumnFilters = snapshot.dataTableColumnFilters
        grapherState.dataTableExtraColumns = snapshot.dataTableExtraColumns
    })
}

/** The table's sort in a view's terms, for the model to keep on follow-ups */
export function dataTableSortToViewSort(
    sort: GrapherState["dataTableSort"]
): ConfigureWithAiView["tableSort"] {
    if (!sort) return null
    const order = sort.order === SortOrder.asc ? "asc" : "desc"
    if (sort.dimIndex < 0 || !sort.columnKey) return { column: "entity", order }
    const column =
        sort.columnKey === "delta"
            ? "change"
            : sort.columnKey === "deltaRatio"
              ? "relativeChange"
              : "value"
    return { column, order }
}

/**
 * A thumbnail of the view from the chart thumbnail service, or null for a
 * table, which the service draws as a single-year chart instead
 */
export function viewThumbnailUrl(
    grapherBaseUrl: string,
    slug: string,
    view: ConfigureWithAiView,
    /**
     * "uncaptioned": the chart alone, without title and footer, for a large
     * preview; "full": the whole chart with its title and footer, as chart
     * links in articles preview it
     */
    imType: "thumbnail" | "uncaptioned" | "full" = "thumbnail",
    /** Pixel size to draw at; a smaller size makes the text relatively larger */
    size?: { width: number; height: number }
): string | null {
    if (view.tab === "table") return null
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(view.options ?? {}))
        params.set(key, value)
    for (const [key, value] of Object.entries(viewToGrapherQueryParams(view)))
        if (value !== undefined && key !== "tableFilter")
            params.set(key, String(value))
    if (imType !== "full") params.set("imType", imType)
    if (size) {
        params.set("imWidth", String(size.width))
        params.set("imHeight", String(size.height))
    }
    return `${grapherBaseUrl}/${slug}.png?${params.toString()}`
}
