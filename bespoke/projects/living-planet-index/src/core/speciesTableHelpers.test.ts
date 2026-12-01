import { describe, it, expect } from "vitest"
import type { Species } from "./livingPlanetDataHelpers.js"
import {
    aggregateSpecies,
    DEFAULT_TABLE_SORT,
    selectSortColumn,
    sortSpeciesRows,
    type SpeciesRow,
    type TableSort,
} from "./speciesTableHelpers.js"

const NAME_A_TO_Z: TableSort = { column: "name", order: "asc" }

describe(aggregateSpecies, () => {
    it("counts each population into its species' trend classes, trendless as little change", () => {
        const rows = aggregateSpecies([
            { speciesIndex: 2, annual: -3 },
            { speciesIndex: 0, annual: null },
            { speciesIndex: 2, annual: 0.5 },
            { speciesIndex: 0, annual: 4 },
            { speciesIndex: 2, annual: -1.5 },
        ])
        expect(
            rows.toSorted((a, b) => a.speciesIndex - b.speciesIndex)
        ).toEqual([
            {
                speciesIndex: 0,
                populationCount: 2,
                declining: 0,
                littleChange: 1,
                increasing: 1,
            },
            {
                speciesIndex: 2,
                populationCount: 3,
                declining: 2,
                littleChange: 1,
                increasing: 0,
            },
        ])
    })
})

describe(sortSpeciesRows, () => {
    const species: Species[] = [
        makeSpecies("Otter"),
        makeSpecies("aardvark"),
        makeSpecies("", "Zygaena"),
        makeSpecies("Badger"),
    ]

    it("sorts by studies, most first by default", () => {
        const rows = [
            makeRow(0, { declining: 2 }),
            makeRow(1, { declining: 5 }),
            makeRow(2, { declining: 1 }),
        ]
        expect(
            getSpeciesIndices(
                sortSpeciesRows(rows, DEFAULT_TABLE_SORT, species)
            )
        ).toEqual([1, 0, 2])
        expect(
            getSpeciesIndices(
                sortSpeciesRows(
                    rows,
                    { column: "studies", order: "asc" },
                    species
                )
            )
        ).toEqual([2, 0, 1])
        expect(getSpeciesIndices(rows)).toEqual([0, 1, 2])
    })

    it("sorts names A to Z, case-insensitively, using the scientific name when there is no common name", () => {
        const rows = [0, 1, 2, 3].map((index) =>
            makeRow(index, { littleChange: 1 })
        )
        expect(
            getSpeciesIndices(
                sortSpeciesRows(rows, { column: "name", order: "asc" }, species)
            )
        ).toEqual([1, 3, 0, 2])
        expect(
            getSpeciesIndices(
                sortSpeciesRows(
                    rows,
                    { column: "name", order: "desc" },
                    species
                )
            )
        ).toEqual([2, 0, 3, 1])
    })

    it.each([
        {
            column: "declining",
            rows: [
                makeRow(0, { declining: 3, littleChange: 7 }),
                makeRow(1, { declining: 2 }),
                makeRow(2, { declining: 1, increasing: 1 }),
            ],
        },
        {
            column: "increasing",
            rows: [
                makeRow(0, { increasing: 3, littleChange: 7 }),
                makeRow(1, { increasing: 2 }),
                makeRow(2, { increasing: 1, declining: 1 }),
            ],
        },
    ] as const)(
        "sorts $column on the share, not the count",
        ({ column, rows }) => {
            expect(
                getSpeciesIndices(
                    sortSpeciesRows(rows, { column, order: "desc" }, species)
                )
            ).toEqual([1, 2, 0])
            expect(
                getSpeciesIndices(
                    sortSpeciesRows(rows, { column, order: "asc" }, species)
                )
            ).toEqual([0, 2, 1])
        }
    )

    it("breaks equal shares by more studies first in either order", () => {
        const rows = [
            makeRow(0, { declining: 1, increasing: 1 }),
            makeRow(1, { declining: 2, increasing: 2 }),
        ]
        for (const order of ["asc", "desc"] as const) {
            expect(
                getSpeciesIndices(
                    sortSpeciesRows(
                        rows,
                        { column: "declining", order },
                        species
                    )
                )
            ).toEqual([1, 0])
        }
    })

    it.each<TableSort>([
        { column: "studies", order: "desc" },
        { column: "studies", order: "asc" },
        { column: "declining", order: "desc" },
    ])("breaks remaining ties by name A to Z for $column $order", (sort) => {
        const rows = [0, 2, 3, 1].map((index) =>
            makeRow(index, { declining: 1, littleChange: 1 })
        )
        expect(getSpeciesIndices(sortSpeciesRows(rows, sort, species))).toEqual(
            [1, 3, 0, 2]
        )
    })
})

describe(selectSortColumn, () => {
    it.each([
        { current: DEFAULT_TABLE_SORT, column: "name", expected: "asc" },
        { current: NAME_A_TO_Z, column: "studies", expected: "desc" },
        { current: NAME_A_TO_Z, column: "declining", expected: "desc" },
        { current: NAME_A_TO_Z, column: "increasing", expected: "desc" },
    ] as const)(
        "opens $column in $expected order",
        ({ current, column, expected }) => {
            expect(selectSortColumn(current, column)).toEqual({
                column,
                order: expected,
            })
        }
    )

    it("flips the order of the column already sorted", () => {
        expect(
            selectSortColumn({ column: "studies", order: "desc" }, "studies")
        ).toEqual({ column: "studies", order: "asc" })
        expect(
            selectSortColumn({ column: "name", order: "asc" }, "name")
        ).toEqual({ column: "name", order: "desc" })
    })
})

function makeSpecies(
    commonName: string,
    scientificName = "Genus species"
): Species {
    return {
        commonName,
        scientificName,
        photo: null,
        redListStatus: null,
        group: "Mammals",
    }
}

function makeRow(
    speciesIndex: number,
    counts: Partial<
        Pick<SpeciesRow, "declining" | "littleChange" | "increasing">
    >
): SpeciesRow {
    const declining = counts.declining ?? 0
    const littleChange = counts.littleChange ?? 0
    const increasing = counts.increasing ?? 0
    return {
        speciesIndex,
        populationCount: declining + littleChange + increasing,
        declining,
        littleChange,
        increasing,
    }
}

function getSpeciesIndices(rows: readonly SpeciesRow[]): number[] {
    return rows.map((row) => row.speciesIndex)
}
