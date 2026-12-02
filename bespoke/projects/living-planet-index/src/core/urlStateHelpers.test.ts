import { describe, it, expect } from "vitest"
import { NO_FILTERS } from "./filterHelpers.js"
import type {
    LivingPlanetMetadata,
    Population,
    PopulationId,
    Species,
} from "./livingPlanetDataHelpers.js"
import { DEFAULT_TABLE_SORT } from "./speciesTableHelpers.js"
import {
    parseUrlState,
    serializeUrlState,
    type UrlQuery,
    type UrlState,
} from "./urlStateHelpers.js"

const METADATA: LivingPlanetMetadata = {
    species: [makeSpecies("Kiwi", "Apteryx mantelli")],
    populations: [
        makePopulation(1, "France", "Europe"),
        makePopulation(2, "Falkland Islands", "South America"),
        makePopulation(3, "International Waters", "International Waters"),
    ],
}

const DEFAULT_URL_STATE: UrlState = {
    filters: NO_FILTERS,
    sort: DEFAULT_TABLE_SORT,
    openSpecies: null,
}

const EMPTY_QUERY: UrlQuery = {
    view: null,
    q: null,
    place: null,
    group: null,
    status: null,
    sort: null,
    order: null,
    species: null,
    population: null,
}

function parseView(view: string | null): UrlState {
    return parseUrlState({ ...EMPTY_QUERY, view }, METADATA)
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

describe("place and species typed in any case", () => {
    it("reads a place in the data's own spelling", () => {
        expect(
            parseUrlState(
                { ...EMPTY_QUERY, place: "falkland ISLANDS" },
                METADATA
            ).filters.place
        ).toEqual({ kind: "country", name: "Falkland Islands" })
        expect(
            parseUrlState({ ...EMPTY_QUERY, place: "europe" }, METADATA).filters
                .place
        ).toEqual({ kind: "region", name: "Europe" })
    })

    it("reads the species from its scientific name in any case", () => {
        expect(
            parseUrlState(
                { ...EMPTY_QUERY, species: "apteryx MANTELLI" },
                METADATA
            ).filters.species
        ).toEqual({ speciesIndex: 0, name: "Kiwi" })
    })

    it("drops an unknown species", () => {
        expect(
            parseUrlState(
                { ...EMPTY_QUERY, species: "Apteryx owenii" },
                METADATA
            ).filters.species
        ).toBeNull()
    })
})

describe("conservation status", () => {
    it("reads a Red List code or 'threatened' in any case and drops anything else", () => {
        const parseStatus = (status: string): UrlState["filters"]["status"] =>
            parseUrlState({ ...EMPTY_QUERY, status }, METADATA).filters.status
        expect(parseStatus("cr")).toBe("CR")
        expect(parseStatus("En")).toBe("EN")
        expect(parseStatus("Threatened")).toBe("threatened")
        expect(parseStatus("endangered")).toBeNull()
    })

    it("writes the status in lowercase", () => {
        const serializeStatus = (
            status: UrlState["filters"]["status"]
        ): string | null =>
            serializeUrlState(
                { ...DEFAULT_URL_STATE, filters: { ...NO_FILTERS, status } },
                METADATA
            ).status
        expect(serializeStatus("VU")).toBe("vu")
        expect(serializeStatus("threatened")).toBe("threatened")
    })
})

describe(serializeUrlState, () => {
    it("writes no view for the world fit", () => {
        expect(serializeUrlState(DEFAULT_URL_STATE, METADATA)).toEqual(
            EMPTY_QUERY
        )
        expect(
            serializeUrlState(
                {
                    ...DEFAULT_URL_STATE,
                    view: { longitude: 12, latitude: 30, zoom: 1 },
                },
                METADATA
            )
        ).toEqual(EMPTY_QUERY)
    })

    it("rounds the center to 3 decimals and the zoom to 2", () => {
        expect(
            serializeUrlState(
                {
                    ...DEFAULT_URL_STATE,
                    view: {
                        longitude: 12.34567,
                        latitude: -3.5004,
                        zoom: 2.256,
                    },
                },
                METADATA
            )
        ).toEqual({ ...EMPTY_QUERY, view: "12.346,-3.5,2.26" })
        expect(
            serializeUrlState(
                {
                    ...DEFAULT_URL_STATE,
                    view: { longitude: 0.5, latitude: -3.5678, zoom: 2 },
                },
                METADATA
            )
        ).toEqual({ ...EMPTY_QUERY, view: "0.5,-3.568,2" })
    })

    it("reads back the view it writes", () => {
        const view = { longitude: 174.886, latitude: -41.29, zoom: 12.5 }
        const state = { ...DEFAULT_URL_STATE, view }
        expect(
            parseUrlState(serializeUrlState(state, METADATA), METADATA)
        ).toEqual(state)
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
        const serialized = serializeUrlState(state, METADATA)
        expect(serialized).toEqual({ ...EMPTY_QUERY, ...query })
        expect(parseUrlState(serialized, METADATA)).toEqual(state)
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
                ...DEFAULT_URL_STATE,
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
        expect(parseUrlState({ ...EMPTY_QUERY, ...query }, METADATA)).toEqual(
            state
        )
    })

    it("reads a name that is both a region and a country as the region", () => {
        expect(
            parseUrlState(
                { ...EMPTY_QUERY, place: "International Waters" },
                METADATA
            ).filters.place
        ).toEqual({ kind: "region", name: "International Waters" })
    })

    it("reads a group in any case", () => {
        expect(
            parseUrlState({ ...EMPTY_QUERY, group: "BIRDS" }, METADATA).filters
                .group
        ).toBe("Birds")
    })

    it("normalizes the text like a committed chip", () => {
        expect(
            parseUrlState({ ...EMPTY_QUERY, q: "  Snow   Leopard " }, METADATA)
                .filters.text
        ).toBe("snow leopard")
    })
})

describe("the open species in the URL", () => {
    it("writes the species filter as its scientific name and reads it back", () => {
        const state: UrlState = {
            ...DEFAULT_URL_STATE,
            filters: {
                ...NO_FILTERS,
                species: { speciesIndex: 0, name: "Kiwi" },
            },
        }
        const query = serializeUrlState(state, METADATA)
        expect(query).toMatchObject({
            species: "Apteryx mantelli",
            population: null,
        })
        expect(parseUrlState(query, METADATA)).toEqual(state)
    })

    it("writes an open population as its id alone and reads it back", () => {
        const state: UrlState = {
            ...DEFAULT_URL_STATE,
            openSpecies: {
                speciesIndex: 0,
                populationIndex: 1,
                openedBy: "reader",
            },
        }
        const query = serializeUrlState(state, METADATA)
        expect(query).toMatchObject({ species: null, population: "2" })
        expect(parseUrlState(query, METADATA)).toEqual(state)
    })

    it.each(["reader", "onlySpecies"] as const)(
        "writes nothing for a species row opened by %s",
        (openedBy) => {
            const query = serializeUrlState(
                {
                    ...DEFAULT_URL_STATE,
                    openSpecies: {
                        speciesIndex: 0,
                        populationIndex: null,
                        openedBy,
                    },
                },
                METADATA
            )
            expect(query).toMatchObject({ species: null, population: null })
        }
    )

    it.each([
        { reason: "an unknown population", population: "99" },
        {
            reason: "a population id that isn't a whole number",
            population: "2.5",
        },
    ])("opens nothing for $reason", ({ population }) => {
        expect(
            parseUrlState({ ...EMPTY_QUERY, population }, METADATA).openSpecies
        ).toBeNull()
    })
})

function makeSpecies(commonName: string, scientificName: string): Species {
    return {
        commonName,
        scientificName,
        photo: null,
        redListStatus: null,
        group: "Mammals",
    }
}

function makePopulation(
    id: number,
    country: string,
    region: string
): Population {
    return {
        id: id as PopulationId,
        speciesIndex: 0,
        group: "Mammals",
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
