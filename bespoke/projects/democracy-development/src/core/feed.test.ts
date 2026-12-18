import { describe, expect, it } from "vitest"

import { Feed } from "./feed.js"
import type {
    FeedData,
    FeedManifest,
    IndicatorMeta,
    SeriesKey,
} from "./types.js"

function indicator(tolerance: number): IndicatorMeta {
    return { unit: "", shortUnit: "", tolerance, origins: [] }
}

const INDICATORS = {
    libdem: indicator(0),
    electdem: indicator(0),
    fh: indicator(0),
    gdp: indicator(5),
    // No tolerance of its own: the bundle's minimum of three years applies
    child_mortality: indicator(0),
    poverty10: indicator(5),
    eys: indicator(10),
    population: indicator(0),
} satisfies Record<SeriesKey, IndicatorMeta>

function makeFeed(series: FeedData["series"]): Feed {
    const manifest: FeedManifest = {
        yearRange: { first: 1990, last: 2025 },
        continents: ["Europe"],
        entities: [{ name: "Sweden", continent: 0 }],
        indicators: INDICATORS,
        dataFile: "democracy-development.data.json",
    }
    return new Feed(manifest, { series })
}

describe("Feed.valueAt", () => {
    const feed = makeFeed({
        gdp: {
            "0": [
                [2000, 1],
                [2010, 2],
            ],
        },
        child_mortality: { "0": [[2020, 4]] },
    })

    it("returns the exact year when there is one", () => {
        expect(feed.valueAt("gdp", 0, 2010)).toEqual({ value: 2, year: 2010 })
    })

    it("takes the nearest year within the tolerance", () => {
        expect(feed.valueAt("gdp", 0, 2003)).toEqual({ value: 1, year: 2000 })
        expect(feed.valueAt("gdp", 0, 2012)).toEqual({ value: 2, year: 2010 })
    })

    it("prefers the earlier year on a tie", () => {
        expect(feed.valueAt("gdp", 0, 2005)).toEqual({ value: 1, year: 2000 })
    })

    it("returns nothing beyond the tolerance", () => {
        expect(feed.valueAt("gdp", 0, 2016)).toBeNull()
        expect(feed.valueAt("gdp", 0, 1994)).toBeNull()
    })

    it("applies the minimum tolerance to an indicator without one", () => {
        expect(feed.valueAt("child_mortality", 0, 2023)).toEqual({
            value: 4,
            year: 2020,
        })
        expect(feed.valueAt("child_mortality", 0, 2024)).toBeNull()
    })

    it("returns nothing for a country without rows", () => {
        expect(feed.valueAt("eys", 0, 2010)).toBeNull()
    })
})

describe("Feed.outcomeAt", () => {
    it("shows child mortality as its complement, children surviving to age 5", () => {
        const feed = makeFeed({ child_mortality: { "0": [[2020, 4]] } })
        expect(feed.outcomeAt("child_mortality", 0, 2020)).toEqual({
            value: 96,
            year: 2020,
        })
    })
})
