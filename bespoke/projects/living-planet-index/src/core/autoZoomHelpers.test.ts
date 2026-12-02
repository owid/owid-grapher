import { describe, expect, it } from "vitest"

import {
    centerZoomTransform,
    fitWorldMap,
    type WorldMapZoomTransform,
} from "../../../../components/WorldMap/WorldMapHelpers.js"
import {
    findPopulationPan,
    fitPopulations,
    fitPopulationsWithoutZoomingIn,
    isLocalFit,
    type MapCamera,
} from "./autoZoomHelpers.js"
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

describe(fitPopulationsWithoutZoomingIn, () => {
    const MUNICH = at(48.1, 11.6)
    const zoomedOnMunich = cameraWith(MUNICH, [500, 350])

    it("pans to a single off-screen spot at the same zoom", () => {
        const azores = at(37.8, -27.18)
        const fit = fitPopulationsWithoutZoomingIn(zoomedOnMunich, [azores])
        expect(fit.scale).toBe(4)
        expect(isInFitArea(fit, azores)).toBe(true)
    })

    it("zooms out just enough when the spots don't fit at the current zoom", () => {
        const tokyo = at(35.7, 139.7)
        const fit = fitPopulationsWithoutZoomingIn(zoomedOnMunich, [
            MUNICH,
            tokyo,
        ])
        expect(fit.scale).toBeLessThan(4)
        expect(isInFitArea(fit, MUNICH)).toBe(true)
        expect(isInFitArea(fit, tokyo)).toBe(true)
    })
})

describe(isLocalFit, () => {
    it("counts a real kiwi search as local and a real eagle search as global", () => {
        const kiwi = [
            at(-47, 168),
            at(-45.33, 167.85),
            at(-38.68, 176.08),
            at(-41.33, 172.33),
            at(-40.87, 174.9),
        ]
        const eagle = [
            at(54, -4),
            at(49, -97.23),
            at(2, 33),
            at(53.75, 102.67),
            at(51.45, 157.08),
            at(-32.85, 150.15),
            at(65, -21.5),
            at(51.97, 177.48),
        ]
        expect(isLocalFit(fitPopulations(FITTED_LAYOUT, kiwi))).toBe(true)
        expect(isLocalFit(fitPopulations(FITTED_LAYOUT, eagle))).toBe(false)
    })
})

describe(findPopulationPan, () => {
    const MUNICH = at(48.1, 11.6)
    const zoomedOnMunich = cameraWith(MUNICH, [500, 350])

    it("leaves a population in view where it is", () => {
        expect(findPopulationPan(zoomedOnMunich, MUNICH)).toBeNull()
    })

    it("pans an off-screen population into view at the same zoom", () => {
        const newYork = at(40.7, -74)
        const pan = findPopulationPan(zoomedOnMunich, newYork)
        expect(pan?.scale).toBe(4)
        expect(isInFitArea(pan, newYork)).toBe(true)
    })

    it("pans a population within 24px of the edge", () => {
        const nearEdge = cameraWith(MUNICH, [990, 350])
        expect(findPopulationPan(nearEdge, MUNICH)).not.toBeNull()
    })

    it("pans a population out from under the search panel", () => {
        const underPanel = cameraWith(MUNICH, [500, topInsetPx / 2])
        const pan = findPopulationPan(underPanel, MUNICH)
        expect(pan?.scale).toBe(4)
        expect(isInFitArea(pan, MUNICH)).toBe(true)
    })
})

function cameraWith(
    population: Population,
    screenPoint: [x: number, y: number]
): MapCamera {
    return {
        fittedLayout: FITTED_LAYOUT,
        restingZoomTransform: centerZoomTransform(
            FITTED_LAYOUT,
            project(population),
            4,
            screenPoint
        ),
    }
}

function isInFitArea(
    zoomTransform: WorldMapZoomTransform | null | undefined,
    population: Population
): boolean {
    if (!zoomTransform) return false
    const [x, y] = project(population)
    const screenX = zoomTransform.scale * x + zoomTransform.x
    const screenY = zoomTransform.scale * y + zoomTransform.y
    return (
        screenX > 0 &&
        screenX < 1000 &&
        screenY > topInsetPx &&
        screenY < 600 - bottomInsetPx
    )
}

function project(population: Population): [x: number, y: number] {
    return FITTED_LAYOUT.projectToContainer(population.lon, population.lat)
}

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
