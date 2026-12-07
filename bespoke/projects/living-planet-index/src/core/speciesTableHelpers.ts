import type { Population, Species } from "./livingPlanetDataHelpers.js"
import {
    getSpeciesName,
    getTrendClass,
    type TrendClass,
} from "./populationHelpers.js"

export const SORT_COLUMNS = [
    "name",
    "studies",
    "declining",
    "increasing",
] as const

export type SortColumn = (typeof SORT_COLUMNS)[number]
export type SortOrder = "asc" | "desc"

export interface TableSort {
    column: SortColumn
    order: SortOrder
}

export const DEFAULT_TABLE_SORT: TableSort = {
    column: "studies",
    order: "desc",
}

export interface SpeciesRow {
    speciesIndex: number
    populationCount: number
    declining: number
    littleChange: number
    increasing: number
}

export const NAME_COLLATOR = new Intl.Collator("en")

const FIRST_ORDER_BY_COLUMN: Record<SortColumn, SortOrder> = {
    name: "asc",
    studies: "desc",
    declining: "desc",
    increasing: "desc",
}

export function aggregateSpecies(
    populations: readonly Pick<Population, "speciesIndex" | "annual">[]
): SpeciesRow[] {
    const rowsBySpeciesIndex = new Map<number, SpeciesRow>()
    for (const { speciesIndex, annual } of populations) {
        let row = rowsBySpeciesIndex.get(speciesIndex)
        if (!row) {
            row = {
                speciesIndex,
                populationCount: 0,
                declining: 0,
                littleChange: 0,
                increasing: 0,
            }
            rowsBySpeciesIndex.set(speciesIndex, row)
        }
        row.populationCount += 1
        row[getTrendClass(annual)] += 1
    }
    return [...rowsBySpeciesIndex.values()]
}

export function sortSpeciesRows(
    rows: readonly SpeciesRow[],
    sort: TableSort,
    species: readonly Species[]
): SpeciesRow[] {
    const direction = getDirection(sort.order)
    const compareNames = (a: SpeciesRow, b: SpeciesRow): number =>
        NAME_COLLATOR.compare(
            getSpeciesName(species[a.speciesIndex]),
            getSpeciesName(species[b.speciesIndex])
        )
    return [...rows].sort((a, b) => {
        if (sort.column === "name") return direction * compareNames(a, b)
        if (sort.column === "studies") {
            return (
                direction * (a.populationCount - b.populationCount) ||
                compareNames(a, b)
            )
        }
        return (
            direction * (getShare(a, sort.column) - getShare(b, sort.column)) ||
            b.populationCount - a.populationCount ||
            compareNames(a, b)
        )
    })
}

export function getDefaultSortOrder(column: SortColumn): SortOrder {
    return FIRST_ORDER_BY_COLUMN[column]
}

export function selectSortColumn(
    sort: TableSort,
    column: SortColumn
): TableSort {
    if (sort.column !== column) {
        return { column, order: getDefaultSortOrder(column) }
    }
    if (sort.order === "asc") return { column, order: "desc" }
    return { column, order: "asc" }
}

function getDirection(order: SortOrder): 1 | -1 {
    if (order === "asc") return 1
    return -1
}

function getShare(
    row: SpeciesRow,
    column: Extract<SortColumn, TrendClass>
): number {
    return row[column] / row.populationCount
}
