import * as _ from "lodash-es"
import { dsvFormat } from "d3-dsv"
import * as R from "remeda"
import {
    binarySearchSortedIndex,
    int32Range,
    sampleFrom,
    slugifySameCase,
    ColumnSlug,
} from "@ourworldindata/utils"
import {
    CoreColumnStore,
    CoreRow,
    CoreMatrix,
    Time,
    CoreValueType,
    ColumnTypeNames,
    CoreColumnDef,
    ErrorValue,
    OwidEntityCodeColumnDef,
    OwidEntityIdColumnDef,
    OwidEntityNameColumnDef,
    OwidTableSlugs,
} from "@ourworldindata/types"
import { ErrorValueTypes, DroppedForTesting } from "./ErrorValues.js"

export const columnStoreToRows = (
    columnStore: CoreColumnStore
): Record<string, CoreValueType>[] => {
    const firstCol = Object.values(columnStore)[0]
    if (!firstCol) return []
    const slugs = Object.keys(columnStore)
    return firstCol.map((val, index) => {
        const newRow: Record<string, CoreValueType> = {}
        slugs.forEach((slug) => {
            newRow[slug] = columnStore[slug][index]
        })
        return newRow
    })
}

// If string exceeds maxLength, will replace the end char with a ... and drop the rest
export const truncate = (str: string, maxLength: number): string =>
    str.length > maxLength ? `${str.slice(0, maxLength - 3)}...` : str

// Picks a type for each column from the first row then autotypes all rows after that so all values in
// a column will have the same type. Only chooses between strings and numbers.
const numberOnly = /^-?\d+\.?\d*$/
type RawRow = Record<string, unknown> | undefined
type ParsedRow = Record<string, string | number | ErrorValue> | undefined | null
export const makeAutoTypeFn = (
    numericSlugs?: ColumnSlug[]
): ((object?: RawRow) => ParsedRow) => {
    const slugToType: any = {}
    numericSlugs?.forEach((slug) => {
        slugToType[slug] = "number"
    })
    return (object: RawRow): ParsedRow => {
        for (const columnSlug in object) {
            const value = object[columnSlug]
            const type = slugToType[columnSlug]
            if (type === "string") {
                object[columnSlug] = value
                continue
            }

            const number = parseFloat(value as string) // The "+" type casting that d3 does for perf converts "" to 0, so use parseFloat.
            if (type === "number") {
                object[columnSlug] = isNaN(number)
                    ? ErrorValueTypes.NaNButShouldBeNumber
                    : number
                continue
            }

            if (isNaN(number) || !numberOnly.test(value as string)) {
                object[columnSlug] = value
                slugToType[columnSlug] = "string"
                continue
            }

            object[columnSlug] = number
            slugToType[columnSlug] = "number"
        }
        return object as ParsedRow
    }
}

// Removes whitespace and non-word characters from column slugs if any exist.
// The original names are moved to the name property on the column def.
export const standardizeSlugs = (
    rows: CoreRow[]
): { rows: CoreRow[]; defs: { name: string; slug: string }[] } | undefined => {
    const firstRow = rows[0] ?? {}
    const colsToRename = Object.keys(firstRow)
        .map((name) => {
            return {
                name,
                slug: slugifySameCase(name),
            }
        })
        .filter((col) => col.name !== col.slug)
    if (!colsToRename.length) return undefined

    rows.forEach((row: CoreRow) => {
        colsToRename.forEach((col) => {
            row[col.slug] = row[col.name]
            delete row[col.name]
        })
    })

    return { rows, defs: colsToRename }
}

export const guessColumnDefFromSlugAndRow = (
    slug: string,
    sampleValue: unknown
): CoreColumnDef => {
    const valueType = typeof sampleValue

    const name = slug

    if (slug === "Entity")
        return {
            slug,
            type: ColumnTypeNames.EntityName,
            name,
        }

    if (slug === "day")
        return {
            slug,
            type: ColumnTypeNames.Day,
            name: "Day",
        }

    if (slug === "year" || slug === "Year")
        return {
            slug,
            type: ColumnTypeNames.Year,
            name: "Year",
        }

    if (slug === OwidTableSlugs.EntityName) return OwidEntityNameColumnDef
    if (slug === OwidTableSlugs.EntityCode) return OwidEntityCodeColumnDef
    if (slug === OwidTableSlugs.EntityId) return OwidEntityIdColumnDef

    if (slug === "date")
        return {
            slug,
            type: ColumnTypeNames.Date,
            name: "Date",
        }

    if (valueType === "number")
        return {
            slug,
            type: ColumnTypeNames.Numeric,
            name,
        }

    if (valueType === "string") {
        if (String(sampleValue).match(/^\d+$/))
            return {
                slug,
                type: ColumnTypeNames.Numeric,
                name,
            }
    }

    return { slug, type: ColumnTypeNames.String, name }
}

export const makeRowFromColumnStore = (
    rowIndex: number,
    columnStore: CoreColumnStore
): CoreRow => {
    const row: CoreRow = {}
    Object.entries(columnStore).forEach(([slug, col]) => {
        if (col.length <= rowIndex) row[slug] = undefined
        else row[slug] = col[rowIndex]
    })
    return row
}

// eslint-disable-next-line @typescript-eslint/no-empty-interface, @typescript-eslint/no-empty-object-type
export interface InterpolationContext {}

export interface LinearInterpolationContext extends InterpolationContext {
    // whether to extrapolate a variable at the start or end, where we cannot do linear interpolation
    // but need to just copy over the first/last value present over to empty fields.
    // e.g. [Error, Error, 2, 3, 4] would become [2, 2, 2, 3, 4] with extrapolateAtStart=true.
    extrapolateAtStart?: boolean
    extrapolateAtEnd?: boolean
}

export interface ToleranceInterpolationContext extends InterpolationContext {
    timeToleranceForwards: number
    timeToleranceBackwards: number
}

export type InterpolationProvider<C extends InterpolationContext> = (
    valuesSortedByTimeAsc: CoreValueType[],
    timesAsc: Time[],
    validIndices: ArrayLike<number>,
    context: C,
    start: number,
    end: number
) => void

export function linearInterpolation(
    valuesSortedByTimeAsc: CoreValueType[],
    timesAsc: Time[],
    validIndices: ArrayLike<number>,
    context: LinearInterpolationContext,
    start: number = 0,
    end: number = valuesSortedByTimeAsc.length
): void {
    if (!valuesSortedByTimeAsc.length) return

    const startIndexInValidIndices = binarySearchSortedIndex(
        validIndices,
        start
    )
    const endIndexInValidIndices = binarySearchSortedIndex(validIndices, end)

    const distBetweenStartAndEnd =
        endIndexInValidIndices - startIndexInValidIndices

    if (distBetweenStartAndEnd === 0) {
        // No valid values in this range, we can short-circuit
        for (let index = start; index < end; index++) {
            valuesSortedByTimeAsc[index] =
                ErrorValueTypes.NoValueForInterpolation
        }
        return
    }
    // All values in this range are already valid, we don't need to do anything
    else if (distBetweenStartAndEnd === end - start) {
        return
    }

    let currentValidIndexPointer = startIndexInValidIndices
    let prevNonBlankIndex: number | undefined = undefined
    let nextNonBlankIndex: number | undefined = undefined

    for (let index = start; index < end; index++) {
        if (
            nextNonBlankIndex !== -1 &&
            (nextNonBlankIndex === undefined || nextNonBlankIndex <= index)
        ) {
            nextNonBlankIndex = validIndices[currentValidIndexPointer] ?? -1
            if (nextNonBlankIndex >= end) {
                nextNonBlankIndex = -1
            }
        }

        // Check whether the current index has a valid value
        if (index === nextNonBlankIndex) {
            prevNonBlankIndex = index
            currentValidIndexPointer++
            continue
        }

        const timeOfCurrent = timesAsc[index]

        const timeOfPrevIndex =
            prevNonBlankIndex !== undefined
                ? (timesAsc[prevNonBlankIndex] ?? -Infinity)
                : -Infinity
        const timeOfNextIndex = timesAsc[nextNonBlankIndex] ?? Infinity

        const prevValue: number | undefined =
            prevNonBlankIndex !== undefined
                ? (valuesSortedByTimeAsc[prevNonBlankIndex] as
                      | number
                      | undefined)
                : undefined
        const nextValue: number | undefined = valuesSortedByTimeAsc[
            nextNonBlankIndex
        ] as number | undefined

        let value
        if (typeof prevValue === "number" && typeof nextValue === "number") {
            const distLeft = timeOfCurrent - timeOfPrevIndex
            const distRight = timeOfNextIndex - timeOfCurrent
            value =
                (prevValue * distRight + nextValue * distLeft) /
                (distLeft + distRight)
        } else if (typeof prevValue === "number" && context.extrapolateAtEnd)
            value = prevValue
        else if (typeof nextValue === "number" && context.extrapolateAtStart)
            value = nextValue
        else value = ErrorValueTypes.NoValueForInterpolation

        valuesSortedByTimeAsc[index] = value
    }
}

export function toleranceInterpolation(
    valuesSortedByTimeAsc: CoreValueType[],
    timesAsc: Time[],
    validIndices: ArrayLike<number>,
    context: ToleranceInterpolationContext,
    start: number = 0,
    end: number = valuesSortedByTimeAsc.length,
    rowTimesAsc: Time[] = timesAsc
): void {
    if (!valuesSortedByTimeAsc.length || start >= end) return

    // `validIndices` contains the indexes of all non-error values in `valuesSortedByTimeAsc`.
    // Here, we find the *indexes* of where `start` and `end` appear in `validIndices` (note that
    // `start` and `end` themselves are indexes into `valuesSortedByTimeAsc`).
    const startIndexInValidIndices = binarySearchSortedIndex(
        validIndices,
        start
    )
    const endIndexInValidIndices = binarySearchSortedIndex(validIndices, end)

    const distBetweenStartAndEnd =
        endIndexInValidIndices - startIndexInValidIndices

    // If the two indices are the same, then there are no valid values in this range.
    if (distBetweenStartAndEnd === 0) {
        valuesSortedByTimeAsc.fill(
            ErrorValueTypes.NoValueWithinTolerance,
            start,
            end
        )
        return
    }
    // All values in this range are valid, we can short-circuit
    if (distBetweenStartAndEnd === end - start) {
        return
    }

    const { timeToleranceBackwards, timeToleranceForwards } = context
    const isInfiniteBackwards = timeToleranceBackwards === Infinity
    const isInfiniteForwards = timeToleranceForwards === Infinity

    // If the two indices differ by 1, then there is only one valid value in this range.
    if (distBetweenStartAndEnd === 1) {
        const onlyValidIndex = validIndices[startIndexInValidIndices]
        const onlyValidValue = valuesSortedByTimeAsc[onlyValidIndex]
        const timeOfOnlyValid = timesAsc[onlyValidIndex]

        if (isInfiniteBackwards && isInfiniteForwards) {
            valuesSortedByTimeAsc.fill(onlyValidValue, start, end)
            timesAsc.fill(timeOfOnlyValid, start, end)
            return
        }

        // Fill leading gap [start, onlyValidIndex) using forwards tolerance
        if (onlyValidIndex > start) {
            if (isInfiniteForwards) {
                valuesSortedByTimeAsc.fill(
                    onlyValidValue,
                    start,
                    onlyValidIndex
                )
                timesAsc.fill(timeOfOnlyValid, start, onlyValidIndex)
            } else if (timeToleranceForwards === 0) {
                valuesSortedByTimeAsc.fill(
                    ErrorValueTypes.NoValueWithinTolerance,
                    start,
                    onlyValidIndex
                )
            } else {
                for (let index = onlyValidIndex - 1; index >= start; index--) {
                    if (
                        timeOfOnlyValid - rowTimesAsc[index] <=
                        timeToleranceForwards
                    ) {
                        valuesSortedByTimeAsc[index] = onlyValidValue
                        timesAsc[index] = timeOfOnlyValid
                    } else {
                        valuesSortedByTimeAsc.fill(
                            ErrorValueTypes.NoValueWithinTolerance,
                            start,
                            index + 1
                        )
                        break
                    }
                }
            }
        }

        // Fill trailing gap (onlyValidIndex, end) using backwards tolerance
        if (onlyValidIndex + 1 < end) {
            if (isInfiniteBackwards) {
                valuesSortedByTimeAsc.fill(
                    onlyValidValue,
                    onlyValidIndex + 1,
                    end
                )
                timesAsc.fill(timeOfOnlyValid, onlyValidIndex + 1, end)
            } else if (timeToleranceBackwards === 0) {
                valuesSortedByTimeAsc.fill(
                    ErrorValueTypes.NoValueWithinTolerance,
                    onlyValidIndex + 1,
                    end
                )
            } else {
                for (let index = onlyValidIndex + 1; index < end; index++) {
                    if (
                        rowTimesAsc[index] - timeOfOnlyValid <=
                        timeToleranceBackwards
                    ) {
                        valuesSortedByTimeAsc[index] = onlyValidValue
                        timesAsc[index] = timeOfOnlyValid
                    } else {
                        valuesSortedByTimeAsc.fill(
                            ErrorValueTypes.NoValueWithinTolerance,
                            index,
                            end
                        )
                        break
                    }
                }
            }
        }
        return
    }

    // Multiple valid values in [start, end): process leading gap, interior gaps, and trailing gap
    const firstValidIndex = validIndices[startIndexInValidIndices]
    if (firstValidIndex > start) {
        const firstValidValue = valuesSortedByTimeAsc[firstValidIndex]
        const timeOfFirst = timesAsc[firstValidIndex]
        if (isInfiniteForwards) {
            valuesSortedByTimeAsc.fill(firstValidValue, start, firstValidIndex)
            timesAsc.fill(timeOfFirst, start, firstValidIndex)
        } else if (timeToleranceForwards === 0) {
            valuesSortedByTimeAsc.fill(
                ErrorValueTypes.NoValueWithinTolerance,
                start,
                firstValidIndex
            )
        } else {
            for (let index = firstValidIndex - 1; index >= start; index--) {
                if (timeOfFirst - rowTimesAsc[index] <= timeToleranceForwards) {
                    valuesSortedByTimeAsc[index] = firstValidValue
                    timesAsc[index] = timeOfFirst
                } else {
                    valuesSortedByTimeAsc.fill(
                        ErrorValueTypes.NoValueWithinTolerance,
                        start,
                        index + 1
                    )
                    break
                }
            }
        }
    }

    const lastValidIndex = validIndices[endIndexInValidIndices - 1]
    if (lastValidIndex + 1 < end) {
        const lastValidValue = valuesSortedByTimeAsc[lastValidIndex]
        const timeOfLast = timesAsc[lastValidIndex]
        if (isInfiniteBackwards) {
            valuesSortedByTimeAsc.fill(lastValidValue, lastValidIndex + 1, end)
            timesAsc.fill(timeOfLast, lastValidIndex + 1, end)
        } else if (timeToleranceBackwards === 0) {
            valuesSortedByTimeAsc.fill(
                ErrorValueTypes.NoValueWithinTolerance,
                lastValidIndex + 1,
                end
            )
        } else {
            for (let index = lastValidIndex + 1; index < end; index++) {
                if (rowTimesAsc[index] - timeOfLast <= timeToleranceBackwards) {
                    valuesSortedByTimeAsc[index] = lastValidValue
                    timesAsc[index] = timeOfLast
                } else {
                    valuesSortedByTimeAsc.fill(
                        ErrorValueTypes.NoValueWithinTolerance,
                        index,
                        end
                    )
                    break
                }
            }
        }
    }

    // Interior gaps between consecutive valid indices
    if (isInfiniteBackwards && isInfiniteForwards) {
        for (
            let k = startIndexInValidIndices;
            k < endIndexInValidIndices - 1;
            k++
        ) {
            const prevIdx = validIndices[k]
            const nextIdx = validIndices[k + 1]
            if (nextIdx === prevIdx + 1) continue

            const prevVal = valuesSortedByTimeAsc[prevIdx]
            const timeOfPrev = timesAsc[prevIdx]
            const nextVal = valuesSortedByTimeAsc[nextIdx]
            const timeOfNext = timesAsc[nextIdx]
            const sumTime = timeOfPrev + timeOfNext

            for (let index = prevIdx + 1; index < nextIdx; index++) {
                // Tie-breaking matches `nextTimeDiff <= prevTimeDiff` -> pick next
                if (2 * rowTimesAsc[index] >= sumTime) {
                    valuesSortedByTimeAsc[index] = nextVal
                    timesAsc[index] = timeOfNext
                } else {
                    valuesSortedByTimeAsc[index] = prevVal
                    timesAsc[index] = timeOfPrev
                }
            }
        }
        return
    }

    if (timeToleranceForwards === 0) {
        for (
            let k = startIndexInValidIndices;
            k < endIndexInValidIndices - 1;
            k++
        ) {
            const prevIdx = validIndices[k]
            const nextIdx = validIndices[k + 1]
            if (nextIdx === prevIdx + 1) continue

            const prevVal = valuesSortedByTimeAsc[prevIdx]
            const timeOfPrev = timesAsc[prevIdx]
            if (isInfiniteBackwards) {
                valuesSortedByTimeAsc.fill(prevVal, prevIdx + 1, nextIdx)
                timesAsc.fill(timeOfPrev, prevIdx + 1, nextIdx)
            } else {
                for (let index = prevIdx + 1; index < nextIdx; index++) {
                    if (
                        rowTimesAsc[index] - timeOfPrev <=
                        timeToleranceBackwards
                    ) {
                        valuesSortedByTimeAsc[index] = prevVal
                        timesAsc[index] = timeOfPrev
                    } else {
                        valuesSortedByTimeAsc.fill(
                            ErrorValueTypes.NoValueWithinTolerance,
                            index,
                            nextIdx
                        )
                        break
                    }
                }
            }
        }
        return
    }

    for (
        let k = startIndexInValidIndices;
        k < endIndexInValidIndices - 1;
        k++
    ) {
        const prevIdx = validIndices[k]
        const nextIdx = validIndices[k + 1]
        if (nextIdx === prevIdx + 1) continue

        const prevVal = valuesSortedByTimeAsc[prevIdx]
        const timeOfPrev = timesAsc[prevIdx]
        const nextVal = valuesSortedByTimeAsc[nextIdx]
        const timeOfNext = timesAsc[nextIdx]

        for (let index = prevIdx + 1; index < nextIdx; index++) {
            const timeOfCurrent = rowTimesAsc[index]
            const prevTimeDiff = timeOfCurrent - timeOfPrev
            const nextTimeDiff = timeOfNext - timeOfCurrent

            if (
                nextTimeDiff <= prevTimeDiff &&
                nextTimeDiff <= timeToleranceForwards
            ) {
                valuesSortedByTimeAsc[index] = nextVal
                timesAsc[index] = timeOfNext
            } else if (prevTimeDiff <= timeToleranceBackwards) {
                valuesSortedByTimeAsc[index] = prevVal
                timesAsc[index] = timeOfPrev
            } else {
                valuesSortedByTimeAsc[index] =
                    ErrorValueTypes.NoValueWithinTolerance
            }
        }
    }
}

// A dumb function for making a function that makes a key for a row given certain columns.
export const makeKeyFn = (
    columnStore: CoreColumnStore,
    columnSlugs: ColumnSlug[]
): ((rowIndex: number) => string) => {
    const cols = columnSlugs.map((slug) => columnStore[slug])

    const toStr = (val: CoreValueType): string =>
        val === null || val === undefined
            ? ""
            : typeof val === "string"
              ? val
              : (val as any) + ""

    // perf: this function is performance-critical, and so for the common cases of 1, 2, or 3 columns, we can provide a
    // faster implementation.
    if (cols.length === 0) return () => ""
    if (cols.length === 1) {
        const col = cols[0]
        return (rowIndex: number): string => toStr(col[rowIndex])
    }
    if (cols.length === 2) {
        const col0 = cols[0],
            col1 = cols[1]
        return (rowIndex: number): string =>
            `${toStr(col0[rowIndex])} ${toStr(col1[rowIndex])}`
    }
    if (cols.length === 3) {
        const col0 = cols[0],
            col1 = cols[1],
            col2 = cols[2]
        return (rowIndex: number): string =>
            `${toStr(col0[rowIndex])} ${toStr(col1[rowIndex])} ${toStr(
                col2[rowIndex]
            )}`
    }

    return (rowIndex: number): string =>
        // toString() handles `undefined` and `null` values, which can be in the table.
        cols.map((col) => toStr(col[rowIndex])).join(" ")
}

const getColumnStoreLength = (store: CoreColumnStore): number => {
    return _.max(Object.values(store).map((v) => v.length)) ?? 0
}

export const concatColumnStores = (
    stores: CoreColumnStore[],
    slugsToKeep?: ColumnSlug[]
): CoreColumnStore => {
    if (!stores.length) return {}

    const lengths = stores.map(getColumnStoreLength)
    const slugs = slugsToKeep ?? Object.keys(R.first(stores)!)

    const newColumnStore: CoreColumnStore = {}

    // The below code is performance-critical.
    // That's why it's written using for loops and mutable arrays rather than using map or flatMap:
    // To this day, that's still faster in JS.
    slugs.forEach((slug) => {
        let newColumnValues: CoreValueType[] = []
        for (const [i, store] of stores.entries()) {
            const values = store[slug] ?? []
            const toFill = Math.max(0, lengths[i] - values.length)

            newColumnValues = newColumnValues.concat(values)
            if (toFill > 0) {
                newColumnValues = newColumnValues.concat(
                    new Array(toFill).fill(
                        ErrorValueTypes.MissingValuePlaceholder
                    )
                )
            }
        }
        newColumnStore[slug] = newColumnValues
    })
    return newColumnStore
}

export const rowsToColumnStore = (rows: CoreRow[]): CoreColumnStore => {
    const columnsObject: CoreColumnStore = {}
    if (!rows.length) return columnsObject

    Object.keys(rows[0]).forEach((slug) => {
        columnsObject[slug] = rows.map((row) => row[slug])
    })
    return columnsObject
}

const guessColumnDefsFromRows = (
    rows: CoreRow[],
    definedSlugs: Map<ColumnSlug, any>
): CoreColumnDef[] => {
    if (!rows[0]) return []
    return Object.keys(rows[0])
        .filter((slug) => !definedSlugs.has(slug))
        .map((slug) => {
            const firstRowWithValue = rows.find(
                (row) =>
                    row[slug] !== undefined &&
                    row[slug] !== null &&
                    row[slug] !== ""
            )
            const firstValue = firstRowWithValue
                ? firstRowWithValue[slug]
                : undefined

            return guessColumnDefFromSlugAndRow(slug, firstValue)
        })
}

export const autodetectColumnDefs = (
    rowsOrColumnStore: CoreColumnStore | CoreRow[],
    definedSlugs: Map<ColumnSlug, any>
): CoreColumnDef[] => {
    if (!Array.isArray(rowsOrColumnStore)) {
        const columnStore = rowsOrColumnStore
        return Object.keys(columnStore)
            .filter((slug) => !definedSlugs.has(slug))
            .map((slug) => {
                return guessColumnDefFromSlugAndRow(
                    slug,
                    columnStore[slug].find(
                        (val) => val !== undefined && val !== null
                    )
                )
            })
    }
    return guessColumnDefsFromRows(rowsOrColumnStore, definedSlugs)
}

// Convenience method when you are replacing columns
export const replaceDef = <ColumnDef extends CoreColumnDef>(
    defs: ColumnDef[],
    newDefs: ColumnDef[]
): ColumnDef[] =>
    defs.map((def) => {
        const newDef = newDefs.find((newDef) => newDef.slug === def.slug)
        return newDef ?? def
    })

export const renameColumnStore = (
    columnStore: CoreColumnStore,
    columnRenameMap: { [columnSlug: string]: ColumnSlug }
): CoreColumnStore => {
    const newStore: CoreColumnStore = {}
    Object.keys(columnStore).forEach((slug) => {
        if (columnRenameMap[slug])
            newStore[columnRenameMap[slug]] = columnStore[slug]
        else newStore[slug] = columnStore[slug]
    })
    return newStore
}

// Returns a Set of random indexes to drop in an array, preserving the order of the array
export const getDropIndexes = (
    arrayLength: number,
    howMany: number,
    seed = Date.now()
): Set<number> => new Set(sampleFrom(_.range(0, arrayLength), howMany, seed))

export const replaceRandomCellsInColumnStore = (
    columnStore: CoreColumnStore,
    howMany = 1,
    columnSlugs: ColumnSlug[] = [],
    seed = Date.now(),
    replacementGenerator: () => any = (): DroppedForTesting =>
        ErrorValueTypes.DroppedForTesting
): CoreColumnStore => {
    const newStore: CoreColumnStore = Object.assign({}, columnStore)
    columnSlugs.forEach((slug) => {
        const values = newStore[slug]
        const indexesToDrop = getDropIndexes(values.length, howMany, seed)
        newStore[slug] = values.map((value, index) =>
            indexesToDrop.has(index) ? replacementGenerator() : value
        )
    })
    return newStore
}

export class Timer {
    constructor() {
        this._tickTime = Date.now()
        this._firstTickTime = this._tickTime
    }

    private _tickTime: number
    private readonly _firstTickTime: number

    tick(msg?: string): number {
        const elapsed = Date.now() - this._tickTime
        // eslint-disable-next-line no-console
        if (msg) console.log(`${elapsed}ms ${msg}`)
        this._tickTime = Date.now()
        return elapsed
    }

    getTotalElapsedTime(): number {
        return Date.now() - this._firstTickTime
    }
}

export const rowsFromMatrix = (matrix: CoreMatrix): any[] => {
    const table = trimMatrix(matrix)
    const header = table[0]
    return table.slice(1).map((row) => {
        const newRow: any = {}
        header.forEach((col, index) => {
            newRow[col] = row[index]
        })
        return newRow
    })
}

const trimEmptyColumns = (matrix: CoreMatrix): CoreMatrix =>
    matrix.map(trimArray)
export const trimMatrix = (matrix: CoreMatrix): CoreMatrix =>
    trimEmptyColumns(trimEmptyRows(matrix))

export const matrixToDelimited = (
    table: CoreMatrix,
    delimiter = "\t"
): string => dsvFormat(delimiter).formatRows(table)

/**
 * An array object representing all parsed rows. The array is enhanced with a property listing
 * the names of the parsed columns.
 */
export interface DSVParsedArray<T> extends Array<T> {
    /**
     * List of column names.
     */
    columns: Array<keyof T>
}

export const parseDelimited = (
    str: string,
    delimiter?: string,
    parseFn?: (rawRow: RawRow) => ParsedRow
): DSVParsedArray<Record<string, any>> => {
    // Use parseRows and build the row objects ourselves: d3-dsv's parse
    // compiles its row converter with `new Function`, which a Content Security
    // Policy without 'unsafe-eval' blocks — and Grapher may be embedded on sites
    // with strict CSPs.
    const [header = [], ...body] = dsvFormat(
        delimiter ?? detectDelimiter(str)
    ).parseRows(
        // Strip the BOM before parsing so a quoted first header is recognized.
        str.replace(/^\uFEFF/, ""),
        // Skip empty lines before selecting the header, as well as in the body.
        (values) => (values.length === 1 && values[0] === "" ? null : values)
    )
    const columns = header.map((name) => name.trim())

    const rows: Record<string, any>[] = []
    for (const values of body) {
        // Some downstream methods expect all rows to have fields for all
        // columns, even if they are missing in that row
        const row: Record<string, unknown> = {}
        columns.forEach((col, index) => {
            row[col] = values[index]?.trim() ?? ""
        })
        rows.push(parseFn ? (parseFn(row) as Record<string, any>) : row)
    }

    return Object.assign(rows, { columns })
}

export const detectDelimiter = (str: string): "\t" | "," | " " =>
    str.includes("\t") ? "\t" : str.includes(",") ? "," : " "

export const rowsToMatrix = (rows: any[]): CoreMatrix | undefined =>
    rows.length
        ? [Object.keys(rows[0]), ...rows.map((row) => Object.values(row))]
        : undefined

const isRowEmpty = (row: any[]): boolean => row.every(isCellEmpty)

export const isCellEmpty = (cell: unknown): boolean =>
    cell === null || cell === undefined || cell === ""

export const trimEmptyRows = (matrix: CoreMatrix): CoreMatrix => {
    let trimAt = undefined
    for (let rowIndex = matrix.length - 1; rowIndex >= 0; rowIndex--) {
        if (!isRowEmpty(matrix[rowIndex])) break
        trimAt = rowIndex
    }
    return trimAt === undefined ? matrix : matrix.slice(0, trimAt)
}

export const trimArray = (arr: any[]): any[] => {
    let rightIndex: number
    for (rightIndex = arr.length - 1; rightIndex >= 0; rightIndex--) {
        if (!isCellEmpty(arr[rightIndex])) break
    }
    return arr.slice(0, rightIndex + 1)
}

// Cap counting-sort bucket array size to avoid large allocations on sparse integer columns
const COUNTING_SORT_MAX_RANGE = 100_000
// Below this length, a direct TypedArray comparison sort beats counting/dictionary setup overhead
const SMALL_SORT_THRESHOLD = 64

const applyNewSortOrder = (
    arr: CoreValueType[],
    newOrder: Int32Array
): CoreValueType[] => {
    const len = newOrder.length
    const newArr = new Array<CoreValueType>(len)
    for (let i = 0; i < len; i++) {
        newArr[i] = arr[newOrder[i]]
    }
    return newArr
}

// Check whether the column store is already sorted, as quickly as possible.
// Once we find any two rows that don't adhere to sort order, we immediately return `false`.
const isColumnStoreSorted = (
    col1: CoreValueType[],
    col2: CoreValueType[] | undefined,
    len: number
): boolean => {
    // Single column only
    if (col2 === undefined) {
        for (let i = 0; i < len - 1; i++) {
            if (col1[i] > col1[i + 1]) return false
        }
        return true
    }
    for (let i = 0; i < len - 1; i++) {
        const a1 = col1[i]
        const b1 = col1[i + 1]
        if (a1 > b1) return false
        // Tie-break on col2 when a1 and b1 are equal (or incomparable, e.g. NaN)
        if (!(a1 < b1) && col2[i] > col2[i + 1]) return false
    }
    return true
}

/**
 * Scatters row indices into bucket positions defined by `bucketOffsets` (mutated in-place as
 * write cursors). Iterates in input/`order` sequence so equal keys preserve relative order.
 */
const scatterIndicesByBucket = (
    keys: ArrayLike<number>,
    keyOffset: number,
    bucketOffsets: Int32Array,
    order: Int32Array | null,
    len: number
): Int32Array => {
    const out = new Int32Array(len)
    if (order === null) {
        for (let i = 0; i < len; i++) {
            out[bucketOffsets[keys[i] - keyOffset]++] = i
        }
    } else {
        for (let i = 0; i < len; i++) {
            const idx = order[i]
            out[bucketOffsets[keys[idx] - keyOffset]++] = idx
        }
    }
    return out
}

/**
 * Stable O(N + K) counting sort for 32-bit integer columns with a bounded value range
 * (e.g. years, days, entity IDs).
 * Returns `undefined` to signal fallback to comparison sort, or `order` unchanged if all values are equal.
 */
const tryCountingSortInts = (
    col: CoreValueType[],
    order: Int32Array | null,
    len: number
): Int32Array | null | undefined => {
    let min = col[0] as number
    let max = min
    for (let i = 0; i < len; i++) {
        const v = col[i]
        // Reject non-numbers, floats, NaN, ±Infinity, and integers outside signed 32-bit range
        if (typeof v !== "number" || (v | 0) !== v) return undefined
        if (v < min) min = v
        if (v > max) max = v
    }

    const range = max - min + 1
    if (range <= 1) return order

    // If the range is either too large overall, or too large given the number of rows,
    // counting sort becomes inefficient and we're better off with falling back to
    // comparison sort
    if (range > COUNTING_SORT_MAX_RANGE || range > Math.max(2048, len * 8))
        return undefined

    const numCol = col as number[] // just a type cast, after we've checked that all entries are integers

    // Counting sort works by building an array of how often each value appears in the source array.
    // For example, with input `2, 0, 2, 3`, we get: `counts = [1, 0, 2, 1]`.
    const counts = new Int32Array(range)
    for (let i = 0; i < len; i++) {
        counts[numCol[i] - min]++
    }
    // Convert counts to exclusive prefix sums (starting write offset for each bucket).
    // For the above counts, we'd get: `counts = [0, 1, 1, 3]`.
    let sum = 0
    for (let i = 0; i < range; i++) {
        const c = counts[i]
        counts[i] = sum
        sum += c
    }

    return scatterIndicesByBucket(numCol, min, counts, order, len)
}

/**
 * Stable O(N + U log U) dictionary counting sort for low-cardinality string columns
 * (e.g. entityName, entityCode, continent).
 * Bails out (returns `undefined`) if a non-string is encountered or unique values exceed len / 2.
 */
const tryLowCardinalityStringSort = (
    col: CoreValueType[],
    order: Int32Array | null,
    len: number
): Int32Array | null | undefined => {
    const maxUnique = len >>> 1 // len / 2

    // Assigns a consecutive id to the strings appearing in the input array,
    // and counts how often each one appears and in which rows
    const strToId = new Map<string, number>()
    const uniqueStrs: string[] = []
    const counts: number[] = []
    const rowGroupIds = new Int32Array(len)

    let prevStr = col[0] as string
    let prevId = 0
    strToId.set(prevStr, 0)
    uniqueStrs.push(prevStr)
    counts.push(1)
    rowGroupIds[0] = 0

    for (let i = 1; i < len; i++) {
        const v = col[i]
        // Fast path for consecutive identical strings (common when rows are grouped by entity)
        if (v === prevStr) {
            rowGroupIds[i] = prevId
            counts[prevId]++
            continue
        }
        if (typeof v !== "string") return undefined
        let id = strToId.get(v)
        if (id === undefined) {
            id = uniqueStrs.length
            if (id > maxUnique) return undefined
            strToId.set(v, id)
            uniqueStrs.push(v)
            counts.push(1)
        } else {
            counts[id]++
        }
        rowGroupIds[i] = id
        prevStr = v
        prevId = id
    }

    const numUnique = uniqueStrs.length
    if (numUnique <= 1) return order

    // Sort only the distinct strings, then compute each group's starting output offset
    const uniqueOrder = int32Range(numUnique)
    uniqueOrder.sort((a, b) => (uniqueStrs[a] < uniqueStrs[b] ? -1 : 1))

    const offsets = new Int32Array(numUnique)
    let sum = 0
    for (let i = 0; i < numUnique; i++) {
        const id = uniqueOrder[i]
        offsets[id] = sum
        sum += counts[id]
    }

    return scatterIndicesByBucket(rowGroupIds, 0, offsets, order, len)
}

const comparisonSortSingleColumn = (
    col: CoreValueType[],
    order: Int32Array | null,
    len: number
): Int32Array => {
    // Reuse `order` in-place when provided (owned by sortColumnStore), otherwise build [0..len-1]
    // This is what makes our sort stable when it runs on multiple columns
    const arr = order ?? int32Range(len)
    return arr.sort((a, b) => {
        const av = col[a]
        const bv = col[b]
        return av < bv ? -1 : av > bv ? 1 : 0
    })
}

/**
 * Stably sorts row indices by a single column.
 * `order === null` means the identity order `[0, 1, ..., len - 1]`.
 * Returns `null` only if `order` was `null` and every value in `col` is equal.
 */
const stableSortIndicesByColumn = (
    col: CoreValueType[],
    order: Int32Array | null,
    len: number
): Int32Array | null => {
    if (len > SMALL_SORT_THRESHOLD) {
        const first = col[0]
        if (typeof first === "number") {
            const res = tryCountingSortInts(col, order, len)
            if (res !== undefined) return res
        } else if (typeof first === "string") {
            const res = tryLowCardinalityStringSort(col, order, len)
            if (res !== undefined) return res
        }
    }
    return comparisonSortSingleColumn(col, order, len)
}

export const sortColumnStore = (
    columnStore: CoreColumnStore,
    slugs: [ColumnSlug] | [ColumnSlug, ColumnSlug]
): CoreColumnStore => {
    const firstCol = Object.values(columnStore)[0]
    if (!firstCol) return {}
    const len = firstCol.length
    if (len <= 1) return columnStore

    // Fail loudly on a misspelled slug rather than silently sorting by fewer columns
    for (const slug of slugs) {
        if (!(slug in columnStore))
            throw new Error(
                `Can't sort by column "${slug}": not in column store`
            )
    }
    const col1 = columnStore[slugs[0]]
    const col2 = slugs.length === 2 ? columnStore[slugs[1]] : undefined

    // Check if column store is already sorted.
    // If it's not sorted, we will detect that within the first few iterations usually.
    if (isColumnStoreSorted(col1, col2, len)) return columnStore

    // Compute the new row permutation, e.g. [0, 1, 2, ...] -> [2, 0, 1].
    // For two columns, sort stably by the secondary column first, then the primary column (LSD).
    let order: Int32Array | null = null
    if (col2 !== undefined) {
        order = stableSortIndicesByColumn(col2, null, len)
    }
    order = stableSortIndicesByColumn(col1, order, len)
    if (order === null) return columnStore

    const newStore: CoreColumnStore = {}
    for (const slug of Object.keys(columnStore)) {
        newStore[slug] = applyNewSortOrder(columnStore[slug], order)
    }

    return newStore
}

export const emptyColumnsInFirstRowInDelimited = (str: string): string[] => {
    // todo: don't split a big string here, just do a faster first line scan
    const shortCsv = parseDelimited(str.split("\n").slice(0, 2).join("\n"))
    const firstRow: any = shortCsv[0] ?? {}
    const emptySlugs: string[] = []
    Object.keys(firstRow).forEach((slug) => {
        if (firstRow[slug] === "") emptySlugs.push(slug)
    })
    return emptySlugs
}
