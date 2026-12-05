import { greatest, group, shuffler, sort } from "d3-array"
import {
    forceCollide,
    forceSimulation,
    forceX,
    forceY,
    type SimulationNodeDatum,
} from "d3-force"
import { packEnclose, packSiblings } from "d3-hierarchy"
import { randomLcg } from "d3-random"

import type { Population, StackOffsetsFile } from "./livingPlanetDataHelpers.js"
import { getTrendClass, type TrendClass } from "./populationHelpers.js"

const SPOT_SPACING_KM = 6
const SPOT_JITTER_SHARE = 0.6
const SPECIES_PATCH_GAP_KM = 4
const PATCH_RADIUS_PADDING_SPACINGS = 0.1
const LONE_POPULATION_JITTER_SPACINGS = 0.8
const TREND_SPOT_RADIUS_SHARE = 0.45
const TREND_PULL_STRENGTH = 0.12
const COLLIDE_ITERATIONS = 3
const ALPHA_DECAY = 0.04
const VELOCITY_DECAY = 0.4
const SIMULATION_TICKS = 120
const FARTHEST_SEED_CANDIDATES = 3
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))
const TREND_CLASSES: readonly TrendClass[] = [
    "declining",
    "littleChange",
    "increasing",
]

type StackedPopulation = Pick<
    Population,
    "id" | "speciesIndex" | "lon" | "lat" | "annual"
>

type Spot = readonly [eastKm: number, northKm: number]

type Random = () => number

interface Patch extends SimulationNodeDatum {
    x: number
    y: number
    r: number
    indices: number[]
    mainTrend: TrendClass
}

export function layOutStackOffsets(
    populations: readonly StackedPopulation[]
): StackOffsetsFile {
    const indicesByPosition = group(
        populations.map((_, index) => index),
        (index) => `${populations[index].lon},${populations[index].lat}`
    )
    const offsets: { id: number; east: number; north: number }[] = []
    for (const stackIndices of indicesByPosition.values()) {
        if (stackIndices.length < 2) continue
        const { lon, lat } = populations[stackIndices[0]]
        const random = randomLcg(hashPositionToUnitInterval(lon, lat))
        const orderedIndices = sort(
            stackIndices,
            (index) => populations[index].id
        )
        const spotsByIndex = layOutStack(orderedIndices, populations, random)
        for (const [index, [east, north]] of spotsByIndex) {
            offsets.push({
                id: populations[index].id,
                east: roundToHundredMeters(east),
                north: roundToHundredMeters(north),
            })
        }
    }
    offsets.sort((a, b) => a.id - b.id)
    return {
        ids: offsets.map((offset) => offset.id),
        east: offsets.map((offset) => offset.east),
        north: offsets.map((offset) => offset.north),
    }
}

function layOutStack(
    orderedIndices: readonly number[],
    populations: readonly StackedPopulation[],
    random: Random
): Map<number, Spot> {
    const patches = packPatches(orderedIndices, populations)
    const enclosingRadius = packEnclose(patches)?.r ?? 0
    pullPatchesTowardTrendSpots(patches, enclosingRadius, random)

    const spotsByIndex = new Map<number, Spot>()
    for (const patch of patches) {
        const spots = shiftSpots(
            patch.indices.length === 1
                ? [jitterLoneSpot(random)]
                : createSunflowerSpots(patch.indices.length, random),
            patch.x,
            patch.y
        )
        const assignments =
            patch.indices.length === 1
                ? [[patch.indices[0], spots[0]] as const]
                : growTrendRegions(patch.indices, spots, populations, random)
        for (const [index, spot] of assignments) spotsByIndex.set(index, spot)
    }
    return spotsByIndex
}

function packPatches(
    orderedIndices: readonly number[],
    populations: readonly StackedPopulation[]
): Patch[] {
    const indicesBySpecies = group(
        orderedIndices,
        (index) => populations[index].speciesIndex
    )
    const patches = sort(
        [...indicesBySpecies.values()].map((indices): Patch => ({
            x: 0,
            y: 0,
            r:
                (Math.sqrt(indices.length) + PATCH_RADIUS_PADDING_SPACINGS) *
                    SPOT_SPACING_KM +
                (indices.length > 1 ? SPECIES_PATCH_GAP_KM : 0),
            indices,
            mainTrend: findMainTrend(indices, populations),
        })),
        (patch) => -patch.indices.length
    )
    packSiblings(patches)
    const enclosing = packEnclose(patches)
    if (enclosing) {
        for (const patch of patches) {
            patch.x -= enclosing.x
            patch.y -= enclosing.y
        }
    }
    return patches
}

function findMainTrend(
    indices: readonly number[],
    populations: readonly StackedPopulation[]
): TrendClass {
    const countByTrend = new Map<TrendClass, number>()
    for (const index of indices) {
        const trend = getTrendClass(populations[index].annual)
        countByTrend.set(trend, (countByTrend.get(trend) ?? 0) + 1)
    }
    return (
        greatest(
            TREND_CLASSES.filter((trend) => countByTrend.has(trend)),
            (trend) => countByTrend.get(trend)
        ) ?? "littleChange"
    )
}

function pullPatchesTowardTrendSpots(
    patches: Patch[],
    enclosingRadius: number,
    random: Random
): void {
    if (patches.length < 2) return
    const trends = shuffler(random)([
        ...new Set(patches.map((patch) => patch.mainTrend)),
    ])
    if (trends.length < 2) return

    const turn = random() * 2 * Math.PI
    const spotByTrend = new Map<TrendClass, Spot>(
        trends.map((trend, index) => {
            const angle = turn + (index * 2 * Math.PI) / trends.length
            return [
                trend,
                [
                    TREND_SPOT_RADIUS_SHARE * enclosingRadius * Math.cos(angle),
                    TREND_SPOT_RADIUS_SHARE * enclosingRadius * Math.sin(angle),
                ],
            ]
        })
    )
    const getTrendSpot = (patch: Patch): Spot =>
        spotByTrend.get(patch.mainTrend) ?? [0, 0]

    forceSimulation(patches)
        .randomSource(random)
        .stop()
        .force(
            "x",
            forceX<Patch>((patch) => getTrendSpot(patch)[0]).strength(
                TREND_PULL_STRENGTH
            )
        )
        .force(
            "y",
            forceY<Patch>((patch) => getTrendSpot(patch)[1]).strength(
                TREND_PULL_STRENGTH
            )
        )
        .force(
            "collide",
            forceCollide<Patch>((patch) => patch.r).iterations(
                COLLIDE_ITERATIONS
            )
        )
        .alphaDecay(ALPHA_DECAY)
        .velocityDecay(VELOCITY_DECAY)
        .tick(SIMULATION_TICKS)
}

function growTrendRegions(
    indices: readonly number[],
    spots: readonly Spot[],
    populations: readonly StackedPopulation[],
    random: Random
): [number, Spot][] {
    const indicesByTrend = group(indices, (index) =>
        getTrendClass(populations[index].annual)
    )
    const trendGroups = sort(
        TREND_CLASSES.filter((trend) => indicesByTrend.has(trend)).map(
            (trend) => indicesByTrend.get(trend) ?? []
        ),
        (trendGroup) => trendGroup.length
    )
    if (trendGroups.length < 2) {
        return shuffler(random)(indices.slice()).map((index, position) => [
            index,
            spots[position],
        ])
    }

    const seeds = shuffler(random)(
        pickFarApartSeeds(spots, trendGroups.length, random)
    )
    const freeSpots = new Set(spots)
    const assignments: [number, Spot][] = []
    trendGroups.forEach((trendGroup, groupIndex) => {
        const seed = seeds[groupIndex]
        const isLast = groupIndex === trendGroups.length - 1
        const takenSpots = isLast
            ? [...freeSpots]
            : sortByDistanceTo([...freeSpots], seed).slice(0, trendGroup.length)
        for (const spot of takenSpots) freeSpots.delete(spot)
        shuffler(random)(trendGroup.slice()).forEach((index, position) =>
            assignments.push([index, takenSpots[position]])
        )
    })
    return assignments
}

function pickFarApartSeeds(
    spots: readonly Spot[],
    count: number,
    random: Random
): Spot[] {
    const seeds: Spot[] = [spots[Math.floor(random() * spots.length)]]
    const distanceToNearestSeed = spots.map((spot) =>
        measureDistance(spot, seeds[0])
    )
    while (seeds.length < count) {
        const farthestFirst = spots
            .map((_, position) => position)
            .sort((a, b) => distanceToNearestSeed[b] - distanceToNearestSeed[a])
        const candidateCount = Math.min(
            FARTHEST_SEED_CANDIDATES,
            farthestFirst.length
        )
        const seed = spots[farthestFirst[Math.floor(random() * candidateCount)]]
        seeds.push(seed)
        spots.forEach((spot, position) => {
            distanceToNearestSeed[position] = Math.min(
                distanceToNearestSeed[position],
                measureDistance(spot, seed)
            )
        })
    }
    return seeds
}

function sortByDistanceTo(spots: readonly Spot[], target: Spot): Spot[] {
    const distances = new Map(
        spots.map((spot) => [spot, measureDistance(spot, target)])
    )
    return [...spots].sort(
        (a, b) => (distances.get(a) ?? 0) - (distances.get(b) ?? 0)
    )
}

function measureDistance(a: Spot, b: Spot): number {
    return Math.hypot(a[0] - b[0], a[1] - b[1])
}

function createSunflowerSpots(count: number, random: Random): Spot[] {
    return Array.from({ length: count }, (_, index) => {
        const distance =
            Math.sqrt(index + 0.5 + (random() - 0.5) * SPOT_JITTER_SHARE) *
            SPOT_SPACING_KM
        const angle =
            index * GOLDEN_ANGLE + (random() - 0.5) * SPOT_JITTER_SHARE
        return [distance * Math.cos(angle), distance * Math.sin(angle)]
    })
}

function jitterLoneSpot(random: Random): Spot {
    return [
        (random() - 0.5) * LONE_POPULATION_JITTER_SPACINGS * SPOT_SPACING_KM,
        (random() - 0.5) * LONE_POPULATION_JITTER_SPACINGS * SPOT_SPACING_KM,
    ]
}

function shiftSpots(
    spots: readonly Spot[],
    east: number,
    north: number
): Spot[] {
    return spots.map((spot) => [spot[0] + east, spot[1] + north])
}

function roundToHundredMeters(km: number): number {
    return Math.round(km * 10)
}

function hashPositionToUnitInterval(lon: number, lat: number): number {
    let hash = 2166136261
    for (const character of `${lon},${lat}`) {
        hash = Math.imul(hash ^ character.charCodeAt(0), 16777619)
    }
    return (hash >>> 0) / 2 ** 32
}
