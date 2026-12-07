import { Bounds } from "@ourworldindata/utils"
import { getGeoFeaturesForWorldMapWithAntarctica } from "@ourworldindata/grapher/src/mapCharts/GeoFeatures.js"
import { MAP_PROJECTIONS } from "@ourworldindata/grapher/src/mapCharts/MapProjections.js"
import {
    MapRenderFeature,
    MapViewport,
    MapViewportTransform,
} from "@ourworldindata/grapher/src/mapCharts/MapChartConstants.js"
import { fitMapViewportToBounds } from "@ourworldindata/grapher/src/mapCharts/MapHelpers.js"
import { geoArea, geoPath } from "d3-geo"
import type { GeoPermissibleObjects } from "d3-geo"
import { interpolateZoom } from "d3-interpolate"

export interface WorldMapLayout {
    width: number
    height: number
    features: MapRenderFeature[]
    spherePath: string
    transform: MapViewportTransform
    insets: Required<WorldMapInsets>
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

const ZOOM_TARGET_PADDING_PX = 24
const MIN_ZOOM_TARGET_WIDTH_PX = 30
const MIN_ZOOM_TARGET_HEIGHT_PX = 20
const MIN_CLUSTER_AREA_SHARE = 0.05
const GEO_BOUNDS_SAMPLES_PER_EDGE = 16
const ZOOM_TRANSFORM_EPSILON = 1e-6
const MIN_FLIGHT_DURATION_MS = 300
const MAX_FLIGHT_DURATION_MS = 700
const WHEEL_NOTCH_MIN_DELTA_PX = 50

const WORLD_FEATURES = getGeoFeaturesForWorldMapWithAntarctica()

const WORLD_SPHERE_PATH =
    geoPath(MAP_PROJECTIONS.World)({ type: "Sphere" }) ?? ""

const [[SPHERE_LEFT, SPHERE_TOP], [SPHERE_RIGHT, SPHERE_BOTTOM]] = geoPath(
    MAP_PROJECTIONS.World
).bounds({ type: "Sphere" })

const WORLD_SPHERE_BOUNDS = new Bounds(
    SPHERE_LEFT,
    SPHERE_TOP,
    SPHERE_RIGHT - SPHERE_LEFT,
    SPHERE_BOTTOM - SPHERE_TOP
)

export const WORLD_MAP_ASPECT_RATIO =
    WORLD_SPHERE_BOUNDS.width / WORLD_SPHERE_BOUNDS.height

const WHOLE_SPHERE_VIEWPORT: MapViewport = {
    x: 0.5,
    y: 0.5,
    width: 1,
    height: 1,
    ratio: WORLD_MAP_ASPECT_RATIO,
}

const GLOBE_PADDING_PX = 10

export interface WorldMapInsets {
    topInsetPx?: number
    bottomInsetPx?: number
}

/** The globe centred between the box's sides and between the top and bottom insets */
export function fitWorldMap(
    width: number,
    height: number,
    { topInsetPx = 0, bottomInsetPx = 0 }: WorldMapInsets = {}
): WorldMapLayout {
    const top = Math.max(GLOBE_PADDING_PX, topInsetPx)
    const bottom = Math.max(GLOBE_PADDING_PX, bottomInsetPx)
    const transform = fitMapViewportToBounds({
        bounds: new Bounds(
            GLOBE_PADDING_PX,
            top,
            width - 2 * GLOBE_PADDING_PX,
            height - top - bottom
        ),
        mapBounds: WORLD_SPHERE_BOUNDS,
        viewport: WHOLE_SPHERE_VIEWPORT,
    })
    return buildWorldMapLayout(width, height, transform, {
        topInsetPx,
        bottomInsetPx,
    })
}

export function zoomWorldMapLayout(
    fittedLayout: WorldMapLayout,
    zoomTransform: WorldMapZoomTransform
): WorldMapLayout {
    const { scale, translateX, translateY } = fittedLayout.transform
    return buildWorldMapLayout(
        fittedLayout.width,
        fittedLayout.height,
        {
            scale: zoomTransform.scale * scale,
            translateX: zoomTransform.scale * translateX + zoomTransform.x,
            translateY: zoomTransform.scale * translateY + zoomTransform.y,
        },
        fittedLayout.insets
    )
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
        x:
            nextFittedLayout.width / 2 -
            ratio * (previousFittedLayout.width / 2 - x) +
            scale * (ratio * previous.translateX - next.translateX),
        y:
            nextFittedLayout.height / 2 -
            ratio * (previousFittedLayout.height / 2 - y) +
            scale * (ratio * previous.translateY - next.translateY),
    }
}

/** Longitude/latitude box in degrees */
export interface GeoBounds {
    west: number
    south: number
    east: number
    north: number
}

export function zoomTransformForGeoBounds(
    fittedLayout: WorldMapLayout,
    geoBounds: GeoBounds,
    maxScale: number
): WorldMapZoomTransform {
    return zoomTransformForPixelBounds(
        fittedLayout,
        projectedPixelBounds(fittedLayout, geoBounds),
        maxScale
    )
}

export function findCountryFeature(
    country: string
): MapRenderFeature | undefined {
    return WORLD_FEATURES.find((feature) => feature.id === country)
}

export function zoomTransformForCountry(
    fittedLayout: WorldMapLayout,
    feature: MapRenderFeature,
    maxScale: number
): WorldMapZoomTransform {
    const { scale, translateX, translateY } = fittedLayout.transform
    const { left, top, right, bottom } = projectMainClusterBounds(feature)
    const bounds = new Bounds(
        left * scale + translateX,
        top * scale + translateY,
        (right - left) * scale,
        (bottom - top) * scale
    )
    return zoomTransformForPixelBounds(fittedLayout, bounds, maxScale)
}

function zoomTransformForPixelBounds(
    fittedLayout: WorldMapLayout,
    targetBounds: Bounds,
    maxScale: number
): WorldMapZoomTransform {
    const { width, height, insets } = fittedLayout
    const bounds = growToMinimumSize(targetBounds)
    const areaHeight = height - insets.topInsetPx - insets.bottomInsetPx

    const fitScales = [
        bounds.width > 0
            ? (width - 2 * ZOOM_TARGET_PADDING_PX) / bounds.width
            : Infinity,
        bounds.height > 0
            ? (areaHeight - 2 * ZOOM_TARGET_PADDING_PX) / bounds.height
            : Infinity,
    ]
    const scale = clamp(Math.min(...fitScales), 1, maxScale)

    return centerZoomTransform(
        fittedLayout,
        [bounds.centerX, bounds.centerY],
        scale,
        [width / 2, insets.topInsetPx + areaHeight / 2]
    )
}

/** Geographic center of the map container, and the zoom scale */
export interface WorldMapView {
    longitude: number
    latitude: number
    zoom: number
}

export function worldMapViewToZoomTransform(
    fittedLayout: WorldMapLayout,
    view: WorldMapView,
    maxScale: number
): WorldMapZoomTransform {
    return centerZoomTransform(
        fittedLayout,
        fittedLayout.projectToContainer(view.longitude, view.latitude),
        clamp(view.zoom, 1, maxScale)
    )
}

export function zoomTransformToWorldMapView(
    fittedLayout: WorldMapLayout,
    zoomTransform: WorldMapZoomTransform
): WorldMapView {
    const { width, height } = fittedLayout
    const { scale, translateX, translateY } = fittedLayout.transform
    const fittedX = (width / 2 - zoomTransform.x) / zoomTransform.scale
    const fittedY = (height / 2 - zoomTransform.y) / zoomTransform.scale
    const latitude = invertLatitude((fittedY - translateY) / scale)
    return {
        longitude: invertLongitude((fittedX - translateX) / scale, latitude),
        latitude,
        zoom: zoomTransform.scale,
    }
}

export function areZoomTransformsEqual(
    a: WorldMapZoomTransform,
    b: WorldMapZoomTransform
): boolean {
    return (
        Math.abs(a.scale - b.scale) <= ZOOM_TRANSFORM_EPSILON &&
        Math.abs(a.x - b.x) <= ZOOM_TRANSFORM_EPSILON &&
        Math.abs(a.y - b.y) <= ZOOM_TRANSFORM_EPSILON
    )
}

export type WorldMapZoomAction =
    | { kind: "zoom"; direction: "in" | "out" }
    | { kind: "pan"; dx: -1 | 0 | 1; dy: -1 | 0 | 1 }
    | { kind: "reset" }
    | { kind: "flight"; target: WorldMapZoomTransform }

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

export function zoomFlightDurationMs(
    from: WorldMapZoomTransform,
    to: WorldMapZoomTransform,
    width: number,
    height: number
): number {
    const viewSize = Math.max(width, height)
    const toView = (
        transform: WorldMapZoomTransform
    ): [x: number, y: number, size: number] => [
        (width / 2 - transform.x) / transform.scale,
        (height / 2 - transform.y) / transform.scale,
        viewSize / transform.scale,
    ]
    const { duration } = interpolateZoom(toView(from), toView(to))
    return clamp(duration, MIN_FLIGHT_DURATION_MS, MAX_FLIGHT_DURATION_MS)
}

export function isWheelNotch(
    event: Pick<WheelEvent, "deltaMode" | "deltaX" | "deltaY" | "ctrlKey">
): boolean {
    if (event.deltaMode !== 0) return true
    return (
        !event.ctrlKey &&
        event.deltaX === 0 &&
        Number.isInteger(event.deltaY) &&
        Math.abs(event.deltaY) >= WHEEL_NOTCH_MIN_DELTA_PX
    )
}

/** d3-zoom's default wheel zoom factor, see https://d3js.org/d3-zoom#zoom_wheelDelta */
export function wheelZoomFactor(
    event: Pick<WheelEvent, "deltaMode" | "deltaY" | "ctrlKey">
): number {
    const deltaScale =
        event.deltaMode === 1 ? 0.05 : event.deltaMode ? 1 : 0.002
    return 2 ** (-event.deltaY * deltaScale * (event.ctrlKey ? 10 : 1))
}

function clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max)
}

export function centerZoomTransform(
    fittedLayout: WorldMapLayout,
    [centerX, centerY]: [x: number, y: number],
    scale: number,
    [screenX, screenY]: [x: number, y: number] = [
        fittedLayout.width / 2,
        fittedLayout.height / 2,
    ]
): WorldMapZoomTransform {
    const { width, height } = fittedLayout
    return {
        scale,
        x: clamp(screenX - scale * centerX, width * (1 - scale), 0),
        y: clamp(screenY - scale * centerY, height * (1 - scale), 0),
    }
}

/**
 * Off the world's outline, `projection.invert` wraps around the globe, so
 * this clamps to the nearest edge instead: Robinson's y depends on latitude
 * only, and its x is linear in longitude.
 */
function invertLatitude(projectedY: number): number {
    const [, northY] = projectWorld(0, 90)
    const [, southY] = projectWorld(0, -90)
    const inverted = MAP_PROJECTIONS.World.invert?.([
        0,
        clamp(projectedY, northY, southY),
    ])
    if (!inverted) throw new Error(`Cannot invert projected y ${projectedY}`)
    return inverted[1]
}

function invertLongitude(projectedX: number, latitude: number): number {
    const [meridianX] = projectWorld(0, latitude)
    const [edgeX] = projectWorld(180, latitude)
    return clamp(
        ((projectedX - meridianX) / (edgeX - meridianX)) * 180,
        -180,
        180
    )
}

function projectWorld(
    longitude: number,
    latitude: number
): [x: number, y: number] {
    const projected = MAP_PROJECTIONS.World([longitude, latitude])
    if (!projected)
        throw new Error(
            `Cannot project longitude ${longitude}, latitude ${latitude}`
        )
    return projected
}

function projectedPixelBounds(
    fittedLayout: WorldMapLayout,
    { west, south, east, north }: GeoBounds
): Bounds {
    const steps = GEO_BOUNDS_SAMPLES_PER_EDGE
    const fractions = Array.from({ length: steps + 1 }, (_, i) => i / steps)
    const samples: [longitude: number, latitude: number][] = fractions.flatMap(
        (fraction) => {
            const longitude = west + fraction * (east - west)
            const latitude = south + fraction * (north - south)
            return [
                [longitude, south],
                [longitude, north],
                [west, latitude],
                [east, latitude],
            ]
        }
    )
    const points = samples.map(([longitude, latitude]) =>
        fittedLayout.projectToContainer(longitude, latitude)
    )
    const xs = points.map(([x]) => x)
    const ys = points.map(([, y]) => y)
    const minX = Math.min(...xs)
    const minY = Math.min(...ys)
    return new Bounds(
        minX,
        minY,
        Math.max(...xs) - minX,
        Math.max(...ys) - minY
    )
}

function buildWorldMapLayout(
    width: number,
    height: number,
    transform: MapViewportTransform,
    insets: Required<WorldMapInsets>
): WorldMapLayout {
    const { scale, translateX, translateY } = transform

    function projectToContainer(
        longitude: number,
        latitude: number
    ): [x: number, y: number] {
        const projected = projectWorld(longitude, latitude)
        return [
            projected[0] * scale + translateX,
            projected[1] * scale + translateY,
        ]
    }

    return {
        width,
        height,
        features: WORLD_FEATURES,
        spherePath: WORLD_SPHERE_PATH,
        transform,
        insets,
        projectToContainer,
    }
}

interface ProjectedBox {
    left: number
    top: number
    right: number
    bottom: number
}

interface ProjectedPolygon extends ProjectedBox {
    area: number
}

function projectMainClusterBounds(feature: MapRenderFeature): ProjectedBox {
    const polygons = findPolygons(feature).map(projectPolygon)
    const largest = polygons.reduce((a, b) => (b.area > a.area ? b : a))
    const largestSize = Math.max(
        largest.right - largest.left,
        largest.bottom - largest.top
    )
    const cluster = polygons.filter(
        (polygon) =>
            polygon.area >= MIN_CLUSTER_AREA_SHARE * largest.area &&
            projectedGap(polygon, largest) <= largestSize
    )
    return {
        left: Math.min(...cluster.map((polygon) => polygon.left)),
        top: Math.min(...cluster.map((polygon) => polygon.top)),
        right: Math.max(...cluster.map((polygon) => polygon.right)),
        bottom: Math.max(...cluster.map((polygon) => polygon.bottom)),
    }
}

function findPolygons(feature: MapRenderFeature): GeoPermissibleObjects[] {
    const { geometry } = feature.geo
    if (geometry.type !== "MultiPolygon") return [geometry]
    return geometry.coordinates.map((coordinates): GeoPermissibleObjects => ({
        type: "Polygon",
        coordinates,
    }))
}

function projectPolygon(polygon: GeoPermissibleObjects): ProjectedPolygon {
    const [[left, top], [right, bottom]] = geoPath(
        MAP_PROJECTIONS.World
    ).bounds(polygon)
    return { area: geoArea(polygon), left, top, right, bottom }
}

function projectedGap(a: ProjectedBox, b: ProjectedBox): number {
    return Math.hypot(
        Math.max(0, a.left - b.right, b.left - a.right),
        Math.max(0, a.top - b.bottom, b.top - a.bottom)
    )
}

function growToMinimumSize(bounds: Bounds): Bounds {
    const width = Math.max(bounds.width, MIN_ZOOM_TARGET_WIDTH_PX)
    const height = Math.max(bounds.height, MIN_ZOOM_TARGET_HEIGHT_PX)
    return new Bounds(
        bounds.centerX - width / 2,
        bounds.centerY - height / 2,
        width,
        height
    )
}
