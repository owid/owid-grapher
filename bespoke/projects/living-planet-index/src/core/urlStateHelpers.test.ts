import { describe, it, expect } from "vitest"
import { NO_FILTERS } from "./filterHelpers.js"
import { DEFAULT_TABLE_SORT } from "./speciesTableHelpers.js"
import {
    parseUrlState,
    serializeUrlState,
    type UrlQuery,
    type UrlState,
} from "./urlStateHelpers.js"

const POPULATIONS = [
    { country: "France", region: "Europe" },
    { country: "Falkland Islands", region: "South America" },
    { country: "International Waters", region: "International Waters" },
]

const DEFAULT_URL_STATE: UrlState = {
    filters: NO_FILTERS,
    sort: DEFAULT_TABLE_SORT,
}

const EMPTY_QUERY: UrlQuery = {
    view: null,
    q: null,
    place: null,
    group: null,
    sort: null,
    order: null,
}

function parseView(view: string | null): UrlState {
    return parseUrlState({ ...EMPTY_QUERY, view }, POPULATIONS)
}

describe(parseUrlState, () => {
    it("reads a view from lon,lat,zoom", () => {
        expect(parseView("-3.7,40.4,6")).toEqual({
            ...DEFAULT_URL_STATE,
            view: { longitude: -3.7, latitude: 40.4, zoom: 6 },
        })
    })

    it("accepts the edges of each range", () => {
        expect(parseView("-180,90,24")).toEqual({
            ...DEFAULT_URL_STATE,
            view: { longitude: -180, latitude: 90, zoom: 24 },
        })
        expect(parseView("180,-90,1")).toEqual({
            ...DEFAULT_URL_STATE,
            view: { longitude: 180, latitude: -90, zoom: 1 },
        })
    })

    it.each([
        { reason: "no param", view: null },
        { reason: "two values", view: "10,20" },
        { reason: "four values", view: "10,20,2,1" },
        { reason: "an empty value", view: "10,,2" },
        { reason: "a non-number", view: "10,north,2" },
        { reason: "longitude past 180", view: "180.5,20,2" },
        { reason: "latitude past -90", view: "10,-90.5,2" },
        { reason: "zoom below 1", view: "10,20,0.5" },
        { reason: "zoom above 24", view: "10,20,25" },
    ])("drops a view with $reason", ({ view }) => {
        expect(parseView(view)).toEqual(DEFAULT_URL_STATE)
    })
})

describe(serializeUrlState, () => {
    it("writes no view for the world fit", () => {
        expect(serializeUrlState(DEFAULT_URL_STATE)).toEqual(EMPTY_QUERY)
        expect(
            serializeUrlState({
                ...DEFAULT_URL_STATE,
                view: { longitude: 12, latitude: 30, zoom: 1 },
            })
        ).toEqual(EMPTY_QUERY)
    })

    it("rounds the center to 3 decimals and the zoom to 2", () => {
        expect(
            serializeUrlState({
                ...DEFAULT_URL_STATE,
                view: { longitude: 12.34567, latitude: -3.5004, zoom: 2.256 },
            })
        ).toEqual({ ...EMPTY_QUERY, view: "12.346,-3.5,2.26" })
        expect(
            serializeUrlState({
                ...DEFAULT_URL_STATE,
                view: { longitude: 0.5, latitude: -3.5678, zoom: 2 },
            })
        ).toEqual({ ...EMPTY_QUERY, view: "0.5,-3.568,2" })
    })

    it("reads back the view it writes", () => {
        const view = { longitude: 174.886, latitude: -41.29, zoom: 12.5 }
        const state = { ...DEFAULT_URL_STATE, view }
        expect(parseUrlState(serializeUrlState(state), POPULATIONS)).toEqual(
            state
        )
    })
})

describe("filters and sort in the URL", () => {
    it.each<{ name: string; state: UrlState; query: Partial<UrlQuery> }>([
        {
            name: "a text chip",
            state: {
                ...DEFAULT_URL_STATE,
                filters: { ...NO_FILTERS, text: "snow leopard" },
            },
            query: { q: "snow leopard" },
        },
        {
            name: "a country chip",
            state: {
                ...DEFAULT_URL_STATE,
                filters: {
                    ...NO_FILTERS,
                    place: { kind: "country", name: "Falkland Islands" },
                },
            },
            query: { place: "Falkland Islands" },
        },
        {
            name: "a region chip",
            state: {
                ...DEFAULT_URL_STATE,
                filters: {
                    ...NO_FILTERS,
                    place: { kind: "region", name: "Europe" },
                },
            },
            query: { place: "Europe" },
        },
        {
            name: "a group",
            state: {
                ...DEFAULT_URL_STATE,
                filters: { ...NO_FILTERS, group: "Birds" },
            },
            query: { group: "birds" },
        },
        {
            name: "name sorted in its default order",
            state: {
                ...DEFAULT_URL_STATE,
                sort: { column: "name", order: "asc" },
            },
            query: { sort: "name" },
        },
        {
            name: "name sorted against its default order",
            state: {
                ...DEFAULT_URL_STATE,
                sort: { column: "name", order: "desc" },
            },
            query: { sort: "name", order: "desc" },
        },
        {
            name: "studies sorted against its default order",
            state: {
                ...DEFAULT_URL_STATE,
                sort: { column: "studies", order: "asc" },
            },
            query: { order: "asc" },
        },
        {
            name: "declining sorted in its default order",
            state: {
                ...DEFAULT_URL_STATE,
                sort: { column: "declining", order: "desc" },
            },
            query: { sort: "declining" },
        },
    ])("round-trips $name", ({ state, query }) => {
        const serialized = serializeUrlState(state)
        expect(serialized).toEqual({ ...EMPTY_QUERY, ...query })
        expect(parseUrlState(serialized, POPULATIONS)).toEqual(state)
    })

    it.each<{ name: string; query: Partial<UrlQuery>; state: UrlState }>([
        {
            name: "an unknown place",
            query: { place: "Atlantis", group: "birds" },
            state: {
                ...DEFAULT_URL_STATE,
                filters: { ...NO_FILTERS, group: "Birds" },
            },
        },
        {
            name: "an unknown group",
            query: { group: "insects", place: "France" },
            state: {
                ...DEFAULT_URL_STATE,
                filters: {
                    ...NO_FILTERS,
                    place: { kind: "country", name: "France" },
                },
            },
        },
        {
            name: "an unknown sort column",
            query: { sort: "population", order: "asc", q: "kiwi" },
            state: {
                filters: { ...NO_FILTERS, text: "kiwi" },
                sort: { column: "studies", order: "asc" },
            },
        },
        {
            name: "an unknown order",
            query: { sort: "name", order: "up" },
            state: {
                ...DEFAULT_URL_STATE,
                sort: { column: "name", order: "asc" },
            },
        },
    ])("drops $name and keeps the rest", ({ query, state }) => {
        expect(
            parseUrlState({ ...EMPTY_QUERY, ...query }, POPULATIONS)
        ).toEqual(state)
    })

    it("reads a name that is both a region and a country as the region", () => {
        expect(
            parseUrlState(
                { ...EMPTY_QUERY, place: "International Waters" },
                POPULATIONS
            ).filters.place
        ).toEqual({ kind: "region", name: "International Waters" })
    })

    it("reads a group in any case", () => {
        expect(
            parseUrlState({ ...EMPTY_QUERY, group: "BIRDS" }, POPULATIONS)
                .filters.group
        ).toBe("Birds")
    })

    it("normalizes the text like a committed chip", () => {
        expect(
            parseUrlState(
                { ...EMPTY_QUERY, q: "  Snow   Leopard " },
                POPULATIONS
            ).filters.text
        ).toBe("snow leopard")
    })
})
