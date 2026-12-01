import { describe, expect, it } from "vitest"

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
})
