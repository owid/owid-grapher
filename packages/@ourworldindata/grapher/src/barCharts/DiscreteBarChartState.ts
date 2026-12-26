import * as _ from "lodash-es"
import { computed, makeObservable } from "mobx"
import { match } from "ts-pattern"
import { ChartState } from "../chart/ChartInterface"
import {
    DISCRETE_BAR_SORT_KEYS,
    DiscreteBarChartManager,
    DiscreteBarItem,
    DiscreteBarSeries,
    DiscreteBarSortKey,
    YColumnMode,
} from "./DiscreteBarChartConstants"
import {
    CoreColumn,
    isNotErrorValue,
    OwidTable,
} from "@ourworldindata/core-table"
import { ColorScale, ColorScaleManager } from "../color/ColorScale"
import { SelectionArray } from "../selection/SelectionArray"
import {
    sortByConfig,
    SortKey,
    keepInputOrder,
    autoDetectSeriesStrategy,
    autoDetectYColumnSlugs,
    combineHistoricalAndProjectionColumns,
    getDefaultFailMessage,
    getShortNameForEntity,
    makeSelectionArray,
} from "../chart/ChartUtils"
import { selectEntityAnnotation } from "../annotations/EntityAnnotations"
import {
    ChartErrorInfo,
    ColorScaleConfigInterface,
    ColorSchemeName,
    FacetStrategy,
    IndicatorAnnotation,
    ProjectionColumnInfo,
    SeriesStrategy,
    SortBy,
    SortConfig,
    ToleranceRowMode,
    ColumnToleranceConfig,
} from "@ourworldindata/types"
import { OWID_ERROR_COLOR, OWID_NO_DATA_GRAY } from "../color/ColorConstants"
import { ColorScheme } from "../color/ColorScheme"
import { ColorSchemes } from "../color/ColorSchemes"
import { ColorScaleConfig } from "../color/ColorScaleConfig"
import { FocusArray } from "../focus/FocusArray"

export class DiscreteBarChartState implements ChartState, ColorScaleManager {
    manager: DiscreteBarChartManager

    colorScale: ColorScale
    defaultBaseColorScheme = ColorSchemeName.SingleColorDenim
    defaultNoDataColor = OWID_NO_DATA_GRAY

    constructor({ manager }: { manager: DiscreteBarChartManager }) {
        this.manager = manager
        this.colorScale = manager.colorScaleOverride ?? new ColorScale(this)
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
        if (!this.yColumnSlugs.length) return table

        table = table.filterByEntityNames(
            this.selectionArray.selectedEntityNames
        )

        // Combine historical and projected columns if needed
        table = match(this.yColumnMode)
            .with({ type: "independent" }, () =>
                this.transformTableForIndependentColumns(table)
            )
            .with({ type: "combined" }, ({ info }) =>
                this.transformTableForCombinedColumn(table, info)
            )
            .exhaustive()

        return table
    }

    private transformTableForIndependentColumns(table: OwidTable): OwidTable {
        // TODO: remove this filter once we don't have mixed type columns in datasets
        table = table.replaceNonNumericCellsWithErrorValues(this.yColumnSlugs)

        table = table.dropRowsWithErrorValuesForAllColumns(this.yColumnSlugs)

        const toleranceConfigs: ColumnToleranceConfig[] = this.yColumnSlugs.map(
            (columnSlug) => ({ columnSlug })
        )

        if (this.colorColumnSlug) {
            table = table.replaceNonNumericCellsWithErrorValues([
                this.colorColumnSlug,
            ])
            toleranceConfigs.push({
                columnSlug: this.colorColumnSlug,
                rowMode: ToleranceRowMode.ExistingRowsOnly,
            })
        }

        table = table.interpolateColumnsWithTolerance(toleranceConfigs)

        return table
    }

    private transformTableForCombinedColumn(
        table: OwidTable,
        info: ProjectionColumnInfo
    ): OwidTable {
        const { historicalSlug, projectedSlug, combinedSlug } = info

        // TODO: remove this filter once we don't have mixed type columns in datasets
        table = table.replaceNonNumericCellsWithErrorValues([
            historicalSlug,
            projectedSlug,
        ])

        // Interpolate both columns separately in a single pass
        table = table.interpolateColumnsWithTolerance([
            { columnSlug: projectedSlug },
            { columnSlug: historicalSlug },
        ])

        table = combineHistoricalAndProjectionColumns(table, info, {
            shouldAddIsProjectionColumn: true,
        })

        // Drop rows with error values for the combined column
        table = table.dropRowsWithErrorValuesForColumn(combinedSlug)

        if (this.colorColumnSlug) {
            table = table
                // TODO: remove this filter once we don't have mixed type columns in datasets
                // Currently we set skipParsing=true on these columns to be backwards-compatible
                .replaceNonNumericCellsWithErrorValues([this.colorColumnSlug])
                .interpolateColumnWithTolerance(this.colorColumnSlug, {
                    rowMode: ToleranceRowMode.ExistingRowsOnly,
                })
        }

        return table
    }

    @computed get selectionArray(): SelectionArray {
        return makeSelectionArray(this.manager.selection)
    }

    @computed get focusArray(): FocusArray {
        return this.manager.focusArray ?? new FocusArray()
    }

    /**
     * Determines how Y columns should be processed for this chart.
     *
     * Returns "combined" mode when there is exactly one historical column and
     * one projection column that form a valid pair. In this mode, they are merged
     * into a single series.
     *
     * Falls back to "independent" mode otherwise, where each Y column is treated as
     * an independent series.
     */
    @computed get yColumnMode(): YColumnMode {
        const { projectionColumnInfoBySlug } = this.manager

        const ySlugs = autoDetectYColumnSlugs(this.manager)

        if (!projectionColumnInfoBySlug)
            return { type: "independent", slugs: ySlugs }

        const projectionSlugs = ySlugs.filter(
            (slug) => this.inputTable.get(slug).isProjection
        )

        // We only support combining projected and historical data
        // if there is exactly one column pair to combine
        if (ySlugs.length !== 2 || projectionSlugs.length !== 1)
            return { type: "independent", slugs: ySlugs }

        // Get info for the projection column
        const projectionSlug = projectionSlugs[0]
        const info = projectionColumnInfoBySlug.get(projectionSlug)
        if (!info) return { type: "independent", slugs: ySlugs }

        // Verify the other slug is the matching historical column
        const otherSlug = ySlugs.find((slug) => slug !== projectionSlug)
        if (otherSlug !== info.historicalSlug)
            return { type: "independent", slugs: ySlugs }

        return { type: "combined", slugs: [info.combinedSlug], info }
    }

    @computed get yColumnSlugs(): string[] {
        return this.yColumnMode.slugs
    }

    @computed get colorColumnSlug(): string | undefined {
        return this.manager.colorColumnSlug
    }

    @computed get colorColumn(): CoreColumn {
        return this.transformedTable.get(this.colorColumnSlug)
    }

    @computed get yColumns(): CoreColumn[] {
        return this.transformedTable.getColumns(this.yColumnSlugs)
    }

    @computed get formatColumn(): CoreColumn {
        return this.yColumns[0]
    }

    @computed private get annotations(): IndicatorAnnotation[] {
        const yColumnSlug =
            this.yColumnMode.type === "combined"
                ? this.yColumnMode.info.historicalSlug
                : this.yColumnSlugs[0]
        if (!yColumnSlug) return []
        return this.inputTable.get(yColumnSlug).annotations
    }

    @computed get hasProjectedData(): boolean {
        return this.series.some((series) => series.isProjection)
    }

    /**
     * The column that indicates whether each row is a projection.
     * Only set when in combined mode.
     */
    @computed private get isProjectionColumn(): CoreColumn | undefined {
        if (this.yColumnMode.type !== "combined") return undefined
        return this.transformedTable.get(
            this.yColumnMode.info.slugForIsProjectionColumn
        )
    }

    @computed private get colorScheme(): ColorScheme {
        const defaultColorScheme = this.defaultBaseColorScheme
        const colorScheme = this.manager.baseColorScheme ?? defaultColorScheme

        // Don't reuse the line chart's color scheme (typically owid-distinct)
        // and use the default color scheme instead (single color)
        return this.manager.hasLineChart || this.manager.hasSlopeChart
            ? ColorSchemes.get(defaultColorScheme)
            : ColorSchemes.get(colorScheme)
    }

    @computed get colorScaleColumn(): CoreColumn {
        return (
            // For faceted charts, we have to get the values of inputTable before it's filtered by
            // the faceting logic.
            this.manager.colorScaleColumnOverride ?? // We need to use inputTable in order to get consistent coloring for a variable across
            // charts, e.g. each continent being assigned to the same color.
            // inputTable is unfiltered, so it contains every value that exists in the variable.
            this.inputTable.get(this.colorColumnSlug)
        )
    }

    @computed get colorScaleConfig(): ColorScaleConfigInterface | undefined {
        return (
            ColorScaleConfig.fromDSL(this.colorColumn.def) ??
            this.manager.colorScale
        )
    }

    @computed get hasColorScale(): boolean {
        return !this.colorColumn.isMissing
    }

    @computed get hasNoDataBin(): boolean {
        if (!this.hasColorScale) return false
        return this.colorColumn.valuesIncludingErrorValues.some(
            (value) => !isNotErrorValue(value)
        )
    }

    @computed get seriesStrategy(): SeriesStrategy {
        const autoStrategy = autoDetectSeriesStrategy(this.manager, true)
        // TODO this is an inconsistency between LineChart and DiscreteBar.
        // We should probably make it consistent at some point.
        if (
            autoStrategy === SeriesStrategy.column &&
            this.selectionArray.numSelectedEntities > 1
        ) {
            return SeriesStrategy.entity
        }
        if (
            autoStrategy === SeriesStrategy.entity &&
            this.selectionArray.numSelectedEntities === 1 &&
            this.yColumns.length > 1
        ) {
            return SeriesStrategy.column
        }
        return autoStrategy
    }

    private constructSeries(
        col: CoreColumn,
        indexes: ArrayLike<number>
    ): DiscreteBarItem[] {
        const {
            transformedTable,
            colorColumn,
            hasColorScale,
            isProjectionColumn,
        } = this
        const values = col.valuesIncludingErrorValues
        const originalTimes = col.originalTimeColumn.valuesIncludingErrorValues
        const entityNames =
            transformedTable.entityNameColumn.valuesIncludingErrorValues
        const colorValues = colorColumn.valuesIncludingErrorValues
        const isProjectionValues =
            isProjectionColumn?.valuesIncludingErrorValues
        return Array.from(indexes, (index): DiscreteBarItem => {
            const isColumnStrategy =
                this.seriesStrategy === SeriesStrategy.column
            const seriesName = isColumnStrategy
                ? col.displayName
                : (entityNames[index] as string)
            const colorValue = isNotErrorValue(colorValues[index])
                ? colorValues[index]
                : undefined
            const color = hasColorScale
                ? this.colorScale.getColor(colorValue)
                : isColumnStrategy
                  ? col.def.color
                  : transformedTable.getColorForEntityName(
                        entityNames[index] as string
                    )
            const isProjection = isProjectionValues
                ? (isProjectionValues[index] as boolean)
                : col.isProjection
            return {
                yColumn: col,
                seriesName,
                value: values[index] as number,
                time: originalTimes[index] as number,
                colorValue,
                color,
                isProjection,
            }
        })
    }

    @computed get columnsAsSeries(): DiscreteBarItem[] {
        return this.yColumns.flatMap((col) =>
            this.constructSeries(col, col.validRowIndices.slice(0, 1))
        )
    }

    @computed get entitiesAsSeries(): DiscreteBarItem[] {
        const col = this.yColumns[0]
        return this.constructSeries(col, col.validRowIndices)
    }

    @computed get sortConfig(): SortConfig {
        return this.manager.sortConfig ?? {}
    }

    @computed get sortedRawSeries(): DiscreteBarItem[] {
        const raw =
            this.seriesStrategy === SeriesStrategy.entity
                ? this.entitiesAsSeries
                : this.columnsAsSeries

        const keyFns: Record<
            DiscreteBarSortKey | SortBy.column,
            SortKey<DiscreteBarItem>
        > = {
            [SortBy.custom]:
                this.seriesStrategy === SeriesStrategy.entity
                    ? (item): number =>
                          this.selectionArray.selectedEntityNames.indexOf(
                              item.seriesName
                          )
                    : keepInputOrder,
            [SortBy.entityName]: (item): string => item.seriesName,
            [SortBy.total]: (item): number => item.value,
            // We only have one yColumn, so 'column' is the same as 'total'
            // (keep for backwards compatibility)
            [SortBy.column]: (item): number => item.value,
        }

        return sortByConfig(raw, this.sortConfig, keyFns)
    }

    @computed get availableSortKeys(): DiscreteBarSortKey[] {
        return [...DISCRETE_BAR_SORT_KEYS]
    }

    @computed private get valuesToColorsMap(): Map<number, string> {
        const { manager, colorScheme, sortedRawSeries } = this

        return colorScheme.getUniqValueColorMap(
            _.uniq(sortedRawSeries.map((series) => series.value)),
            !manager.invertColorScheme // negate here to be consistent with how things worked before
        )
    }

    @computed get series(): DiscreteBarSeries[] {
        const series = this.sortedRawSeries.map((rawSeries) => {
            const {
                value,
                time,
                colorValue,
                seriesName,
                color,
                yColumn,
                isProjection,
            } = rawSeries
            const series: DiscreteBarSeries = {
                yColumn,
                value,
                time,
                colorValue,
                seriesName,
                entityName: seriesName,
                shortEntityName: getShortNameForEntity(seriesName),
                annotation:
                    this.seriesStrategy === SeriesStrategy.entity
                        ? selectEntityAnnotation(this.annotations, seriesName)
                              ?.text
                        : undefined,
                // the error color should never be used but I prefer it here instead of throwing an exception if something goes wrong
                color:
                    color ??
                    this.valuesToColorsMap.get(value) ??
                    OWID_ERROR_COLOR,
                focus: this.focusArray.state(seriesName),
                isProjection,
            }
            return series
        })

        return series
    }

    @computed get availableFacetStrategies(): FacetStrategy[] {
        const yColumns = this.inputTable.getColumns(this.yColumnSlugs)

        // if we have multi-dimension, multi-entity data (which is necessarily single-year),
        // then *only* faceting makes sense. otherwise, faceting is not useful.
        if (
            yColumns.length > 1 &&
            this.selectionArray.numSelectedEntities > 1
        ) {
            // if we have more than one unit, then faceting by entity is not allowed
            // as comparing multiple units in a single chart isn't meaningful
            const uniqueUnits = new Set(
                yColumns.map((column) => column.shortUnit)
            )
            if (uniqueUnits.size > 1) {
                return [FacetStrategy.metric]
            }

            return [FacetStrategy.entity, FacetStrategy.metric]
        }

        return [FacetStrategy.none]
    }

    @computed get errorInfo(): ChartErrorInfo {
        const column = this.yColumns[0]
        if (!column) return { reason: "No column to chart" }

        const message = getDefaultFailMessage(this.manager)
        if (message) return { reason: message }

        const { entityTypePlural = "entities" } = this.manager
        // TODO is it better to use .series for this check?
        return this.yColumns.every((col) => col.isEmpty)
            ? {
                  reason: `No data for the selected ${entityTypePlural}`,
              }
            : { reason: "" }
    }
}
