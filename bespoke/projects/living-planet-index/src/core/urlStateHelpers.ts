import type { WorldMapView } from "../../../../components/WorldMap/WorldMapHelpers.js"
import { MAX_MAP_ZOOM } from "./constants.js"

export interface UrlState {
    view?: WorldMapView
}

export type UrlQuery = { view: string | null }

export function parseUrlState(query: UrlQuery): UrlState {
    const view = parseWorldMapView(query.view)
    return view ? { view } : {}
}

export function serializeUrlState(state: UrlState): UrlQuery {
    const { view } = state
    if (!view || view.zoom <= 1) return { view: null }
    return {
        view: [
            trimNumber(view.longitude, 3),
            trimNumber(view.latitude, 3),
            trimNumber(view.zoom, 2),
        ].join(","),
    }
}

function parseWorldMapView(value: string | null): WorldMapView | undefined {
    if (!value) return undefined
    const parts = value.split(",")
    if (parts.length !== 3 || parts.some((part) => part.trim() === ""))
        return undefined
    const [longitude, latitude, zoom] = parts.map(Number)
    if (![longitude, latitude, zoom].every(Number.isFinite)) return undefined
    if (longitude < -180 || longitude > 180) return undefined
    if (latitude < -90 || latitude > 90) return undefined
    if (zoom < 1 || zoom > MAX_MAP_ZOOM) return undefined
    return { longitude, latitude, zoom }
}

function trimNumber(value: number, decimals: number): string {
    return String(Number(value.toFixed(decimals)))
}
