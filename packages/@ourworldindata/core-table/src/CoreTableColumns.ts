import * as _ from "lodash-es"
import {
    anyToString,
    formatYear,
    formatDay,
    convertDaysSinceEpochToDate,
    convertDateToDaysSinceEpoch,
    plainUtcTimestamp,
    withUniformSpacing,
    sortNumeric,
    omitUndefinedValues,
    isPresent,
    dayjs,
    OwidSource,
    formatValue,
    checkIsVeryShortUnit,
    TickFormattingOptions,
    OwidVariableDisplayConfigInterface,
    ColumnSlug,
    PrimitiveType,
    imemo,
    ToleranceStrategy,
    IndicatorTitleWithFragments,
    stripOuterParentheses,
    getTimeInterval,
    getAttributionShortFromVariable,
    isNegativeInfinity,
    isPositiveInfinity,
} from "@ourworldindata/utils"
import { CoreTable } from "./CoreTable.js"
import type { OwidTable } from "./OwidTable.js"
import {
    Time,
    JsTypes,
    CoreValueType,
    ColumnTypeNames,
    CoreColumnDef,
    OwidColumnDef,
    EntityName,
    IndicatorAnnotation,
    OwidVariableRow,
    ErrorValue,
    OwidVariableRoundingMode,
    TimeInterval,
} from "@ourworldindata/types"
import { ErrorValueTypes, isNotErrorValue } from "./ErrorValues.js"
import {
    getOriginalStartTimeColumnSlug,
    getOriginalTimeColumnSlug,
    getOriginalValueColumnSlug,
} from "./OwidTableUtil.js"
import * as R from "remeda"

export abstract class AbstractCoreColumn<
    JS_TYPE extends PrimitiveType,
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> {
    def: DEF_TYPE
    table: TABLE_TYPE

    constructor(table: TABLE_TYPE, def: DEF_TYPE) {
        this.table = table
        this.def = def
    }

    abstract jsType: JsTypes

    parse(val: unknown): any {
        return val
    }

    /** Type guard to check if this column belongs to an OwidTable */
    private isOwidColumn(): this is AbstractCoreColumn<
        JS_TYPE,
        OwidTable,
        OwidColumnDef
    > {
        return this.table.isOwidTable()
    }

    @imemo get isMissing(): boolean {
        return this instanceof MissingColumn
    }

    @imemo get isTimeColumn(): boolean {
        return this instanceof TimeColumn
    }

    @imemo get hasNumberFormatting(): boolean {
        return this instanceof AbstractColumnWithNumberFormatting
    }

    // todo: migrate from unitConversionFactor to computed columns instead. then delete this.
    // note: unitConversionFactor is used >400 times in charts and >800 times in variables!!!
    @imemo get unitConversionFactor(): number {
        return this.display?.conversionFactor ?? 1
    }

    @imemo get isAllIntegers(): boolean {
        return false
    }

    @imemo get tolerance(): number {
        return this.display?.tolerance ?? this.def.tolerance ?? 0
    }

    @imemo get toleranceStrategy(): ToleranceStrategy | undefined {
        return this.def.toleranceStrategy
    }

    @imemo get display(): OwidVariableDisplayConfigInterface | undefined {
        return this.def.display
    }

    @imemo get annotations(): IndicatorAnnotation[] {
        if (!this.isOwidColumn()) return []
        return this.def.annotations ?? []
    }

    @imemo get timeInterval(): TimeInterval {
        return getTimeInterval(this.display)
    }

    abstract formatValue(
        value: unknown,
        options?: TickFormattingOptions
    ): string

    formatValueShortWithAbbreviations(
        value: unknown,
        options?: TickFormattingOptions
    ): string {
        return this.formatValue(value, options)
    }

    formatValueShort(value: unknown, options?: TickFormattingOptions): string {
        return this.formatValue(value, options)
    }

    formatValueLong(value: unknown, options?: TickFormattingOptions): string {
        return this.formatValue(value, options)
    }

    formatForTick(value: unknown, options?: TickFormattingOptions): string {
        return this.formatValueShort(value, options)
    }

    // A method for formatting for CSV
    formatForCsv(value: JS_TYPE): string {
        return anyToString(value)
    }

    formatTime(time: number): string {
        return this.originalTimeColumn.formatValue(time)
    }

    formatTimeShort(time: number): string {
        return this.formatTime(time)
    }

    /** Where the period a time value stands for ends, formatted short */
    formatTimeShortEnd(time: number): string {
        return this.formatTimeShort(time)
    }

    /** Formats a start/end time pair */
    formatTimeRange(startTime: number, endTime: number): string {
        return `${this.formatTime(startTime)} to ${this.formatTime(endTime)}`
    }

    /** Formats a start/end time pair as a comparison of two time points */
    formatTimeComparison(startTime: number, endTime: number): string {
        return `${this.formatTime(startTime)} vs. ${this.formatTime(endTime)}`
    }

    @imemo get roundingMode(): OwidVariableRoundingMode {
        return (
            this.display?.roundingMode ?? OwidVariableRoundingMode.decimalPlaces
        )
    }

    @imemo get roundsToFixedDecimals(): boolean {
        return this.roundingMode === OwidVariableRoundingMode.decimalPlaces
    }

    @imemo get roundsToSignificantFigures(): boolean {
        return this.roundingMode === OwidVariableRoundingMode.significantFigures
    }

    @imemo get numDecimalPlaces(): number {
        return this.display?.numDecimalPlaces ?? 2
    }

    @imemo get numSignificantFigures(): number {
        return this.display?.numSignificantFigures ?? 3
    }

    @imemo get unit(): string | undefined {
        const unit = this.display?.unit ?? this.def.unit
        return unit?.trim()
    }

    @imemo get shortUnit(): string | undefined {
        const shortUnit =
            this.display?.shortUnit ?? this.def.shortUnit ?? undefined
        if (shortUnit !== undefined) return shortUnit

        const unit = this.unit

        if (!unit) return undefined

        if (unit.length < 3) return unit
        if (checkIsVeryShortUnit(unit[0])) return unit[0]

        return undefined
    }

    /**
     * Returns the full unit string for display, but only if it is different from the shortUnit.
     * This avoids redundant display of units when the short and full units are the same.
     * Also strips parentheses from the beginning and end of the unit.
     */
    @imemo get displayUnit(): string | undefined {
        // The unit is considered trivial if it is the same as the short unit
        const tooTrivial = this.unit === this.shortUnit
        const displayUnit = !tooTrivial ? this.unit : undefined

        // Remove parentheses from the beginning and end of the unit
        const strippedUnit = displayUnit
            ? stripOuterParentheses(displayUnit)
            : undefined

        return strippedUnit
    }

    // Returns a map where the key is a series slug such as "name" and the value is a set
    // of all the unique values that this column has for that particular series.
    getUniqueValuesGroupedBy(
        indexColumnSlug: ColumnSlug
    ): Map<PrimitiveType, Set<PrimitiveType>> {
        const map = new Map<PrimitiveType, Set<PrimitiveType>>()
        const values = this.values
        const indexValues = this.table.getValuesAtIndices(
            indexColumnSlug,
            this.validRowIndices
        ) as PrimitiveType[]
        indexValues.forEach((indexVal, index) => {
            if (!map.has(indexVal)) map.set(indexVal, new Set())
            map.get(indexVal)!.add(values[index])
        })
        return map
    }

    @imemo get description(): string | undefined {
        return this.def.description
    }

    @imemo get isEmpty(): boolean {
        return this.valuesIncludingErrorValues.length === 0
    }

    @imemo get name(): string {
        return this.def.name ?? this.def.slug
    }

    @imemo get nonEmptyName(): string {
        return this.def.name || this.def.slug
    }

    @imemo get displayName(): string {
        return (
            this.display?.name ??
            // this is a bit of an unusual fallback - if display.name is not given, titlePublic is the next best thing before name
            this.def.presentation?.titlePublic ??
            this.name ??
            ""
        )
    }

    @imemo get nonEmptyDisplayName(): string {
        return (
            this.display?.name ||
            // this is a bit of an unusual fallback - if display.name is not given, titlePublic is the next best thing before name
            this.def.presentation?.titlePublic ||
            this.nonEmptyName
        )
    }

    @imemo get titlePublicOrDisplayName(): IndicatorTitleWithFragments {
        return this.def.presentation?.titlePublic
            ? {
                  title: this.def.presentation?.titlePublic,
                  attributionShort: getAttributionShortFromVariable(this.def),
                  titleVariant: this.def.presentation?.titleVariant,
              }
            : { title: this.display?.name || this.name || "" }
    }

    @imemo get datasetId(): number | undefined {
        return this.def.datasetId
    }

    @imemo get datasetName(): string | undefined {
        return this.def.datasetName
    }

    // todo: is the isString necessary?
    @imemo get sortedUniqNonEmptyStringVals(): JS_TYPE[] {
        return Array.from(
            new Set(this.values.filter(R.isString).filter((i) => i))
        ).sort()
    }

    @imemo get slug(): string {
        return this.def.slug
    }

    @imemo get valuesToIndices(): Map<any, number[]> {
        const map = new Map<any, number[]>()
        this.valuesIncludingErrorValues.forEach((value, index) => {
            if (!map.has(value)) map.set(value, [])
            map.get(value)!.push(index)
        })
        return map
    }

    indicesWhere(value: JS_TYPE | JS_TYPE[]): any {
        const queries = Array.isArray(value) ? value : [value]
        return _.union(
            ...queries
                .map((val) => this.valuesToIndices.get(val))
                .filter(isPresent)
        )
    }

    // We approximate whether a column is parsed simply by looking at the first row.
    needsParsing(value: unknown): boolean {
        // Skip parsing if explicit flag is set
        if (this.def.skipParsing) return false

        // Never parse computeds. The computed should return the correct JS type. Ideally we can provide some error messaging around this.
        if (this.def.transform) return false

        // If we already tried to parse it and failed we consider it "parsed"
        if (value instanceof ErrorValue) return false

        // If the passed value is of the correct type consider the column parsed.
        if (typeof value === this.jsType) return false
        return true
    }

    @imemo get isProjection(): boolean {
        return !!this.display?.isProjection
    }

    @imemo get uniqValues(): JS_TYPE[] {
        const set = this.uniqValuesAsSet

        // Turn into array, faster than spread operator
        const arr = new Array(set.size)
        let i = 0
        set.forEach((val) => (arr[i++] = val))
        return arr
    }

    @imemo get uniqValuesAsSet(): Set<JS_TYPE> {
        return new Set(this.values)
    }

    /**
     * Returns all values including ErrorValues..
     * Normally you want just the valid values, like `[45000, 50000, ...]`. But sometimes you
     * need the ErrorValues too like `[45000, DivideByZeroError, 50000,...]`
     */
    @imemo get valuesIncludingErrorValues(): CoreValueType[] {
        const { table, slug } = this
        return table.has(slug) ? table.columnStore[slug] : []
    }

    @imemo get validRowIndices(): Int32Array {
        // Read the memoized getter once; going through it per element is slow
        const allValues = this.valuesIncludingErrorValues
        const indices = new Int32Array(allValues.length)
        let numValid = 0
        for (let i = 0; i < allValues.length; i++) {
            if (isNotErrorValue(allValues[i])) indices[numValid++] = i
        }
        return numValid === indices.length
            ? indices
            : indices.slice(0, numValid)
    }

    @imemo get values(): JS_TYPE[] {
        // Read the memoized getter once; going through it per element is slow
        const allValues = this.valuesIncludingErrorValues
        const values: JS_TYPE[] = []
        // eslint-disable-next-line @typescript-eslint/prefer-for-of
        for (let i = 0; i < allValues.length; i++) {
            const value = allValues[i]
            if (isNotErrorValue(value)) values.push(value as JS_TYPE)
        }
        return values
    }

    @imemo get originalTimeColumnSlug(): string {
        return getOriginalTimeColumnSlug(this.table, this.slug)
    }

    @imemo get originalTimeColumn(): CoreColumn {
        return this.table.get(this.originalTimeColumnSlug)
    }

    @imemo get originalStartTimeColumnSlug(): string {
        return getOriginalStartTimeColumnSlug(this.table, this.slug)
    }

    @imemo get originalStartTimeColumn(): CoreColumn {
        return this.table.get(this.originalStartTimeColumnSlug)
    }

    @imemo get originalTimes(): number[] {
        const { originalTimeColumnSlug } = this
        if (!originalTimeColumnSlug) return []
        return this.table.getValuesAtIndices(
            originalTimeColumnSlug,
            this.validRowIndices
        ) as number[]
    }

    @imemo get originalValueColumnSlug(): string | undefined {
        return getOriginalValueColumnSlug(this.table, this.slug)
    }

    @imemo get originalValues(): JS_TYPE[] {
        const { originalValueColumnSlug } = this
        if (!originalValueColumnSlug) return []
        return this.table.getValuesAtIndices(
            originalValueColumnSlug,
            this.validRowIndices
        ) as JS_TYPE[]
    }

    @imemo get minValue(): JS_TYPE | undefined {
        return _.min(this.values)
    }

    @imemo get maxValue(): JS_TYPE | undefined {
        return _.max(this.values)
    }

    @imemo get numErrorValues(): number {
        return this.valuesIncludingErrorValues.length - this.numValues
    }

    // Number of correctly parsed values
    @imemo get numValues(): number {
        return this.values.length
    }

    @imemo get numUniqs(): number {
        return this.uniqValuesAsSet.size
    }

    @imemo get valuesAscending(): JS_TYPE[] {
        const values = this.values.slice()
        return this.jsType === "string" ? values.sort() : sortNumeric(values)
    }

    get source(): OwidSource {
        const { def } = this
        return {
            name: def.sourceName,
            link: def.sourceLink,
            dataPublishedBy: def.dataPublishedBy,
            dataPublisherSource: def.dataPublisherSource,
            retrievedDate: def.retrievedDate,
            additionalInfo: def.additionalInfo,
        }
    }

    @imemo private get allTimes(): Time[] {
        return this.table.getTimesAtIndices(this.validRowIndices)
    }

    @imemo get uniqTimesAsc(): Time[] {
        return sortNumeric(_.uniq(this.allTimes))
    }

    @imemo get maxTime(): Time {
        return _.max(this.allTimes) as Time
    }

    @imemo get minTime(): Time {
        return _.min(this.allTimes) as Time
    }

    @imemo get uniqEntityNames(): EntityName[] {
        return _.uniq(this.allEntityNames)
    }

    @imemo get allEntityNames(): EntityName[] {
        // Type guard: early return if not OwidColumn
        if (!this.isOwidColumn()) return []

        return this.table.getValuesAtIndices(
            this.table.entityNameSlug,
            this.validRowIndices
        ) as EntityName[]
    }

    // Assumes table is sorted by time
    @imemo get owidRows(): OwidVariableRow<JS_TYPE>[] {
        const entities = this.allEntityNames
        const times = this.allTimes
        const values = this.values
        const originalTimes = this.originalTimes
        const originalValues = this.originalValues
        return _.range(0, originalTimes.length).map((index) => {
            return omitUndefinedValues({
                entityName: entities[index],
                time: times[index],
                value: values[index],
                originalTime: originalTimes[index],
                originalValue: originalValues[index],
            })
        })
    }

    @imemo get owidRowsByEntityName(): Map<
        EntityName,
        OwidVariableRow<JS_TYPE>[]
    > {
        return Map.groupBy(this.owidRows, (row) => row.entityName)
    }

    @imemo get owidRowByEntityNameAndTime(): Map<
        EntityName,
        Map<Time, OwidVariableRow<JS_TYPE>>
    > {
        const valueByEntityNameAndTime = new Map<
            EntityName,
            Map<Time, OwidVariableRow<JS_TYPE>>
        >()
        this.owidRows.forEach((row) => {
            if (!valueByEntityNameAndTime.has(row.entityName))
                valueByEntityNameAndTime.set(row.entityName, new Map())
            valueByEntityNameAndTime.get(row.entityName)!.set(row.time, row)
        })
        return valueByEntityNameAndTime
    }

    @imemo get valuesByTime(): Map<Time, JS_TYPE[]> {
        const map = new Map<Time, JS_TYPE[]>()
        this.owidRows.forEach((row) => {
            if (!map.has(row.time)) map.set(row.time, [])
            map.get(row.time)!.push(row.value)
        })
        return map
    }

    @imemo get valueByTimeAndEntityName(): Map<Time, Map<EntityName, JS_TYPE>> {
        const valueByTimeAndEntityName = new Map<
            Time,
            Map<EntityName, JS_TYPE>
        >()
        this.owidRows.forEach((row) => {
            if (!valueByTimeAndEntityName.has(row.time))
                valueByTimeAndEntityName.set(row.time, new Map())
            valueByTimeAndEntityName
                .get(row.time)!
                .set(row.entityName, row.value)
        })
        return valueByTimeAndEntityName
    }

    // Single-pass lookup of closest values at targetTimes using original times
    // (any prior tolerance is unapplied), without allocating row objects or
    // per-entity time maps. Entities with no rows inside the target window are omitted.
    valuesByEntityNameAtOriginalTimes(
        targetTimes: Time[],
        tolerance = 0
    ): Map<
        EntityName,
        { time: Time | undefined; value: JS_TYPE | undefined }[]
    > {
        const result = new Map<
            EntityName,
            { time: Time | undefined; value: JS_TYPE | undefined }[]
        >()
        const numTargets = targetTimes.length
        if (numTargets === 0) return result

        // Compute the bounding window [min(target) - tolerance, max(target) + tolerance]
        // up front so out-of-window rows can be skipped before any Map lookup
        let windowMin = Infinity
        let windowMax = -Infinity
        let hasUnboundedTarget = false
        for (let j = 0; j < numTargets; j++) {
            const targetTime = targetTimes[j]
            if (
                isNegativeInfinity(targetTime) ||
                isPositiveInfinity(targetTime)
            ) {
                hasUnboundedTarget = true
                break
            }
            if (targetTime < windowMin) windowMin = targetTime
            if (targetTime > windowMax) windowMax = targetTime
        }
        const effectiveTolerance = Math.max(0, tolerance)
        const minAcceptedTime = hasUnboundedTarget
            ? -Infinity
            : windowMin - effectiveTolerance
        const maxAcceptedTime = hasUnboundedTarget
            ? Infinity
            : windowMax + effectiveTolerance

        const entityNames = this.allEntityNames
        const originalTimes = this.originalTimes
        const values = this.values

        for (let i = 0; i < originalTimes.length; i++) {
            const time = originalTimes[i]
            if (time < minAcceptedTime || time > maxAcceptedTime) continue

            const entityName = entityNames[i]
            const value = values[i]

            let entityValues = result.get(entityName)
            if (entityValues === undefined) {
                entityValues = new Array(numTargets)
                for (let j = 0; j < numTargets; j++) {
                    entityValues[j] = { time: undefined, value: undefined }
                }
                result.set(entityName, entityValues)
            }

            for (let j = 0; j < numTargets; j++) {
                const targetTime = targetTimes[j]
                const current = entityValues[j]
                if (isNegativeInfinity(targetTime)) {
                    if (current.time === undefined || time <= current.time) {
                        current.time = time
                        current.value = value
                    }
                } else if (isPositiveInfinity(targetTime)) {
                    if (current.time === undefined || time >= current.time) {
                        current.time = time
                        current.value = value
                    }
                } else if (time === targetTime) {
                    current.time = time
                    current.value = value
                } else if (tolerance !== 0) {
                    const diff = Math.abs(time - targetTime)
                    if (diff <= tolerance) {
                        const bestDiff =
                            current.time === undefined
                                ? Infinity
                                : Math.abs(current.time - targetTime)
                        // Prefer later times on equidistant ties (matching findClosestTime),
                        // and let later rows overwrite earlier ones for duplicate original times
                        if (
                            diff < bestDiff ||
                            (diff === bestDiff &&
                                (current.time === undefined ||
                                    time >= current.time))
                        ) {
                            current.time = time
                            current.value = value
                        }
                    }
                }
            }
        }

        return result
    }

    // Parallel originalTimes/values arrays per entity (used by data-table sparklines).
    @imemo get originalTimesAndValuesByEntityName(): Map<
        EntityName,
        { originalTimes: Time[]; values: JS_TYPE[] }
    > {
        const map = new Map<
            EntityName,
            { originalTimes: Time[]; values: JS_TYPE[] }
        >()
        const entityNames = this.allEntityNames
        const originalTimes = this.originalTimes
        const values = this.values

        for (let i = 0; i < originalTimes.length; i++) {
            const entityName = entityNames[i]
            let entry = map.get(entityName)
            if (entry === undefined) {
                entry = { originalTimes: [], values: [] }
                map.set(entityName, entry)
            }
            entry.originalTimes.push(originalTimes[i])
            entry.values.push(values[i])
        }

        return map
    }

    // Not using owidRows for performance reasons
    @imemo get latestValueByEntityName(): Map<EntityName, JS_TYPE> {
        const map = new Map<EntityName, JS_TYPE>()

        const entityNames = this.allEntityNames
        const values = this.values

        // The table is sorted by time, so later rows overwrite earlier ones,
        // leaving each entity mapped to its latest value
        for (let i = 0; i < values.length; i++) {
            map.set(entityNames[i], values[i])
        }

        return map
    }
}

export type CoreColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> = AbstractCoreColumn<any, TABLE_TYPE, DEF_TYPE>

export class MissingColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends AbstractCoreColumn<any, TABLE_TYPE, DEF_TYPE> {
    jsType = JsTypes.string

    formatValue(): string {
        return ""
    }
}

class StringColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends AbstractCoreColumn<string, TABLE_TYPE, DEF_TYPE> {
    jsType = JsTypes.string

    formatValue(value: unknown): string {
        return anyToString(value)
    }

    override parse(val: unknown): any {
        if (val === null) return ErrorValueTypes.NullButShouldBeString
        if (val === undefined) return ErrorValueTypes.UndefinedButShouldBeString
        return String(val) || ""
    }
}

class CategoricalColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends StringColumn<TABLE_TYPE, DEF_TYPE> {}

class OrdinalColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends CategoricalColumn<TABLE_TYPE, DEF_TYPE> {
    @imemo get allowedValuesSorted(): string[] | undefined {
        return this.def.sort
    }

    @imemo override get sortedUniqNonEmptyStringVals(): string[] {
        return this.allowedValuesSorted
            ? this.allowedValuesSorted
            : super.sortedUniqNonEmptyStringVals
    }
}

class RegionColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends OrdinalColumn<TABLE_TYPE, DEF_TYPE> {}
class ContinentColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends RegionColumn<TABLE_TYPE, DEF_TYPE> {}
class ColorColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends CategoricalColumn<TABLE_TYPE, DEF_TYPE> {}

class BooleanColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends AbstractCoreColumn<boolean, TABLE_TYPE, DEF_TYPE> {
    jsType = JsTypes.boolean

    formatValue(value: unknown): "true" | "false" {
        return value ? "true" : "false"
    }

    override parse(val: unknown): boolean {
        return !!val
    }
}

abstract class AbstractColumnWithNumberFormatting<
    T extends PrimitiveType,
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends AbstractCoreColumn<T, TABLE_TYPE, DEF_TYPE> {
    jsType = JsTypes.number

    formatValue(value: unknown, options?: TickFormattingOptions): string {
        if (_.isNumber(value)) {
            return formatValue(value, {
                roundingMode: this.roundingMode,
                numDecimalPlaces: this.numDecimalPlaces,
                numSignificantFigures: this.numSignificantFigures,
                ...options,
            })
        }
        return ""
    }

    override formatValueShortWithAbbreviations(
        value: unknown,
        options?: TickFormattingOptions
    ): string {
        return super.formatValueShortWithAbbreviations(value, {
            numberAbbreviation: "short",
            // only include a unit if it's very short (e.g. %, $ or £)
            ...omitUndefinedValues({
                unit:
                    this.shortUnit !== undefined &&
                    checkIsVeryShortUnit(this.shortUnit)
                        ? this.shortUnit
                        : undefined,
            }),
            ...options,
        })
    }

    override formatValueShort(
        value: unknown,
        options?: TickFormattingOptions
    ): string {
        return super.formatValueShort(value, {
            ...omitUndefinedValues({
                unit: this.shortUnit,
            }),
            ...options,
        })
    }

    override formatValueLong(
        value: unknown,
        options?: TickFormattingOptions
    ): string {
        return super.formatValueLong(value, {
            ...omitUndefinedValues({
                unit: this.unit,
            }),
            ...options,
        })
    }

    @imemo override get isAllIntegers(): boolean {
        return this.values.every(
            (val) => typeof val === "number" && val % 1 === 0
        )
    }
}

/**
 * We strive to have clearly typed variables in the future, but for now our
 * grapher variables are still untyped. Most are number-only, but we also have some
 * string-only, and even some mixed ones.
 * Hence, NumberOrStringColumn is used to store grapher variables.
 * It extends AbstractColumnWithNumberFormatting, which ensures that we have
 * implementations of formatValueShortWithAbbreviations and the like already.
 * -- @marcelgerber, 2022-07-01
 */
class NumberOrStringColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends AbstractColumnWithNumberFormatting<
    number | string,
    TABLE_TYPE,
    DEF_TYPE
> {
    override formatValue(
        value: unknown,
        options?: TickFormattingOptions
    ): string {
        if (_.isNumber(value)) {
            return super.formatValue(value, options)
        }
        return anyToString(value)
    }
    override parse(val: unknown): number | string | ErrorValue {
        if (val === null) return ErrorValueTypes.NullButShouldBeNumber
        if (val === undefined) return ErrorValueTypes.UndefinedButShouldBeNumber
        if (Number.isNaN(val)) return ErrorValueTypes.NaNButShouldBeNumber

        const valAsString = String(val)
        const num = parseFloat(valAsString)
        if (Number.isNaN(num)) return valAsString // return string value

        return num
    }
}

abstract class AbstractNumericColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends AbstractColumnWithNumberFormatting<number, TABLE_TYPE, DEF_TYPE> {
    override parse(val: unknown): number | ErrorValue {
        if (val === null) return ErrorValueTypes.NullButShouldBeNumber
        if (val === undefined) return ErrorValueTypes.UndefinedButShouldBeNumber
        if (val === "") return ErrorValueTypes.BlankButShouldBeNumber
        if (isNaN(Number(val))) return ErrorValueTypes.NaNButShouldBeNumber

        const res = this._parse(val)
        if (isNaN(res))
            return ErrorValueTypes.NotAParseableNumberButShouldBeNumber

        return res
    }

    protected _parse(val: unknown): number {
        return parseFloat(String(val))
    }
}

class NumericColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends AbstractNumericColumn<TABLE_TYPE, DEF_TYPE> {}
class NumericCategoricalColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends AbstractNumericColumn<TABLE_TYPE, DEF_TYPE> {}

class IntegerColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends NumericColumn<TABLE_TYPE, DEF_TYPE> {
    override formatValue(
        value: unknown,
        options?: TickFormattingOptions
    ): string {
        return super.formatValue(value, {
            numDecimalPlaces: 0,
            ...options,
        })
    }

    protected override _parse(val: unknown): number {
        return parseInt(String(val))
    }
}

class CurrencyColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends NumericColumn<TABLE_TYPE, DEF_TYPE> {
    override formatValue(
        value: unknown,
        options?: TickFormattingOptions
    ): string {
        return super.formatValue(value, {
            roundingMode: OwidVariableRoundingMode.decimalPlaces,
            numDecimalPlaces: 0,
            unit: this.shortUnit,
            ...options,
        })
    }

    @imemo override get shortUnit(): string {
        return "$"
    }
}

// Expects 50% to be 50
class PercentageColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends NumericColumn<TABLE_TYPE, DEF_TYPE> {
    override formatValue(
        value: number,
        options?: TickFormattingOptions
    ): string {
        return super.formatValue(value, {
            unit: this.shortUnit,
            numDecimalPlaces: 1,
            ...options,
        })
    }

    @imemo override get shortUnit(): string {
        return "%"
    }
}

// Same as %, but indicates it's part of a group of columns that add up to 100%.
// Might not need this.
class RelativePercentageColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends PercentageColumn<TABLE_TYPE, DEF_TYPE> {}

class PercentChangeOverTimeColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends PercentageColumn<TABLE_TYPE, DEF_TYPE> {
    override formatValue(
        value: number,
        options?: TickFormattingOptions
    ): string {
        return super.formatValue(value, {
            showPlus: true,
            ...options,
        })
    }
}

class DecimalPercentageColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends PercentageColumn<TABLE_TYPE, DEF_TYPE> {}
class RatioColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends NumericColumn<TABLE_TYPE, DEF_TYPE> {}

// todo: remove. should not be in coretable
class EntityIdColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends NumericCategoricalColumn<TABLE_TYPE, DEF_TYPE> {}
class EntityCodeColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends CategoricalColumn<TABLE_TYPE, DEF_TYPE> {}
class EntityNameColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends CategoricalColumn<TABLE_TYPE, DEF_TYPE> {}

// todo: cleanup time columns. current schema is a little incorrect.
export abstract class TimeColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends AbstractCoreColumn<number, TABLE_TYPE, DEF_TYPE> {
    jsType = JsTypes.number

    /** The word placed before a formatted time, e.g. "in" or "on" */
    abstract preposition: string

    /** Human-readable name of the time interval, e.g. "Year" or "Month" */
    abstract intervalName: string

    /** The length of one period, in the column's unit of time */
    protected periodLength = 1

    @imemo override get displayName(): string {
        return _.capitalize(this.name)
    }

    override formatTime(time: number): string {
        return this.formatValue(time)
    }

    override parse(val: unknown): number | ErrorValue {
        return parseInt(String(val))
    }

    /**
     * Given the sorted, de-duplicated times present in the data, returns them
     * with gaps filled so that positions are uniformly spaced (one filler per
     * missing step)
     */
    getUniformlySpacedTimes(sortedTimes: number[]): number[] {
        return withUniformSpacing(sortedTimes)
    }

    /** The time `count` periods after `time` */
    addPeriods(time: Time, count: number): Time {
        return time + count * this.periodLength
    }

    /** The number of periods from `startTime` to `endTime`, both included */
    countPeriods(startTime: Time, endTime: Time): number {
        return Math.floor((endTime - startTime) / this.periodLength) + 1
    }

    /** Every time from `startTime` to `endTime`, one period apart */
    getConsecutiveTimes(startTime: Time, endTime: Time): Time[] {
        return R.range(0, this.countPeriods(startTime, endTime)).map((index) =>
            this.addPeriods(startTime, index)
        )
    }
}

class YearColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends TimeColumn<TABLE_TYPE, DEF_TYPE> {
    intervalName = "Year"
    preposition = "in"

    override get timeInterval(): TimeInterval {
        return TimeInterval.Year
    }

    formatValue(value: number): string {
        // Include BCE
        return formatYear(value)
    }
}

// Formatting a day value goes through dayjs and is slow, and these formatters
// run once per row in hot paths (CSV export, axis ticks, tooltips),
// so we memoize per value
const memoFormatDay = _.memoize(
    (value: number): string => formatDay(value) // "Jan 21, 2020"
)
const memoFormatDayCsv = _.memoize(
    (value: number): string => formatDay(value, { format: "YYYY-MM-DD" }) // "2020-01-21"
)
const memoFormatMonth = _.memoize(
    (value: number): string => formatDay(value, { format: "MMM YYYY" }) // "Jan 2023"
)
const memoFormatMonthCsv = _.memoize(
    (value: number): string => formatDay(value, { format: "YYYY-MM" }) // "2023-01"
)
const memoFormatWeek = _.memoize((value: number): string => {
    const monday = convertDaysSinceEpochToDate(value).startOf("isoWeek")
    return `Week of ${monday.format("MMM D, YYYY")}` // "Week of Jan 20, 2020"
})
const memoFormatWeekCsv = _.memoize((value: number): string => {
    const date = convertDaysSinceEpochToDate(value)
    const ww = String(date.isoWeek()).padStart(2, "0")
    return `${date.isoWeekYear()}-W${ww}` // "2023-W03"
})
const memoFormatQuarter = _.memoize((value: number): string => {
    const date = convertDaysSinceEpochToDate(value)
    return `Q${date.quarter()} ${date.year()}` // "Q1 2023"
})
const memoFormatQuarterCsv = _.memoize((value: number): string => {
    const date = convertDaysSinceEpochToDate(value)
    return `${date.year()}-Q${date.quarter()}` // "2023-Q1"
})
const memoParseDate = _.memoize((value: string): Time =>
    convertDateToDaysSinceEpoch(dayjs.utc(value))
)

class DayColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends TimeColumn<TABLE_TYPE, DEF_TYPE> {
    intervalName = "Day"
    preposition = "on"

    override get timeInterval(): TimeInterval {
        return TimeInterval.Day
    }

    formatValue(value: number): string {
        return memoFormatDay(value)
    }

    override formatForCsv(value: number): string {
        return memoFormatDayCsv(value)
    }
}
class DateColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends DayColumn<TABLE_TYPE, DEF_TYPE> {
    override parse(val: unknown): number {
        // skip parsing if a date is a number, it's already been parsed
        if (typeof val === "number") return val
        return memoParseDate(String(val))
    }
}

/**
 * A sub-yearly column whose periods vary in length (months, quarters), so it
 * steps through the calendar instead of by a fixed `periodLength`.
 *
 * We don't use dayjs here because its `diff`, `add` and `startOf` are quite
 * slow, and we call these methods on many table rows in hot paths.
 */
abstract class MonthBasedPeriodColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends DayColumn<TABLE_TYPE, DEF_TYPE> {
    /** The number of calendar months in one period, e.g. 3 for quarters */
    protected abstract monthsPerPeriod: number

    /**
     * Whole periods since January of year 0 (not EPOCH_DATE), so period
     * boundaries fall on calendar boundaries. For example, Feb 2020 is month
     * 2020 × 12 + 1 = 24241, or quarter ⌊24241 / 3⌋ = 8080 (Q1 2020).
     */
    private periodsSinceYearZero(time: Time): number {
        const date = convertDaysSinceEpochToDate(time)
        const monthsSinceYearZero = date.year() * 12 + date.month()
        return Math.floor(monthsSinceYearZero / this.monthsPerPeriod)
    }

    private startOfPeriod(periodsSinceYearZero: number): Time {
        const monthsSinceYearZero = periodsSinceYearZero * this.monthsPerPeriod
        const year = Math.floor(monthsSinceYearZero / 12)
        const month = monthsSinceYearZero - year * 12
        const date = dayjs.utc(plainUtcTimestamp(year, month, 1))
        return convertDateToDaysSinceEpoch(date)
    }

    override addPeriods(time: Time, count: number): Time {
        return this.startOfPeriod(this.periodsSinceYearZero(time) + count)
    }

    override countPeriods(startTime: Time, endTime: Time): number {
        return (
            this.periodsSinceYearZero(endTime) -
            this.periodsSinceYearZero(startTime) +
            1
        )
    }

    // custom implementation, so we don't need to run
    // `periodsSinceYearZero(startTime)` over and over
    override getConsecutiveTimes(startTime: Time, endTime: Time): Time[] {
        const firstPeriod = this.periodsSinceYearZero(startTime)
        const lastPeriod = this.periodsSinceYearZero(endTime)
        return R.range(firstPeriod, lastPeriod + 1).map((period) =>
            this.startOfPeriod(period)
        )
    }

    override getUniformlySpacedTimes(sortedTimes: Time[]): Time[] {
        const periods = new Set(
            sortedTimes.map((time) => this.periodsSinceYearZero(time))
        )
        return withUniformSpacing([...periods]).map((period) =>
            this.startOfPeriod(period)
        )
    }
}

class MonthColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends MonthBasedPeriodColumn<TABLE_TYPE, DEF_TYPE> {
    override intervalName = "Month"
    override preposition = "in"
    protected monthsPerPeriod = 1

    override get timeInterval(): TimeInterval {
        return TimeInterval.Month
    }

    override formatValue(value: number): string {
        return memoFormatMonth(value) // "Jan 2023"
    }

    override formatForCsv(value: number): string {
        return memoFormatMonthCsv(value) // "2023-01"
    }
}

// A sub-yearly week column, storing days-since-epoch
// (a representative day per week)
class WeekColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends DayColumn<TABLE_TYPE, DEF_TYPE> {
    override intervalName = "Week"
    override preposition = "in"
    protected override periodLength = 7

    override get timeInterval(): TimeInterval {
        return TimeInterval.Week
    }

    override formatValue(value: number): string {
        return memoFormatWeek(value) // "Week of Jan 20, 2020"
    }

    override formatForCsv(value: number): string {
        return memoFormatWeekCsv(value) // "2023-W03"
    }

    // The plain week-start date (ISO-week Monday), e.g. "Jun 1, 2026"
    override formatTimeShort(time: number): string {
        const monday = convertDaysSinceEpochToDate(time).startOf("isoWeek")
        return monday.format("MMM D, YYYY")
    }

    // The plain week-end date (ISO-week Sunday), e.g. "Jun 7, 2026"
    override formatTimeShortEnd(time: number): string {
        const sunday = convertDaysSinceEpochToDate(time).endOf("isoWeek")
        return sunday.format("MMM D, YYYY")
    }

    // The span from the first day of the start week (ISO-week Monday) to the
    // last day of the end week (Sunday), e.g. "Jun 1, 2026 to Jul 12, 2026".
    override formatTimeRange(startTime: number, endTime: number): string {
        return `${this.formatTimeShort(startTime)} to ${this.formatTimeShortEnd(endTime)}`
    }
}

// A sub-yearly quarter column, storing days-since-epoch
// (a representative day per quarter)
class QuarterColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends MonthBasedPeriodColumn<TABLE_TYPE, DEF_TYPE> {
    override intervalName = "Quarter"
    override preposition = "in"
    protected monthsPerPeriod = 3

    override get timeInterval(): TimeInterval {
        return TimeInterval.Quarter
    }

    override formatValue(value: number): string {
        return memoFormatQuarter(value) // "Q1 2023"
    }

    override formatForCsv(value: number): string {
        return memoFormatQuarterCsv(value) // "2023-Q1"
    }

    // The quarter's start month, e.g. "Jan 2026"
    override formatTimeShort(time: number): string {
        return convertDaysSinceEpochToDate(time)
            .startOf("quarter")
            .format("MMM YYYY")
    }

    // The quarter's end month, e.g. "Mar 2026"
    override formatTimeShortEnd(time: number): string {
        return convertDaysSinceEpochToDate(time)
            .endOf("quarter")
            .format("MMM YYYY")
    }

    // The span from the first month of the start quarter to the last month of
    // the end quarter, e.g. "Jan 2025 to Dec 2026"
    override formatTimeRange(startTime: number, endTime: number): string {
        return `${this.formatTimeShort(startTime)} to ${this.formatTimeShortEnd(endTime)}`
    }
}

// A decade column, storing literal years (a representative year per decade)
class DecadeColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends YearColumn<TABLE_TYPE, DEF_TYPE> {
    override intervalName = "Decade"
    override preposition = "in the" // "in the 2020s"
    protected override periodLength = 10

    override get timeInterval(): TimeInterval {
        return TimeInterval.Decade
    }

    // The first year of the decade the given year belongs to, e.g. 2025 → 2020
    private static startOfDecade(year: number): number {
        return Math.floor(year / 10) * 10
    }

    override formatValue(value: number): string {
        const decade = DecadeColumn.startOfDecade(value)
        return decade < 0 ? `${Math.abs(decade)}s BCE` : `${decade}s` // "2020s"
    }

    override formatForCsv(value: number): string {
        return this.formatValue(value)
    }
}

class PopulationColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends IntegerColumn<TABLE_TYPE, DEF_TYPE> {}
class PopulationDensityColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends NumericColumn<TABLE_TYPE, DEF_TYPE> {}

class AgeColumn<
    TABLE_TYPE extends CoreTable = CoreTable,
    DEF_TYPE extends CoreColumnDef = CoreColumnDef,
> extends NumericColumn<TABLE_TYPE, DEF_TYPE> {}

export const ColumnTypeMap = {
    String: StringColumn,
    Categorical: CategoricalColumn,
    Ordinal: OrdinalColumn,
    Region: RegionColumn,
    Continent: ContinentColumn,
    NumberOrString: NumberOrStringColumn,
    Numeric: NumericColumn,
    Day: DayColumn,
    Date: DateColumn,
    Year: YearColumn,
    Quarter: QuarterColumn,
    Month: MonthColumn,
    Week: WeekColumn,
    Decade: DecadeColumn,
    Time: TimeColumn,
    Boolean: BooleanColumn,
    Currency: CurrencyColumn,
    Percentage: PercentageColumn,
    RelativePercentage: RelativePercentageColumn,
    Integer: IntegerColumn,
    DecimalPercentage: DecimalPercentageColumn,
    PercentChangeOverTime: PercentChangeOverTimeColumn,
    Ratio: RatioColumn,
    Color: ColorColumn,
    EntityCode: EntityCodeColumn,
    EntityId: EntityIdColumn,
    EntityName: EntityNameColumn,
    Population: PopulationColumn,
    PopulationDensity: PopulationDensityColumn,
    Age: AgeColumn,
}

// Keep this in. This is used as a compile-time check that ColumnTypeMap covers all
// column names defined in ColumnTypeNames, since that is quite difficult to ensure
// otherwise without losing inferred type information.
ColumnTypeMap satisfies { [key in ColumnTypeNames]: unknown }
