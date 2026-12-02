import {
    matchesFilters,
    matchesSpeciesText,
    NO_FILTERS,
    normalizeSearchText,
    selectShownSpeciesIndexes,
    type ChipKind,
    type Filters,
    type Place,
} from "./filterHelpers.js"
import type {
    Group,
    LivingPlanetMetadata,
    RedListCategory,
} from "./livingPlanetDataHelpers.js"
import {
    DEFAULT_TABLE_SORT,
    selectSortColumn,
    type SortColumn,
    type TableSort,
} from "./speciesTableHelpers.js"
import {
    showMorePopulationRows,
    type PopulationPaging,
} from "./populationRowsHelpers.js"

export interface OpenSpecies {
    speciesIndex: number
    populationIndex: number | null
    openedBy: "reader" | "onlySpecies"
}

export interface LivingPlanetState {
    filters: Filters
    sort: TableSort
    searchInput: string
    openSpecies: OpenSpecies | null
    populationPaging: ReadonlyMap<number, PopulationPaging>
    openSpeciesScrollRequestCount: number
}

export const INITIAL_LIVING_PLANET_STATE: LivingPlanetState = {
    filters: NO_FILTERS,
    sort: DEFAULT_TABLE_SORT,
    searchInput: "",
    openSpecies: null,
    populationPaging: new Map(),
    openSpeciesScrollRequestCount: 0,
}

export type LivingPlanetAction =
    | { type: "setSearchInput"; searchInput: string }
    | { type: "setTextFilter"; text: string }
    | { type: "setPlaceFilter"; place: Place | null }
    | { type: "setGroupFilter"; group: Group | null }
    | { type: "setStatusFilter"; status: RedListCategory | null }
    | { type: "selectSortColumn"; column: SortColumn }
    | { type: "removeChip"; kind: ChipKind }
    | { type: "clearSearchField" }
    | { type: "openSpecies"; speciesIndex: number }
    | { type: "closeSpecies" }
    | { type: "openPopulation"; populationIndex: number }
    | { type: "closePopulation" }
    | { type: "clickDot"; populationIndex: number | null }
    | { type: "closeInnermost" }
    | {
          type: "showMorePopulations"
          speciesIndex: number
          shownCount: number
          rowCount: number
      }
    | { type: "chooseSpeciesSuggestion"; speciesIndex: number }
    | { type: "reset" }

export function createLivingPlanetReducer(
    metadata: LivingPlanetMetadata
): (state: LivingPlanetState, action: LivingPlanetAction) => LivingPlanetState {
    function withFilters(
        state: LivingPlanetState,
        filters: Filters
    ): LivingPlanetState {
        if (areFiltersEqual(state.filters, filters)) return state
        const openSpecies = reconcileOpenSpecies(
            state.openSpecies,
            filters,
            metadata
        )
        return {
            ...state,
            filters,
            openSpecies,
            openSpeciesScrollRequestCount:
                state.openSpeciesScrollRequestCount + (openSpecies ? 1 : 0),
        }
    }

    return (state, action) => {
        switch (action.type) {
            case "setSearchInput":
                return { ...state, searchInput: action.searchInput }
            case "setTextFilter":
                return withFilters(
                    { ...state, searchInput: "" },
                    {
                        ...state.filters,
                        text: normalizeSearchText(action.text),
                    }
                )
            case "setPlaceFilter":
                return withFilters(
                    { ...state, searchInput: "" },
                    {
                        ...state.filters,
                        place: action.place,
                        group: hasGroupInPlace(
                            metadata,
                            action.place,
                            state.filters.group
                        )
                            ? state.filters.group
                            : null,
                    }
                )
            case "setGroupFilter":
                return withFilters(state, {
                    ...state.filters,
                    group: action.group,
                })
            case "setStatusFilter":
                return withFilters(
                    { ...state, searchInput: "" },
                    { ...state.filters, status: action.status }
                )
            case "selectSortColumn":
                return {
                    ...state,
                    sort: selectSortColumn(state.sort, action.column),
                }
            case "removeChip":
                if (action.kind === "species") return closeSpecies(state)
                return withFilters(
                    state,
                    removeChipFilter(state.filters, action.kind)
                )
            case "clearSearchField":
                return closeSpecies(
                    withFilters(
                        { ...state, searchInput: "" },
                        {
                            ...state.filters,
                            text: "",
                            place: null,
                            status: null,
                        }
                    )
                )
            case "openSpecies":
                return {
                    ...state,
                    openSpecies: {
                        speciesIndex: action.speciesIndex,
                        populationIndex: null,
                        openedBy: "reader",
                    },
                }
            case "closeSpecies":
                return closeSpecies(state)
            case "openPopulation":
                return openPopulation(state, action.populationIndex, metadata)
            case "closePopulation":
                return closePopulation(state)
            case "clickDot":
                return clickDot(state, action.populationIndex, metadata)
            case "closeInnermost":
                return closeInnermost(state)
            case "showMorePopulations":
                return {
                    ...state,
                    populationPaging: new Map(state.populationPaging).set(
                        action.speciesIndex,
                        showMorePopulationRows({
                            paging: state.populationPaging.get(
                                action.speciesIndex
                            ),
                            shownCount: action.shownCount,
                            rowCount: action.rowCount,
                        })
                    ),
                }
            case "chooseSpeciesSuggestion":
                return chooseSpeciesSuggestion(
                    state,
                    action.speciesIndex,
                    metadata
                )
            case "reset":
                return INITIAL_LIVING_PLANET_STATE
            default:
                return assertNever(action)
        }
    }
}

export function createInitialLivingPlanetState(
    initialState: Pick<LivingPlanetState, "filters" | "sort" | "openSpecies">,
    metadata: LivingPlanetMetadata
): LivingPlanetState {
    const { filters, sort, openSpecies } = initialState
    const reconciledOpenSpecies = reconcileOpenSpecies(
        openSpecies,
        filters,
        metadata
    )
    return {
        ...INITIAL_LIVING_PLANET_STATE,
        filters,
        sort,
        openSpecies: reconciledOpenSpecies,
        openSpeciesScrollRequestCount: reconciledOpenSpecies ? 1 : 0,
    }
}

export function isInitialState(state: LivingPlanetState): boolean {
    const { filters, sort } = state
    return (
        state.searchInput === "" &&
        state.openSpecies === null &&
        filters.text === NO_FILTERS.text &&
        filters.place === NO_FILTERS.place &&
        filters.group === NO_FILTERS.group &&
        filters.status === NO_FILTERS.status &&
        sort.column === DEFAULT_TABLE_SORT.column &&
        sort.order === DEFAULT_TABLE_SORT.order
    )
}

function openPopulation(
    state: LivingPlanetState,
    populationIndex: number,
    metadata: LivingPlanetMetadata
): LivingPlanetState {
    const { openSpecies, filters } = state
    const population = metadata.populations[populationIndex]
    const { speciesIndex } = population
    if (isPopulationMuted(populationIndex, openSpecies, filters, metadata))
        return closeSpecies(state)
    return {
        ...state,
        openSpecies: {
            speciesIndex,
            populationIndex,
            openedBy: "reader",
        },
    }
}

function clickDot(
    state: LivingPlanetState,
    populationIndex: number | null,
    metadata: LivingPlanetMetadata
): LivingPlanetState {
    if (populationIndex === null) return closeSpecies(state)
    if (state.openSpecies?.populationIndex === populationIndex)
        return closePopulation(state)
    const next = openPopulation(state, populationIndex, metadata)
    if (next.openSpecies?.populationIndex !== populationIndex) return next
    return {
        ...next,
        openSpeciesScrollRequestCount: next.openSpeciesScrollRequestCount + 1,
    }
}

function closeInnermost(state: LivingPlanetState): LivingPlanetState {
    if (state.openSpecies?.populationIndex === null) return closeSpecies(state)
    return closePopulation(state)
}

function closeSpecies(state: LivingPlanetState): LivingPlanetState {
    if (state.openSpecies === null) return state
    return { ...state, openSpecies: null }
}

function closePopulation(state: LivingPlanetState): LivingPlanetState {
    const { openSpecies } = state
    if (!openSpecies || openSpecies.populationIndex === null) return state
    return { ...state, openSpecies: { ...openSpecies, populationIndex: null } }
}

function isPopulationMuted(
    populationIndex: number,
    openSpecies: OpenSpecies | null,
    filters: Filters,
    metadata: LivingPlanetMetadata
): boolean {
    const population = metadata.populations[populationIndex]
    if (openSpecies) return openSpecies.speciesIndex !== population.speciesIndex
    return !matchesFilters(
        population,
        metadata.species[population.speciesIndex],
        filters
    )
}

function hasGroupInPlace(
    metadata: LivingPlanetMetadata,
    place: Place | null,
    group: Group | null
): boolean {
    if (group === null) return true
    return (
        selectShownSpeciesIndexes(metadata.populations, metadata.species, {
            ...NO_FILTERS,
            place,
            group,
        }).size > 0
    )
}

function chooseSpeciesSuggestion(
    state: LivingPlanetState,
    speciesIndex: number,
    metadata: LivingPlanetMetadata
): LivingPlanetState {
    const { filters } = state
    const chosenSpecies = metadata.species[speciesIndex]
    return {
        ...state,
        searchInput: "",
        openSpeciesScrollRequestCount: state.openSpeciesScrollRequestCount + 1,
        filters: {
            ...filters,
            text: matchesSpeciesText(chosenSpecies, filters.text)
                ? filters.text
                : "",
            group: filters.group === chosenSpecies.group ? filters.group : null,
            status:
                filters.status === chosenSpecies.redListStatus?.category
                    ? filters.status
                    : null,
        },
        openSpecies: {
            speciesIndex,
            populationIndex: null,
            openedBy: "reader",
        },
    }
}

function reconcileOpenSpecies(
    openSpecies: OpenSpecies | null,
    filters: Filters,
    metadata: LivingPlanetMetadata
): OpenSpecies | null {
    const shownSpeciesIndexes = selectShownSpeciesIndexes(
        metadata.populations,
        metadata.species,
        filters
    )
    if (openSpecies && shownSpeciesIndexes.has(openSpecies.speciesIndex)) {
        const isStaleOnlySpecies =
            openSpecies.openedBy === "onlySpecies" &&
            shownSpeciesIndexes.size > 1
        if (!isStaleOnlySpecies) return openSpecies
    }
    if (shownSpeciesIndexes.size !== 1) return null
    const [onlySpeciesIndex] = shownSpeciesIndexes
    return {
        speciesIndex: onlySpeciesIndex,
        populationIndex: null,
        openedBy: "onlySpecies",
    }
}

function areFiltersEqual(a: Filters, b: Filters): boolean {
    return (
        a.text === b.text &&
        a.group === b.group &&
        a.status === b.status &&
        a.place?.kind === b.place?.kind &&
        a.place?.name === b.place?.name
    )
}

function removeChipFilter(
    filters: Filters,
    kind: Exclude<ChipKind, "species">
): Filters {
    switch (kind) {
        case "text":
            return { ...filters, text: "" }
        case "place":
            return { ...filters, place: null }
        case "status":
            return { ...filters, status: null }
    }
}

function assertNever(action: never): never {
    throw new Error(`Unhandled action: ${JSON.stringify(action)}`)
}
