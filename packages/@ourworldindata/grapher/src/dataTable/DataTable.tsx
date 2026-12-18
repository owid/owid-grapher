import * as _ from "lodash-es"
import * as React from "react"
import { createPortal } from "react-dom"
import { computed, action } from "mobx"
import { observer } from "mobx-react"
import classnames from "clsx"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
    faArrowDownLong,
    faArrowUpLong,
    faFilter,
    faInfoCircle,
    faXmark,
} from "@fortawesome/free-solid-svg-icons"

import {
    SortOrder,
    Time,
    EntityName,
    OwidTableSlugs,
    OwidVariableRoundingMode,
} from "@ourworldindata/types"
import {
    OwidTable,
    CoreColumn,
    ColumnTypeMap,
} from "@ourworldindata/core-table"
import {
    es6mapValues,
    exposeInstanceOnWindow,
    DataValue,
    Bounds,
    TickFormattingOptions,
    Tippy,
    excludeUndefined,
    FuzzySearch,
    getUserNavigatorLanguagesNonEnglish,
    getRegionAlternativeNames,
    getContinents,
    getCountryNamesForRegion,
} from "@ourworldindata/utils"
import {
    DEFAULT_GRAPHER_BOUNDS,
    DEFAULT_GRAPHER_ENTITY_TYPE,
    SVG_FONT_FAMILY,
    SVG_STYLE_PROPS,
} from "../core/GrapherConstants"
import * as R from "remeda"
import { isEntityRegionGroupKey } from "../core/RegionGroups"
import { NoDataMessage } from "../noDataMessage/NoDataMessage"
import {
    DataTableColumnKey,
    DisplayDataTableDimension,
    DataTableRow,
    DataTableDimension,
    DataTableColumnDefinition,
    DataTableValuesForEntity,
    RangeValuesForEntity,
    RangeColumnKey,
    PointValuesForEntity,
    PointColumnKey,
    TargetTimeMode,
    MinimalOwidRow,
    DataTableConfig,
    DataTableSortState,
    DimensionSortIndex,
    DataTableManager,
    CommonDataTableFilter,
    COMMON_DATA_TABLE_FILTERS,
    DataTableFilter,
    SparklineKey,
    ENTITY_SORT_INDEX,
    ENTITY_DATA_TABLE_SORT,
    DataTableColumnFilter,
} from "./DataTableConstants"
import { Sparkline } from "../sparkline/Sparkline"

const columnNameByType: Record<DataTableColumnKey, string> = {
    single: "Value",
    start: "Start",
    end: "End",
    delta: "Absolute Change",
    deltaRatio: "Relative Change",
    sparkline: "Trend",
}

const inverseSortOrder = (order: SortOrder): SortOrder =>
    order === SortOrder.asc ? SortOrder.desc : SortOrder.asc

interface DataTableProps {
    manager: DataTableManager
    bounds?: Bounds
}

@observer
export class DataTable extends React.Component<DataTableProps> {
    @computed get manager(): DataTableManager {
        return this.props.manager
    }

    @computed private get tableConfig(): DataTableConfig {
        return this.manager.dataTableConfig
    }

    @computed private get timelineMinTime(): Time | undefined {
        return this.manager.closestTimelineMinTime
    }

    @computed private get timelineMaxTime(): Time | undefined {
        return this.manager.closestTimelineMaxTime
    }

    @computed get table(): OwidTable {
        let table = this.manager.tableForDisplay

        // make sure the given table doesn't contain any rows outside of the time range
        table = table.filterByTimeRange(
            this.manager.closestTimelineMinTime ?? -Infinity,
            this.manager.closestTimelineMaxTime ?? Infinity
        )
        if (!table.timeColumn.isMissing) {
            table = table.sortBy([table.entityNameSlug, table.timeColumn.slug])
        }

        return table
    }

    @computed private get defaultSortState(): DataTableSortState {
        const firstDimension = this.dataTableDimensionsWithValues[0]
        const columnKeys = firstDimension?.columnDefinitions.map(
            (colDef) => colDef.key
        )
        const columnKey = columnKeys?.includes(RangeColumnKey.end)
            ? RangeColumnKey.end
            : columnKeys?.includes(PointColumnKey.single)
              ? PointColumnKey.single
              : undefined

        if (firstDimension?.coreTableColumn.hasNumberFormatting && columnKey)
            return { dimIndex: 0, columnKey, order: SortOrder.desc }

        return ENTITY_DATA_TABLE_SORT
    }

    @computed private get sortState(): DataTableSortState {
        const requestedSort =
            this.manager.dataTableSort ?? this.defaultSortState
        let { dimIndex, columnKey } = requestedSort
        const { order } = requestedSort

        // The stored sort may point past the columns currently shown, e.g.
        // when it was set programmatically or the table is still loading
        const dimensions = this.dataTableDimensionsWithValues
        dimIndex = Math.min(dimIndex, dimensions.length - 1)
        if (dimIndex < 0)
            return { dimIndex: ENTITY_SORT_INDEX, columnKey: undefined, order }

        const availableColumns = dimensions[dimIndex].columnDefinitions.map(
            (colDef) => colDef.key
        )
        if (columnKey === undefined || !availableColumns.includes(columnKey)) {
            // A sort by the value in a single year carries over to the end of
            // a time range (and back, since the single-year column comes first)
            columnKey =
                columnKey === PointColumnKey.single &&
                availableColumns.includes(RangeColumnKey.end)
                    ? RangeColumnKey.end
                    : availableColumns[0]
        }

        return {
            dimIndex,
            columnKey,
            order,
        }
    }

    @computed private get entityType(): string {
        return this.manager.entityType ?? DEFAULT_GRAPHER_ENTITY_TYPE
    }

    @computed private get sortValueMapper(): (
        row: DataTableRow
    ) => number | string {
        const { dimIndex: sortIndex, columnKey, order } = this.sortState
        if (sortIndex === ENTITY_SORT_INDEX)
            return (row): string => row.entityName

        const column =
            this.dataTableDimensionsWithValues[sortIndex]?.coreTableColumn
        const orderIndices =
            column instanceof ColumnTypeMap.Ordinal &&
            column.allowedValuesSorted?.length
                ? new Map(
                      column.allowedValuesSorted.map((value, index) => [
                          value,
                          index,
                      ])
                  )
                : undefined

        return (row): string | number => {
            const dv = row.values[sortIndex] as DataTableValuesForEntity

            let value: number | string | undefined
            if (dv) {
                if (isSingleValue(dv)) {
                    value = dv.single?.value
                } else if (
                    isRangeValue(dv) &&
                    columnKey !== undefined &&
                    isRangeColumnKey(columnKey)
                ) {
                    value = dv[columnKey]?.value
                }
            }

            // We always want undefined values to be last
            if (
                value === undefined ||
                (typeof value === "number" &&
                    (!isFinite(value) || isNaN(value)))
            )
                return order === SortOrder.asc ? Infinity : -Infinity

            if (orderIndices && typeof value === "string") {
                const unknownValueKey =
                    order === SortOrder.asc ? orderIndices.size : -1
                return orderIndices.get(value) ?? unknownValueKey
            }

            return value
        }
    }

    @computed private get hasSubheaders(): boolean {
        return (
            !this.hasDimensionHeaders ||
            this.dataTableDimensionsWithValues.some(
                (header) => header.columnDefinitions.length > 1
            )
        )
    }

    @action.bound private updateSort(
        dimIndex: DimensionSortIndex,
        columnKey?: DataTableColumnKey
    ): void {
        const sort = this.sortState
        const order =
            sort.dimIndex === dimIndex && sort.columnKey === columnKey
                ? inverseSortOrder(sort.order)
                : dimIndex === ENTITY_SORT_INDEX
                  ? SortOrder.asc
                  : SortOrder.desc

        this.manager.dataTableSort = { dimIndex, columnKey, order }
    }

    private get entityHeaderText(): string {
        return _.capitalize(this.entityType)
    }

    private get entityHeader(): React.ReactElement {
        const sort = this.sortState
        return (
            <ColumnHeader
                key="entity"
                sortable={this.entityCount > 1}
                sortedCol={sort.dimIndex === ENTITY_SORT_INDEX}
                sortOrder={sort.order}
                onClick={(): void => this.updateSort(ENTITY_SORT_INDEX)}
                headerText={this.entityHeaderText}
                colType="entity"
                filter={
                    <ContinentFilterButton
                        active={this.continentFilter?.continent}
                        onChoose={this.setContinentFilter}
                    />
                }
            />
        )
    }

    @computed private get hasDimensionHeaders(): boolean {
        return this.dataTableDimensionsWithValues.length > 1
    }

    private get dimensionHeaders(): React.ReactElement[] | null {
        const sort = this.sortState
        return this.displayDimensions.map((dim, dimIndex) => {
            const { coreTableColumn, display } = dim
            const singleColumn = dim.columnDefinitions.find(
                (column) => column.key === PointColumnKey.single
            )
            const targetTime = this.hasSubheaders
                ? undefined
                : singleColumn?.targetTime

            const title = _.upperFirst(display.columnName.title)
            const { titleVariant } = display.columnName

            const dimensionHeaderText = (
                <React.Fragment>
                    <div
                        className="name"
                        title={
                            titleVariant ? `${title} – ${titleVariant}` : title
                        }
                    >
                        <span className="title-text">{title} </span>
                        <span className="title-fragments">{titleVariant}</span>
                    </div>
                    <div className="description">
                        <span className="unit">{display.unit}</span>
                        <span>
                            {display.unit && targetTime !== undefined && ","}
                        </span>{" "}
                        <span className="time">
                            {targetTime !== undefined &&
                                coreTableColumn.formatTime(targetTime)}
                        </span>
                    </div>
                </React.Fragment>
            )

            const onClick = dim.sortable
                ? (): void => this.updateSort(dimIndex, PointColumnKey.single)
                : undefined

            const props = {
                sortable: dim.sortable,
                sortedCol: dim.sortable && sort.dimIndex === dimIndex,
                sortOrder: sort.order,
                onClick,
                colSpan: dim.columnDefinitions.length,
                headerText: dimensionHeaderText,
                colType: "dimension" as const,
            }

            const filter = !this.hasSubheaders && singleColumn && (
                <ThresholdFilterButton
                    label={title}
                    onAdd={(op, value): void =>
                        this.addThresholdFilter({
                            kind: "threshold",
                            dimIndex,
                            columnKey: PointColumnKey.single,
                            op,
                            value,
                        })
                    }
                />
            )

            return (
                <ColumnHeader
                    key={coreTableColumn.slug}
                    {...props}
                    filter={filter}
                />
            )
        })
    }

    private subheaderText(
        column: DataTableColumnDefinition,
        dimension: DisplayDataTableDimension
    ): string {
        const col = dimension.coreTableColumn

        return isDeltaColumn(column.key) ||
            column.key === SparklineKey.sparkline
            ? columnNameByType[column.key]
            : col.formatTime(column.targetTime!)
    }

    private get dimensionSubheaders(): React.ReactElement[][] {
        const sort = this.sortState
        return this.displayDimensions.map((dim, dimIndex) =>
            dim.columnDefinitions.map((column, colIndex) => {
                const headerText = this.subheaderText(column, dim)
                const onClick = column.sortable
                    ? (): void => this.updateSort(dimIndex, column.key)
                    : undefined
                return (
                    <ColumnHeader
                        key={column.key}
                        sortable={column.sortable}
                        sortedCol={
                            sort.dimIndex === dimIndex &&
                            sort.columnKey === column.key
                        }
                        sortOrder={sort.order}
                        onClick={onClick}
                        headerText={headerText}
                        colType="subdimension"
                        filter={
                            column.key !== SparklineKey.sparkline && (
                                <ThresholdFilterButton
                                    label={headerText}
                                    unit={
                                        column.key === RangeColumnKey.deltaRatio
                                            ? "%"
                                            : undefined
                                    }
                                    onAdd={(op, value): void =>
                                        this.addThresholdFilter({
                                            kind: "threshold",
                                            dimIndex,
                                            columnKey: column.key,
                                            op,
                                            value,
                                        })
                                    }
                                />
                            )
                        }
                        classNames={classnames({
                            "subdimension-first": colIndex === 0,
                        })}
                    />
                )
            })
        )
    }

    private get headerRow(): React.ReactElement {
        const { hasDimensionHeaders, hasSubheaders } = this
        return hasDimensionHeaders && hasSubheaders ? (
            <>
                <tr>
                    <th className="above-entity" />
                    {this.dimensionHeaders}
                    <th className="filler" rowSpan={2} aria-hidden />
                </tr>
                <tr>
                    {this.entityHeader}
                    {this.dimensionSubheaders}
                </tr>
            </>
        ) : (
            <tr>
                {this.entityHeader}
                {hasSubheaders
                    ? this.dimensionSubheaders
                    : this.dimensionHeaders}
                <th className="filler" aria-hidden />
            </tr>
        )
    }

    private renderValueCellContent({
        columnDefinition,
        valuesForEntity,
        formatTime,
        hasInfiniteTolerance,
    }: {
        columnDefinition: DataTableColumnDefinition
        valuesForEntity?: DataTableValuesForEntity
        formatTime: (time: Time) => string
        hasInfiniteTolerance: boolean
    }): React.ReactElement | null {
        const missingValueNotice = (
            <MissingValueNotice
                columnDefinition={columnDefinition}
                formatTime={formatTime}
            />
        )

        if (!valuesForEntity) return missingValueNotice
        if (!(columnDefinition.key in valuesForEntity))
            return missingValueNotice

        const value = getValueForEntityByKey(
            valuesForEntity,
            columnDefinition.key
        )
        if (!value || value.displayValue === undefined)
            return missingValueNotice

        return (
            <>
                <ClosestTimeNotice
                    value={value}
                    columnDefinition={columnDefinition}
                    formatTime={formatTime}
                    hasInfiniteTolerance={hasInfiniteTolerance}
                />
                <span>{value.displayValue}</span>
            </>
        )
    }

    private renderEntityRow(
        row: DataTableRow,
        dimensions: DisplayDataTableDimension[]
    ): React.ReactElement {
        return (
            <tr key={row.entityName}>
                <td key="entity" className={classnames({ entity: true })}>
                    <div className="entity-name">{row.entityName}</div>
                </td>

                {row.values.map((valuesForEntity, dimIndex) => {
                    const dimension = dimensions[dimIndex]
                    const { isProjection } = dimension.coreTableColumn

                    return dimension.columnDefinitions.map(
                        (columnDefinition, colIndex) => {
                            const key = `${dimIndex}-${colIndex}`
                            const formatTime = (time: Time): string =>
                                dimension.coreTableColumn.formatTime(time)

                            if (columnDefinition.key === SparklineKey.sparkline)
                                return (
                                    <ValueCell
                                        key={key}
                                        columnKey={columnDefinition.key}
                                        isFirstColumn={colIndex === 0}
                                    >
                                        {valuesForEntity?.sparkline && (
                                            <Sparkline
                                                originalTimes={
                                                    valuesForEntity.sparkline
                                                        .originalTimes
                                                }
                                                values={
                                                    valuesForEntity.sparkline
                                                        .values
                                                }
                                                strokeStyle={
                                                    isProjection
                                                        ? "dotted"
                                                        : "solid"
                                                }
                                            />
                                        )}
                                    </ValueCell>
                                )

                            return (
                                <ValueCell
                                    key={key}
                                    columnKey={columnDefinition.key}
                                    isFirstColumn={colIndex === 0}
                                >
                                    {this.renderValueCellContent({
                                        columnDefinition,
                                        valuesForEntity,
                                        formatTime,
                                        hasInfiniteTolerance:
                                            dimension.coreTableColumn
                                                .tolerance === Infinity,
                                    })}
                                </ValueCell>
                            )
                        }
                    )
                })}
                <td className="filler" aria-hidden />
            </tr>
        )
    }

    @computed get bounds(): Bounds {
        return this.props.bounds ?? DEFAULT_GRAPHER_BOUNDS
    }

    @computed private get tableCaption(): React.ReactElement | null {
        if (this.hasDimensionHeaders) return null
        if (this.displayDimensions.length === 0) return null

        const singleDimension = this.displayDimensions[0]
        const { titleVariant } = singleDimension.display.columnName

        return singleDimension ? (
            <div className="caption">
                {singleDimension.display.columnName.title}{" "}
                <span className="title-fragments">
                    {titleVariant}
                    {singleDimension.display.unit &&
                        ` (${singleDimension.display.unit})`}
                </span>
            </div>
        ) : null
    }

    private renderNoDataMessage(): React.ReactElement {
        return (
            <svg
                width={this.bounds.width}
                height={this.bounds.height}
                fontFamily={SVG_FONT_FAMILY}
                style={SVG_STYLE_PROPS}
            >
                <NoDataMessage
                    manager={this.manager}
                    bounds={this.bounds}
                    message={`No ${this.entityType} matches this query`}
                    helpText="Try checking for typos or searching for something else"
                    hideTextOutline
                />
            </svg>
        )
    }

    override render(): React.ReactElement | null {
        if (this.sortedDisplayRows.length === 0 && !this.columnFilters.length)
            return this.renderNoDataMessage()

        return (
            <div className="DataTable">
                {this.tableCaption}
                {this.filterChips}
                <div className="table-wrapper">
                    <table>
                        <thead>{this.headerRow}</thead>
                        <tbody>
                            {this.sortedDisplayRows.map((row) =>
                                this.renderEntityRow(
                                    row,
                                    this.displayDimensions
                                )
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        )
    }

    @computed private get loadedWithData(): boolean {
        return this.columnsToShow.length > 0
    }

    private readonly AUTO_SELECTION_THRESHOLD_PERCENTAGE = 0.5

    /**
     * If the user or the editor hasn't specified a start, auto-select a start time
     *  where AUTO_SELECTION_THRESHOLD_PERCENTAGE of the entities have values.
     */
    @computed get autoSelectedStartTime(): number | undefined {
        let autoSelectedStartTime: number | undefined = undefined

        if (!this.loadedWithData) return undefined

        const numEntitiesInTable = this.entityNames.length

        this.columnsToShow.forEach((column): boolean => {
            const numberOfEntitiesWithDataSortedByTime = _.sortBy(
                Object.entries(R.countBy(column.uniqTimesAsc, R.identity())),
                ([time, _count]) => parseInt(time)
            )

            const firstTimeWithSufficientData =
                numberOfEntitiesWithDataSortedByTime.find((time) => {
                    const numEntitiesWithData = time[1]
                    const percentEntitiesWithData =
                        numEntitiesWithData / numEntitiesInTable
                    return (
                        percentEntitiesWithData >=
                        this.AUTO_SELECTION_THRESHOLD_PERCENTAGE
                    )
                })?.[0]

            if (firstTimeWithSufficientData) {
                autoSelectedStartTime = parseInt(firstTimeWithSufficientData)
                return false
            }
            return true
        })

        return autoSelectedStartTime
    }

    @computed private get columnsToShow(): CoreColumn[] {
        const slugs = this.manager.dataTableSlugs ?? []
        if (slugs.length)
            return slugs
                .map((slug: string) => {
                    const col = this.table.get(slug)
                    if (!col)
                        console.warn(`Warning: column '${slug}' not found`)
                    return col
                })
                .filter((col) => col)

        const skips = new Set<string>(Object.values(OwidTableSlugs))
        return this.table.columnsAsArray.filter(
            (column) =>
                !skips.has(column.slug) &&
                //  dim.property !== "color" &&
                (column.display?.includeInTable ?? true)
        )
    }

    @computed private get availableEntityNames(): EntityName[] {
        return _.union(
            ...this.columnsToShow.map(
                (col) => this.table.get(col.slug).uniqEntityNames
            )
        )
    }

    @computed get fuzzy(): FuzzySearch<string> {
        const langs = getUserNavigatorLanguagesNonEnglish()
        return FuzzySearch.withKeyArray(
            this.availableEntityNames,
            (entityName) => [
                entityName,
                ...(getRegionAlternativeNames(entityName, langs) ?? []),
            ],
            (entityName) => entityName
        )
    }

    @computed private get entityNames(): EntityName[] {
        if (!this.tableConfig.search) return this.availableEntityNames
        return this.fuzzy.search(this.tableConfig.search)
    }

    @computed private get entityCount(): number {
        return this.entityNames.length
    }

    @computed private get isSortable(): boolean {
        return this.entityCount > 1
    }

    override componentDidMount(): void {
        exposeInstanceOnWindow(this, "dataTable")
    }

    private formatValue(
        column: CoreColumn,
        value: number | string | undefined,
        formattingOverrides?: TickFormattingOptions
    ): string | undefined {
        if (value === undefined) return undefined
        return column.formatValueShort(value, {
            roundingMode: OwidVariableRoundingMode.decimalPlaces,
            numberAbbreviation: false,
            trailingZeroes: true,
            useNoBreakSpace: true,
            ...formattingOverrides,
        })
    }

    @computed get targetTimes(): [number] | [number, number] | undefined {
        const { startTime, endTime } = this.manager
        if (startTime === undefined || endTime === undefined) return undefined

        if (startTime !== endTime) return [startTime, endTime]
        return [endTime]
    }

    private getTargetTimesForColumn(
        coreTableColumn: CoreColumn
    ): [number] | [number, number] {
        // Respect the column's target time if it's set
        if (coreTableColumn.def.targetTime !== undefined)
            return [coreTableColumn.def.targetTime]

        // Otherwise, use the table's target times
        if (this.targetTimes !== undefined) return this.targetTimes

        return [coreTableColumn.maxTime]
    }

    @computed get dataTableDimensionsWithValues(): DataTableDimension[] {
        return this.columnsToShow.map((coreTableColumn) => {
            const targetTimes = this.getTargetTimesForColumn(coreTableColumn)
            const targetTimeMode =
                targetTimes.length < 2
                    ? TargetTimeMode.point
                    : TargetTimeMode.range

            // Get values for the given target times and apply tolerance
            const targetValuesByEntity = this.interpolateTargetValues({
                coreTableColumn,
                targetTimes,
            })

            // Add absolute and relative change columns if necessary
            const valuesByEntityName =
                this.calculateDataValuesForTargetTimeMode({
                    targetValuesByEntity,
                    coreTableColumn,
                    targetTimeMode,
                })

            // Add data for sparklines (including entities that have no values
            // within the target time window)
            if (this.columnHasSparkline(coreTableColumn)) {
                const sparklinesByEntityName =
                    coreTableColumn.originalTimesAndValuesByEntityName
                for (const [entityName, sparkline] of sparklinesByEntityName) {
                    const values = valuesByEntityName.get(entityName)
                    if (values) {
                        values.sparkline = sparkline
                    } else {
                        valuesByEntityName.set(entityName, { sparkline })
                    }
                }
            }

            // Construct column definitions for the given target time mode
            const columnDefinitions = this.constructColumnDefinitions({
                coreTableColumn,
                targetTimes,
                targetTimeMode,
            })

            return { columnDefinitions, valuesByEntityName, coreTableColumn }
        })
    }

    private columnHasSparkline(coreTableColumn: CoreColumn): boolean {
        return (
            this.timelineMinTime !== undefined &&
            this.timelineMaxTime !== undefined &&
            this.timelineMinTime !== this.timelineMaxTime &&
            coreTableColumn.hasNumberFormatting &&
            // For columns with a target time, the data table is fixed at that time.
            // It thus doesn't make sense to show a sparkline
            coreTableColumn.def.targetTime === undefined
        )
    }

    private constructColumnDefinitions({
        coreTableColumn,
        targetTimes,
        targetTimeMode,
    }: {
        coreTableColumn: CoreColumn
        targetTimes: number[]
        targetTimeMode: TargetTimeMode
    }): DataTableColumnDefinition[] {
        // Inject delta columns if the data is numerical and we have start & end
        // values to compare in the table. One column for absolute difference,
        // another for % difference.
        const deltaColumns: DataTableColumnDefinition[] = []
        if (coreTableColumn.hasNumberFormatting) {
            if (targetTimeMode === TargetTimeMode.range) {
                const { tableDisplay = {} } = coreTableColumn.display ?? {}
                if (!tableDisplay.hideAbsoluteChange)
                    deltaColumns.push({
                        key: RangeColumnKey.delta,
                        sortable: this.isSortable,
                    })
                if (!tableDisplay.hideRelativeChange)
                    deltaColumns.push({
                        key: RangeColumnKey.deltaRatio,
                        sortable: this.isSortable,
                    })
            }
        }

        const valueColumns: DataTableColumnDefinition[] = targetTimes.map(
            (targetTime, index) => ({
                key:
                    targetTimeMode === TargetTimeMode.range
                        ? index === 0
                            ? RangeColumnKey.start
                            : RangeColumnKey.end
                        : PointColumnKey.single,
                targetTime,
                sortable: this.isSortable,
            })
        )

        // Show a column with sparklines if appropriate
        const sparklineColumn = this.columnHasSparkline(coreTableColumn)
            ? { key: SparklineKey.sparkline, sortable: false }
            : undefined

        return excludeUndefined([
            ...valueColumns,
            sparklineColumn,
            ...deltaColumns,
        ])
    }

    private interpolateTargetValues({
        coreTableColumn,
        targetTimes,
    }: {
        coreTableColumn: CoreColumn
        targetTimes: number[]
    }): Map<string, (DataValue | undefined)[]> {
        return coreTableColumn.valuesByEntityNameAtOriginalTimes(
            targetTimes,
            coreTableColumn.tolerance
        )
    }

    private calculateDataValuesForTargetTimeMode({
        targetValuesByEntity,
        targetTimeMode,
        coreTableColumn,
    }: {
        targetValuesByEntity: Map<string, (DataValue | undefined)[]>
        targetTimeMode: TargetTimeMode
        coreTableColumn: CoreColumn
    }): Map<string, DataTableValuesForEntity> {
        return es6mapValues(targetValuesByEntity, (dvs) => {
            // There is always a column, but not always a data value (in the delta column the
            // value needs to be calculated)
            if (targetTimeMode === TargetTimeMode.range) {
                const [start, end]: (MinimalOwidRow | undefined)[] = dvs
                const result: RangeValuesForEntity = {
                    start: {
                        ...start,
                        displayValue: this.formatValue(
                            coreTableColumn,
                            start?.value
                        ),
                    },
                    end: {
                        ...end,
                        displayValue: this.formatValue(
                            coreTableColumn,
                            end?.value
                        ),
                    },
                    delta: undefined,
                    deltaRatio: undefined,
                }

                if (
                    start !== undefined &&
                    end !== undefined &&
                    typeof start.value === "number" &&
                    typeof end.value === "number" &&
                    // sanity check: start time should always be <= end time
                    start.time !== undefined &&
                    end.time !== undefined &&
                    start.time <= end.time
                ) {
                    const deltaValue = end.value - start.value
                    const deltaRatioValue = deltaValue / Math.abs(start.value)

                    result.delta = {
                        value: deltaValue,
                        displayValue: this.formatValue(
                            coreTableColumn,
                            deltaValue,
                            {
                                showPlus: true,
                                unit:
                                    coreTableColumn.shortUnit === "%"
                                        ? "pp"
                                        : coreTableColumn.shortUnit,
                            }
                        ),
                    }

                    result.deltaRatio = {
                        value: deltaRatioValue,
                        displayValue:
                            isFinite(deltaRatioValue) && !isNaN(deltaRatioValue)
                                ? this.formatValue(
                                      coreTableColumn,
                                      deltaRatioValue * 100,
                                      {
                                          unit: "%",
                                          numDecimalPlaces: 0,
                                          showPlus: true,
                                      }
                                  )
                                : undefined,
                    }
                }
                return result
            } else {
                // if single time
                const dv = dvs[0]
                const result: PointValuesForEntity = {
                    single: { ...dv },
                }
                if (dv !== undefined)
                    result.single!.displayValue = this.formatValue(
                        coreTableColumn,
                        dv.value
                    )
                return result
            }
        })
    }

    @computed get displayDimensions(): DisplayDataTableDimension[] {
        return this.dataTableDimensionsWithValues.map((d) => {
            const coreTableColumn = d.coreTableColumn
            const columnName = coreTableColumn.titlePublicOrDisplayName
            const unit =
                coreTableColumn.unit === "%" ? "percent" : coreTableColumn.unit

            return {
                coreTableColumn,
                columnDefinitions: d.columnDefinitions,
                display: { columnName, unit },
                sortable: !this.hasSubheaders,
            }
        })
    }

    @computed private get columnFilters(): DataTableColumnFilter[] {
        return this.manager.dataTableColumnFilters ?? []
    }

    @computed private get continentFilter():
        | Extract<DataTableColumnFilter, { kind: "continent" }>
        | undefined {
        return this.columnFilters.find(
            (f): f is Extract<DataTableColumnFilter, { kind: "continent" }> =>
                f.kind === "continent"
        )
    }

    @computed private get continentMembers(): Set<EntityName> | undefined {
        const name = this.continentFilter?.continent
        if (!name) return undefined
        const continent = getContinents().find((c) => c.name === name)
        return new Set(continent ? getCountryNamesForRegion(continent) : [])
    }

    @action.bound private setColumnFilters(
        filters: DataTableColumnFilter[]
    ): void {
        this.manager.dataTableColumnFilters = filters
    }

    @action.bound private setContinentFilter(continent: string | null): void {
        const others = this.columnFilters.filter((f) => f.kind !== "continent")
        this.setColumnFilters(
            continent ? [{ kind: "continent", continent }, ...others] : others
        )
    }

    @action.bound private addThresholdFilter(
        filter: Extract<DataTableColumnFilter, { kind: "threshold" }>
    ): void {
        // One filter per column and direction; a new one replaces the old
        const others = this.columnFilters.filter(
            (f) =>
                f.kind !== "threshold" ||
                f.dimIndex !== filter.dimIndex ||
                f.columnKey !== filter.columnKey ||
                f.op !== filter.op
        )
        this.setColumnFilters([...others, filter])
    }

    private filterLabel(filter: DataTableColumnFilter): string {
        if (filter.kind === "continent") return `In ${filter.continent}`
        const dim = this.displayDimensions[filter.dimIndex]
        const column = dim?.columnDefinitions.find(
            (c) => c.key === filter.columnKey
        )
        const columnName =
            !column || column.key === PointColumnKey.single
                ? this.hasDimensionHeaders
                    ? _.upperFirst(dim?.display.columnName.title ?? "Value")
                    : "Value"
                : this.subheaderText(column, dim)
        const unit = filter.columnKey === RangeColumnKey.deltaRatio ? "%" : ""
        return `${columnName} ${filter.op === "gt" ? ">" : "<"} ${filter.value}${unit}`
    }

    private get filterChips(): React.ReactElement | null {
        if (!this.columnFilters.length) return null
        return (
            <div className="data-table-filters">
                <span className="data-table-filters__label">Filtered:</span>
                {this.columnFilters.map((filter, index) => (
                    <span className="data-table-filters__chip" key={index}>
                        {this.filterLabel(filter)}
                        <button
                            type="button"
                            aria-label={`Remove filter: ${this.filterLabel(filter)}`}
                            onClick={(): void =>
                                this.setColumnFilters(
                                    this.columnFilters.filter(
                                        (_f, i) => i !== index
                                    )
                                )
                            }
                        >
                            <FontAwesomeIcon icon={faXmark} />
                        </button>
                    </span>
                ))}
                <button
                    type="button"
                    className="data-table-filters__clear"
                    onClick={(): void => this.setColumnFilters([])}
                >
                    Clear all
                </button>
                <span className="data-table-filters__count">
                    {this.filteredDisplayRows.length} of{" "}
                    {this.displayRows.length} rows
                </span>
            </div>
        )
    }

    @computed private get filteredDisplayRows(): DataTableRow[] {
        const members = this.continentMembers
        const thresholds = this.columnFilters.filter(
            (f): f is Extract<DataTableColumnFilter, { kind: "threshold" }> =>
                f.kind === "threshold"
        )
        if (!members && !thresholds.length) return this.displayRows
        return this.displayRows.filter((row) => {
            if (members && !members.has(row.entityName)) return false
            return thresholds.every((f) => {
                const value = numericValueOf(row, f.dimIndex, f.columnKey)
                if (value === undefined) return false
                const shown =
                    f.columnKey === RangeColumnKey.deltaRatio
                        ? value * 100
                        : value
                return f.op === "gt" ? shown > f.value : shown < f.value
            })
        })
    }

    @computed private get displayRows(): DataTableRow[] {
        return this.entityNames.map((entityName) => {
            return {
                entityName,
                values: this.dataTableDimensionsWithValues.map((d) =>
                    d.valuesByEntityName.get(entityName)
                ),
            }
        })
    }

    @computed private get sortedDisplayRows(): DataTableRow[] {
        const { order } = this.sortState
        return _.orderBy(this.filteredDisplayRows, this.sortValueMapper, order)
    }
}

function ColumnHeader(props: {
    classNames?: string
    sortable: boolean
    sortedCol: boolean
    sortOrder: SortOrder
    onClick?: () => void
    rowSpan?: number
    colSpan?: number
    headerText: React.ReactNode
    colType: "entity" | "dimension" | "subdimension"
    filter?: React.ReactNode
}): React.ReactElement {
    const { sortable, sortedCol, colType } = props
    const isEntityColumn = colType === "entity"
    const sortIcon = sortable && (
        <SortIcon
            isActiveIcon={sortedCol}
            order={
                sortedCol
                    ? props.sortOrder
                    : isEntityColumn
                      ? SortOrder.asc
                      : SortOrder.desc
            }
        />
    )

    return (
        <th
            className={classnames(props.classNames, colType, { sortable })}
            rowSpan={props.rowSpan ?? 1}
            colSpan={props.colSpan ?? 1}
            onClick={props.onClick}
        >
            <div className="content">
                {!isEntityColumn && sortIcon}
                <span>{props.headerText}</span>
                {isEntityColumn && sortIcon}
                {props.filter}
            </div>
        </th>
    )
}

function ValueCell(props: {
    columnKey: DataTableColumnKey
    isFirstColumn?: boolean
    children?: React.ReactNode
}): React.ReactElement {
    const className = classnames([
        "cell",
        `cell-${props.columnKey}`,
        { "cell-first": props.isFirstColumn },
    ])
    return <td className={className}>{props.children}</td>
}

function SortIcon(props: {
    isActiveIcon?: boolean
    order: SortOrder
}): React.ReactElement {
    const isActiveIcon = props.isActiveIcon ?? false
    const activeIcon =
        props.order === SortOrder.desc ? faArrowUpLong : faArrowDownLong

    return (
        <span
            className={classnames({ "sort-icon": true, active: isActiveIcon })}
        >
            {isActiveIcon ? (
                <FontAwesomeIcon icon={activeIcon} />
            ) : (
                <span style={{ display: "inline-block", width: "max-content" }}>
                    <FontAwesomeIcon icon={faArrowUpLong} />
                    <FontAwesomeIcon
                        icon={faArrowDownLong}
                        style={{ marginLeft: "-2px" }}
                    />
                </span>
            )}
        </span>
    )
}

function ClosestTimeNotice({
    value,
    columnDefinition,
    formatTime,
    hasInfiniteTolerance,
}: {
    value: MinimalOwidRow
    columnDefinition: DataTableColumnDefinition
    formatTime: (time: Time) => string
    hasInfiniteTolerance: boolean
}): React.ReactElement | null {
    const shouldShowClosestTimeNotice =
        !isDeltaColumn(columnDefinition.key) &&
        // With infinite tolerance, the column deliberately shows the latest
        // (or closest) value whatever its time, so the notice would be noise
        !hasInfiniteTolerance &&
        columnDefinition.targetTime !== value.time

    if (
        value.time === undefined ||
        columnDefinition.targetTime === undefined ||
        !shouldShowClosestTimeNotice
    )
        return null

    const targetTime = formatTime(columnDefinition.targetTime)
    const closestTime = formatTime(value.time)

    return (
        <Tippy
            content={
                <div className="closest-time-notice-tippy">
                    <strong>Data not available for {targetTime}</strong>
                    <br />
                    Showing closest available data point ({closestTime})
                </div>
            }
        >
            <span className="closest-time-notice-icon">
                <span className="icon">
                    <FontAwesomeIcon icon={faInfoCircle} />
                </span>
            </span>
        </Tippy>
    )
}

function MissingValueNotice({
    columnDefinition,
    formatTime,
}: {
    columnDefinition: DataTableColumnDefinition
    formatTime: (time: Time) => string
}): React.ReactElement {
    if (
        isDeltaColumn(columnDefinition.key) ||
        columnDefinition.targetTime === undefined
    )
        return (
            <span className="missing-value" role="img" aria-label="No data">
                —
            </span>
        )

    const noDataLabel = `No data for ${formatTime(columnDefinition.targetTime)}`

    return (
        <Tippy
            content={
                <div className="closest-time-notice-tippy">{noDataLabel}</div>
            }
        >
            <span className="missing-value" role="img" aria-label={noDataLabel}>
                —
            </span>
        </Tippy>
    )
}

function getValueForEntityByKey(
    dimensionValue: DataTableValuesForEntity,
    columnKey: DataTableColumnKey
): MinimalOwidRow | undefined {
    if (isSingleValue(dimensionValue)) {
        return dimensionValue[columnKey as PointColumnKey]
    } else if (isRangeValue(dimensionValue)) {
        return dimensionValue[columnKey as RangeColumnKey]
    }
    return undefined
}

function isRangeColumnKey(key: string): key is RangeColumnKey {
    return Object.values(RangeColumnKey).includes(key as any)
}

function isRangeValue(
    value: DataTableValuesForEntity
): value is RangeValuesForEntity {
    return "start" in value
}

function isSingleValue(
    value: DataTableValuesForEntity
): value is PointValuesForEntity {
    return "single" in value
}

function isDeltaColumn(columnKey?: DataTableColumnKey): boolean {
    return columnKey === "delta" || columnKey === "deltaRatio"
}

function isCommonDataTableFilter(
    candidate: string
): candidate is CommonDataTableFilter {
    return COMMON_DATA_TABLE_FILTERS.includes(candidate as any)
}

export function isValidDataTableFilter(
    candidate: string
): candidate is DataTableFilter {
    return (
        isCommonDataTableFilter(candidate) || isEntityRegionGroupKey(candidate)
    )
}

/** A row's number in one column, for filtering; relative change as a ratio */
function numericValueOf(
    row: DataTableRow,
    dimIndex: number,
    columnKey: DataTableColumnKey
): number | undefined {
    const dv = row.values[dimIndex]
    if (!dv) return undefined
    let value: number | string | undefined
    if (isSingleValue(dv)) value = dv.single?.value
    else if (isRangeValue(dv)) {
        const key =
            columnKey === PointColumnKey.single
                ? RangeColumnKey.end
                : isRangeColumnKey(columnKey)
                  ? columnKey
                  : undefined
        value = key ? dv[key]?.value : undefined
    }
    return typeof value === "number" && isFinite(value) ? value : undefined
}

/** Stops a click inside a column header from also sorting the column */
const stopClick = (event: React.SyntheticEvent): void => event.stopPropagation()

/**
 * A column filter's menu, drawn over the page rather than inside the table
 * so the table's scrolling area doesn't cut it off. Closes on a click
 * elsewhere, on Escape, or when the page scrolls.
 */
function FilterMenu({
    anchor,
    align,
    onClose,
    children,
}: {
    anchor: HTMLElement | null
    align: "left" | "right"
    onClose: () => void
    children: React.ReactNode
}): React.ReactElement | null {
    const menuRef = React.useRef<HTMLDivElement>(null)
    React.useEffect(() => {
        const onPointerDown = (event: Event): void => {
            const target = event.target as Node
            if (menuRef.current?.contains(target) || anchor?.contains(target))
                return
            onClose()
        }
        const onKeyDown = (event: KeyboardEvent): void => {
            if (event.key === "Escape") onClose()
        }
        const onScroll = (event: Event): void => {
            if (!menuRef.current?.contains(event.target as Node)) onClose()
        }
        document.addEventListener("mousedown", onPointerDown)
        document.addEventListener("keydown", onKeyDown)
        window.addEventListener("scroll", onScroll, true)
        return (): void => {
            document.removeEventListener("mousedown", onPointerDown)
            document.removeEventListener("keydown", onKeyDown)
            window.removeEventListener("scroll", onScroll, true)
        }
    }, [anchor, onClose])
    if (!anchor || typeof document === "undefined") return null
    // Grapher's styles apply only inside its frame, and the frame's size
    // containment makes it the box the menu is positioned in
    const frame = anchor.closest<HTMLElement>(".GrapherComponent")
    if (!frame) return null
    const rect = anchor.getBoundingClientRect()
    const box = frame.getBoundingClientRect()
    const style: React.CSSProperties = {
        top: rect.bottom - box.top + 4,
        ...(align === "left"
            ? { left: rect.left - box.left }
            : { right: box.right - rect.right }),
    }
    return createPortal(
        <div
            ref={menuRef}
            className="data-table-filter-menu"
            style={style}
            onClick={stopClick}
        >
            {children}
        </div>,
        frame
    )
}

function ContinentFilterButton({
    active,
    onChoose,
}: {
    active?: string
    onChoose: (continent: string | null) => void
}): React.ReactElement {
    // The button the menu opened from, while it's open
    const [anchor, setAnchor] = React.useState<HTMLElement | null>(null)
    const isOpen = anchor !== null
    const setIsOpen = (open: boolean, button?: HTMLElement): void =>
        setAnchor(open ? (button ?? null) : null)
    const close = React.useCallback((): void => setAnchor(null), [])
    const continents = getContinents().map((c) => c.name)
    return (
        <span className="column-filter" onClick={stopClick}>
            <button
                type="button"
                className={classnames("column-filter__button", {
                    "column-filter__button--active": !!active,
                })}
                aria-label="Filter by continent"
                aria-expanded={isOpen}
                onClick={(e): void => setIsOpen(!isOpen, e.currentTarget)}
            >
                <FontAwesomeIcon icon={faFilter} />
            </button>
            {isOpen && (
                <FilterMenu anchor={anchor} align="left" onClose={close}>
                    <span className="column-filter__menu" role="menu">
                        {continents.map((name) => (
                            <button
                                key={name}
                                type="button"
                                role="menuitemradio"
                                aria-checked={name === active}
                                onClick={(): void => {
                                    onChoose(name === active ? null : name)
                                    setIsOpen(false)
                                }}
                            >
                                {name}
                            </button>
                        ))}
                        {active && (
                            <button
                                type="button"
                                className="column-filter__reset"
                                onClick={(): void => {
                                    onChoose(null)
                                    setIsOpen(false)
                                }}
                            >
                                All countries and regions
                            </button>
                        )}
                    </span>
                </FilterMenu>
            )}
        </span>
    )
}

function ThresholdFilterButton({
    label,
    unit,
    onAdd,
}: {
    label: string
    unit?: string
    onAdd: (op: "gt" | "lt", value: number) => void
}): React.ReactElement {
    // The button the menu opened from, while it's open
    const [anchor, setAnchor] = React.useState<HTMLElement | null>(null)
    const isOpen = anchor !== null
    const setIsOpen = (open: boolean, button?: HTMLElement): void =>
        setAnchor(open ? (button ?? null) : null)
    const close = React.useCallback((): void => setAnchor(null), [])
    const [op, setOp] = React.useState<"gt" | "lt">("gt")
    const [text, setText] = React.useState("")
    const value = Number(text)
    const isValid = text.trim() !== "" && isFinite(value)
    const submit = (event: React.SyntheticEvent): void => {
        event.preventDefault()
        if (!isValid) return
        onAdd(op, value)
        setIsOpen(false)
        setText("")
    }
    return (
        <span className="column-filter" onClick={stopClick}>
            <button
                type="button"
                className="column-filter__button"
                aria-label={`Filter ${label}`}
                aria-expanded={isOpen}
                onClick={(e): void => setIsOpen(!isOpen, e.currentTarget)}
            >
                <FontAwesomeIcon icon={faFilter} />
            </button>
            {isOpen && (
                <FilterMenu anchor={anchor} align="right" onClose={close}>
                    <form className="column-filter__menu" onSubmit={submit}>
                        <span className="column-filter__title">
                            Show rows where {label} is
                        </span>
                        <span className="column-filter__row">
                            <select
                                value={op}
                                onChange={(e): void =>
                                    setOp(e.target.value as "gt" | "lt")
                                }
                            >
                                <option value="gt">more than</option>
                                <option value="lt">less than</option>
                            </select>
                            <input
                                type="number"
                                step="any"
                                value={text}
                                onChange={(e): void => setText(e.target.value)}
                                aria-label="Threshold"
                                autoFocus
                            />
                            {unit && <span>{unit}</span>}
                        </span>
                        <button
                            type="submit"
                            className="column-filter__apply"
                            disabled={!isValid}
                        >
                            Apply
                        </button>
                    </form>
                </FilterMenu>
            )}
        </span>
    )
}
