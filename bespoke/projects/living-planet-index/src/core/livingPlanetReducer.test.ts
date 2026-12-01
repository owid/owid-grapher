import { describe, expect, it } from "vitest"

import { DEFAULT_TABLE_SORT } from "./speciesTableHelpers.js"
import {
    INITIAL_LIVING_PLANET_STATE,
    livingPlanetReducer,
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
                filters: { text: "eagle", place: null, group: "Birds" },
                sort: { column: "name", order: "asc" },
            },
            {
                type: "setPlaceFilter",
                place: { kind: "country", name: "Germany" },
            }
        )
        expect(withPlace).toEqual({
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
            filters: { text: "", place: null, group: "Birds" },
            sort,
        })
    })

    it("resets filters, group and sort", () => {
        const state = livingPlanetReducer(
            {
                filters: { text: "eagle", place: null, group: "Birds" },
                sort: { column: "name", order: "asc" },
            },
            { type: "reset" }
        )
        expect(state).toEqual(INITIAL_LIVING_PLANET_STATE)
    })
})
