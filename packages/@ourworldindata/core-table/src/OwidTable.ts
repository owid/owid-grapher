import * as _ from "lodash-es"
import { dsvFormat } from "d3-dsv"
import {
    intersectionOfSets,
    findClosestTimeIndex,
    sortNumeric,
    getClosestTimePairs,
    sortedFindClosest,
    cagr,
    isPresent,
    TimeBound,
    ColumnSlug,
    imemo,
    ToleranceStrategy,
    sortedFindClosestIndex,
    isNegativeInfinity,
    isPositiveInfinity,
} from "@ourworldindata/utils"
import {
    Time,
    TimeRange,
    TransformType,
    CoreColumnStore,
    Color,
    CoreValueType,
    ColumnTypeNames,
    EntityName,
    OwidColumnDef,
    OwidRow,
    OwidTableSlugs,
    ErrorValue,
    ToleranceOptions,
    ToleranceRowMode,
    ColumnToleranceConfig,
    CoreColumnDef,
} from "@ourworldindata/types"
import { CoreTable } from "./CoreTable.js"
import { ErrorValueTypes, isNotErrorValue } from "./ErrorValues.js"
import {
    getOriginalTimeColumnSlug,
    makeOriginalValueSlugFromColumnSlug,
    makeOriginalTimeSlugFromColumnSlug,
    makeOriginalStartTimeSlugFromColumnSlug,
    timeColumnSlugFromColumnDef,
    toPercentageColumnDef,
} from "./OwidTableUtil.js"
import {
    linearInterpolation,
    toleranceInterpolation,
    replaceDef,
    InterpolationProvider,
    InterpolationContext,
    ToleranceInterpolationContext,
} from "./CoreTableUtils.js"
import { CoreColumn, ColumnTypeMap, TimeColumn } from "./CoreTableColumns.js"

export type OwidColumn = CoreColumn<OwidTable, OwidColumnDef>

// An OwidTable is a subset of Table. An OwidTable always has EntityName, EntityId, and Time columns,
// and value column(s). Whether or not we need in the long run is uncertain and it may just be a stepping stone
// to go from our Variables paradigm to the Table paradigm.
export class OwidTable extends CoreTable<OwidRow, OwidColumnDef> {
    override isOwidTable(): boolean {
        return true
    }

    static async fromUrl(
        url: string,
        columnDefs: OwidColumnDef[] = []
    ): Promise<OwidTable> {
        const response = await fetch(url)
        if (!response.ok)
            throw new Error(
                `Failed to fetch CSV from ${url}: ${response.status} ${response.statusText}`
            )
        const csv = await response.text()
        return new OwidTable(csv, columnDefs)
    }

    @imemo get availableEntityNames(): any[] {
        return Array.from(this.availableEntityNameSet)
    }

    @imemo get availableEntityNameSet(): Set<string> {
        return this.entityNameColumn.uniqValuesAsSet
    }

    @imemo get entityNameColumn(): OwidColumn {
        return (
            this.getFirstColumnWithType(ColumnTypeNames.EntityName) ??
            this.get(OwidTableSlugs.EntityName)
        )
    }

    @imemo get entityNameSlug(): string {
        return this.entityNameColumn.slug
    }

    @imemo get entityIdColumn(): OwidColumn {
        return (
            this.getFirstColumnWithType(ColumnTypeNames.EntityId) ??
            this.get(OwidTableSlugs.EntityId)
        )
    }

    @imemo get entityIdSlug(): string {
        return this.entityIdColumn.slug
    }

    @imemo get minTime(): Time | undefined {
        return this.timeRange?.[0]
    }

    @imemo get maxTime(): Time | undefined {
        return this.timeRange?.[1]
    }

    /** The first and last time in the table, undefined if it has no times */
    @imemo get timeRange(): TimeRange | undefined {
        // Single pass over the raw column store, which avoids allocating the
        // filtered `values` array and scanning the times twice
        const times = this.timeColumn.valuesIncludingErrorValues
        let minTime = Infinity
        let maxTime = -Infinity
        // eslint-disable-next-line @typescript-eslint/prefer-for-of
        for (let i = 0; i < times.length; i++) {
            const time = times[i]
            // Unparseable times can be NaN, which isn't an ErrorValue
            if (!isNotErrorValue(time) || Number.isNaN(time)) continue
            if ((time as number) < minTime) minTime = time as number
            if ((time as number) > maxTime) maxTime = time as number
        }
        // Bounds are untouched if the table has no valid times
        if (minTime === Infinity) return undefined
        return [minTime, maxTime]
    }

    @imemo private get allTimes(): Time[] {
        return this.get(this.timeColumn.slug).values
    }

    @imemo get rowIndicesByEntityName(): Map<string, number[]> {
        return this.rowIndex([this.entityNameSlug])
    }

    getTimesUniqSortedAscForColumns(columnSlugs: ColumnSlug[]): number[] {
        // todo: should be easy to speed up if necessary.
        return sortNumeric(
            _.uniq(
                this.getColumns(columnSlugs)
                    .filter((col) => col)
                    .flatMap((col) => col.uniqTimesAsc)
            )
        )
    }

    timeDomainFor(slugs: ColumnSlug[]): [Time | undefined, Time | undefined] {
        const cols = this.getColumns(slugs)
        const mins = cols.map((col) => col.minTime)
        const maxes = cols.map((col) => col.maxTime)
        return [_.min(mins), _.max(maxes)]
    }

    originalTimeDomainFor(
        slugs: ColumnSlug[]
    ): [Time | undefined, Time | undefined] {
        const cols = this.getColumns(slugs)
        const mins = cols.map((col) => _.min(col.originalTimes))
        const maxes = cols.map((col) => _.max(col.originalTimes))
        return [_.min(mins), _.max(maxes)]
    }

    filterByEntityNames(names: EntityName[]): this {
        const namesSet = new Set(names)
        return this.columnFilter(
            this.entityNameSlug,
            (value) => namesSet.has(value as string),
            `Filter out all entities except '${names}'`
        )
    }

    filterByEntityNamesUsingIncludeExcludePattern({
        excluded,
        included,
    }: {
        excluded?: EntityName[]
        included?: EntityName[]
    }): this {
        if (!included && !excluded) return this

        const excludedSet = new Set(excluded)
        const includedSet = new Set(included)

        const excludeFilter = (entityName: EntityName): boolean =>
            !excludedSet.has(entityName)
        const includeFilter =
            includedSet.size > 0
                ? (entityName: EntityName): boolean =>
                      includedSet.has(entityName)
                : (): boolean => true

        const filterFn = (entityName: any): boolean =>
            excludeFilter(entityName) && includeFilter(entityName)

        const excludedList = excluded ? excluded.join(", ") : ""
        const includedList = included ? included.join(", ") : ""

        return this.columnFilter(
            this.entityNameSlug,
            filterFn,
            `Excluded entities specified by author: ${excludedList} - Included entities specified by author: ${includedList}`
        )
    }

    // Does a stable sort by time. You can refer to this table for fast time filtering.
    @imemo private get sortedByTime(): this {
        if (this.timeColumn.isMissing) return this
        return this.sortBy([this.timeColumn.slug])
    }

    filterByTimeRange(start: TimeBound, end: TimeBound): this {
        if (this.isBlank) return this

        // perf: an unbounded range keeps every row, so skip computing the time range
        if (isNegativeInfinity(start) && isPositiveInfinity(end))
            return this.noopTransform(
                "Keep only rows with Time between -Infinity - Infinity"
            )

        // Nothing to filter by if the table has no times
        if (!this.timeRange) return this
        const [minTime, maxTime] = this.timeRange

        // We may want to do this time adjustment in Grapher instead of here
        const adjustedStart = isPositiveInfinity(start) ? maxTime : start
        const adjustedEnd = isNegativeInfinity(end) ? minTime : end
        // TODO: we should set a time column onload so we don't have to worry about it again
        const timeColumnSlug = this.timeColumn?.slug || OwidTableSlugs.Time

        const description = `Keep only rows with Time between ${adjustedStart} - ${adjustedEnd}`

        // perf: if the time range is greater than the table's time range, we can skip the filter
        if (adjustedStart <= minTime && adjustedEnd >= maxTime)
            return this.noopTransform(description)

        return this.columnFilter(
            timeColumnSlug,
            (time) =>
                (time as number) >= adjustedStart &&
                (time as number) <= adjustedEnd,
            description
        )
    }

    filterByTargetTimes(targetTimes: Time[], tolerance = 0): this {
        const timeColumn = this.timeColumn
        const timeValues = timeColumn.valuesIncludingErrorValues

        // The common case here is that the tolerance is set to 0, in which case we can simply filter
        // the time column for the target times.
        if (tolerance === 0) {
            const targetTimesSet = new Set(targetTimes)
            return this.columnFilter(
                timeColumn.slug,
                (time) => targetTimesSet.has(time as number),
                `Keep only rows with time equal to one of the target times: ${targetTimes.join(
                    ", "
                )}`
            )
        }

        // If tolerance isn't 0, then we need to find the closest time for each entity, while incorporating the tolerance.
        const entityNameToIndices = this.rowIndicesByEntityName
        const matchingIndices = new Set<number>()
        this.availableEntityNames.forEach((entityName) => {
            const indices = entityNameToIndices.get(entityName) || []
            const allTimesAsc = indices
                .map((index) => ({ time: timeValues[index] as number, index }))
                .sort((a, b) => a.time - b.time)

            targetTimes.forEach((targetTime) => {
                const index = findClosestTimeIndex(
                    allTimesAsc.map((t) => t.time),
                    targetTime,
                    tolerance
                )
                const closest =
                    index === undefined ? undefined : allTimesAsc[index]
                if (closest !== undefined) matchingIndices.add(closest.index)
            })
        })

        return this.columnFilter(
            this.entityNameSlug,
            (row, index) => matchingIndices.has(index),
            `Keep a row for each entity for each of the closest times ${targetTimes.join(
                ", "
            )} with tolerance ${tolerance}`
        )
    }

    hasAnyColumnNoValidValue(slugs: ColumnSlug[]): boolean {
        return slugs.some((slug) => this.get(slug).numValues === 0)
    }

    dropRowsWithErrorValuesForColumn(slug: ColumnSlug): this {
        return this.columnFilter(
            slug,
            (value) => isNotErrorValue(value),
            `Drop rows with empty or ErrorValues in ${slug} column`
        )
    }

    // Drop _all rows_ for an entity if there is any column that has no valid values for that entity.
    dropEntitiesThatHaveNoDataInSomeColumn(columnSlugs: ColumnSlug[]): this {
        const entityNameCol = this.entityNameColumn
        const numRows = this.numRows
        const columns = this.getColumns(columnSlugs).filter(
            (col) => !col.isMissing
        )
        if (numRows === 0 || columns.length === 0 || entityNameCol.isMissing) {
            return this.noopTransform(
                `Drop entities that have no data in some column`
            )
        }

        const entityNames = entityNameCol.valuesIncludingErrorValues
        const allEntities = new Set<string>()
        let entityNamesToKeep = new Set<string>()

        // Scan each column's backing array directly instead of materializing
        // rowIndicesByEntityName, availableEntityNameSet, or col.numErrorValues.
        // The first column also collects allEntities; subsequent columns only
        // need to check entities still in entityNamesToKeep.
        for (let colIdx = 0; colIdx < columns.length; colIdx++) {
            const values = columns[colIdx].valuesIncludingErrorValues
            const entitiesWithData = new Set<string>()
            const isFirstCol = colIdx === 0

            // Rows are typically grouped by entity; once we've seen a valid value
            // (or know the entity was already dropped), skip the rest of its run
            // without touching Set lookups or values[i].
            let lastEntity: CoreValueType | undefined
            let skipCurrent = false

            for (let i = 0; i < numRows; i++) {
                const entity = entityNames[i]
                if (entity === lastEntity) {
                    if (skipCurrent) continue
                } else {
                    if (isFirstCol) {
                        if (!isNotErrorValue(entity)) continue
                        allEntities.add(entity as string)
                        skipCurrent = entitiesWithData.has(entity as string)
                    } else {
                        skipCurrent =
                            !entityNamesToKeep.has(entity as string) ||
                            entitiesWithData.has(entity as string)
                    }
                    lastEntity = entity
                    if (skipCurrent) continue
                }

                // One valid value in this column is enough to keep the entity
                if (isNotErrorValue(values[i])) {
                    entitiesWithData.add(entity as string)
                    skipCurrent = true
                }
            }

            // Replacing the set with a new set, that will always be a subset (or equal) of entityNamesToKeep, is equivalent with an intersection on all the sets for these columns:
            // The end result is the set of entity names for which ALL columns have AT LEAST ONE data point
            entityNamesToKeep = entitiesWithData
            if (entityNamesToKeep.size === 0) break
        }

        if (entityNamesToKeep.size === allEntities.size) {
            return this.noopTransform(
                `Drop entities that have no data in some column`
            )
        }

        const entityNamesToDrop = allEntities.difference(entityNamesToKeep)
        const droppedEntitiesStr = [...entityNamesToDrop].join(", ")
        return this.columnFilter(
            entityNameCol.slug,
            (rowEntityName) => entityNamesToKeep.has(rowEntityName as string),
            `Drop ${entityNamesToDrop.size} entities that have no data in some column: ${columnSlugs.join(", ")}.\nDropped entities: ${droppedEntitiesStr}`
        )
    }

    // Drop _all rows_ for an entity if all columns have at least one invalid or missing value for that entity.
    dropEntitiesThatHaveSomeMissingOrErrorValueInAllColumns(
        columnSlugs: ColumnSlug[]
    ): this {
        const indexesByEntityName = this.rowIndicesByEntityName
        const uniqTimes = new Set(this.allTimes)

        // entity names to iterate over
        const entityNamesToIterateOver = new Set(indexesByEntityName.keys())

        // set of entities we want to keep
        const entityNamesToKeep = new Set<string>()

        // total number of entities
        const entityCount = entityNamesToIterateOver.size

        // helper function to generate operation name
        const makeOpName = (entityNamesToKeep: Set<EntityName>): string => {
            const entityNamesToDrop =
                this.availableEntityNameSet.difference(entityNamesToKeep)
            const droppedEntitiesStr =
                entityNamesToDrop.size > 0
                    ? [...entityNamesToDrop].join(", ")
                    : "(None)"
            return `Drop entities that have some missing or error value in all column: ${columnSlugs.join(", ")}.\nDropped entities: ${droppedEntitiesStr}`
        }

        // Optimization: if there is a column that has a valid data entry for
        // every entity and every time, we are done
        for (const slug of columnSlugs) {
            const col = this.get(slug)

            if (
                col.numValues === entityCount * uniqTimes.size &&
                col.numErrorValues === 0
            ) {
                const entityNamesToKeep = new Set(indexesByEntityName.keys())

                return this.columnFilter(
                    this.entityNameSlug,
                    (rowEntityName) =>
                        entityNamesToKeep.has(rowEntityName as string),
                    makeOpName(entityNamesToKeep)
                )
            }
        }

        for (const slug of columnSlugs) {
            const col = this.get(slug)

            for (const entityName of entityNamesToIterateOver) {
                const indicesForEntityName = indexesByEntityName.get(entityName)
                if (!indicesForEntityName)
                    throw new Error("Unexpected: entity not found in index map")

                // Optimization: If the column is missing values for the entity,
                // we know we can't make a decision yet, so we skip this entity
                if (indicesForEntityName.length < uniqTimes.size) continue

                // Optimization: We don't care about the number of valid/error
                // values, we just need to know if there is at least one invalid value
                const hasSomeInvalidValueForEntityInCol =
                    indicesForEntityName.some(
                        (index) =>
                            !isNotErrorValue(
                                col.valuesIncludingErrorValues[index]
                            )
                    )

                // Optimization: If all values are valid, we know we want to keep this entity,
                // so we remove it from the entities to iterate over
                if (!hasSomeInvalidValueForEntityInCol) {
                    entityNamesToKeep.add(entityName)
                    entityNamesToIterateOver.delete(entityName)
                }
            }
        }

        return this.columnFilter(
            this.entityNameSlug,
            (rowEntityName) => entityNamesToKeep.has(rowEntityName as string),
            makeOpName(entityNamesToKeep)
        )
    }

    private sumsByTime(columnSlug: ColumnSlug): Map<number, number> {
        const timeValues = this.timeColumn.values
        const values = this.get(columnSlug).values as number[]
        if (timeValues.length !== values.length)
            // Throwing here may seem drastic but this will lead to an error in any case if the lengths are different
            // (can happen when dropping rows with errors is done incorrectly).
            // When it happens then throwing here is an easier to diagnose error
            throw Error(
                `Tried to run sumsByTime when timeValues (${timeValues.length}) and values (${values.length}) had different length`
            )
        const map = new Map<number, number>()
        timeValues.forEach((time, index) =>
            map.set(time, (map.get(time) ?? 0) + values[index])
        )
        return map
    }

    // todo: this needs tests (and/or drop in favor of someone else's package)
    // Shows how much each entity contributed to the given column for each time period
    toPercentageFromEachEntityForEachTime(columnSlug: ColumnSlug): this {
        if (!this.has(columnSlug)) return this
        const timeColumn = this.timeColumn
        const col = this.get(columnSlug)
        const timeTotals = this.sumsByTime(columnSlug)
        const timeValues = timeColumn.values
        const newDefs = replaceDef(this.defs, [
            toPercentageColumnDef(col.def, ColumnTypeNames.RelativePercentage),
        ])
        const newColumnStore: CoreColumnStore = {
            ...this.columnStore,
            [columnSlug]: this.columnStore[columnSlug].map((val, index) => {
                const timeTotal = timeTotals.get(timeValues[index])
                if (timeTotal === 0) return ErrorValueTypes.DivideByZeroError
                return (100 * (val as number)) / timeTotal!
            }),
        }
        return this.transform(
            newColumnStore,
            newDefs,
            `Transformed ${columnSlug} column to be % contribution of each entity for that time`,
            TransformType.UpdateColumnDefsAndApply
        )
    }

    // If you want to see how much each column contributed to the entity for that year, use this.
    // NB: Uses absolute value. So if one entity added 100, and another -100, they both would have contributed "50%" to that year.
    // Otherwise we'd have NaN.
    toPercentageFromEachColumnForEachEntityAndTime(
        columnSlugs: ColumnSlug[]
    ): this {
        columnSlugs = columnSlugs.filter((slug) => this.has(slug))
        if (!columnSlugs.length) return this

        const newDefs = this.defs.map((def) => {
            if (columnSlugs.includes(def.slug))
                return toPercentageColumnDef(
                    def,
                    ColumnTypeNames.RelativePercentage
                )
            return def
        })

        const columnStore = this.columnStore
        const columnStorePatch: CoreColumnStore = {}

        const totals = new Array(this.numRows).fill(0).map((__, i) =>
            _.sumBy(columnSlugs, (slug) => {
                const value = columnStore[slug][i]
                return _.isNumber(value) ? Math.abs(value) : 0
            })
        )

        columnSlugs.forEach((slug) => {
            columnStorePatch[slug] = columnStore[slug].map((value, i) => {
                const total = totals[i]
                if (!_.isNumber(value) || !_.isNumber(total)) return value
                if (total === 0) return ErrorValueTypes.DivideByZeroError
                return (100 * Math.abs(value)) / total
            })
        })

        const newColumnStore = {
            ...columnStore,
            ...columnStorePatch,
        }

        return this.transform(
            newColumnStore,
            newDefs,
            `Transformed columns from absolute numbers to % of abs sum of ${columnSlugs.join(
                ","
            )} `,
            TransformType.UpdateColumnDefs
        )
    }

    // todo: this needs tests (and/or drop in favor of someone else's package)
    // If you wanted to build a table showing something like GDP growth relative to 1950, use this.
    toTotalGrowthForEachColumnComparedToStartTime(
        startTimeBound: TimeBound,
        columnSlugs: ColumnSlug[]
    ): this {
        if (this.timeColumn.isMissing) return this
        const timeColumnSlug = this.timeColumn.slug
        const newDefs = this.defs.map((def) => {
            if (columnSlugs.includes(def.slug))
                return toPercentageColumnDef(
                    def,
                    ColumnTypeNames.PercentChangeOverTime
                )
            return def
        })
        const newRows = Object.values(
            _.groupBy(this.sortedByTime.rows, (row) => row[this.entityNameSlug])
        ).flatMap((rowsForSingleEntity) => {
            columnSlugs.forEach((valueSlug) => {
                let comparisonValue: number
                rowsForSingleEntity = rowsForSingleEntity.map(
                    (row: Readonly<OwidRow>) => {
                        const newRow = {
                            ...row,
                        }

                        const value = row[valueSlug]

                        if (row[timeColumnSlug] < startTimeBound) {
                            newRow[valueSlug] =
                                ErrorValueTypes.MissingValuePlaceholder
                        } else if (!_.isNumber(value)) {
                            newRow[valueSlug] =
                                ErrorValueTypes.NaNButShouldBeNumber
                        } else if (comparisonValue !== undefined) {
                            // Note: comparisonValue can be negative!
                            // +value / -comparisonValue = negative growth, which is incorrect.
                            newRow[valueSlug] =
                                (100 * (value - comparisonValue)) /
                                Math.abs(comparisonValue)
                        } else if (value === 0) {
                            newRow[valueSlug] =
                                ErrorValueTypes.MissingValuePlaceholder
                        } else {
                            comparisonValue = value
                            newRow[valueSlug] = 0
                        }

                        return newRow
                    }
                )
            })
            return rowsForSingleEntity
        })

        return this.transform(
            newRows,
            newDefs,
            `Transformed columns from absolute values to % of time ${startTimeBound} for columns ${columnSlugs.join(
                ","
            )} `,
            TransformType.UpdateColumnDefs
        )
    }

    keepMinTimeAndMaxTimeForEachEntityOnly(): this {
        const indexMap = this.rowIndicesByEntityName
        const timeColumn = this.timeColumn
        if (timeColumn.isMissing) return this
        const timeValues = timeColumn.valuesIncludingErrorValues
        const matchingIndices = new Set<number>()
        indexMap.forEach((indices) =>
            [_.minBy, _.maxBy]
                .map((f) => f(indices, (index) => timeValues[index]))
                .filter(isPresent)
                .forEach((index) => matchingIndices.add(index))
        )
        return this.columnFilter(
            timeColumn.slug,
            (row, index) => matchingIndices.has(index),
            `Keep minTime & maxTime rows only for each entity`
        )
    }

    private getAverageAnnualChangeIndicesByEntity(
        columnSlugs: ColumnSlug[]
    ): Map<EntityName, [number, number]> {
        const columns = columnSlugs.map((slug) => this.get(slug))
        const indexMap = this.rowIndicesByEntityName
        const timeValues = this.timeColumn.valuesIncludingErrorValues

        // Find indices of min & max rows
        const entityNameToIndices = new Map<EntityName, [number, number]>()
        indexMap.forEach((indices, entityName) => {
            // We are discarding every row which contains a 0 for any columnSlug.
            // Technically, to be more correct, we should support distinct min/max indices for each
            // columnSlug, but that only makes a tiny difference in a tiny subset of charts.
            const nonZeroValueIndices = indices.filter((index) =>
                columns.every((col) => {
                    const value = col.valuesIncludingErrorValues[index]
                    return _.isNumber(value) && value !== 0
                })
            )
            const minIndex = _.minBy(
                nonZeroValueIndices,
                (index) => timeValues[index]
            )
            const maxIndex = _.maxBy(indices, (index) => timeValues[index])
            if (minIndex === undefined || maxIndex === undefined) return

            const allValuePairsHaveDistinctTime = columns.every((col) => {
                const originalTimes =
                    this.columnStore[col.originalTimeColumnSlug]
                return originalTimes[minIndex] !== originalTimes[maxIndex]
            })
            if (allValuePairsHaveDistinctTime)
                entityNameToIndices.set(entityName, [minIndex, maxIndex])
        })

        return entityNameToIndices
    }

    toAverageAnnualChangeForEachEntity(columnSlugs: ColumnSlug[]): this {
        columnSlugs = columnSlugs.filter((slug) => this.has(slug))
        if (
            this.timeColumn.isMissing ||
            !(this.timeColumn instanceof ColumnTypeMap.Year) ||
            columnSlugs.length === 0
        )
            return this

        const columns = columnSlugs.map((slug) => this.get(slug))
        const entityNameToIndices =
            this.getAverageAnnualChangeIndicesByEntity(columnSlugs)

        // Overwrite table rows
        const rows: OwidRow[] = []
        entityNameToIndices.forEach((indices) => {
            const [startRow, endRow] = this.rowsAt(indices)

            const newRow: OwidRow = { ...endRow }
            columns.forEach((col) => {
                const timeSlug = col.originalTimeColumnSlug

                const startTime = startRow[timeSlug]
                const endTime = endRow[timeSlug]
                const yearsElapsed = endTime - startTime

                const startValue = startRow[col.slug]
                const endValue = endRow[col.slug]

                // Update to average annual change
                newRow[col.slug] = cagr(startValue, endValue, yearsElapsed)

                // Add original start time column
                const startTimeSlug = makeOriginalStartTimeSlugFromColumnSlug(
                    col.slug
                )
                newRow[startTimeSlug] = startTime
            })

            rows.push(newRow)
        })

        const newDefs: CoreColumnDef[] = [
            ...replaceDef(
                this.defs,
                columns.map((col) =>
                    toPercentageColumnDef(
                        col.def,
                        ColumnTypeNames.PercentChangeOverTime
                    )
                )
            ),
            ...columns.map((col) => {
                return {
                    ...this.timeColumn.def,
                    slug: makeOriginalStartTimeSlugFromColumnSlug(col.slug),
                    derivedFrom: {
                        columnSlug: col.slug,
                        relationship: "originalStartTime",
                    },
                } satisfies OwidColumnDef
            }),
        ]

        return this.transform(
            rows,
            newDefs,
            `Average annual change for columns: ${columnSlugs.join(", ")}`,
            TransformType.UpdateRows
        )
    }

    toPrettyCsv(options?: {
        excludeColumns?: ColumnSlug[]
        sortBy?: [ColumnSlug] | [ColumnSlug, ColumnSlug]
        useShortNames?: boolean
    }): string {
        const {
            excludeColumns = [this.entityIdSlug],
            sortBy = this.timeColumn.isMissing
                ? [this.entityNameSlug]
                : [this.entityNameSlug, this.timeColumn.slug],
            useShortNames = false,
        } = options ?? {}

        const makeShortName = (name: string): string =>
            name.toLowerCase().replace(/\s+/g, "_")

        const getLabelForColumn = (col: OwidColumn): string => {
            const def = col.def
            return useShortNames
                ? (def.shortName ?? makeShortName(col.nonEmptyDisplayName))
                : col.nonEmptyDisplayName
        }

        const formatDataColumnName = (col: OwidColumn): string => {
            const def = col.def

            let label = getLabelForColumn(col)

            if (def.targetTime !== undefined) {
                const targetTime = col.formatTime(def.targetTime)
                label += useShortNames
                    ? `__in_${targetTime}`
                    : ` in ${targetTime}`
            }

            if (def.display?.isProjection)
                label += useShortNames ? "__projected" : " (Projected)"

            return label
        }

        const formatTimeColumnName = (col: TimeColumn): string => {
            const timeString = useShortNames
                ? makeShortName(col.intervalName)
                : col.intervalName

            if (col.def.derivedFrom?.relationship === "originalTime") {
                const dataSlug = col.def.derivedFrom.columnSlug
                const dataColumn = this.get(dataSlug)

                const suffix = useShortNames
                    ? `__original_${timeString.toLowerCase()}`
                    : ` (Original ${timeString})`

                return formatDataColumnName(dataColumn) + suffix
            }

            return timeString
        }

        const formatColumnName = (col: OwidColumn): string =>
            col instanceof TimeColumn
                ? formatTimeColumnName(col)
                : formatDataColumnName(col)

        return this.dropColumns(excludeColumns)
            .sortBy(sortBy)
            .toCsv({ formatColumnName })
    }

    toCsv(options?: {
        delimiter?: string
        formatColumnName?: (col: OwidColumn) => string
    }): string {
        const {
            delimiter = ",",
            formatColumnName = (col: OwidColumn): string => col.slug,
        } = options ?? {}

        const header = this.columnsAsArray.map(formatColumnName)

        const body = this.rows.map((row) =>
            this.columnsAsArray.map((col) => {
                const value = row[col.slug]
                return isNotErrorValue(value)
                    ? (col.formatForCsv(value) ?? "")
                    : ""
            })
        )

        return dsvFormat(delimiter).formatRows([header, ...body])
    }

    @imemo get entityNameColorIndex(): Map<EntityName, Color> {
        return this.valueIndex(
            this.entityNameSlug,
            OwidTableSlugs.EntityColor
        ) as Map<EntityName, Color>
    }

    getColorForEntityName(entityName: EntityName): Color | undefined {
        return this.entityNameColorIndex.get(entityName)
    }

    @imemo get columnDisplayNameToColorMap(): Map<string, Color> {
        return new Map(
            this.columnsAsArray
                .filter((col) => col.def.color)
                .map((col) => [col.displayName, col.def.color!])
        )
    }

    // This assumes the table is sorted where the times for entity names go in asc order.
    // The whole table does not have to be sorted by time.
    getLatestValueForEntity(
        entityName: EntityName,
        columnSlug: ColumnSlug
    ): CoreValueType | undefined {
        const indices = this.rowIndicesByEntityName.get(entityName)
        if (!indices) return undefined
        const values = this.get(columnSlug).valuesIncludingErrorValues
        const descending = indices.toReversed()
        const index = descending.find(
            (index) => !(values[index] instanceof ErrorValue)
        )
        return index !== undefined ? values[index] : undefined
    }

    entitiesWith(columnSlugs: ColumnSlug[]): Set<EntityName> {
        if (!columnSlugs.length) return new Set()
        if (columnSlugs.length === 1)
            return new Set(this.get(columnSlugs[0]).uniqEntityNames)

        return intersectionOfSets<EntityName>(
            columnSlugs.map((slug) => new Set(this.get(slug).uniqEntityNames))
        )
    }

    // Runs an interpolation provider over each entity group of a table that is
    // already sorted by [entityName, time]. Shared by tolerance and linear interpolation.
    private interpolateColumnByEntityGroups<K extends InterpolationContext>(
        sortedTable: this,
        columnSlug: ColumnSlug,
        rowTimes: Time[],
        groupBoundaries: number[],
        interpolation: InterpolationProvider<K>,
        context: K,
        existingOriginalTimeSlug?: ColumnSlug
    ): { values: CoreValueType[]; times: Time[] } {
        const col = sortedTable.get(columnSlug)
        const validIndices = col.validRowIndices
        const newValues = col.valuesIncludingErrorValues.slice()
        const newTimes = buildInitialTimes(
            sortedTable,
            rowTimes,
            existingOriginalTimeSlug
        )

        const numGroups = groupBoundaries.length - 1
        for (let g = 0; g < numGroups; g++) {
            interpolation(
                newValues,
                newTimes,
                validIndices,
                context,
                groupBoundaries[g],
                groupBoundaries[g + 1],
                rowTimes
            )
        }

        return { values: newValues, times: newTimes }
    }

    interpolateColumnWithTolerance(
        columnSlug: ColumnSlug,
        options: ToleranceOptions = {}
    ): this {
        return this.interpolateColumnsWithTolerance([
            { columnSlug, ...options },
        ])
    }

    interpolateColumnsWithTolerance(
        columns: ColumnToleranceConfig[],
        defaultOptions: ToleranceOptions = {}
    ): this {
        if (!columns.length) return this

        const { activeColumns, needsComplete } = this.resolveToleranceColumns(
            columns,
            defaultOptions
        )
        if (!activeColumns.length) return this

        const timeColumnOfTable = !this.timeColumn.isMissing
            ? this.timeColumn
            : // CovidTable does not have a day or year column so we need to use time.
              this.get(OwidTableSlugs.Time)

        // Fast-path: when no column needs `complete()`, check if all active columns
        // have infinite tolerance with closest strategy and at most 1 valid value
        // per entity (e.g. continent), which can be filled in O(N) without sorting.
        if (!needsComplete) {
            const unsortedResult = this.tryInterpolateSingleValuePerEntity(
                activeColumns,
                timeColumnOfTable.slug,
                timeColumnOfTable.def
            )
            if (unsortedResult) return unsortedResult
        }

        const preparedTable = needsComplete
            ? this.complete([this.entityNameSlug, timeColumnOfTable.slug])
            : this.sortBy([this.entityNameSlug, timeColumnOfTable.slug])

        const rowTimes = preparedTable.get(timeColumnOfTable.slug)
            .valuesIncludingErrorValues as Time[]
        const groupBoundaries = preparedTable.groupBoundaries(
            this.entityNameSlug
        )

        const updatedColumnStore: CoreColumnStore = {
            ...preparedTable.columnStore,
        }

        for (const {
            columnSlug,
            tolerance,
            toleranceStrategy,
            originalTimeSlug,
        } of activeColumns) {
            const { values, times } = this.interpolateColumnByEntityGroups(
                preparedTable,
                columnSlug,
                rowTimes,
                groupBoundaries,
                toleranceInterpolation,
                makeToleranceContext(tolerance, toleranceStrategy),
                originalTimeSlug
            )
            updatedColumnStore[columnSlug] = values
            updatedColumnStore[originalTimeSlug] = times
        }

        const defs = this.appendOriginalTimeDefs(
            preparedTable,
            activeColumns,
            timeColumnOfTable.def
        )
        const description =
            activeColumns.length === 1
                ? `Interpolated values in column ${activeColumns[0].columnSlug} with tolerance ${activeColumns[0].tolerance} and appended column ${activeColumns[0].originalTimeSlug} with the original times`
                : `Interpolated values in ${activeColumns.length} columns with tolerance`

        return preparedTable.transform(
            updatedColumnStore,
            defs,
            description,
            TransformType.UpdateColumnDefs
        )
    }

    private resolveToleranceColumns(
        columns: ColumnToleranceConfig[],
        defaultOptions: ToleranceOptions
    ): {
        activeColumns: ResolvedToleranceColumn[]
        needsComplete: boolean
    } {
        const activeColumns: ResolvedToleranceColumn[] = []
        const seenSlugs = new Set<ColumnSlug>()
        let needsComplete = false

        for (const config of columns) {
            const { columnSlug } = config
            if (seenSlugs.has(columnSlug) || !this.has(columnSlug)) continue
            seenSlugs.add(columnSlug)

            const column = this.get(columnSlug)
            const tolerance =
                config.toleranceOverride ??
                defaultOptions.toleranceOverride ??
                column.tolerance ??
                0

            // Tolerance === 0 is a no-op because `column.originalTimeColumn`
            // already falls back to `table.timeColumn`.
            if (!tolerance) continue

            const toleranceStrategy =
                config.toleranceStrategyOverride ??
                defaultOptions.toleranceStrategyOverride ??
                column.toleranceStrategy ??
                ToleranceStrategy.closest
            const rowMode =
                config.rowMode ??
                defaultOptions.rowMode ??
                ToleranceRowMode.ExpandRows

            if (rowMode === ToleranceRowMode.ExpandRows) needsComplete = true

            activeColumns.push({
                columnSlug,
                tolerance,
                toleranceStrategy,
                rowMode,
                originalTimeSlug:
                    makeOriginalTimeSlugFromColumnSlug(columnSlug),
            })
        }

        return { activeColumns, needsComplete }
    }

    private appendOriginalTimeDefs(
        table: this,
        activeColumns: ResolvedToleranceColumn[],
        timeColumnDef: OwidColumnDef
    ): OwidColumnDef[] {
        const newOriginalTimeDefs: OwidColumnDef[] = []
        const existingDefSlugs = new Set(table.columnSlugs)

        for (const { columnSlug, originalTimeSlug } of activeColumns) {
            if (!existingDefSlugs.has(originalTimeSlug)) {
                existingDefSlugs.add(originalTimeSlug)
                newOriginalTimeDefs.push({
                    ...timeColumnDef,
                    slug: originalTimeSlug,
                    display: { includeInTable: false },
                    derivedFrom: { columnSlug, relationship: "originalTime" },
                })
            }
        }

        return newOriginalTimeDefs.length
            ? [...table.defs, ...newOriginalTimeDefs]
            : table.defs
    }

    private tryInterpolateSingleValuePerEntity(
        activeColumns: ResolvedToleranceColumn[],
        timeColumnSlug: ColumnSlug,
        timeColumnDef: OwidColumnDef
    ): this | undefined {
        for (const spec of activeColumns) {
            if (
                spec.tolerance !== Infinity ||
                spec.toleranceStrategy !== ToleranceStrategy.closest
            ) {
                return undefined
            }
        }

        const entityValues = this.get(this.entityNameSlug)
            .valuesIncludingErrorValues as EntityName[]
        const rowTimes = this.get(timeColumnSlug)
            .valuesIncludingErrorValues as Time[]
        const numRows = this.numRows

        const indexByEntityPerCol: Map<EntityName, number>[] = []
        for (const spec of activeColumns) {
            const col = this.get(spec.columnSlug)
            const validIndices = col.validRowIndices
            const indexByEntity = new Map<EntityName, number>()
            for (const idx of validIndices) {
                const entity = entityValues[idx]
                if (indexByEntity.has(entity)) {
                    return undefined
                }
                indexByEntity.set(entity, idx)
            }
            indexByEntityPerCol.push(indexByEntity)
        }

        const updatedColumnStore: CoreColumnStore = { ...this.columnStore }

        for (let ci = 0; ci < activeColumns.length; ci++) {
            const { columnSlug, originalTimeSlug } = activeColumns[ci]
            const indexByEntity = indexByEntityPerCol[ci]
            const srcValues = this.get(columnSlug).valuesIncludingErrorValues
            const srcOrigTimes = this.has(originalTimeSlug)
                ? this.get(originalTimeSlug).valuesIncludingErrorValues
                : undefined

            const newValues = new Array<CoreValueType>(numRows)
            const newTimes = new Array<Time>(numRows)

            for (let r = 0; r < numRows; r++) {
                const srcIdx = indexByEntity.get(entityValues[r])
                if (srcIdx !== undefined) {
                    newValues[r] = srcValues[srcIdx]
                    const origT = srcOrigTimes
                        ? srcOrigTimes[srcIdx]
                        : undefined
                    newTimes[r] =
                        origT !== undefined && isNotErrorValue(origT)
                            ? (origT as Time)
                            : rowTimes[srcIdx]
                } else {
                    newValues[r] = ErrorValueTypes.NoValueWithinTolerance
                    newTimes[r] = rowTimes[r]
                }
            }

            updatedColumnStore[columnSlug] = newValues
            updatedColumnStore[originalTimeSlug] = newTimes
        }

        const defs = this.appendOriginalTimeDefs(
            this,
            activeColumns,
            timeColumnDef
        )

        return this.transform(
            updatedColumnStore,
            defs,
            `Interpolated ${activeColumns.length} single-value-per-entity column(s) with infinite tolerance`,
            TransformType.UpdateColumnDefs
        )
    }

    interpolateColumnLinearly(
        columnSlug: ColumnSlug,
        extrapolate: boolean = false
    ): this {
        // If the column doesn't exist, return the table unchanged.
        if (!this.has(columnSlug)) return this

        const column = this.get(columnSlug)
        const columnDef = column.def

        const maybeTimeColumnSlug =
            getOriginalTimeColumnSlug(this, columnSlug) ??
            timeColumnSlugFromColumnDef(columnDef)
        const timeColumn =
            this.get(maybeTimeColumnSlug) ?? this.get(OwidTableSlugs.Time) // CovidTable does not have a day or year column so we need to use time.

        const originalColumnSlug =
            makeOriginalValueSlugFromColumnSlug(columnSlug)
        const originalColumnDef: OwidColumnDef = {
            ...columnDef,
            slug: originalColumnSlug,
            display: { includeInTable: false },
            derivedFrom: { columnSlug, relationship: "originalValue" },
        }

        // todo: we can probably do this once early in the pipeline so we dont have to do it again since complete and sort can be expensive.
        const withAllRows = this.complete([
            this.entityNameSlug,
            timeColumn.slug,
        ])

        const rowTimes = withAllRows.get(timeColumn.slug)
            .valuesIncludingErrorValues as Time[]
        const groupBoundaries = withAllRows.groupBoundaries(this.entityNameSlug)

        const interpolationResult = this.interpolateColumnByEntityGroups(
            withAllRows,
            columnSlug,
            rowTimes,
            groupBoundaries,
            linearInterpolation,
            { extrapolateAtStart: extrapolate, extrapolateAtEnd: extrapolate }
        )

        const originalValues = withAllRows.has(originalColumnSlug)
            ? withAllRows.columnStore[originalColumnSlug]
            : withAllRows.columnStore[columnSlug]

        const columnStore = {
            ...withAllRows.columnStore,
            [originalColumnSlug]: originalValues,
            [columnSlug]: interpolationResult.values,
        }

        return this.transform(
            columnStore,
            [
                ...this.defs,
                originalColumnDef,
                {
                    ...timeColumn.def,
                },
            ],
            `Interpolated values in column ${columnSlug} linearly and appended column ${originalColumnSlug} with the original values`,
            TransformType.UpdateColumnDefs
        )
    }

    interpolateColumnsByClosestTimeMatch(
        columnSlugA: ColumnSlug,
        columnSlugB: ColumnSlug
    ): this {
        if (!this.has(columnSlugA) || !this.has(columnSlugB)) return this

        const columnA = this.get(columnSlugA)
        const columnB = this.get(columnSlugB)

        const toleranceA = columnA.tolerance ?? 0
        const toleranceB = columnB.tolerance ?? 0

        // If the columns are of mismatching time types, then we can't do any time matching.
        // This can happen when we have a ScatterPlot with days in one column, and a column with
        // xOverrideYear.
        // We also don't need to do any time matching when the tolerance of both columns is 0.
        if (
            this.timeColumn.isMissing ||
            this.timeColumn.slug !== columnA.originalTimeColumnSlug ||
            this.timeColumn.slug !== columnB.originalTimeColumnSlug ||
            (toleranceA === 0 && toleranceB === 0)
        ) {
            return this
        }

        const maxDiff = Math.max(toleranceA, toleranceB)

        const withAllRows = this.complete([
            this.entityNameSlug,
            this.timeColumn.slug,
        ])

        // Existing columns
        const valuesA = withAllRows.get(columnA.slug).valuesIncludingErrorValues
        const valuesB = withAllRows.get(columnB.slug).valuesIncludingErrorValues
        const times = withAllRows.timeColumn
            .valuesIncludingErrorValues as Time[]

        // New columns
        const newValuesA = new Array(times.length).fill(
            ErrorValueTypes.NoValueWithinTolerance
        )
        const newValuesB = new Array(times.length).fill(
            ErrorValueTypes.NoValueWithinTolerance
        )
        const newTimesA = new Array(times.length).fill(
            ErrorValueTypes.NoValueWithinTolerance
        )
        const newTimesB = new Array(times.length).fill(
            ErrorValueTypes.NoValueWithinTolerance
        )

        const groupBoundaries = withAllRows.groupBoundaries(this.entityNameSlug)

        for (let i = 1; i < groupBoundaries.length; i++) {
            const startIndex = groupBoundaries[i - 1]
            const endIndex = groupBoundaries[i]
            const numRows = endIndex - startIndex

            const availableTimesA = []
            const availableTimesB = []

            for (let index = startIndex; index < endIndex; index++) {
                if (isNotErrorValue(valuesA[index]))
                    availableTimesA.push(times[index])
                if (isNotErrorValue(valuesB[index]))
                    availableTimesB.push(times[index])
            }

            if (availableTimesA.length === 0 || availableTimesB.length === 0) {
                // If one of the columns has no values, we can't do any interpolation
                continue
            }
            if (
                availableTimesA.length === numRows &&
                availableTimesB.length === numRows
            ) {
                // If all values are available, we can skip the interpolation and just copy all values
                for (let index = startIndex; index < endIndex; index++) {
                    newValuesA[index] = valuesA[index]
                    newValuesB[index] = valuesB[index]
                    newTimesA[index] = times[index]
                    newTimesB[index] = times[index]
                }
                continue
            }

            const timePairs = getClosestTimePairs(
                availableTimesA,
                availableTimesB,
                maxDiff
            )
            const timeAtoTimeB = new Map(timePairs)
            const pairedTimesInA = sortNumeric(Array.from(timeAtoTimeB.keys()))

            for (let index = startIndex; index < endIndex; index++) {
                const currentTime = times[index]

                const candidateTimeA = sortedFindClosest(
                    pairedTimesInA,
                    currentTime
                )
                if (candidateTimeA === undefined) continue

                if (Math.abs(currentTime - candidateTimeA) > toleranceA)
                    continue

                const candidateTimeB = timeAtoTimeB.get(candidateTimeA)

                if (
                    candidateTimeB === undefined ||
                    Math.abs(currentTime - candidateTimeB) > toleranceB
                ) {
                    continue
                }

                const candidateIndexA = sortedFindClosestIndex(
                    times,
                    candidateTimeA,
                    startIndex,
                    endIndex
                )

                const candidateIndexB = sortedFindClosestIndex(
                    times,
                    candidateTimeB,
                    startIndex,
                    endIndex
                )

                newValuesA[index] = valuesA[candidateIndexA]
                newValuesB[index] = valuesB[candidateIndexB]
                newTimesA[index] = times[candidateIndexA]
                newTimesB[index] = times[candidateIndexB]
            }
        }

        const originalTimeColumnASlug = makeOriginalTimeSlugFromColumnSlug(
            columnA.slug
        )
        const originalTimeColumnBSlug = makeOriginalTimeSlugFromColumnSlug(
            columnB.slug
        )

        const columnStore = {
            ...withAllRows.columnStore,
            [columnA.slug]: newValuesA,
            [columnB.slug]: newValuesB,
            [originalTimeColumnASlug]: newTimesA,
            [originalTimeColumnBSlug]: newTimesB,
        }

        return withAllRows.transform(
            columnStore,
            [
                ...withAllRows.defs,
                {
                    ...withAllRows.timeColumn.def,
                    slug: originalTimeColumnASlug,
                    derivedFrom: {
                        columnSlug: columnA.slug,
                        relationship: "originalTime",
                    },
                },
                {
                    ...withAllRows.timeColumn.def,
                    slug: originalTimeColumnBSlug,
                    derivedFrom: {
                        columnSlug: columnB.slug,
                        relationship: "originalTime",
                    },
                },
            ],
            `Interpolated values`,
            TransformType.UpdateColumnDefs
        )
    }

    sampleEntityName(howMany = 1): any[] {
        return this.availableEntityNames.slice(0, howMany)
    }

    get isBlank(): boolean {
        return !this.numRows
    }
}

interface ResolvedToleranceColumn {
    columnSlug: ColumnSlug
    tolerance: number
    toleranceStrategy: ToleranceStrategy
    rowMode: ToleranceRowMode
    originalTimeSlug: ColumnSlug
}

function makeToleranceContext(
    tolerance: number,
    toleranceStrategy: ToleranceStrategy
): ToleranceInterpolationContext {
    const interpolateInBothDirections =
        !toleranceStrategy || toleranceStrategy === ToleranceStrategy.closest
    const interpolateBackwards =
        interpolateInBothDirections ||
        toleranceStrategy === ToleranceStrategy.backwards
    const interpolateForwards =
        interpolateInBothDirections ||
        toleranceStrategy === ToleranceStrategy.forwards
    return {
        timeToleranceBackwards: interpolateBackwards ? tolerance : 0,
        timeToleranceForwards: interpolateForwards ? tolerance : 0,
    }
}

function buildInitialTimes(
    table: OwidTable,
    rowTimes: Time[],
    existingOriginalTimeSlug?: ColumnSlug
): Time[] {
    if (!existingOriginalTimeSlug || !table.has(existingOriginalTimeSlug)) {
        return rowTimes.slice()
    }
    const existingOrigTimes = table.get(
        existingOriginalTimeSlug
    ).valuesIncludingErrorValues
    const numRows = rowTimes.length
    const newTimes = new Array<Time>(numRows)
    for (let r = 0; r < numRows; r++) {
        const t = existingOrigTimes[r]
        newTimes[r] = isNotErrorValue(t) ? (t as Time) : rowTimes[r]
    }
    return newTimes
}

const BLANK_TABLE_MESSAGE = `Table is empty.`

// This just assures that even an emtpty OwidTable will have an entityName column. Probably a cleaner way to do this pattern (add a defaultColumns prop??)
export const BlankOwidTable = (
    tableSlug = `blankOwidTable`,
    extraTableDescription = ""
): OwidTable =>
    new OwidTable(
        undefined,
        [
            { slug: OwidTableSlugs.EntityName },
            { slug: OwidTableSlugs.Year, type: ColumnTypeNames.Year },
        ],
        {
            tableDescription: BLANK_TABLE_MESSAGE + extraTableDescription,
            tableSlug,
        }
    )
