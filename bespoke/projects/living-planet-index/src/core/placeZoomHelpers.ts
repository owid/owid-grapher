import { quantileSorted } from "d3-array"

import type { GeoBounds } from "../../../../components/WorldMap/WorldMapHelpers.js"
import type { Place } from "./filterHelpers.js"
import type { Population } from "./livingPlanetDataHelpers.js"

const REGION_LOWER_QUANTILE = 0.02
const REGION_UPPER_QUANTILE = 0.98

export function findPlaceGeoBounds(
    place: Place,
    populations: readonly Population[]
): GeoBounds {
    if (place.kind === "region")
        return findCentralGeoBounds(
            populations.filter((population) => population.region === place.name)
        )
    return findFullGeoBounds(
        populations.filter((population) => population.country === place.name)
    )
}

function findCentralGeoBounds(populations: readonly Population[]): GeoBounds {
    const lons = populations.map(({ lon }) => lon).sort((a, b) => a - b)
    const lats = populations.map(({ lat }) => lat).sort((a, b) => a - b)
    return {
        west: quantileSorted(lons, REGION_LOWER_QUANTILE) ?? 0,
        south: quantileSorted(lats, REGION_LOWER_QUANTILE) ?? 0,
        east: quantileSorted(lons, REGION_UPPER_QUANTILE) ?? 0,
        north: quantileSorted(lats, REGION_UPPER_QUANTILE) ?? 0,
    }
}

function findFullGeoBounds(populations: readonly Population[]): GeoBounds {
    const lons = populations.map(({ lon }) => lon)
    const lats = populations.map(({ lat }) => lat)
    return {
        west: Math.min(...lons),
        south: Math.min(...lats),
        east: Math.max(...lons),
        north: Math.max(...lats),
    }
}
