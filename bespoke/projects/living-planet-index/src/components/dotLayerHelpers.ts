import { shuffler } from "d3-array"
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

export const DOT_OUTLINE_WIDTH_PX = 0.29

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
