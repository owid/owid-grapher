import type { WorldMapView } from "../../../../components/WorldMap/WorldMapHelpers.js"
import { MAX_MAP_ZOOM } from "./constants.js"
import {
    normalizeSearchText,
    type Filters,
    type Place,
} from "./filterHelpers.js"
import {
    GROUPS,
    type Group,
    type Population,
} from "./livingPlanetDataHelpers.js"
import {
    DEFAULT_TABLE_SORT,
    getDefaultSortOrder,
    SORT_COLUMNS,
    type SortOrder,
    type TableSort,
} from "./speciesTableHelpers.js"

export interface UrlState {
    view?: WorldMapView
    filters: Filters
    sort: TableSort
}

export type UrlQuery = {
    view: string | null
    q: string | null
    place: string | null
    group: string | null
    sort: string | null
    order: string | null
}

export function parseUrlState(
    query: UrlQuery,
    populations: readonly Pick<Population, "country" | "region">[]
): UrlState {
    const view = parseWorldMapView(query.view)
    const filters: Filters = {
        text: normalizeSearchText(query.q ?? ""),
        place: parsePlace(query.place, populations),
        group: parseGroup(query.group),
    }
    const sort = parseSort(query.sort, query.order)
    if (view) return { view, filters, sort }
    return { filters, sort }
}

export function serializeUrlState(state: UrlState): UrlQuery {
    const { filters, sort } = state
    const { place } = filters
    return {
        view: serializeWorldMapView(state.view),
        q: filters.text === "" ? null : filters.text,
        place: place?.name ?? null,
        group: filters.group ? filters.group.toLowerCase() : null,
        sort: sort.column === DEFAULT_TABLE_SORT.column ? null : sort.column,
        order:
            sort.order === getDefaultSortOrder(sort.column) ? null : sort.order,
    }
}

function parsePlace(
    name: string | null,
    populations: readonly Pick<Population, "country" | "region">[]
): Place | null {
    if (!name) return null
    if (populations.some((population) => population.region === name))
        return { kind: "region", name }
    if (populations.some((population) => population.country === name))
        return { kind: "country", name }
    return null
}

function parseGroup(value: string | null): Group | null {
    if (!value) return null
    const lowercased = value.toLowerCase()
    return GROUPS.find((group) => group.toLowerCase() === lowercased) ?? null
}

function parseSort(column: string | null, order: string | null): TableSort {
    const sortColumn =
        SORT_COLUMNS.find((candidate) => candidate === column) ??
        DEFAULT_TABLE_SORT.column
    return {
        column: sortColumn,
        order: parseSortOrder(order) ?? getDefaultSortOrder(sortColumn),
    }
}

function parseSortOrder(value: string | null): SortOrder | undefined {
    if (value === "asc" || value === "desc") return value
    return undefined
}

function serializeWorldMapView(view: WorldMapView | undefined): string | null {
    if (!view || view.zoom <= 1) return null
    return [
        trimNumber(view.longitude, 3),
        trimNumber(view.latitude, 3),
        trimNumber(view.zoom, 2),
    ].join(",")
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
