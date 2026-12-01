import { shuffler } from "d3-array"
import { quadtree, type Quadtree, type QuadtreeLeaf } from "d3-quadtree"
import { randomLcg } from "d3-random"

import type {
    WorldMapLayout,
    WorldMapZoomTransform,
} from "../../../../components/WorldMap/WorldMapHelpers.js"
import { MAP_TREND_COLORS } from "../core/constants.js"
import type { Population } from "../core/livingPlanetDataHelpers.js"
import { getTrendClass, type TrendClass } from "../core/populationHelpers.js"

const DOT_RADIUS_PX = 1.5
const DOT_OPACITY = 0.92
const MAX_DOT_ZOOM_GROWTH = 2
const DRAW_ORDER_SEED = 42
const NEAREST_DOT_MAX_DISTANCE_PX = 8
const DOT_OUTLINE_WIDTH_PX = 0.29

/** Index into the drawn dots, which are in draw order */
export type DotRank = number

export interface PlacedDot {
    populationIndex: number
    fittedX: number
    fittedY: number
    trend: TrendClass
}

export const DOT_FILL_COLORS: Record<TrendClass, string> = {
    declining: mixWithWhite(MAP_TREND_COLORS.declining, DOT_OPACITY),
    littleChange: mixWithWhite(MAP_TREND_COLORS.littleChange, DOT_OPACITY),
    increasing: mixWithWhite(MAP_TREND_COLORS.increasing, DOT_OPACITY),
}

export function getDotCoreRadiusPx(zoomScale: number): number {
    return DOT_RADIUS_PX * Math.min(zoomScale ** 0.25, MAX_DOT_ZOOM_GROWTH)
}

export function getDotOutlineRadiusPx(zoomScale: number): number {
    return getDotCoreRadiusPx(zoomScale) + DOT_OUTLINE_WIDTH_PX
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

export function dropCoveredDots(dots: readonly PlacedDot[]): PlacedDot[] {
    const lastRankByPosition = new Map<string, number>()
    dots.forEach((dot, rank) => {
        lastRankByPosition.set(`${dot.fittedX},${dot.fittedY}`, rank)
    })
    return dots.filter(
        (dot, rank) =>
            lastRankByPosition.get(`${dot.fittedX},${dot.fittedY}`) === rank
    )
}

export function buildDotQuadtree(
    drawnDots: readonly PlacedDot[]
): Quadtree<DotRank> {
    return quadtree<DotRank>()
        .x((rank) => drawnDots[rank].fittedX)
        .y((rank) => drawnDots[rank].fittedY)
        .addAll(drawnDots.map((_, rank) => rank))
}

export function findDotAtPointer(
    dotQuadtree: Quadtree<DotRank>,
    drawnDots: readonly PlacedDot[],
    pointer: { x: number; y: number },
    zoomTransform: WorldMapZoomTransform
): PlacedDot | undefined {
    const { scale, x, y } = zoomTransform
    const fittedX = (pointer.x - x) / scale
    const fittedY = (pointer.y - y) / scale
    const hitRadius = getDotOutlineRadiusPx(scale) / scale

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
