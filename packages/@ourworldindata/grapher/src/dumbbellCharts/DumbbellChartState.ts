import * as R from "remeda"
import { computed, makeObservable } from "mobx"
import {
    ColumnSlug,
    DumbbellConnectorStyle,
    DumbbellValueLabelMode,
    ScaleType,
    ChartErrorInfo,
    SortBy,
    SortConfig,
    DumbbellTrendColorMap,
} from "@ourworldindata/types"
import { OwidTable, OwidColumn, CoreColumn } from "@ourworldindata/core-table"
import { domainExtent } from "@ourworldindata/utils"
import { ChartState } from "../chart/ChartInterface"
import { makeToleranceNotice } from "../chart/ToleranceNotice"
import {
    DEFAULT_DUMBBELL_TREND_COLOR_MAP,
    DUMBBELL_SORT_KEYS,
    DumbbellChartManager,
    DumbbellHead,
    DumbbellMode,
    DumbbellSeries,
    DumbbellSortKey,
    END_COLUMN_COLOR,
    NO_CHANGE_COLOR,
    START_COLUMN_COLOR,
} from "./DumbbellChartConstants"
import { DUMBBELL_CHART_CONFIG_DEFAULTS } from "./DumbbellChartConfig"
import { SelectionArray } from "../selection/SelectionArray"
import { FocusArray } from "../focus/FocusArray"
import {
    autoDetectYColumnSlugs,
    getDefaultFailMessage,
    getShortNameForEntity,
    isToleranceDistanceValid,
    makeSelectionArray,
    sortByConfig,
    SortKeyFn,
    sortByColumnValue,
} from "../chart/ChartUtils"
import { getVisibleLabels } from "../chart/VisibleChartLabels"
import { selectEntityAnnotation } from "../annotations/EntityAnnotations"

export class DumbbellChartState implements ChartState {
    manager: DumbbellChartManager

    constructor({ manager }: { manager: DumbbellChartManager }) {
        this.manager = manager
        makeObservable(this)
    }

    @computed get inputTable(): OwidTable {
        return this.manager.table
    }

    @computed get transformedTable(): OwidTable {
        return (
            this.manager.transformedTable ??
            this.transformTable(this.inputTable)
        )
    }

    transformTable(table: OwidTable): OwidTable {
        table = table.filterByEntityNames(
            this.selectionArray.selectedEntityNames
        )

        table = table.replaceNonNumericCellsWithErrorValues(this.yColumnSlugs)

        table = table.interpolateColumnsWithTolerance(
            this.yColumnSlugs.map((columnSlug) => ({ columnSlug }))
        )

        return table
    }

    @computed get selectionArray(): SelectionArray {
        return makeSelectionArray(this.manager.selection)
    }

    @computed get focusArray(): FocusArray {
        return this.manager.focusArray ?? new FocusArray()
    }

    @computed get yColumnSlugs(): ColumnSlug[] {
        return autoDetectYColumnSlugs(this.manager)
    }

    @computed get yColumns(): OwidColumn[] {
        return this.yColumnSlugs.map((slug) => this.transformedTable.get(slug))
    }

    @computed get yColumn(): OwidColumn {
        return this.yColumns[0]
    }

    @computed get formatColumn(): CoreColumn {
        return this.yColumns[0]
    }

    @computed get startTime(): number {
        return this.transformedTable.minTime ?? 0
    }

    @computed get endTime(): number {
        return this.transformedTable.maxTime ?? 0
    }

    /**
     * Determines how dumbbell series are constructed:
     * - TimeRange: compares one column's values across two time points
     * - TwoColumn: compares two different columns' values at a single time point
     */
    @computed get mode(): DumbbellMode {
        return this.yColumnSlugs.length > 1
            ? DumbbellMode.TwoColumn
            : DumbbellMode.TimeRange
    }

    @computed get columnColors(): { start: string; end: string } {
        const [startColumn, endColumn] = this.yColumns
        return {
            start: startColumn?.def.color ?? START_COLUMN_COLOR,
            end: endColumn?.def.color ?? END_COLUMN_COLOR,
        }
    }

    /** Colors for the time-range encoding, by direction of change */
    @computed get directionColors(): Required<DumbbellTrendColorMap> {
        const trendColorMap = this.manager.dumbbell?.trendColorMap
        return {
            increase:
                trendColorMap?.increase ??
                DEFAULT_DUMBBELL_TREND_COLOR_MAP.increase,
            decrease:
                trendColorMap?.decrease ??
                DEFAULT_DUMBBELL_TREND_COLOR_MAP.decrease,
        }
    }

    @computed get connectorStyle(): DumbbellConnectorStyle {
        return (
            this.manager.dumbbell?.connectorStyle ??
            DUMBBELL_CHART_CONFIG_DEFAULTS.connectorStyle
        )
    }

    @computed get valueLabelMode(): DumbbellValueLabelMode {
        if (!getVisibleLabels(this.manager.labelMode).values)
            return DumbbellValueLabelMode.None
        return (
            this.manager.dumbbell?.valueLabelMode ??
            DUMBBELL_CHART_CONFIG_DEFAULTS.valueLabelMode
        )
    }

    @computed private get sortConfig(): SortConfig {
        return this.manager.sortConfig ?? {}
    }

    @computed private get sortColumn(): CoreColumn | undefined {
        const sortColumnSlug = this.sortConfig.sortColumnSlug
        if (!sortColumnSlug) return undefined

        const sortColumn = this.transformedTable.get(sortColumnSlug)
        if (sortColumn && !sortColumn.isMissing) return sortColumn

        return undefined
    }

    /** Constructs series by comparing the same column's values across two time points */
    private constructSeriesForTimeRange(): DumbbellSeries[] {
        const {
            yColumn,
            startTime,
            endTime,
            focusArray,
            directionColors: colors,
        } = this
        const annotations = yColumn.annotations

        return this.selectionArray.selectedEntityNames
            .map((entityName): DumbbellSeries | undefined => {
                const rowsByTime =
                    yColumn.owidRowByEntityNameAndTime.get(entityName)

                const startRow = rowsByTime?.get(startTime)
                const endRow = rowsByTime?.get(endTime)

                // We can't plot a dumbbell if either the start or end value is missing or non-numeric
                if (
                    typeof startRow?.value !== "number" ||
                    typeof endRow?.value !== "number"
                )
                    return undefined

                if (
                    !isToleranceDistanceValid({
                        start: startRow,
                        end: endRow,
                        tolerance: yColumn.tolerance,
                    })
                )
                    return undefined

                // The color of the dumbbell is determined by whether
                // the value has increased or decreased over time
                const color =
                    startRow.value === endRow.value
                        ? NO_CHANGE_COLOR
                        : startRow.value < endRow.value
                          ? colors.increase
                          : colors.decrease

                const start = {
                    value: startRow.value,
                    time: startRow.originalTime,
                    color,
                } satisfies DumbbellHead
                const end = {
                    value: endRow.value,
                    time: endRow.originalTime,
                    color,
                } satisfies DumbbellHead

                const shortEntityName = getShortNameForEntity(entityName)
                const displayName = shortEntityName ?? entityName

                const annotation = selectEntityAnnotation(
                    annotations,
                    entityName
                )?.text

                return {
                    seriesName: entityName,
                    entityName,
                    displayName,
                    shortEntityName,
                    annotation,
                    color,
                    start,
                    end,
                    focus: focusArray.state(entityName),
                }
            })
            .filter((series) => series !== undefined)
    }

    /** Constructs series by comparing two different columns' values at a single time point */
    private constructSeriesForTwoColumns(): DumbbellSeries[] {
        const { endTime, focusArray, columnColors } = this
        const [startColumn, endColumn] = this.yColumns

        if (!startColumn || !endColumn) return []

        const annotations = startColumn.annotations

        return this.selectionArray.selectedEntityNames
            .map((entityName): DumbbellSeries | undefined => {
                const startRow = startColumn.owidRowByEntityNameAndTime
                    .get(entityName)
                    ?.get(endTime)
                const endRow = endColumn.owidRowByEntityNameAndTime
                    .get(entityName)
                    ?.get(endTime)

                // We can't plot a dumbbell if either the start or end value is missing or non-numeric
                if (
                    typeof startRow?.value !== "number" ||
                    typeof endRow?.value !== "number"
                )
                    return undefined

                const start = {
                    value: startRow.value,
                    time: startRow.originalTime,
                    color: columnColors.start,
                } satisfies DumbbellHead
                const end = {
                    value: endRow.value,
                    time: endRow.originalTime,
                    color: columnColors.end,
                } satisfies DumbbellHead

                const shortEntityName = getShortNameForEntity(entityName)
                const displayName = shortEntityName ?? entityName

                const annotation = selectEntityAnnotation(
                    annotations,
                    entityName
                )?.text

                return {
                    seriesName: entityName,
                    entityName,
                    displayName,
                    shortEntityName,
                    annotation,
                    color: columnColors.start,
                    start,
                    end,
                    focus: focusArray.state(entityName),
                }
            })
            .filter((series) => series !== undefined)
    }

    @computed private get unsortedSeries(): DumbbellSeries[] {
        return this.mode === DumbbellMode.TimeRange
            ? this.constructSeriesForTimeRange()
            : this.constructSeriesForTwoColumns()
    }

    @computed get series(): DumbbellSeries[] {
        const keyFns: Record<DumbbellSortKey, SortKeyFn<DumbbellSeries>> = {
            [SortBy.custom]: (series): number =>
                this.selectionArray.selectedEntityNames.indexOf(
                    series.entityName
                ),
            [SortBy.entityName]: (series): string => series.entityName,
            [SortBy.total]: (series): number =>
                series.start.value + series.end.value,
            [SortBy.change]: (series): number =>
                series.end.value - series.start.value,
            [SortBy.startValue]: (series): number => series.start.value,
            [SortBy.endValue]: (series): number => series.end.value,
            [SortBy.column]: sortByColumnValue(
                this.sortColumn,
                (series) => series.entityName
            ),
        }
        return sortByConfig(this.unsortedSeries, this.sortConfig, keyFns)
    }

    @computed get availableSortKeys(): DumbbellSortKey[] {
        const excluded: DumbbellSortKey[] =
            this.mode === DumbbellMode.TwoColumn
                ? [SortBy.startValue, SortBy.endValue]
                : [SortBy.column]
        return R.difference([...DUMBBELL_SORT_KEYS], excluded)
    }

    @computed get allValues(): number[] {
        return this.series.flatMap((series) => [
            series.start.value,
            series.end.value,
        ])
    }

    @computed get toleranceNotice(): string | undefined {
        return makeToleranceNotice({
            inputTable: this.inputTable,
            transformedTable: this.transformedTable,
            columns: this.yColumns,
        })
    }

    @computed get yDomainDefault(): [number, number] {
        const defaultDomain: [number, number] = [Infinity, -Infinity]
        return domainExtent(this.allValues, ScaleType.linear) ?? defaultDomain
    }

    @computed get errorInfo(): ChartErrorInfo {
        const message = getDefaultFailMessage(this.manager)
        if (message) return { reason: message }

        const { entityTypePlural = "entities" } = this.manager
        if (this.series.length === 0)
            return { reason: `No data for the selected ${entityTypePlural}` }

        return { reason: "" }
    }
}
