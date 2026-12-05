import { shuffler } from "d3-array"
import { quadtree, type Quadtree, type QuadtreeLeaf } from "d3-quadtree"
import { randomLcg } from "d3-random"

import type {
    WorldMapLayout,
    WorldMapZoomTransform,
} from "../../../../components/WorldMap/WorldMapHelpers.js"
import { MAP_TREND_COLORS } from "../core/constants.js"
import type { HoveredRow } from "../core/hoveredRowHelpers.js"
import type { Population } from "../core/livingPlanetDataHelpers.js"
import type { OpenSpecies } from "../core/livingPlanetReducer.js"
import { getTrendClass, type TrendClass } from "../core/populationHelpers.js"

const DOT_RADIUS_PX = 1.5
const DOT_OPACITY = 0.92
const MAX_DOT_ZOOM_GROWTH = 2
const DRAW_ORDER_SEED = 42
const NEAREST_DOT_MAX_DISTANCE_PX = 8
const DOT_OUTLINE_WIDTH_PX = 0.29
const FADED_DOT_COLOR_SHARE = 0.3
export const FADED_DOT_SCALE = 0.7
const HIGHLIGHTED_DOT_SCALE = 1.6

/** Index into the drawn dots, which are in draw order */
export type DotRank = number

export interface PlacedDot {
    populationIndex: number
    fittedX: number
    fittedY: number
    trend: TrendClass
}

export interface DrawnDot extends PlacedDot {
    isHighlighted: boolean
}

export const DOT_FILL_COLORS: Record<TrendClass, string> = {
    declining: mixWithWhite(MAP_TREND_COLORS.declining, DOT_OPACITY),
    littleChange: mixWithWhite(MAP_TREND_COLORS.littleChange, DOT_OPACITY),
    increasing: mixWithWhite(MAP_TREND_COLORS.increasing, DOT_OPACITY),
}

export const FADED_DOT_FILL_COLORS: Record<TrendClass, string> = {
    declining: mixWithWhite(MAP_TREND_COLORS.declining, FADED_DOT_COLOR_SHARE),
    littleChange: mixWithWhite(
        MAP_TREND_COLORS.littleChange,
        FADED_DOT_COLOR_SHARE
    ),
    increasing: "#cbe0de",
}

export function getDotCoreRadiusPx(
    zoomScale: number,
    dotScale: number
): number {
    return (
        DOT_RADIUS_PX *
        Math.min(zoomScale ** 0.25, MAX_DOT_ZOOM_GROWTH) *
        dotScale
    )
}

export function getDotOutlineRadiusPx(
    zoomScale: number,
    dotScale: number
): number {
    return getDotCoreRadiusPx(zoomScale, dotScale) + DOT_OUTLINE_WIDTH_PX
}

export function getHighlightedDotScale(isSubsetHighlighted: boolean): number {
    if (isSubsetHighlighted) return HIGHLIGHTED_DOT_SCALE
    return 1
}

export function selectHighlightedPopulationMask({
    populations,
    isShownByPopulationIndex,
    highlightedSpeciesIndex,
}: {
    populations: readonly Pick<Population, "speciesIndex">[]
    isShownByPopulationIndex: readonly boolean[]
    highlightedSpeciesIndex: number | null
}): readonly boolean[] {
    if (highlightedSpeciesIndex === null) return isShownByPopulationIndex
    return populations.map(
        (population, index) =>
            isShownByPopulationIndex[index] &&
            population.speciesIndex === highlightedSpeciesIndex
    )
}

export function selectRingedPopulationIndex(
    hoveredRow: HoveredRow | null,
    openSpecies: OpenSpecies | null
): number | null {
    if (hoveredRow && hoveredRow.populationIndex !== null)
        return hoveredRow.populationIndex
    if (hoveredRow && hoveredRow.speciesIndex !== openSpecies?.speciesIndex)
        return null
    return openSpecies?.populationIndex ?? null
}

export function orderPopulationsForDrawing(
    populations: readonly Pick<Population, "n">[]
): number[] {
    const indices = populations.map((_, index) => index)
    shuffler(randomLcg(DRAW_ORDER_SEED))(indices)
    return indices.sort((a, b) => populations[a].n - populations[b].n)
}

export function placeDots(
    populations: readonly Population[],
    fittedLayout: WorldMapLayout
): PlacedDot[] {
    return orderPopulationsForDrawing(populations).map((populationIndex) => {
        const { lon, lat, annual } = populations[populationIndex]
        const [fittedX, fittedY] = fittedLayout.projectToContainer(lon, lat)
        return {
            populationIndex,
            fittedX,
            fittedY,
            trend: getTrendClass(annual),
        }
    })
}

export function orderDotsByHighlight(
    dotsInDrawOrder: readonly PlacedDot[],
    isHighlightedByPopulationIndex: readonly boolean[]
): DrawnDot[] {
    const fadedDots: DrawnDot[] = []
    const highlightedDots: DrawnDot[] = []
    for (const dot of dotsInDrawOrder) {
        const isHighlighted =
            isHighlightedByPopulationIndex[dot.populationIndex]
        if (isHighlighted) highlightedDots.push({ ...dot, isHighlighted })
        else fadedDots.push({ ...dot, isHighlighted })
    }
    return [...fadedDots, ...highlightedDots]
}

export function dropCoveredDots<T extends PlacedDot>(dots: readonly T[]): T[] {
    const lastRankByYByX = new Map<number, Map<number, number>>()
    dots.forEach((dot, rank) => {
        let lastRankByY = lastRankByYByX.get(dot.fittedX)
        if (!lastRankByY) {
            lastRankByY = new Map()
            lastRankByYByX.set(dot.fittedX, lastRankByY)
        }
        lastRankByY.set(dot.fittedY, rank)
    })
    return dots.filter(
        (dot, rank) =>
            lastRankByYByX.get(dot.fittedX)?.get(dot.fittedY) === rank
    )
}

export function buildDotQuadtree(
    drawnDots: readonly DrawnDot[]
): Quadtree<DotRank> {
    const highlightedRanks: DotRank[] = []
    drawnDots.forEach((dot, rank) => {
        if (dot.isHighlighted) highlightedRanks.push(rank)
    })
    return quadtree<DotRank>()
        .x((rank) => drawnDots[rank].fittedX)
        .y((rank) => drawnDots[rank].fittedY)
        .addAll(highlightedRanks)
}

export function findDotAtPointer(
    dotQuadtree: Quadtree<DotRank>,
    drawnDots: readonly DrawnDot[],
    pointer: { x: number; y: number },
    zoomTransform: WorldMapZoomTransform,
    highlightedDotScale: number
): DrawnDot | undefined {
    const { scale, x, y } = zoomTransform
    const fittedX = (pointer.x - x) / scale
    const fittedY = (pointer.y - y) / scale
    const hitRadius = getDotOutlineRadiusPx(scale, highlightedDotScale) / scale

    let topRank = -1
    dotQuadtree.visit((node, x0, y0, x1, y1) => {
        if (!node.length) {
            let leaf: QuadtreeLeaf<DotRank> | undefined = node
            while (leaf) {
                const rank = leaf.data
                const dot = drawnDots[rank]
                const distance = Math.hypot(
                    dot.fittedX - fittedX,
                    dot.fittedY - fittedY
                )
                if (distance <= hitRadius && rank > topRank) topRank = rank
                leaf = leaf.next
            }
        }
        return (
            x0 > fittedX + hitRadius ||
            x1 < fittedX - hitRadius ||
            y0 > fittedY + hitRadius ||
            y1 < fittedY - hitRadius
        )
    })
    if (topRank >= 0) return drawnDots[topRank]

    const nearestRank = dotQuadtree.find(
        fittedX,
        fittedY,
        NEAREST_DOT_MAX_DISTANCE_PX / scale
    )
    return nearestRank === undefined ? undefined : drawnDots[nearestRank]
}

export function getVisibleFittedBounds(
    zoomTransform: WorldMapZoomTransform,
    size: { width: number; height: number },
    marginPx: number
): { minX: number; minY: number; maxX: number; maxY: number } {
    const { scale, x, y } = zoomTransform
    const margin = marginPx / scale
    return {
        minX: -x / scale - margin,
        minY: -y / scale - margin,
        maxX: (size.width - x) / scale + margin,
        maxY: (size.height - y) / scale + margin,
    }
}

function mixWithWhite(hexColor: string, colorShare: number): string {
    const channels = [1, 3, 5].map((start) =>
        parseInt(hexColor.slice(start, start + 2), 16)
    )
    const mixed = channels.map((channel) =>
        Math.round(colorShare * channel + (1 - colorShare) * 255)
    )
    return `#${mixed.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`
}
