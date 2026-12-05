import { describe, expect, it } from "vitest"

import type { Population, PopulationId } from "./livingPlanetDataHelpers.js"
import { findPlaceGeoBounds } from "./placeZoomHelpers.js"

describe(findPlaceGeoBounds, () => {
    it("bounds the middle 96% of a region's populations", () => {
        const populations = [
            ...Array.from({ length: 101 }, (_, i) =>
                makePopulation({
                    region: "Oceania",
                    lon: i,
                    lat: i % 2 ? 20 : -20,
                })
            ),
            makePopulation({ region: "Europe", lon: -170, lat: 60 }),
        ]

        expect(
            findPlaceGeoBounds({ kind: "region", name: "Oceania" }, populations)
        ).toEqual({ west: 2, south: -20, east: 98, north: 20 })
    })

    it("bounds every population of a country the map has no shape for", () => {
        const populations = [
            makePopulation({ country: "Atlantis", lon: -30, lat: -10 }),
            makePopulation({ country: "Atlantis", lon: 30, lat: 25 }),
            makePopulation({ country: "Atlantis", lon: 0, lat: 0 }),
            makePopulation({ country: "Lemuria", lon: 90, lat: -40 }),
        ]

        expect(
            findPlaceGeoBounds(
                { kind: "country", name: "Atlantis" },
                populations
            )
        ).toEqual({ west: -30, south: -10, east: 30, north: 25 })
    })
})

function makePopulation({
    country = "",
    region = "",
    lon,
    lat,
}: {
    country?: string
    region?: string
    lon: number
    lat: number
}): Population {
    return {
        id: 0 as PopulationId,
        speciesIndex: 0,
        group: "Birds",
        country,
        region,
        place: "",
        detail: "",
        lat,
        lon,
        annual: null,
        n: 2,
        firstYear: 2000,
        lastYear: 2010,
        units: "",
        unitNote: "",
    }
}
