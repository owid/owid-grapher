import { describe, expect, it } from "vitest"

import type { Filters } from "./filterHelpers.js"
import type {
    Group,
    LivingPlanetMetadata,
    Population,
    PopulationId,
    RedListCategory,
    Species,
} from "./livingPlanetDataHelpers.js"
import { DEFAULT_TABLE_SORT } from "./speciesTableHelpers.js"
import {
    INITIAL_LIVING_PLANET_STATE,
    isInitialState,
    createInitialLivingPlanetState,
    createLivingPlanetReducer,
    type LivingPlanetAction,
    type LivingPlanetState,
} from "./livingPlanetReducer.js"

const livingPlanetReducer = createLivingPlanetReducer({
    populations: [],
    species: [],
})

describe(createLivingPlanetReducer, () => {
    it("stores the text filter trimmed, lowercased and with single spaces", () => {
        const state = livingPlanetReducer(INITIAL_LIVING_PLANET_STATE, {
            type: "setTextFilter",
            text: "  Bald   EAGLE ",
        })
        expect(state.filters.text).toBe("bald eagle")
    })

    it("stores the text filter without surrounding quotes", () => {
        for (const text of ["“elephant”", '"elephant"', " „elephant“ "]) {
            const state = livingPlanetReducer(INITIAL_LIVING_PLANET_STATE, {
                type: "setTextFilter",
                text,
            })
            expect(state.filters.text).toBe("elephant")
        }
    })

    it("sets one filter without touching the others or the sort", () => {
        const withPlace = reduce(
            {
                ...INITIAL_LIVING_PLANET_STATE,
                filters: {
                    text: "eagle",
                    species: null,
                    place: null,
                    group: "Birds",
                    status: null,
                },
                sort: { column: "name", order: "asc" },
            },
            { type: "setPlaceFilter", place: ITALY }
        )
        expect(withPlace.filters).toEqual({
            text: "eagle",
            species: null,
            place: ITALY,
            group: "Birds",
            status: null,
        })
        expect(withPlace.sort).toEqual({ column: "name", order: "asc" })
    })

    it("removes the text, place or status chip on its own", () => {
        const state = {
            ...INITIAL_LIVING_PLANET_STATE,
            filters: {
                text: "eagle",
                species: null,
                place: { kind: "country", name: "Italy" } as const,
                group: null,
                status: "CR" as const,
            },
            sort: DEFAULT_TABLE_SORT,
        }
        expect(
            livingPlanetReducer(state, { type: "removeChip", kind: "status" })
                .filters
        ).toEqual({ ...state.filters, status: null })
        expect(
            livingPlanetReducer(state, { type: "removeChip", kind: "text" })
                .filters
        ).toEqual({ ...state.filters, text: "" })
        expect(
            livingPlanetReducer(state, { type: "removeChip", kind: "place" })
                .filters
        ).toEqual({ ...state.filters, place: null })
    })

    it("removes the species chip on its own", () => {
        const state = {
            ...INITIAL_LIVING_PLANET_STATE,
            filters: {
                ...INITIAL_LIVING_PLANET_STATE.filters,
                species: { speciesIndex: 0, name: "Bald eagle" },
                place: { kind: "country", name: "Italy" } as const,
            },
        }
        expect(
            livingPlanetReducer(state, { type: "removeChip", kind: "species" })
                .filters
        ).toEqual({ ...state.filters, species: null })
    })

    it("clears the search field but keeps the group and the sort", () => {
        const sort = { column: "name", order: "asc" } as const
        const state = livingPlanetReducer(
            {
                ...INITIAL_LIVING_PLANET_STATE,
                searchInput: "gold",
                filters: {
                    text: "eagle",
                    species: null,
                    place: { kind: "region", name: "Europe" },
                    group: "Birds",
                    status: "EN",
                },
                sort,
            },
            { type: "clearSearchField" }
        )
        expect(state).toEqual({
            ...INITIAL_LIVING_PLANET_STATE,
            filters: {
                text: "",
                species: null,
                place: null,
                group: "Birds",
                status: null,
            },
            sort,
        })
    })

    it("empties the typed input when a chip is committed", () => {
        const typing = { ...INITIAL_LIVING_PLANET_STATE, searchInput: "Italy" }
        expect(
            livingPlanetReducer(typing, {
                type: "setTextFilter",
                text: "Italy",
            }).searchInput
        ).toBe("")
        expect(
            livingPlanetReducer(typing, {
                type: "setPlaceFilter",
                place: { kind: "country", name: "Italy" },
            }).searchInput
        ).toBe("")
    })

    it("resets the typed input, filters, group and sort", () => {
        const state = livingPlanetReducer(
            {
                ...INITIAL_LIVING_PLANET_STATE,
                searchInput: "eag",
                filters: {
                    text: "eagle",
                    species: null,
                    place: null,
                    group: "Birds",
                    status: null,
                },
                sort: { column: "name", order: "asc" },
                populationPaging: new Map([
                    [0, { loadedCount: 72, showMoreClickCount: 1 }],
                ]),
            },
            { type: "reset" }
        )
        expect(state).toEqual(INITIAL_LIVING_PLANET_STATE)
    })
})

describe("showing more populations", () => {
    it("remembers each species' count through closing and reopening", () => {
        const states = runActions([
            { type: "openSpecies", speciesIndex: GOLDEN_EAGLE },
            {
                type: "showMorePopulations",
                speciesIndex: GOLDEN_EAGLE,
                shownCount: 24,
                rowCount: 200,
            },
            { type: "closeSpecies" },
            { type: "openSpecies", speciesIndex: BALD_EAGLE },
            {
                type: "showMorePopulations",
                speciesIndex: BALD_EAGLE,
                shownCount: 24,
                rowCount: 200,
            },
            { type: "openSpecies", speciesIndex: GOLDEN_EAGLE },
            {
                type: "showMorePopulations",
                speciesIndex: GOLDEN_EAGLE,
                shownCount: 72,
                rowCount: 200,
            },
        ])
        expect(states.at(-1)?.populationPaging).toEqual(
            new Map([
                [GOLDEN_EAGLE, { loadedCount: 168, showMoreClickCount: 2 }],
                [BALD_EAGLE, { loadedCount: 72, showMoreClickCount: 1 }],
            ])
        )
    })
})

describe(isInitialState, () => {
    it("is true at the start", () => {
        expect(isInitialState(INITIAL_LIVING_PLANET_STATE)).toBe(true)
    })

    it.each<[string, Partial<LivingPlanetState>]>([
        ["typed input", { searchInput: "eag" }],
        [
            "a text chip",
            {
                filters: {
                    text: "eagle",
                    species: null,
                    place: null,
                    group: null,
                    status: null,
                },
            },
        ],
        [
            "a place chip",
            {
                filters: {
                    text: "",
                    species: null,
                    place: { kind: "region", name: "Europe" },
                    group: null,
                    status: null,
                },
            },
        ],
        [
            "a group",
            {
                filters: {
                    text: "",
                    species: null,
                    place: null,
                    group: "Birds",
                    status: null,
                },
            },
        ],
        ["another sort column", { sort: { column: "name", order: "desc" } }],
        [
            "the default column flipped",
            { sort: { column: "studies", order: "asc" } },
        ],
    ])("is false with %s", (_, change) => {
        expect(
            isInitialState({ ...INITIAL_LIVING_PLANET_STATE, ...change })
        ).toBe(false)
    })

    it("is true again after a reset", () => {
        const changed = { ...INITIAL_LIVING_PLANET_STATE, searchInput: "eag" }
        expect(
            isInitialState(livingPlanetReducer(changed, { type: "reset" }))
        ).toBe(true)
    })
})

const BALD_EAGLE = 0
const GOLDEN_EAGLE = 1
const RED_FOX = 2

const BALD_EAGLE_IN_US = 0
const GOLDEN_EAGLE_IN_ITALY = 2
const GOLDEN_EAGLE_IN_US = 3
const RED_FOX_IN_ITALY = 4

const METADATA: LivingPlanetMetadata = {
    species: [
        makeSpecies("Bald eagle", "Birds", "LC"),
        makeSpecies("Golden eagle", "Birds", "VU"),
        makeSpecies("Red fox", "Mammals"),
    ],
    populations: [
        makePopulation(BALD_EAGLE, "Birds", "United States", "North America"),
        makePopulation(BALD_EAGLE, "Birds", "Canada", "North America"),
        makePopulation(GOLDEN_EAGLE, "Birds", "Italy", "Europe"),
        makePopulation(GOLDEN_EAGLE, "Birds", "United States", "North America"),
        makePopulation(RED_FOX, "Mammals", "Italy", "Europe"),
    ],
}

const ITALY = { kind: "country", name: "Italy" } as const
const UNITED_STATES = { kind: "country", name: "United States" } as const

const reduce = createLivingPlanetReducer(METADATA)

describe("choosing a place", () => {
    it("keeps the group, even where the place has none of it", () => {
        const mammals = withFilters({
            text: "",
            species: null,
            place: null,
            group: "Mammals",
            status: null,
        })
        expect(
            reduce(mammals, { type: "setPlaceFilter", place: ITALY }).filters
                .group
        ).toBe("Mammals")
        expect(
            reduce(mammals, { type: "setPlaceFilter", place: UNITED_STATES })
                .filters.group
        ).toBe("Mammals")
    })
})

describe("the species filter", () => {
    const baldEagleChosen = reduce(INITIAL_LIVING_PLANET_STATE, {
        type: "chooseSpeciesSuggestion",
        speciesIndex: BALD_EAGLE,
    })

    it("is replaced by a text chip", () => {
        const withText = reduce(baldEagleChosen, {
            type: "setTextFilter",
            text: "fox",
        })
        expect(withText.filters).toMatchObject({ text: "fox", species: null })
    })

    it("stays for any place, even one where the species doesn't live", () => {
        expect(
            reduce(baldEagleChosen, {
                type: "setPlaceFilter",
                place: UNITED_STATES,
            }).filters.species
        ).toEqual({ speciesIndex: BALD_EAGLE, name: "Bald eagle" })
        expect(
            reduce(baldEagleChosen, { type: "setPlaceFilter", place: ITALY })
                .filters.species
        ).toEqual({ speciesIndex: BALD_EAGLE, name: "Bald eagle" })
    })

    it("goes for a group or status the species isn't in", () => {
        expect(
            reduce(baldEagleChosen, { type: "setGroupFilter", group: "Birds" })
                .filters.species
        ).not.toBeNull()
        expect(
            reduce(baldEagleChosen, {
                type: "setGroupFilter",
                group: "Mammals",
            }).filters.species
        ).toBeNull()
        expect(
            reduce(baldEagleChosen, {
                type: "setStatusFilter",
                status: "threatened",
            }).filters.species
        ).toBeNull()
    })
})

describe("the open species", () => {
    it("stays open when a filter still shows it and closes when not", () => {
        const goldenEagleOpen = reduce(INITIAL_LIVING_PLANET_STATE, {
            type: "openSpecies",
            speciesIndex: GOLDEN_EAGLE,
        })
        expect(
            reduce(goldenEagleOpen, { type: "setPlaceFilter", place: ITALY })
                .openSpecies
        ).toEqual({
            speciesIndex: GOLDEN_EAGLE,
            populationIndex: null,
            openedBy: "reader",
        })

        const baldEagleOpen = reduce(INITIAL_LIVING_PLANET_STATE, {
            type: "openSpecies",
            speciesIndex: BALD_EAGLE,
        })
        expect(
            reduce(baldEagleOpen, { type: "setPlaceFilter", place: ITALY })
                .openSpecies
        ).toBeNull()
    })

    it("drops the text chip, group and status that leave out a chosen suggestion, and keeps the place", () => {
        const state = withFilters({
            text: "fox",
            species: null,
            place: UNITED_STATES,
            group: "Mammals",
            status: "EN",
        })
        expect(
            reduce(
                { ...state, searchInput: "bald" },
                { type: "chooseSpeciesSuggestion", speciesIndex: BALD_EAGLE }
            )
        ).toEqual({
            ...state,
            openSpeciesScrollRequestCount: 1,
            filters: {
                text: "",
                species: { speciesIndex: BALD_EAGLE, name: "Bald eagle" },
                place: UNITED_STATES,
                group: null,
                status: null,
            },
            openSpecies: {
                speciesIndex: BALD_EAGLE,
                populationIndex: BALD_EAGLE_IN_US,
                openedBy: "onlySpecies",
            },
        })
    })

    it("keeps the group and status when the chosen suggestion fits them, and replaces the text chip", () => {
        expect(
            reduce(
                withFilters({
                    text: "eagle",
                    species: null,
                    place: null,
                    group: "Birds",
                    status: "threatened",
                }),
                { type: "chooseSpeciesSuggestion", speciesIndex: GOLDEN_EAGLE }
            ).filters
        ).toEqual({
            text: "",
            species: { speciesIndex: GOLDEN_EAGLE, name: "Golden eagle" },
            place: null,
            group: "Birds",
            status: "threatened",
        })
    })

    it("leaves the filters alone when a row is opened or a dot clicked", () => {
        const [opened, clicked] = runActions([
            { type: "openSpecies", speciesIndex: GOLDEN_EAGLE },
            { type: "clickDot", populationIndex: RED_FOX_IN_ITALY },
        ])
        expect(opened.filters).toEqual(INITIAL_LIVING_PLANET_STATE.filters)
        expect(clicked.filters).toEqual(INITIAL_LIVING_PLANET_STATE.filters)
    })

    it("opens the population of a species row that shows only one", () => {
        expect(
            reduce(INITIAL_LIVING_PLANET_STATE, {
                type: "openSpecies",
                speciesIndex: RED_FOX,
            }).openSpecies
        ).toEqual({
            speciesIndex: RED_FOX,
            populationIndex: RED_FOX_IN_ITALY,
            openedBy: "reader",
        })
        expect(
            reduce(INITIAL_LIVING_PLANET_STATE, {
                type: "openSpecies",
                speciesIndex: GOLDEN_EAGLE,
            }).openSpecies?.populationIndex
        ).toBeNull()
        expect(
            reduce(
                withFilters({
                    ...INITIAL_LIVING_PLANET_STATE.filters,
                    place: ITALY,
                }),
                { type: "openSpecies", speciesIndex: GOLDEN_EAGLE }
            ).openSpecies?.populationIndex
        ).toBe(GOLDEN_EAGLE_IN_ITALY)
    })

    it("keeps a row the reader opened when the search field is cleared", () => {
        const [, cleared] = runActions([
            { type: "openSpecies", speciesIndex: GOLDEN_EAGLE },
            { type: "clearSearchField" },
        ])
        expect(cleared.openSpecies).toEqual({
            speciesIndex: GOLDEN_EAGLE,
            populationIndex: null,
            openedBy: "reader",
        })
    })

    it("opens the only species left and closes it when a filter shows more", () => {
        const onlyBaldEagle = reduce(INITIAL_LIVING_PLANET_STATE, {
            type: "setTextFilter",
            text: "bald",
        })
        expect(onlyBaldEagle.openSpecies).toEqual({
            speciesIndex: BALD_EAGLE,
            populationIndex: null,
            openedBy: "onlySpecies",
        })
        expect(
            reduce(onlyBaldEagle, { type: "setTextFilter", text: "eagle" })
                .openSpecies
        ).toBeNull()
    })

    it("keeps the only species open through a wider filter once one of its populations is open", () => {
        const [withPopulation, widened] = runActions([
            { type: "setTextFilter", text: "bald" },
            { type: "openPopulation", populationIndex: BALD_EAGLE_IN_US },
            { type: "setTextFilter", text: "eagle" },
        ]).slice(1)
        const expected = {
            speciesIndex: BALD_EAGLE,
            populationIndex: BALD_EAGLE_IN_US,
            openedBy: "reader",
        }
        expect(withPopulation.openSpecies).toEqual(expected)
        expect(widened.openSpecies).toEqual(expected)
    })

    it("keeps a reader's close until the filters change", () => {
        const [closed, sameText, withGroup] = runActions([
            { type: "setTextFilter", text: "bald" },
            { type: "closeSpecies" },
            { type: "setTextFilter", text: "bald" },
            { type: "setGroupFilter", group: "Birds" },
        ]).slice(1)
        expect(closed.openSpecies).toBeNull()
        expect(sameText.openSpecies).toBeNull()
        expect(withGroup.openSpecies).toEqual({
            speciesIndex: BALD_EAGLE,
            populationIndex: null,
            openedBy: "onlySpecies",
        })
    })

    it("treats a filtered-out population as empty map", () => {
        const state = withFilters({
            text: "",
            species: null,
            place: ITALY,
            group: null,
            status: null,
        })
        expect(
            reduce(state, {
                type: "openPopulation",
                populationIndex: GOLDEN_EAGLE_IN_US,
            })
        ).toBe(state)
    })

    it("closes the open species on a click on another species' population", () => {
        const baldEagleOpen = reduce(INITIAL_LIVING_PLANET_STATE, {
            type: "openSpecies",
            speciesIndex: BALD_EAGLE,
        })
        expect(
            reduce(baldEagleOpen, {
                type: "openPopulation",
                populationIndex: RED_FOX_IN_ITALY,
            }).openSpecies
        ).toBeNull()
    })

    it("opens a population of the open species that lies outside the place", () => {
        const goldenEagleOpen = reduce(
            withFilters({
                text: "",
                species: null,
                place: ITALY,
                group: null,
                status: null,
            }),
            { type: "openSpecies", speciesIndex: GOLDEN_EAGLE }
        )
        expect(
            reduce(goldenEagleOpen, {
                type: "openPopulation",
                populationIndex: GOLDEN_EAGLE_IN_US,
            }).openSpecies
        ).toEqual({
            speciesIndex: GOLDEN_EAGLE,
            populationIndex: GOLDEN_EAGLE_IN_US,
            openedBy: "reader",
        })
    })

    it("closes the population and keeps its species", () => {
        const withPopulation = reduce(INITIAL_LIVING_PLANET_STATE, {
            type: "openPopulation",
            populationIndex: GOLDEN_EAGLE_IN_ITALY,
        })
        expect(
            reduce(withPopulation, { type: "closePopulation" }).openSpecies
        ).toEqual({
            speciesIndex: GOLDEN_EAGLE,
            populationIndex: null,
            openedBy: "reader",
        })
    })
})

describe("clicking a dot", () => {
    it("opens the population and its species and requests a scroll", () => {
        const state = reduce(INITIAL_LIVING_PLANET_STATE, {
            type: "clickDot",
            populationIndex: GOLDEN_EAGLE_IN_US,
        })
        expect(state.openSpecies).toEqual({
            speciesIndex: GOLDEN_EAGLE,
            populationIndex: GOLDEN_EAGLE_IN_US,
            openedBy: "reader",
        })
        expect(state.openSpeciesScrollRequestCount).toBe(1)
    })

    it("closes only the population when it is the open one", () => {
        const [opened, closed] = runActions([
            { type: "clickDot", populationIndex: GOLDEN_EAGLE_IN_US },
            { type: "clickDot", populationIndex: GOLDEN_EAGLE_IN_US },
        ])
        expect(closed.openSpecies).toEqual({
            speciesIndex: GOLDEN_EAGLE,
            populationIndex: null,
            openedBy: "reader",
        })
        expect(closed.openSpeciesScrollRequestCount).toBe(
            opened.openSpeciesScrollRequestCount
        )
    })

    it("closes the species on empty map", () => {
        const [, closed] = runActions([
            { type: "openSpecies", speciesIndex: GOLDEN_EAGLE },
            { type: "clickDot", populationIndex: null },
        ])
        expect(closed.openSpecies).toBeNull()
    })

    it("closes the species on a faded population", () => {
        const [, closed] = runActions([
            { type: "openSpecies", speciesIndex: GOLDEN_EAGLE },
            { type: "clickDot", populationIndex: RED_FOX_IN_ITALY },
        ])
        expect(closed.openSpecies).toBeNull()
        expect(closed.openSpeciesScrollRequestCount).toBe(0)
    })
})

describe("closing the innermost", () => {
    it("closes the population first, then the species, then does nothing", () => {
        const [, population, species, none] = runActions([
            { type: "clickDot", populationIndex: GOLDEN_EAGLE_IN_US },
            { type: "closeInnermost" },
            { type: "closeInnermost" },
            { type: "closeInnermost" },
        ])
        expect(population.openSpecies).toEqual({
            speciesIndex: GOLDEN_EAGLE,
            populationIndex: null,
            openedBy: "reader",
        })
        expect(species.openSpecies).toBeNull()
        expect(none).toBe(species)
    })
})

describe("the open species scroll request", () => {
    it("grows when a filter change keeps the species open", () => {
        const [opened, filtered] = runActions([
            { type: "openSpecies", speciesIndex: GOLDEN_EAGLE },
            { type: "setPlaceFilter", place: ITALY },
        ])
        expect(opened.openSpeciesScrollRequestCount).toBe(0)
        expect(filtered.openSpeciesScrollRequestCount).toBe(1)
    })

    it("does not grow when a filter change closes the species", () => {
        const [, filtered] = runActions([
            { type: "openSpecies", speciesIndex: BALD_EAGLE },
            { type: "setPlaceFilter", place: ITALY },
        ])
        expect(filtered.openSpecies).toBeNull()
        expect(filtered.openSpeciesScrollRequestCount).toBe(0)
    })

    it("does not grow when a species row is clicked", () => {
        expect(
            reduce(INITIAL_LIVING_PLANET_STATE, {
                type: "openSpecies",
                speciesIndex: GOLDEN_EAGLE,
            }).openSpeciesScrollRequestCount
        ).toBe(0)
    })

    it("starts at 1 when the URL opens a species", () => {
        expect(
            createInitialLivingPlanetState(
                {
                    filters: {
                        text: "fox",
                        species: null,
                        place: null,
                        group: null,
                        status: null,
                    },
                    sort: DEFAULT_TABLE_SORT,
                    openSpecies: null,
                },
                METADATA
            ).openSpeciesScrollRequestCount
        ).toBe(1)
    })
})

describe(createInitialLivingPlanetState, () => {
    it("drops a species from the URL that its filters leave out", () => {
        expect(
            createInitialLivingPlanetState(
                {
                    filters: {
                        text: "",
                        species: null,
                        place: ITALY,
                        group: null,
                        status: null,
                    },
                    sort: DEFAULT_TABLE_SORT,
                    openSpecies: {
                        speciesIndex: BALD_EAGLE,
                        populationIndex: null,
                        openedBy: "reader",
                    },
                },
                METADATA
            ).openSpecies
        ).toBeNull()
    })

    it("opens the only species the URL's filters leave", () => {
        expect(
            createInitialLivingPlanetState(
                {
                    filters: {
                        text: "fox",
                        species: null,
                        place: null,
                        group: null,
                        status: null,
                    },
                    sort: DEFAULT_TABLE_SORT,
                    openSpecies: null,
                },
                METADATA
            ).openSpecies
        ).toEqual({
            speciesIndex: RED_FOX,
            populationIndex: RED_FOX_IN_ITALY,
            openedBy: "onlySpecies",
        })
    })
})

function withFilters(filters: Filters): LivingPlanetState {
    return { ...INITIAL_LIVING_PLANET_STATE, filters }
}

function runActions(actions: LivingPlanetAction[]): LivingPlanetState[] {
    const states: LivingPlanetState[] = []
    let state = INITIAL_LIVING_PLANET_STATE
    for (const action of actions) {
        state = reduce(state, action)
        states.push(state)
    }
    return states
}

function makeSpecies(
    commonName: string,
    group: Group,
    category: RedListCategory | null = null
): Species {
    return {
        commonName,
        scientificName: commonName,
        photo: null,
        redListStatus: category ? { category, assessmentYear: null } : null,
        group,
    }
}

function makePopulation(
    speciesIndex: number,
    group: Group,
    country: string,
    region: string
): Population {
    return {
        id: 0 as PopulationId,
        speciesIndex,
        group,
        country,
        region,
        place: "",
        detail: "",
        lat: 0,
        lon: 0,
        annual: null,
        n: 2,
        firstYear: 2000,
        lastYear: 2010,
        units: "",
        unitNote: "",
    }
}
