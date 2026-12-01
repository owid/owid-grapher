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
}

export const INITIAL_LIVING_PLANET_STATE: LivingPlanetState = {
    filters: NO_FILTERS,
    sort: DEFAULT_TABLE_SORT,
}

export type LivingPlanetAction =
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
        case "setTextFilter":
            return {
                ...state,
                filters: { ...state.filters, text: normalizeText(action.text) },
            }
        case "setPlaceFilter":
            return {
                ...state,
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
                filters: { ...state.filters, text: "", place: null },
            }
        case "reset":
            return INITIAL_LIVING_PLANET_STATE
        default:
            return assertNever(action)
    }
}

function normalizeText(text: string): string {
    return text.trim().toLowerCase().replace(/\s+/g, " ")
}

function assertNever(action: never): never {
    throw new Error(`Unhandled action: ${JSON.stringify(action)}`)
}
