import { describe, expect, it } from "vitest"

import type { Population, PopulationId } from "./livingPlanetDataHelpers.js"
import {
    getDecadeLabels,
    getDecadeSpans,
    getShadedDecadeSpans,
    getSpeciesYearAxis,
    groupSortedPopulationIndexesBySpecies,
    selectPopulationRows,
    showMorePopulationRows,
    type PopulationPaging,
} from "./populationRowsHelpers.js"

describe(selectPopulationRows, () => {
    it("shows 24 rows, then adds 48, 96, 192 and so on", () => {
        expect(clickThroughShowMore(1000)).toEqual([
            24, 72, 168, 360, 744, 1000,
        ])
    })

    it("shows every row at once when fewer than 20 would be left", () => {
        expect(clickThroughShowMore(43)).toEqual([43])
        expect(clickThroughShowMore(44)).toEqual([24, 44])
    })

    it("shows every row when a step would leave fewer than 20", () => {
        expect(clickThroughShowMore(91)).toEqual([24, 91])
        expect(clickThroughShowMore(92)).toEqual([24, 72, 92])
    })

    it("loads far enough to include the open population", () => {
        const sortedPopulationIndexes = range(100)
        const selection = selectPopulationRows({
            sortedPopulationIndexes,
            isShownByPopulationIndex: sortedPopulationIndexes.map(() => true),
            paging: undefined,
            openPopulationIndex: 49,
        })
        expect(selection.shownCount).toBe(50)
    })

    it("steps on from the rows shown for the open population", () => {
        const sortedPopulationIndexes = range(200)
        const selection = selectPopulationRows({
            sortedPopulationIndexes,
            isShownByPopulationIndex: sortedPopulationIndexes.map(() => true),
            paging: undefined,
            openPopulationIndex: 49,
        })
        expect(
            showMorePopulationRows({
                paging: undefined,
                shownCount: selection.shownCount,
                rowCount: 200,
            }).loadedCount
        ).toBe(98)
    })

    it("lists only the populations the filters show, in their sorted order", () => {
        const selection = selectPopulationRows({
            sortedPopulationIndexes: [3, 0, 2, 1],
            isShownByPopulationIndex: [true, true, false, true],
            paging: undefined,
            openPopulationIndex: null,
        })
        expect(selection.rowPopulationIndexes).toEqual([3, 0, 1])
    })
})

describe(groupSortedPopulationIndexesBySpecies, () => {
    it("groups populations by species, most observations first", () => {
        const populations = [
            makePopulation({ id: 1, speciesIndex: 0, n: 5 }),
            makePopulation({ id: 2, speciesIndex: 1, n: 8 }),
            makePopulation({ id: 3, speciesIndex: 0, n: 12 }),
        ]
        expect(groupSortedPopulationIndexesBySpecies(populations, 3)).toEqual([
            [2, 0],
            [1],
            [],
        ])
    })

    it("breaks ties by the country's short name, then the location, then the ID", () => {
        const populations = [
            makePopulation({
                id: 1,
                country: "Uganda",
                place: "Kampala",
            }),
            makePopulation({ id: 2, country: "Mexico", place: "Sonora" }),
            makePopulation({
                id: 3,
                country: "Mexico",
                place: "Baja California",
            }),
            makePopulation({ id: 5, country: "Canada", place: "Yukon" }),
            makePopulation({ id: 4, country: "Canada", place: "Yukon" }),
            makePopulation({
                id: 6,
                country: "United Arab Emirates",
                place: "Dubai",
            }),
        ]
        expect(groupSortedPopulationIndexesBySpecies(populations, 1)).toEqual([
            [4, 3, 2, 1, 5, 0],
        ])
    })
})

describe(getSpeciesYearAxis, () => {
    it("runs from the species' first year to its last, across all its populations", () => {
        expect(
            getSpeciesYearAxis([
                { firstYear: 1980, lastYear: 1990 },
                { firstYear: 1973, lastYear: 2014 },
                { firstYear: 1995, lastYear: 2008 },
            ])
        ).toEqual({ startYear: 1973, endYear: 2014 })
    })
})

describe(getDecadeLabels, () => {
    it("labels each decade in the middle of its span", () => {
        const labels = getDecadeLabels(
            getDecadeSpans({ startYear: 1978, endYear: 2010 }, 200)
        )
        expect(labels.map((label) => label.text)).toEqual(["80s", "90s", "00s"])
        expect(labels[0].centerXPx).toBeCloseTo(2.5 + (7 / 32) * 195)
    })

    it("drops a decade whose span is too narrow to hold its label", () => {
        // 1977–1980 spans about 21px of the 200px axis
        const labels = getDecadeLabels(
            getDecadeSpans({ startYear: 1977, endYear: 2005 }, 200)
        )
        expect(labels.map((label) => label.text)).toEqual(["80s", "90s", "00s"])
    })
})

describe(getShadedDecadeSpans, () => {
    const onePxPerYearWidthPx = 47 + 2 * 2.5

    it("shades the 1970s, 1990s and 2010s, cut at the axis' end", () => {
        const spans = getDecadeSpans(
            { startYear: 1965, endYear: 2012 },
            onePxPerYearWidthPx
        )
        expect(getShadedDecadeSpans(spans)).toEqual([
            { decade: 1970, startXPx: 7.5, endXPx: 17.5 },
            { decade: 1990, startXPx: 27.5, endXPx: 37.5 },
            { decade: 2010, startXPx: 47.5, endXPx: 49.5 },
        ])
    })

    it("starts an odd decade's band at the axis' start", () => {
        const spans = getDecadeSpans({ startYear: 1975, endYear: 1988 }, 18)
        expect(getShadedDecadeSpans(spans)).toEqual([
            { decade: 1970, startXPx: 2.5, endXPx: 7.5 },
        ])
    })
})

function clickThroughShowMore(rowCount: number): number[] {
    const sortedPopulationIndexes = range(rowCount)
    const isShownByPopulationIndex = sortedPopulationIndexes.map(() => true)
    const shownCounts: number[] = []
    let paging: PopulationPaging | undefined
    for (;;) {
        const { shownCount } = selectPopulationRows({
            sortedPopulationIndexes,
            isShownByPopulationIndex,
            paging,
            openPopulationIndex: null,
        })
        shownCounts.push(shownCount)
        if (shownCount === rowCount) return shownCounts
        paging = showMorePopulationRows({ paging, shownCount, rowCount })
    }
}

function range(length: number): number[] {
    return Array.from({ length }, (_, index) => index)
}

function makePopulation({
    id,
    speciesIndex = 0,
    n = 5,
    country = "",
    place = "",
}: {
    id: number
    speciesIndex?: number
    n?: number
    country?: string
    place?: string
}): Population {
    return {
        id: id as PopulationId,
        speciesIndex,
        group: "Birds",
        country,
        region: "",
        place,
        detail: "",
        lat: 0,
        lon: 0,
        annual: null,
        n,
        firstYear: 2000,
        lastYear: 2010,
        units: "",
        unitNote: "",
    }
}
