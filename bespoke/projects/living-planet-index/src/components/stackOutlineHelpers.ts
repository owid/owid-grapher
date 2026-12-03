import type { WorldMapLayout } from "../../../../components/WorldMap/WorldMapHelpers.js"
import type { Population } from "../core/livingPlanetDataHelpers.js"
import type { PlacedDot } from "./dotLayerHelpers.js"

const MIN_OUTLINED_STACK_DIAMETER_PX = 40
const STACK_DISC_PADDING_PX = 2
const POINTS_PER_PADDED_DOT = 8
const OUTLINE_PADDING_PX = 3

export type FittedPoint = [x: number, y: number]

export interface Stack {
    populationIndices: number[]
    spreadRadius: number
    dotCenterHull: FittedPoint[]
}

export function measureStacks(
    populations: readonly Pick<Population, "lon" | "lat">[],
    dotsInDrawOrder: readonly PlacedDot[],
    fittedLayout: Pick<WorldMapLayout, "projectToContainer">
): Stack[] {
    const dotCenterByPopulationIndex: FittedPoint[] = []
    for (const dot of dotsInDrawOrder) {
        dotCenterByPopulationIndex[dot.populationIndex] = [
            dot.fittedX,
            dot.fittedY,
        ]
    }
    const populationIndicesByPosition = new Map<string, number[]>()
    populations.forEach(({ lon, lat }, populationIndex) => {
        const position = `${lon},${lat}`
        const populationIndices = populationIndicesByPosition.get(position)
        if (populationIndices) populationIndices.push(populationIndex)
        else populationIndicesByPosition.set(position, [populationIndex])
    })

    return [...populationIndicesByPosition.values()]
        .filter((populationIndices) => populationIndices.length >= 2)
        .map((populationIndices) => {
            const { lon, lat } = populations[populationIndices[0]]
            const [centerX, centerY] = fittedLayout.projectToContainer(lon, lat)
            const dotCenters = populationIndices.map(
                (populationIndex) => dotCenterByPopulationIndex[populationIndex]
            )
            return {
                populationIndices,
                spreadRadius: Math.max(
                    ...dotCenters.map(([x, y]) =>
                        Math.hypot(x - centerX, y - centerY)
                    )
                ),
                dotCenterHull: computeConvexHull(dotCenters),
            }
        })
}

export function selectOutlinedStacks(
    stacks: readonly Stack[],
    zoomScale: number,
    dotRadiusPx: number
): Stack[] {
    return stacks.filter(
        (stack) =>
            2 *
                (stack.spreadRadius * zoomScale +
                    dotRadiusPx +
                    STACK_DISC_PADDING_PX) >=
            MIN_OUTLINED_STACK_DIAMETER_PX
    )
}

export function buildStackOutline(
    stack: Stack,
    zoomScale: number,
    dotRadiusPx: number
): FittedPoint[] {
    const padRadius = (dotRadiusPx + OUTLINE_PADDING_PX) / zoomScale
    const paddedPoints = stack.dotCenterHull.flatMap(([x, y]) =>
        Array.from(
            { length: POINTS_PER_PADDED_DOT },
            (_, step): FittedPoint => {
                const angle = (step * 2 * Math.PI) / POINTS_PER_PADDED_DOT
                return [
                    x + padRadius * Math.cos(angle),
                    y + padRadius * Math.sin(angle),
                ]
            }
        )
    )
    return computeConvexHull(paddedPoints)
}

function computeConvexHull(points: readonly FittedPoint[]): FittedPoint[] {
    const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
    if (sorted.length < 3) return sorted

    const lower = buildHalfHull(sorted)
    const upper = buildHalfHull(sorted.toReversed())
    return [...lower.slice(0, -1), ...upper.slice(0, -1)]
}

function buildHalfHull(sortedPoints: readonly FittedPoint[]): FittedPoint[] {
    const hull: FittedPoint[] = []
    for (const point of sortedPoints) {
        while (
            hull.length >= 2 &&
            computeCross(hull[hull.length - 2], hull[hull.length - 1], point) <=
                0
        ) {
            hull.pop()
        }
        hull.push(point)
    }
    return hull
}

function computeCross(
    origin: FittedPoint,
    a: FittedPoint,
    b: FittedPoint
): number {
    return (
        (a[0] - origin[0]) * (b[1] - origin[1]) -
        (a[1] - origin[1]) * (b[0] - origin[0])
    )
}
