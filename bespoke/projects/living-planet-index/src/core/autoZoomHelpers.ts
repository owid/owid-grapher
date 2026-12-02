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
const MIN_BOX_SIZE: BoxSize = { width: 120, height: 80 }
const FILL_RATIO = 0.85
const MAX_FIT_SCALE = 12
const PAN_MARGIN_PX = 24
const MIN_LOCAL_FIT_SCALE = 2

export interface MapCamera {
    fittedLayout: WorldMapLayout
    restingZoomTransform: WorldMapZoomTransform
}

interface BoxSize {
    width: number
    height: number
}

interface Box extends BoxSize {
    centerX: number
    centerY: number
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
    const box = findBox(fittedLayout, populations, MIN_BOX_SIZE)
    return fitBox(fittedLayout, box, MAX_FIT_SCALE)
}

export function fitPopulationsWithoutZoomingIn(
    camera: MapCamera,
    populations: readonly Population[]
): WorldMapZoomTransform {
    const { fittedLayout, restingZoomTransform } = camera
    const box = findBox(fittedLayout, populations, { width: 0, height: 0 })
    return fitBox(fittedLayout, box, restingZoomTransform.scale)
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

function fitBox(
    fittedLayout: WorldMapLayout,
    box: Box,
    maxScale: number
): WorldMapZoomTransform {
    const area = findFitArea(fittedLayout)
    const areaHeight = area.bottom - area.top
    const scale = clamp(
        FILL_RATIO * Math.min(area.width / box.width, areaHeight / box.height),
        1,
        maxScale
    )
    return centerZoomTransform(
        fittedLayout,
        [box.centerX, box.centerY],
        scale,
        [area.width / 2, (area.top + area.bottom) / 2]
    )
}

function findBox(
    fittedLayout: WorldMapLayout,
    populations: readonly Population[],
    minSize: BoxSize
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
        width: Math.max(maxX - minX, minSize.width),
        height: Math.max(maxY - minY, minSize.height),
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
