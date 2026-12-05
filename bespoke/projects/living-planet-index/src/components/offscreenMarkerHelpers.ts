import { Bounds, type Point } from "@ourworldindata/utils"

import type { AutoZoom } from "../core/livingPlanetChartReducer.js"
import type { HoveredRow } from "../core/hoveredRowHelpers.js"
import type { OpenSpecies } from "../core/livingPlanetReducer.js"

const MIN_ZOOM_SCALE = 1.01
export const MARKER_HEIGHT_PX = 16
export const ARROW_WIDTH_PX = 12
const MAP_INSET_PX = 16
const CONTROL_CLEARANCE_PX = 8
export const MARKER_FONT = { fontSize: 12, fontWeight: 700 }

export type MarkerDirection =
    | "top"
    | "topRight"
    | "right"
    | "bottomRight"
    | "bottom"
    | "bottomLeft"
    | "left"
    | "topLeft"

type Sign = -1 | 0 | 1

const SIGNS_BY_DIRECTION: Record<MarkerDirection, { x: Sign; y: Sign }> = {
    top: { x: 0, y: -1 },
    topRight: { x: 1, y: -1 },
    right: { x: 1, y: 0 },
    bottomRight: { x: 1, y: 1 },
    bottom: { x: 0, y: 1 },
    bottomLeft: { x: -1, y: 1 },
    left: { x: -1, y: 0 },
    topLeft: { x: -1, y: -1 },
}

/** Directions indexed by the y sign then the x sign, each shifted by one */
const DIRECTION_GRID = buildDirectionGrid()

export interface Rect {
    left: number
    top: number
    right: number
    bottom: number
}

export interface Size {
    width: number
    height: number
}

export interface OffscreenMarker {
    direction: MarkerDirection
    count: number
    centerX: number
    centerY: number
    widthPx: number
}

interface DirectionBucket {
    direction: MarkerDirection
    count: number
}

export function shouldShowOffscreenMarkers({
    zoomScale,
    hoveredRow,
    openSpecies,
    autoZoom,
    isMapMoving,
}: {
    zoomScale: number
    hoveredRow: HoveredRow | null
    openSpecies: OpenSpecies | null
    autoZoom: AutoZoom | null
    isMapMoving: boolean
}): boolean {
    if (zoomScale <= MIN_ZOOM_SCALE) return false
    if (hoveredRow) return hoveredRow.speciesIndex !== openSpecies?.speciesIndex
    if (!openSpecies || isMapMoving) return false
    return (
        autoZoom?.owner.kind === "species" &&
        autoZoom.owner.speciesIndex === openSpecies.speciesIndex
    )
}

export function getMarkerWidthPx(label: string): number {
    return ARROW_WIDTH_PX + Bounds.forText(label, MARKER_FONT).width
}

export function formatMarkerCount(count: number): string {
    return count.toLocaleString("en-US")
}

export function getArrowAngleDegrees(direction: MarkerDirection): number {
    const { x, y } = SIGNS_BY_DIRECTION[direction]
    return (Math.atan2(y, x) * 180) / Math.PI
}

export function isArrowAfterCount(direction: MarkerDirection): boolean {
    return SIGNS_BY_DIRECTION[direction].x === 1
}

export function bucketDotsByDirection(
    dots: readonly Point[],
    { width, height }: Size
): DirectionBucket[] {
    const counts = new Map<MarkerDirection, number>()
    for (const dot of dots) {
        const direction =
            DIRECTION_GRID[toSign(dot.y, height) + 1][toSign(dot.x, width) + 1]
        if (!direction) continue
        counts.set(direction, (counts.get(direction) ?? 0) + 1)
    }
    return [...counts].map(([direction, count]) => ({ direction, count }))
}

export function placeOffscreenMarkers({
    dots,
    size,
    controlRects,
}: {
    dots: readonly Point[]
    size: Size
    controlRects: readonly Rect[]
}): OffscreenMarker[] {
    return bucketDotsByDirection(dots, size).map((bucket) => {
        const signs = SIGNS_BY_DIRECTION[bucket.direction]
        const widthPx = getMarkerWidthPx(formatMarkerCount(bucket.count))
        const center = {
            x: getSlotCenter(signs.x, widthPx, size.width),
            y: getSlotCenter(signs.y, MARKER_HEIGHT_PX, size.height),
        }
        const steppedCenter = stepAroundControls({
            center,
            widthPx,
            size,
            controlRects,
        })
        return {
            direction: bucket.direction,
            count: bucket.count,
            centerX: steppedCenter.x,
            centerY: steppedCenter.y,
            widthPx,
        }
    })
}

export function stepAroundControls({
    center,
    widthPx,
    size,
    controlRects,
}: {
    center: Point
    widthPx: number
    size: Size
    controlRects: readonly Rect[]
}): Point {
    let { x, y } = center
    for (const rect of controlRects) {
        if (!doRectsOverlap(getBoxRect({ x, y }, widthPx), rect)) continue
        const clearX = findClearPosition(
            rect.left,
            rect.right,
            widthPx,
            size.width
        )
        const clearY = findClearPosition(
            rect.top,
            rect.bottom,
            MARKER_HEIGHT_PX,
            size.height
        )
        if (Math.abs(clearX - x) < Math.abs(clearY - y)) x = clearX
        else y = clearY
    }
    return { x, y }
}

/** The box center just past the control, on the side facing the map's middle */
function findClearPosition(
    controlStart: number,
    controlEnd: number,
    boxExtent: number,
    mapExtent: number
): number {
    if (controlStart < mapExtent / 2)
        return controlEnd + CONTROL_CLEARANCE_PX + boxExtent / 2
    return controlStart - CONTROL_CLEARANCE_PX - boxExtent / 2
}

function toSign(position: number, extent: number): Sign {
    if (position < 0) return -1
    if (position > extent) return 1
    return 0
}

function getSlotCenter(
    sign: Sign,
    boxExtent: number,
    mapExtent: number
): number {
    if (sign === -1) return MAP_INSET_PX + boxExtent / 2
    if (sign === 1) return mapExtent - MAP_INSET_PX - boxExtent / 2
    return mapExtent / 2
}

function getBoxRect(center: Point, widthPx: number): Rect {
    return {
        left: center.x - widthPx / 2,
        right: center.x + widthPx / 2,
        top: center.y - MARKER_HEIGHT_PX / 2,
        bottom: center.y + MARKER_HEIGHT_PX / 2,
    }
}

function doRectsOverlap(a: Rect, b: Rect): boolean {
    return (
        a.left < b.right &&
        a.right > b.left &&
        a.top < b.bottom &&
        a.bottom > b.top
    )
}

function buildDirectionGrid(): (MarkerDirection | null)[][] {
    const grid: (MarkerDirection | null)[][] = [
        [null, null, null],
        [null, null, null],
        [null, null, null],
    ]
    for (const [direction, { x, y }] of Object.entries(SIGNS_BY_DIRECTION))
        grid[y + 1][x + 1] = direction as MarkerDirection
    return grid
}
