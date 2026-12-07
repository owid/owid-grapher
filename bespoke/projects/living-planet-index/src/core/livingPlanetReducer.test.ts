import { describe, expect, it } from "vitest"

import { DEFAULT_TABLE_SORT } from "./speciesTableHelpers.js"
import {
    INITIAL_LIVING_PLANET_STATE,
    isInitialState,
    livingPlanetReducer,
    type LivingPlanetState,
} from "./livingPlanetReducer.js"

describe(livingPlanetReducer, () => {
    it("stores the text filter trimmed, lowercased and with single spaces", () => {
        const state = livingPlanetReducer(INITIAL_LIVING_PLANET_STATE, {
            type: "setTextFilter",
            text: "  Bald   EAGLE ",
        })
        expect(state.filters.text).toBe("bald eagle")
    })

    it("sets one filter without touching the others or the sort", () => {
        const withPlace = livingPlanetReducer(
            {
                ...INITIAL_LIVING_PLANET_STATE,
                filters: { text: "eagle", place: null, group: "Birds" },
                sort: { column: "name", order: "asc" },
            },
            {
                type: "setPlaceFilter",
                place: { kind: "country", name: "Germany" },
            }
        )
        expect(withPlace).toEqual({
            ...INITIAL_LIVING_PLANET_STATE,
            filters: {
                text: "eagle",
                place: { kind: "country", name: "Germany" },
                group: "Birds",
            },
            sort: { column: "name", order: "asc" },
        })
    })

    it("removes the text chip or the place chip on its own", () => {
        const state = {
            ...INITIAL_LIVING_PLANET_STATE,
            filters: {
                text: "eagle",
                place: { kind: "country", name: "Italy" } as const,
                group: null,
            },
            sort: DEFAULT_TABLE_SORT,
        }
        expect(
            livingPlanetReducer(state, { type: "removeChip", kind: "text" })
                .filters
        ).toEqual({ ...state.filters, text: "" })
        expect(
            livingPlanetReducer(state, { type: "removeChip", kind: "place" })
                .filters
        ).toEqual({ ...state.filters, place: null })
    })

    it("clears the search field but keeps the group and the sort", () => {
        const sort = { column: "name", order: "asc" } as const
        const state = livingPlanetReducer(
            {
                ...INITIAL_LIVING_PLANET_STATE,
                searchInput: "gold",
                filters: {
                    text: "eagle",
                    place: { kind: "region", name: "Europe" },
                    group: "Birds",
                },
                sort,
            },
            { type: "clearSearchField" }
        )
        expect(state).toEqual({
            ...INITIAL_LIVING_PLANET_STATE,
            filters: { text: "", place: null, group: "Birds" },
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
                filters: { text: "eagle", place: null, group: "Birds" },
                sort: { column: "name", order: "asc" },
            },
            { type: "reset" }
        )
        expect(state).toEqual(INITIAL_LIVING_PLANET_STATE)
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
            { filters: { text: "eagle", place: null, group: null } },
        ],
        [
            "a place chip",
            {
                filters: {
                    text: "",
                    place: { kind: "region", name: "Europe" },
                    group: null,
                },
            },
        ],
        ["a group", { filters: { text: "", place: null, group: "Birds" } }],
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
