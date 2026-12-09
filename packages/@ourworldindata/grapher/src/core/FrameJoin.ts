/**
 * Frames are a lightweight columnar data structure, and they have less overhead
 * than a full OwidTable.
 *
 * There are also methods in here that can efficiently join frames on shared keys
 * without constructing full OwidTables.
 *
 * Performance is key here, and all operations in here should be optimized.
 */

import { ColumnSlug } from "@ourworldindata/utils"
import {
    CoreValueType,
    OwidColumnDef,
    OwidEntityIdColumnDef,
    TimeInterval,
} from "@ourworldindata/types"
import { ErrorValueTypes, OwidTable } from "@ourworldindata/core-table"

export interface FrameColumn {
    def: OwidColumnDef
    values: CoreValueType[]
}

export interface Frame {
    /** In output order */
    columns: FrameColumn[]
    numRows: number
}

/**
 * A 3-column frame representing a single indicator: `(entityId, time, value)`.
 * `(entityId, time)` is unique across rows (see `assertUniqueEntityTimeKeys`),
 * but rows can be in any order. Having a fixed shape lets `fullJoin` access the key and value columns
 * directly without generic slug lookups.
 */
export interface IndicatorFrame {
    entityIds: CoreValueType[]
    times: number[]
    timeDef: OwidColumnDef
    valueColumn: FrameColumn
    interval: TimeInterval
}

export type PairKey = readonly [ColumnSlug, ColumnSlug]
export type JoinKey = readonly [ColumnSlug] | PairKey

export const EMPTY_FRAME: Frame = { columns: [], numRows: 0 }

export const indicatorFrameToFrame = (indicator: IndicatorFrame): Frame => ({
    columns: [
        { def: OwidEntityIdColumnDef, values: indicator.entityIds },
        { def: indicator.timeDef, values: indicator.times },
        indicator.valueColumn,
    ],
    numRows: indicator.entityIds.length,
})

export const findColumn = (
    frame: Frame,
    slug: ColumnSlug
): FrameColumn | undefined =>
    frame.columns.find((column) => column.def.slug === slug)

export const frameToTable = (frame: Frame): OwidTable =>
    new OwidTable(
        [],
        frame.columns.map(({ def, values }) => ({ ...def, values }))
    )

// ---------------------------------------------------------------------------
// Full outer join (3-column IndicatorFrames sharing the same time bucket)
// ---------------------------------------------------------------------------

/**
 * Full outer join of 3-column `IndicatorFrame`s on `(entityId, time)`.
 *
 * Output columns are `[entityId, time, ...values]`, with
 * `ErrorValueTypes.NoMatchingValueAfterJoin` where an indicator has no row for
 * an `(entityId, time)` key.
 *
 * Overall, it works as follows:
 * 1. Collect all unique `(entityId, time)` keys across all indicators, and give them an incremental output row index.
 * 2. For each frame, create an Int32Array which contains the key index for every row in that frame.
 * 3. For each indicator, start from a value column that's filled with NoMatchingValueAfterJoin values, and write each input row's value into
 *    its output row.
 *
 * Every indicator's `(entityId, time)` keys must be unique.
 */
export const fullJoin = (indicators: IndicatorFrame[]): Frame => {
    if (indicators.length === 0) return EMPTY_FRAME
    if (indicators.length === 1) return indicatorFrameToFrame(indicators[0])

    // Fast path: for multi-indicator charts, indicators often come from the
    // same dataset and share the exact same keys in the same order.
    // Reuse all column arrays directly without copying.
    if (haveIdenticalKeys(indicators)) return joinAlignedFrames(indicators)

    const [first, ...others] = indicators

    // Pass 1: collect every distinct (entityId, time) key. The first
    // indicator's rows become output rows 0..n-1 in their original order
    const { outEntityIds, outTimes, outRowsByOtherIndicator } =
        collectUniqueKeys(first, others)
    const numOutRows = outTimes.length

    // Pass 2: align each indicator's value column to the output row order.
    const valueColumns: FrameColumn[] = [
        {
            // The first indicator's values are already in output order, so we only need to
            // fill it up to the correct output length
            def: { ...first.valueColumn.def },
            values: padValues(first.valueColumn.values, numOutRows),
        },
        ...others.map(({ valueColumn }, index) => ({
            def: { ...valueColumn.def },
            values: writeOutputRows(
                valueColumn.values,
                outRowsByOtherIndicator[index],
                numOutRows
            ),
        })),
    ]

    return {
        columns: [
            { def: OwidEntityIdColumnDef, values: outEntityIds },
            { def: { ...first.timeDef }, values: outTimes },
            ...valueColumns,
        ],
        numRows: numOutRows,
    }
}

/** Zero-copy join when all indicators share identical keys in the same order */
const joinAlignedFrames = (indicators: IndicatorFrame[]): Frame => {
    const [first] = indicators
    return {
        columns: [
            { def: OwidEntityIdColumnDef, values: first.entityIds },
            { def: { ...first.timeDef }, values: first.times },
            ...indicators.map(({ valueColumn }) => ({
                def: { ...valueColumn.def },
                values: valueColumn.values,
            })),
        ],
        numRows: first.entityIds.length,
    }
}

// ---------------------------------------------------------------------------
// Left join with fallback keys (attaching secondary frames onto a base index)
// ---------------------------------------------------------------------------

/**
 * Attaches `otherFrames` onto `baseFrame`, keeping `baseFrame`'s rows (unique
 * on `baseKey`) as the output index.
 *
 * Each secondary frame is matched against `baseFrame` by trying `baseKey` first
 * and then `fallbackKeys` in order (e.g. entity+day, then entity+year, then
 * entity alone). When several rows in a secondary frame share a matching key
 * (only possible for a fallback key that is shorter than the frame's
 * `(entityId, time)` key), the last one in row order wins. Rows aren't
 * guaranteed to be sorted by time, so that isn't necessarily the most recent
 * time; a proper fix would be a time- and tolerance-aware join.
 */
export const leftJoinWithFallbacks = (
    baseFrame: Frame,
    otherFrames: Frame[],
    baseKey: PairKey,
    fallbackKeys: JoinKey[]
): Frame => {
    if (otherFrames.length === 0) return baseFrame

    const sharedSlugs = getSharedColumnSlugs([baseFrame, ...otherFrames])
    const sharedSlugSet = new Set(sharedSlugs)
    const lookupKeys: JoinKey[] = [baseKey, ...fallbackKeys]

    // Shared columns come first (ordered by the last frame to preserve legacy
    // column order), followed by baseFrame's remaining columns, all reused directly.
    const outColumns: FrameColumn[] = [
        ...sharedSlugs.map((slug) => {
            const column = findColumn(baseFrame, slug)!
            return { def: { ...column.def }, values: column.values }
        }),
        ...baseFrame.columns
            .filter((column) => !sharedSlugSet.has(column.def.slug))
            .map((column) => ({
                def: { ...column.def },
                values: column.values,
            })),
    ]

    for (const otherFrame of otherFrames) {
        const valueColumns = otherFrame.columns.filter(
            (column) => !sharedSlugSet.has(column.def.slug)
        )
        if (valueColumns.length === 0) continue

        if (baseFrame.numRows === 0) {
            for (const column of valueColumns)
                outColumns.push({ def: { ...column.def }, values: [] })
            continue
        }

        const matchedRows = matchRowsByFallbacks(
            baseFrame,
            otherFrame,
            lookupKeys
        )
        for (const column of valueColumns)
            outColumns.push({
                def: { ...column.def },
                values: gatherColumnValues(column.values, matchedRows),
            })
    }

    return {
        columns: outColumns,
        numRows: baseFrame.numRows,
    }
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Nested Map keyed by a pair of values, avoiding string concatenation per row.
 * Caches the last outer lookup so runs sharing the first key (e.g. all times
 * of one entity) skip the outer Map lookup.
 */
class PairMap<T> {
    private readonly outer = new Map<CoreValueType, Map<CoreValueType, T>>()
    private hasCachedOuter = false
    private cachedOuterKey: CoreValueType | undefined
    private cachedInner: Map<CoreValueType, T> | undefined

    private getInner(first: CoreValueType): Map<CoreValueType, T> | undefined {
        if (this.hasCachedOuter && first === this.cachedOuterKey)
            return this.cachedInner
        const inner = this.outer.get(first)
        this.cachedOuterKey = first
        this.cachedInner = inner
        this.hasCachedOuter = true
        return inner
    }

    get(first: CoreValueType, second: CoreValueType): T | undefined {
        return this.getInner(first)?.get(second)
    }

    set(first: CoreValueType, second: CoreValueType, value: T): void {
        let inner = this.getInner(first)
        if (inner === undefined) {
            inner = new Map<CoreValueType, T>()
            this.outer.set(first, inner)
            this.cachedOuterKey = first
            this.cachedInner = inner
            this.hasCachedOuter = true
        }
        inner.set(second, value)
    }
}

const getPairKeyColumns = (
    frame: Frame,
    key: PairKey
): [CoreValueType[], CoreValueType[]] | undefined => {
    const first = findColumn(frame, key[0])?.values
    const second = findColumn(frame, key[1])?.values
    if (!first || !second) return undefined
    return [first, second]
}

/**
 * Slugs present in every frame, ordered by the last frame to match the legacy
 * column order.
 */
const getSharedColumnSlugs = (frames: Frame[]): ColumnSlug[] =>
    frames[frames.length - 1].columns
        .map((column) => column.def.slug)
        .filter((slug) =>
            frames.every((frame) => findColumn(frame, slug) !== undefined)
        )

const gatherColumnValues = (
    source: CoreValueType[],
    rowIndices: Int32Array
): CoreValueType[] => {
    const values: CoreValueType[] = new Array(rowIndices.length)
    for (let i = 0; i < rowIndices.length; i++) {
        const row = rowIndices[i]
        values[i] =
            row === -1 ? ErrorValueTypes.NoMatchingValueAfterJoin : source[row]
    }
    return values
}

// ---------------------------------------------------------------------------
// Key alignment, uniqueness & enumeration
// ---------------------------------------------------------------------------

/** Whether every indicator has the same `(entityId, time)` keys in the same order */
const haveIdenticalKeys = (indicators: IndicatorFrame[]): boolean => {
    const [first] = indicators
    const numRows = first.entityIds.length

    // First, check whether all indicators have the same number of rows
    for (let i = 1; i < indicators.length; i++) {
        if (indicators[i].entityIds.length !== numRows) return false
    }

    for (let i = 1; i < indicators.length; i++) {
        const other = indicators[i]
        if (other.times !== first.times) {
            for (let row = 0; row < numRows; row++)
                if (other.times[row] !== first.times[row]) return false
        }
        if (other.entityIds !== first.entityIds) {
            for (let row = 0; row < numRows; row++)
                if (other.entityIds[row] !== first.entityIds[row]) return false
        }
    }
    return true
}

/**
 * Cheap check that no two rows share an `(entity, time)` key: succeeds if each
 * entity's rows form a single contiguous run with strictly increasing times
 * (the layout of most of our data). Returning false only means uniqueness
 * wasn't proven cheaply, not that duplicates definitely exist.
 *
 * On 2026-12-09 I (@marcelgerber) ran a check on our data, and roughly 75% of our data files
 * follow this shape.
 */
const areKeysUniqueByRun = (
    entities: readonly number[],
    times: readonly number[]
): boolean => {
    const seenEntities = new Set<number>()
    for (let row = 0; row < entities.length; row++) {
        const entity = entities[row]
        if (row > 0 && entity === entities[row - 1]) {
            // Strict `>` also rejects NaN times within a run
            if (!(times[row] > times[row - 1])) return false
        } else {
            // A new run starts; the entity must not have appeared earlier
            if (seenEntities.has(entity)) return false
            seenEntities.add(entity)
        }
    }
    return true
}

/**
 * Throws if two rows share an `(entityId, time)` key. The joins in here rely on
 * every indicator being unique on that key, which our API guarantees for the
 * raw data.
 */
export const assertUniqueEntityTimeKeys = (
    entityIds: readonly number[],
    times: readonly number[],
    indicatorId: number
): void => {
    if (areKeysUniqueByRun(entityIds, times)) return

    const seen = new PairMap<number>()
    for (let row = 0; row < entityIds.length; row++) {
        const entityId = entityIds[row]
        const time = times[row]
        const previousRow = seen.get(entityId, time)
        if (previousRow !== undefined)
            throw new Error(
                `Indicator ${indicatorId} has more than one row for entity ${entityId} at time ${time} (rows ${previousRow} and ${row})`
            )
        seen.set(entityId, time, row)
    }
}

/**
 * Collects all distinct `(entityId, time)` keys across `first` and `others`.
 *
 * Since keys are unique within each indicator, `first`'s rows become output
 * rows 0..n-1 in their original order, so they need no mapping. For each of
 * `others`, maps its input rows to their output row index.
 */
const collectUniqueKeys = (
    first: IndicatorFrame,
    others: IndicatorFrame[]
): {
    outEntityIds: CoreValueType[]
    outTimes: number[]
    outRowsByOtherIndicator: Int32Array[]
} => {
    const outIndex = new PairMap<number>()
    const outEntityIds: CoreValueType[] = first.entityIds.slice()
    const outTimes: number[] = first.times.slice()
    for (let row = 0; row < outTimes.length; row++)
        outIndex.set(outEntityIds[row], outTimes[row], row)

    const outRowsByOtherIndicator = others.map((indicator) => {
        const { times, entityIds } = indicator
        const numRows = entityIds.length
        const outRows = new Int32Array(numRows)
        for (let row = 0; row < numRows; row++) {
            const time = times[row]
            const entityId = entityIds[row]
            // Key by (entityId, time): data is mostly grouped by entity, so
            // consecutive rows hit the same inner Map and daily data allocates
            // far fewer Maps
            let outRow = outIndex.get(entityId, time)
            if (outRow === undefined) {
                outRow = outTimes.length
                outIndex.set(entityId, time, outRow)
                outTimes.push(time)
                outEntityIds.push(entityId)
            }
            outRows[row] = outRow
        }
        return outRows
    })

    return { outEntityIds, outTimes, outRowsByOtherIndicator }
}

/**
 * Fills the end of an array up with `NoMatchingValueAfterJoin` values, so that
 * the returned array always has length `numOutRows`.
 * If the source is already of the correct length, it returns it directly.
 */
const padValues = (
    source: CoreValueType[],
    numOutRows: number
): CoreValueType[] => {
    if (source.length === numOutRows) return source

    const values: CoreValueType[] = source.slice()
    values.length = numOutRows
    values.fill(ErrorValueTypes.NoMatchingValueAfterJoin, source.length)
    return values
}

/**
 * Places each input row's value at its output row (`outRows[inputRow]`), with
 * `NoMatchingValueAfterJoin` where no input row maps.
 */
const writeOutputRows = (
    source: CoreValueType[],
    outRows: Int32Array,
    numOutRows: number
): CoreValueType[] => {
    const values: CoreValueType[] = new Array(numOutRows).fill(
        ErrorValueTypes.NoMatchingValueAfterJoin
    )
    for (let row = 0; row < outRows.length; row++)
        values[outRows[row]] = source[row]
    return values
}

// ---------------------------------------------------------------------------
// Fallback matching
// ---------------------------------------------------------------------------

type FallbackMatcher = (baseRow: number) => number | undefined

/**
 * Creates a lazy lookup from `baseFrame` rows to `otherFrame` rows on `key`.
 *
 * The factory method returns undefined when the key columns cannot be found
 * in either frame.
 *
 * The index is built on first use (so lower-priority fallbacks cost nothing
 * when higher-priority ones match everything) and caches the previous lookup
 * because consecutive base rows usually share their fallback key (e.g. all days
 * of one year for one entity).
 */
const createFallbackMatcher = (
    baseFrame: Frame,
    otherFrame: Frame,
    key: JoinKey
): FallbackMatcher | undefined =>
    key.length === 1
        ? createSingleKeyMatcher(baseFrame, otherFrame, key[0])
        : createPairKeyMatcher(baseFrame, otherFrame, key)

const createSingleKeyMatcher = (
    baseFrame: Frame,
    otherFrame: Frame,
    slug: ColumnSlug
): FallbackMatcher | undefined => {
    const baseValues = findColumn(baseFrame, slug)?.values
    const otherValues = findColumn(otherFrame, slug)?.values
    if (!baseValues || !otherValues) return undefined

    let index: Map<CoreValueType, number> | undefined
    let hasCached = false
    let cachedKey: CoreValueType
    let cachedRow: number | undefined

    return (baseRow: number): number | undefined => {
        const keyValue = baseValues[baseRow]
        if (hasCached && keyValue === cachedKey) return cachedRow

        if (!index) {
            index = new Map()
            // Later rows overwrite earlier ones: the last match wins
            for (let row = 0; row < otherFrame.numRows; row++)
                index.set(otherValues[row], row)
        }

        cachedKey = keyValue
        cachedRow = index.get(keyValue)
        hasCached = true
        return cachedRow
    }
}

const createPairKeyMatcher = (
    baseFrame: Frame,
    otherFrame: Frame,
    key: PairKey
): FallbackMatcher | undefined => {
    const baseColumns = getPairKeyColumns(baseFrame, key)
    const otherColumns = getPairKeyColumns(otherFrame, key)
    if (!baseColumns || !otherColumns) return undefined
    const [baseFirst, baseSecond] = baseColumns
    const [otherFirst, otherSecond] = otherColumns

    let index: PairMap<number> | undefined

    // Caching the last matched (first, second) key and its corresponding row for performance:
    // When matching on (entityId, year) for daily data, consecutive rows often have the same key, so caching improves performance significantly.
    let hasCached = false
    let cachedFirst: CoreValueType
    let cachedSecond: CoreValueType
    let cachedRow: number | undefined

    return (baseRow: number): number | undefined => {
        const first = baseFirst[baseRow]
        const second = baseSecond[baseRow]
        if (hasCached && first === cachedFirst && second === cachedSecond)
            return cachedRow

        if (!index) {
            index = new PairMap()
            // Later rows overwrite earlier ones: the last match wins
            for (let row = 0; row < otherFrame.numRows; row++)
                index.set(otherFirst[row], otherSecond[row], row)
        }

        cachedFirst = first
        cachedSecond = second
        cachedRow = index.get(first, second)
        hasCached = true
        return cachedRow
    }
}

const matchRowsByFallbacks = (
    baseFrame: Frame,
    otherFrame: Frame,
    fallbackKeys: JoinKey[]
): Int32Array => {
    const matchers = fallbackKeys
        .map((key) => createFallbackMatcher(baseFrame, otherFrame, key))
        .filter((matcher): matcher is FallbackMatcher => matcher !== undefined)

    const matchedRows = new Int32Array(baseFrame.numRows).fill(-1)
    if (matchers.length === 0) return matchedRows

    for (let baseRow = 0; baseRow < baseFrame.numRows; baseRow++) {
        for (const matcher of matchers) {
            const row = matcher(baseRow)
            if (row !== undefined) {
                matchedRows[baseRow] = row
                break
            }
        }
    }
    return matchedRows
}
