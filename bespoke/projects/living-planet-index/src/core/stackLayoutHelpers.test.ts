import { describe, it, expect } from "vitest"
import {
    decodeStackOffsets,
    type PopulationId,
} from "./livingPlanetDataHelpers.js"
import { layOutStackOffsets } from "./stackLayoutHelpers.js"

type StackedPopulation = Parameters<typeof layOutStackOffsets>[0][number]

const DECLINING = -5
const LITTLE_CHANGE = 0
const INCREASING = 5

function buildStack(
    firstId: number,
    annuals: (number | null)[],
    { lon = 10, lat = 20, speciesIndex = 0 } = {}
): StackedPopulation[] {
    return annuals.map((annual, position) => ({
        id: (firstId + position) as PopulationId,
        speciesIndex,
        lon,
        lat,
        annual,
    }))
}

function repeat(annual: number, count: number): number[] {
    return Array.from({ length: count }, () => annual)
}

function listOffsets(
    file: ReturnType<typeof layOutStackOffsets>
): { id: number; east: number; north: number }[] {
    return file.ids.map((id, position) => ({
        id: id as number,
        east: file.east[position] as number,
        north: file.north[position] as number,
    }))
}

function distanceKm(offset: { east: number; north: number }): number {
    return Math.hypot(offset.east, offset.north) / 10
}

function centroid(offsets: { east: number; north: number }[]): {
    east: number
    north: number
} {
    return {
        east:
            offsets.reduce((sum, offset) => sum + offset.east, 0) /
            offsets.length,
        north:
            offsets.reduce((sum, offset) => sum + offset.north, 0) /
            offsets.length,
    }
}

describe(layOutStackOffsets, () => {
    const stackA = buildStack(
        1,
        [DECLINING, INCREASING, LITTLE_CHANGE, DECLINING, INCREASING, 0],
        { lon: 10, lat: 20 }
    )
    const stackB = buildStack(
        100,
        [DECLINING, INCREASING, INCREASING, LITTLE_CHANGE],
        { lon: -70, lat: -33, speciesIndex: 1 }
    )

    it("repeats exactly, whatever the order of the populations", () => {
        const populations = [...stackA, ...stackB]
        const layout = layOutStackOffsets(populations)

        expect(layOutStackOffsets(populations)).toEqual(layout)
        expect(layOutStackOffsets([...populations].reverse())).toEqual(layout)
    })

    it("lays out a stack the same with or without an unrelated stack", () => {
        const aloneOffsets = listOffsets(layOutStackOffsets(stackA))
        const withNeighborOffsets = listOffsets(
            layOutStackOffsets([...stackB, ...stackA])
        )
        const idsOfA = new Set<number>(
            stackA.map((population) => population.id)
        )

        expect(
            withNeighborOffsets.filter((offset) => idsOfA.has(offset.id))
        ).toEqual(aloneOffsets)
    })

    it("lists only populations in stacks of two or more, by ascending id", () => {
        const lone = {
            id: 50 as PopulationId,
            speciesIndex: 2,
            lon: 99,
            lat: 1,
            annual: 0,
        }
        const almostStacked = {
            ...stackA[0],
            id: 60 as PopulationId,
            lon: stackA[0].lon + 1e-6,
        }
        const { ids } = layOutStackOffsets([
            stackB[3],
            lone,
            stackA[2],
            almostStacked,
            stackA[0],
            stackB[0],
            stackA[5],
        ])

        expect(ids).toEqual([
            stackA[0].id,
            stackA[2].id,
            stackA[5].id,
            stackB[0].id,
            stackB[3].id,
        ])
    })

    it("keeps a one-species stack within its sunflower's radius", () => {
        const annuals = Array.from(
            { length: 100 },
            (_, position) =>
                [DECLINING, LITTLE_CHANGE, INCREASING, null][position % 4]
        )
        const offsets = listOffsets(layOutStackOffsets(buildStack(1, annuals)))

        expect(offsets).toHaveLength(100)
        const maxDistanceKm = Math.max(...offsets.map(distanceKm))
        expect(maxDistanceKm).toBeLessThanOrEqual(
            Math.sqrt(100 + 0.3) * 6 + 0.1
        )
    })

    it("clumps each trend into its own region of a stack", () => {
        const annuals = [
            ...repeat(DECLINING, 20),
            ...repeat(LITTLE_CHANGE, 20),
            ...repeat(INCREASING, 20),
        ]
        const offsets = listOffsets(layOutStackOffsets(buildStack(1, annuals)))
        const centroids = [0, 20, 40].map((start) =>
            centroid(offsets.slice(start, start + 20))
        )
        const largestDistanceKm = Math.max(...offsets.map(distanceKm))

        for (const [first, second] of [
            [0, 1],
            [0, 2],
            [1, 2],
        ]) {
            const separationKm =
                Math.hypot(
                    centroids[first].east - centroids[second].east,
                    centroids[first].north - centroids[second].north
                ) / 10
            expect(separationKm).toBeGreaterThan(0.3 * largestDistanceKm)
        }
    })

    it("keeps the dots of a stack at the antimeridian on the same side of it", () => {
        const populations = buildStack(1, repeat(0, 30), {
            lon: 179.95,
            lat: -44,
        })
        const { lonByPopulationIndex } = decodeStackOffsets(
            layOutStackOffsets(populations),
            populations
        )

        for (const lon of lonByPopulationIndex) {
            expect(lon).toBeGreaterThan(0)
            expect(lon).toBeLessThanOrEqual(180)
        }
    })
})
