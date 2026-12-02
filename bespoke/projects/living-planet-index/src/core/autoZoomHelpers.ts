import { quantileSorted } from "d3-array"

import {
    centerZoomTransform,
    type WorldMapLayout,
    type WorldMapZoomTransform,
} from "../../../../components/WorldMap/WorldMapHelpers.js"
import type { Population } from "./livingPlanetDataHelpers.js"

const MIDDLE_LOWER_QUANTILE = 0.02
const MIDDLE_UPPER_QUANTILE = 0.98
const MIN_POPULATIONS_FOR_QUANTILES = 20
const MIN_BOX_WIDTH_PX = 120
const MIN_BOX_HEIGHT_PX = 80
const FILL_RATIO = 0.85
const MAX_FIT_SCALE = 12
const PAN_MARGIN_PX = 24
const MIN_LOCAL_FIT_SCALE = 2

export interface MapCamera {
    fittedLayout: WorldMapLayout
    restingZoomTransform: WorldMapZoomTransform
}

interface Box {
    centerX: number
    centerY: number
    width: number
    height: number
}

interface FitArea {
    top: number
    bottom: number
    width: number
}

export function fitPopulations(
    fittedLayout: WorldMapLayout,
    populations: readonly Population[]
): WorldMapZoomTransform {
    const box = findBox(fittedLayout, populations)
    const area = findFitArea(fittedLayout)
    const areaHeight = area.bottom - area.top
    const scale = clamp(
        FILL_RATIO * Math.min(area.width / box.width, areaHeight / box.height),
        1,
        MAX_FIT_SCALE
    )
    return centerZoomTransform(
        fittedLayout,
        [box.centerX, box.centerY],
        scale,
        [area.width / 2, (area.top + area.bottom) / 2]
    )
}

export function isLocalFit(fit: WorldMapZoomTransform): boolean {
    return fit.scale >= MIN_LOCAL_FIT_SCALE
}

export function isAnyPopulationOutOfView(
    camera: MapCamera,
    populations: readonly Population[]
): boolean {
    const { fittedLayout, restingZoomTransform: zoomTransform } = camera
    const area = findFitArea(fittedLayout)
    return populations.some(({ lon, lat }) => {
        const [x, y] = fittedLayout.projectToContainer(lon, lat)
        const screenX = zoomTransform.scale * x + zoomTransform.x
        const screenY = zoomTransform.scale * y + zoomTransform.y
        return (
            screenX < 0 ||
            screenX > area.width ||
            screenY < area.top ||
            screenY > area.bottom
        )
    })
}

export function findPopulationPan(
    camera: MapCamera,
    population: Population
): WorldMapZoomTransform | null {
    const { fittedLayout, restingZoomTransform: zoomTransform } = camera
    const area = findFitArea(fittedLayout)
    const [x, y] = fittedLayout.projectToContainer(
        population.lon,
        population.lat
    )
    const screenX = zoomTransform.scale * x + zoomTransform.x
    const screenY = zoomTransform.scale * y + zoomTransform.y
    if (
        screenX >= PAN_MARGIN_PX &&
        screenX <= area.width - PAN_MARGIN_PX &&
        screenY >= area.top + PAN_MARGIN_PX &&
        screenY <= area.bottom - PAN_MARGIN_PX
    )
        return null
    return centerZoomTransform(fittedLayout, [x, y], zoomTransform.scale, [
        area.width / 2,
        (area.top + area.bottom) / 2,
    ])
}

function findFitArea(fittedLayout: WorldMapLayout): FitArea {
    const { width, height, insets } = fittedLayout
    const top = insets.topInsetPx
    const bottom = height - insets.bottomInsetPx
    return { top, bottom, width }
}

function findBox(
    fittedLayout: WorldMapLayout,
    populations: readonly Population[]
): Box {
    const projected = populations.map(({ lon, lat }) =>
        fittedLayout.projectToContainer(lon, lat)
    )
    const xs = projected.map(([x]) => x).sort((a, b) => a - b)
    const ys = projected.map(([, y]) => y).sort((a, b) => a - b)
    const [minX, maxX] = findSpan(xs)
    const [minY, maxY] = findSpan(ys)
    return {
        centerX: (minX + maxX) / 2,
        centerY: (minY + maxY) / 2,
        width: Math.max(maxX - minX, MIN_BOX_WIDTH_PX),
        height: Math.max(maxY - minY, MIN_BOX_HEIGHT_PX),
    }
}

function findSpan(sortedValues: number[]): [min: number, max: number] {
    if (sortedValues.length < MIN_POPULATIONS_FOR_QUANTILES)
        return [sortedValues[0], sortedValues[sortedValues.length - 1]]
    return [
        quantileSorted(sortedValues, MIDDLE_LOWER_QUANTILE) ?? 0,
        quantileSorted(sortedValues, MIDDLE_UPPER_QUANTILE) ?? 0,
    ]
}

function clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max)
}
