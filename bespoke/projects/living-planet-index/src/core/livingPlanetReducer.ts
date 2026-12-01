import {
    NO_FILTERS,
    type ChipKind,
    type Filters,
    type Place,
} from "./filterHelpers.js"
import type { Group } from "./livingPlanetDataHelpers.js"
import {
    DEFAULT_TABLE_SORT,
    selectSortColumn,
    type SortColumn,
    type TableSort,
} from "./speciesTableHelpers.js"

export interface LivingPlanetState {
    filters: Filters
    sort: TableSort
    searchInput: string
}

export const INITIAL_LIVING_PLANET_STATE: LivingPlanetState = {
    filters: NO_FILTERS,
    sort: DEFAULT_TABLE_SORT,
    searchInput: "",
}

export type LivingPlanetAction =
    | { type: "setSearchInput"; searchInput: string }
    | { type: "setTextFilter"; text: string }
    | { type: "setPlaceFilter"; place: Place | null }
    | { type: "setGroupFilter"; group: Group | null }
    | { type: "selectSortColumn"; column: SortColumn }
    | { type: "removeChip"; kind: ChipKind }
    | { type: "clearSearchField" }
    | { type: "reset" }

export function livingPlanetReducer(
    state: LivingPlanetState,
    action: LivingPlanetAction
): LivingPlanetState {
    switch (action.type) {
        case "setSearchInput":
            return { ...state, searchInput: action.searchInput }
        case "setTextFilter":
            return {
                ...state,
                searchInput: "",
                filters: { ...state.filters, text: normalizeText(action.text) },
            }
        case "setPlaceFilter":
            return {
                ...state,
                searchInput: "",
                filters: { ...state.filters, place: action.place },
            }
        case "setGroupFilter":
            return {
                ...state,
                filters: { ...state.filters, group: action.group },
            }
        case "selectSortColumn":
            return {
                ...state,
                sort: selectSortColumn(state.sort, action.column),
            }
        case "removeChip":
            return {
                ...state,
                filters:
                    action.kind === "text"
                        ? { ...state.filters, text: "" }
                        : { ...state.filters, place: null },
            }
        case "clearSearchField":
            return {
                ...state,
                searchInput: "",
                filters: { ...state.filters, text: "", place: null },
            }
        case "reset":
            return INITIAL_LIVING_PLANET_STATE
        default:
            return assertNever(action)
    }
}

export function isInitialState(state: LivingPlanetState): boolean {
    const { filters, sort } = state
    return (
        state.searchInput === "" &&
        filters.text === NO_FILTERS.text &&
        filters.place === NO_FILTERS.place &&
        filters.group === NO_FILTERS.group &&
        sort.column === DEFAULT_TABLE_SORT.column &&
        sort.order === DEFAULT_TABLE_SORT.order
    )
}

function normalizeText(text: string): string {
    return text.trim().toLowerCase().replace(/\s+/g, " ")
}

function assertNever(action: never): never {
    throw new Error(`Unhandled action: ${JSON.stringify(action)}`)
}
