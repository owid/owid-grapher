import { describe, expect, it } from "vitest"

import { fitWorldMap } from "../../../../components/WorldMap/WorldMapHelpers.js"
import { fitPopulations } from "./autoZoomHelpers.js"
import { SIDE_BY_SIDE_GLOBE_INSETS } from "./constants.js"
import type { Population, PopulationId } from "./livingPlanetDataHelpers.js"

const FITTED_LAYOUT = fitWorldMap(1000, 600, SIDE_BY_SIDE_GLOBE_INSETS)

const { topInsetPx = 0, bottomInsetPx = 0 } = SIDE_BY_SIDE_GLOBE_INSETS
const MIN_BOX_SCALE = (0.85 * (600 - topInsetPx - bottomInsetPx)) / 80

describe(fitPopulations, () => {
    it("fits a single spot as a 120 × 80px box", () => {
        expect(fitPopulations(FITTED_LAYOUT, [at(50, 10)]).scale).toBeCloseTo(
            MIN_BOX_SCALE
        )
    })

    it("ignores an outlier once there are 20 populations or more", () => {
        const cluster = Array.from({ length: 60 }, () => at(50, 10))
        expect(
            fitPopulations(FITTED_LAYOUT, [...cluster, at(-40, 170)]).scale
        ).toBeCloseTo(MIN_BOX_SCALE)
    })

    it("fits every population below 20", () => {
        const cluster = Array.from({ length: 18 }, () => at(50, 10))
        expect(
            fitPopulations(FITTED_LAYOUT, [...cluster, at(-40, 170)]).scale
        ).toBeLessThan(2)
    })
})

function at(lat: number, lon: number): Population {
    return {
        id: 0 as PopulationId,
        speciesIndex: 0,
        group: "Birds",
        country: "",
        region: "",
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
