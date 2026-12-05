import type { WorldMapView } from "../../../../components/WorldMap/WorldMapHelpers.js"
import { MAX_MAP_ZOOM } from "./constants.js"
import {
    normalizeSearchText,
    type Filters,
    type Place,
    type SpeciesFilter,
    type StatusFilter,
} from "./filterHelpers.js"
import {
    GROUPS,
    RED_LIST_CATEGORIES,
    type Group,
    type LivingPlanetMetadata,
    type Population,
    type Species,
} from "./livingPlanetDataHelpers.js"
import { getSpeciesName } from "./populationHelpers.js"
import type { OpenSpecies } from "./livingPlanetReducer.js"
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
    openSpecies: OpenSpecies | null
}

export type UrlQuery = {
    view: string | null
    q: string | null
    place: string | null
    group: string | null
    status: string | null
    sort: string | null
    order: string | null
    species: string | null
    population: string | null
}

export function parseUrlState(
    query: UrlQuery,
    metadata: LivingPlanetMetadata
): UrlState {
    const view = parseWorldMapView(query.view)
    const filters: Filters = {
        text: normalizeSearchText(query.q ?? ""),
        species: parseSpecies(query.species, metadata.species),
        place: parsePlace(query.place, metadata.populations),
        group: parseGroup(query.group),
        status: parseStatus(query.status),
    }
    const sort = parseSort(query.sort, query.order)
    const openSpecies = parseOpenPopulation(query.population, metadata)
    if (view) return { view, filters, sort, openSpecies }
    return { filters, sort, openSpecies }
}

export function serializeUrlState(
    state: UrlState,
    metadata: LivingPlanetMetadata
): UrlQuery {
    const { filters, sort, openSpecies } = state
    const { place } = filters
    const openPopulation = findOpenPopulation(openSpecies, metadata)
    return {
        view: serializeWorldMapView(state.view),
        q: filters.text === "" ? null : filters.text,
        place: place?.name ?? null,
        group: filters.group ? filters.group.toLowerCase() : null,
        status: filters.status ? filters.status.toLowerCase() : null,
        sort: sort.column === DEFAULT_TABLE_SORT.column ? null : sort.column,
        order:
            sort.order === getDefaultSortOrder(sort.column) ? null : sort.order,
        species: filters.species
            ? metadata.species[filters.species.speciesIndex].scientificName
            : null,
        population: openPopulation ? String(openPopulation.id) : null,
    }
}

function findOpenPopulation(
    openSpecies: OpenSpecies | null,
    metadata: LivingPlanetMetadata
): Population | null {
    if (!openSpecies || openSpecies.populationIndex === null) return null
    return metadata.populations[openSpecies.populationIndex]
}

function parseOpenPopulation(
    id: string | null,
    metadata: LivingPlanetMetadata
): OpenSpecies | null {
    const { populations } = metadata
    const populationIndex = findPopulationIndex(id, populations)
    if (populationIndex === null) return null
    return {
        speciesIndex: populations[populationIndex].speciesIndex,
        populationIndex,
        openedBy: "reader",
    }
}

function parseSpecies(
    scientificName: string | null,
    species: readonly Species[]
): SpeciesFilter | null {
    if (!scientificName) return null
    const lowercased = scientificName.toLowerCase()
    const speciesIndex = species.findIndex(
        (candidate) => candidate.scientificName.toLowerCase() === lowercased
    )
    if (speciesIndex === -1) return null
    return { speciesIndex, name: getSpeciesName(species[speciesIndex]) }
}

function findPopulationIndex(
    id: string | null,
    populations: readonly Population[]
): number | null {
    if (!id) return null
    const index = populations.findIndex(
        (population) => population.id === Number(id)
    )
    if (index === -1) return null
    return index
}

function parsePlace(
    name: string | null,
    populations: readonly Pick<Population, "country" | "region">[]
): Place | null {
    if (!name) return null
    const lowercased = name.toLowerCase()
    const region = populations.find(
        (population) => population.region.toLowerCase() === lowercased
    )?.region
    if (region) return { kind: "region", name: region }
    const country = populations.find(
        (population) => population.country.toLowerCase() === lowercased
    )?.country
    if (country) return { kind: "country", name: country }
    return null
}

function parseGroup(value: string | null): Group | null {
    if (!value) return null
    const lowercased = value.toLowerCase()
    return GROUPS.find((group) => group.toLowerCase() === lowercased) ?? null
}

function parseStatus(value: string | null): StatusFilter | null {
    if (!value) return null
    if (value.toLowerCase() === "threatened") return "threatened"
    const code = value.toUpperCase()
    return RED_LIST_CATEGORIES.find((category) => category === code) ?? null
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
