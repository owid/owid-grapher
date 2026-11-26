import { MapRegionName } from "@ourworldindata/types"
import { Bounds } from "@ourworldindata/utils"
import { getGeoFeaturesForMap } from "@ourworldindata/grapher/src/mapCharts/GeoFeatures.js"
import { MAP_PROJECTIONS } from "@ourworldindata/grapher/src/mapCharts/MapProjections.js"
import {
    MAP_VIEWPORTS,
    MapRenderFeature,
    MapViewportTransform,
} from "@ourworldindata/grapher/src/mapCharts/MapChartConstants.js"
import { fitMapViewportToBounds } from "@ourworldindata/grapher/src/mapCharts/MapHelpers.js"

export const WORLD_MAP_ASPECT_RATIO = MAP_VIEWPORTS.World.ratio

export interface WorldMapLayout {
    width: number
    height: number
    features: MapRenderFeature[]
    transform: MapViewportTransform
    projectToContainer: (
        longitude: number,
        latitude: number
    ) => [x: number, y: number]
}

export interface WorldMapZoomTransform {
    scale: number
    x: number
    y: number
}

export const IDENTITY_ZOOM_TRANSFORM: WorldMapZoomTransform = {
    scale: 1,
    x: 0,
    y: 0,
}

const WORLD_FEATURES = getGeoFeaturesForMap(MapRegionName.World)

const WORLD_MAP_BOUNDS = Bounds.merge(
    WORLD_FEATURES.map((feature) => feature.projBounds)
)

export function fitWorldMap(width: number, height: number): WorldMapLayout {
    const transform = fitMapViewportToBounds({
        bounds: new Bounds(0, 0, width, height),
        mapBounds: WORLD_MAP_BOUNDS,
        viewport: MAP_VIEWPORTS.World,
    })
    return buildWorldMapLayout(width, height, transform)
}

export function zoomWorldMapLayout(
    fittedLayout: WorldMapLayout,
    zoomTransform: WorldMapZoomTransform
): WorldMapLayout {
    const { scale, translateX, translateY } = fittedLayout.transform
    return buildWorldMapLayout(fittedLayout.width, fittedLayout.height, {
        scale: zoomTransform.scale * scale,
        translateX: zoomTransform.scale * translateX + zoomTransform.x,
        translateY: zoomTransform.scale * translateY + zoomTransform.y,
    })
}

export function rescaleZoomTransform(
    zoomTransform: WorldMapZoomTransform,
    previousFittedLayout: WorldMapLayout,
    nextFittedLayout: WorldMapLayout
): WorldMapZoomTransform {
    const previous = previousFittedLayout.transform
    const next = nextFittedLayout.transform
    const ratio = next.scale / previous.scale
    const { scale, x, y } = zoomTransform
    return {
        scale,
        x: ratio * (scale * previous.translateX + x) - scale * next.translateX,
        y: ratio * (scale * previous.translateY + y) - scale * next.translateY,
    }
}

export type WorldMapZoomAction =
    | { kind: "zoom"; direction: "in" | "out" }
    | { kind: "pan"; dx: -1 | 0 | 1; dy: -1 | 0 | 1 }
    | { kind: "reset" }

const WORLD_MAP_KEY_ACTIONS: Record<string, WorldMapZoomAction> = {
    "+": { kind: "zoom", direction: "in" },
    "=": { kind: "zoom", direction: "in" },
    "-": { kind: "zoom", direction: "out" },
    ArrowLeft: { kind: "pan", dx: -1, dy: 0 },
    ArrowRight: { kind: "pan", dx: 1, dy: 0 },
    ArrowUp: { kind: "pan", dx: 0, dy: -1 },
    ArrowDown: { kind: "pan", dx: 0, dy: 1 },
    Escape: { kind: "reset" },
}

export function findWorldMapKeyAction(
    event: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey">
): WorldMapZoomAction | undefined {
    if (event.ctrlKey || event.metaKey || event.altKey) return undefined
    return Object.hasOwn(WORLD_MAP_KEY_ACTIONS, event.key)
        ? WORLD_MAP_KEY_ACTIONS[event.key]
        : undefined
}

export interface WorldMapGestureStart {
    type: string
    touchCount: number
    ctrlKey: boolean
    button: number
    isOnButton: boolean
}

export function shouldStartWorldMapGesture(
    gestureStart: WorldMapGestureStart,
    {
        isAtMinZoom,
        isWheelZoomEnabled,
    }: { isAtMinZoom: boolean; isWheelZoomEnabled: boolean }
): boolean {
    const { type, touchCount, ctrlKey, button, isOnButton } = gestureStart
    if (isOnButton) return false
    if (type === "wheel" && !isWheelZoomEnabled) return false
    if (type === "touchstart" && isAtMinZoom && touchCount === 1) return false
    return (!ctrlKey || type === "wheel") && !button
}

function buildWorldMapLayout(
    width: number,
    height: number,
    transform: MapViewportTransform
): WorldMapLayout {
    const { scale, translateX, translateY } = transform

    function projectToContainer(
        longitude: number,
        latitude: number
    ): [x: number, y: number] {
        const projected = MAP_PROJECTIONS.World([longitude, latitude])
        if (!projected)
            throw new Error(
                `Cannot project longitude ${longitude}, latitude ${latitude}`
            )
        return [
            projected[0] * scale + translateX,
            projected[1] * scale + translateY,
        ]
    }

    return {
        width,
        height,
        features: WORLD_FEATURES,
        transform,
        projectToContainer,
    }
}
