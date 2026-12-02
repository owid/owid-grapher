import { describe, expect, it } from "vitest"

import {
    IDENTITY_ZOOM_TRANSFORM,
    fitWorldMap,
    worldMapViewToZoomTransform,
    zoomTransformToWorldMapView,
    type WorldMapView,
    type WorldMapZoomTransform,
} from "../../../../components/WorldMap/WorldMapHelpers.js"
import type { MapCamera } from "./autoZoomHelpers.js"
import { MAX_MAP_ZOOM, SIDE_BY_SIDE_GLOBE_INSETS } from "./constants.js"
import { NO_FILTERS, type Place } from "./filterHelpers.js"
import type {
    LivingPlanetMetadata,
    Population,
    PopulationId,
    Species,
} from "./livingPlanetDataHelpers.js"
import {
    createInitialLivingPlanetChartState,
    createLivingPlanetChartReducer,
    type LivingPlanetChartAction,
    type LivingPlanetChartState,
} from "./livingPlanetChartReducer.js"
import { DEFAULT_TABLE_SORT } from "./speciesTableHelpers.js"

const NORTH_ISLAND_BROWN_KIWI = 0
const LITTLE_SPOTTED_KIWI = 1
const EUROPEAN_ROBIN = 2
const GOLDEN_EAGLE = 3
const BALD_EAGLE = 4
const JUST_TOO_WIDE_TO_BE_LOCAL = 5

const METADATA: LivingPlanetMetadata = {
    species: [
        makeSpecies("North Island brown kiwi"),
        makeSpecies("Little spotted kiwi"),
        makeSpecies("European robin"),
        makeSpecies("Golden eagle"),
        makeSpecies("Bald eagle"),
        makeSpecies("Wanderer"),
    ],
    populations: [
        {
            ...makePopulation(NORTH_ISLAND_BROWN_KIWI, -38.5, 175.5),
            country: "New Zealand",
        },
        {
            ...makePopulation(NORTH_ISLAND_BROWN_KIWI, -39.2, 176.1),
            country: "New Zealand",
        },
        {
            ...makePopulation(LITTLE_SPOTTED_KIWI, -41.3, 174.7),
            country: "New Zealand",
        },
        makePopulation(EUROPEAN_ROBIN, 51.5, -0.1),
        makePopulation(EUROPEAN_ROBIN, 48.1, 11.6),
        makePopulation(GOLDEN_EAGLE, 45, -110),
        { ...makePopulation(GOLDEN_EAGLE, 40, -4), country: "Spain" },
        makePopulation(GOLDEN_EAGLE, 47, 100),
        makePopulation(GOLDEN_EAGLE, 36, 138),
        makePopulation(BALD_EAGLE, 61, -150),
        makePopulation(BALD_EAGLE, 30, -82),
        makePopulation(JUST_TOO_WIDE_TO_BE_LOCAL, 40, -160),
        makePopulation(JUST_TOO_WIDE_TO_BE_LOCAL, 40, 80),
    ],
}

const FITTED_LAYOUT = fitWorldMap(1000, 600, SIDE_BY_SIDE_GLOBE_INSETS)
const WORLD_VIEW = zoomTransformToWorldMapView(
    FITTED_LAYOUT,
    IDENTITY_ZOOM_TRANSFORM
)
const WORLD_CAMERA = cameraAt(IDENTITY_ZOOM_TRANSFORM)

const reducer = createLivingPlanetChartReducer(METADATA)

const START: LivingPlanetChartState = createInitialLivingPlanetChartState(
    { filters: NO_FILTERS, sort: DEFAULT_TABLE_SORT, openSpecies: null },
    METADATA,
    FITTED_LAYOUT
).state

describe(createLivingPlanetChartReducer, () => {
    it("zooms to a local species and stays there when it closes", () => {
        const opened = reduce(START, openSpecies(NORTH_ISLAND_BROWN_KIWI))
        expect(opened.autoZoom).toEqual({
            owner: { kind: "species", speciesIndex: NORTH_ISLAND_BROWN_KIWI },
        })
        expect(flightView(opened).zoom).toBeGreaterThanOrEqual(2)

        const closed = reduce(
            opened,
            { type: "closeSpecies" },
            restingAt(opened)
        )
        expect(closed.autoZoom).toBeNull()
        expect(closed.mapFlightRequest).toBe(opened.mapFlightRequest)
    })

    it("stays where the reader moved the map when the species closes", () => {
        const opened = reduce(START, openSpecies(NORTH_ISLAND_BROWN_KIWI))
        const moved = reduce(opened, { type: "moveMap" }, restingAt(opened))
        expect(moved.autoZoom).toBeNull()

        const closed = reduce(
            moved,
            { type: "closeSpecies" },
            restingAt(opened)
        )
        expect(closed.mapFlightRequest).toBe(moved.mapFlightRequest)
    })

    it("stays when the species pill is removed", () => {
        const chosen = reduce(START, chooseKiwi())
        const removed = reduce(
            chosen,
            { type: "removeChip", kind: "species" },
            restingAt(chosen)
        )
        expect(removed.autoZoom).toBeNull()
        expect(removed.mapFlightRequest).toBe(chosen.mapFlightRequest)
    })

    it.each<{ reason: string; action: LivingPlanetChartAction }>([
        {
            reason: "a global text search replaces it",
            action: { type: "setTextFilter", text: "eagle" },
        },
        {
            reason: "a group drops it",
            action: { type: "setGroupFilter", group: "Mammals" },
        },
        {
            reason: "a status drops it",
            action: { type: "setStatusFilter", status: "CR" },
        },
        {
            reason: "the search field is cleared",
            action: { type: "clearSearchField" },
        },
    ])("goes to the world when $reason", ({ action }) => {
        const chosen = reduce(START, chooseKiwi())
        const next = reduce(chosen, action, restingAt(chosen))
        expect(next.autoZoom).toBeNull()
        expect(flightView(next)).toEqual(WORLD_VIEW)
    })

    it("stays at the last zoom after chained zooms", () => {
        const first = reduce(START, openSpecies(NORTH_ISLAND_BROWN_KIWI))
        const second = reduce(
            first,
            openSpecies(LITTLE_SPOTTED_KIWI),
            restingAt(first)
        )
        expect(second.autoZoom).toEqual({
            owner: { kind: "species", speciesIndex: LITTLE_SPOTTED_KIWI },
        })
        expect(second.mapFlightRequest).not.toBe(first.mapFlightRequest)

        const closed = reduce(
            second,
            { type: "closeSpecies" },
            restingAt(second)
        )
        expect(closed.mapFlightRequest).toBe(second.mapFlightRequest)
    })

    it("goes back when a widespread species replaces a local one", () => {
        const kiwi = reduce(START, openSpecies(NORTH_ISLAND_BROWN_KIWI))
        const eagle = reduce(kiwi, openSpecies(GOLDEN_EAGLE), restingAt(kiwi))
        expect(eagle.autoZoom).toBeNull()
        expect(flightView(eagle)).toEqual(WORLD_VIEW)
    })

    it("goes to the world for a widespread species opened where the reader zoomed in", () => {
        const zoomedIntoEurope = reduce(START, openSpecies(EUROPEAN_ROBIN))
        const europe = restingAt(zoomedIntoEurope)
        const readerInEurope = reduce(
            reduce(zoomedIntoEurope, { type: "moveMap" }, europe),
            { type: "closeSpecies" },
            europe
        )

        const zoomedOut = reduce(
            readerInEurope,
            openSpecies(GOLDEN_EAGLE),
            europe
        )
        expect(zoomedOut.autoZoom).toBeNull()
        expect(flightView(zoomedOut)).toEqual(WORLD_VIEW)

        const fromTheWorld = reduce(START, openSpecies(GOLDEN_EAGLE))
        expect(fromTheWorld.autoZoom).toBeNull()
        expect(fromTheWorld.mapFlightRequest).toBeNull()
    })

    it("goes to the world, never in, for a species that isn't local", () => {
        const overAsia = cameraAt({ scale: 1.5, x: -500, y: -150 })
        const state = reduce(
            START,
            openSpecies(JUST_TOO_WIDE_TO_BE_LOCAL),
            overAsia
        )
        expect(state.autoZoom).toBeNull()
        expect(flightView(state)).toEqual(WORLD_VIEW)
    })

    it("leaves a zoomed-in map alone when every dot is in view", () => {
        const justCloserThanTheFit = cameraAt({ scale: 1.8, x: -254, y: -70 })
        const state = reduce(
            START,
            openSpecies(JUST_TOO_WIDE_TO_BE_LOCAL),
            justCloserThanTheFit
        )
        expect(state.mapFlightRequest).toBeNull()
    })

    it("keeps the open species' zoom when a text search keeps the species", () => {
        const opened = reduce(START, openSpecies(NORTH_ISLAND_BROWN_KIWI))
        const searched = reduce(
            opened,
            { type: "setTextFilter", text: "kiwi" },
            restingAt(opened)
        )
        expect(searched.autoZoom).toBe(opened.autoZoom)
        expect(searched.mapFlightRequest).toBe(opened.mapFlightRequest)
    })

    it("stays when a species inside a global text search closes", () => {
        const eagle = reduce(START, { type: "setTextFilter", text: "eagle" })
        const robin = reduce(eagle, openSpecies(EUROPEAN_ROBIN))
        const closed = reduce(robin, { type: "closeSpecies" }, restingAt(robin))
        expect(closed.autoZoom).toBeNull()
        expect(closed.mapFlightRequest).toBe(robin.mapFlightRequest)
    })

    it("zooms to a local text search and goes back on a global one", () => {
        const kiwi = reduce(START, { type: "setTextFilter", text: "kiwi" })
        expect(kiwi.autoZoom?.owner).toEqual({ kind: "text" })
        expect(flightView(kiwi).zoom).toBeGreaterThanOrEqual(2)

        const eagle = reduce(
            kiwi,
            { type: "setTextFilter", text: "eagle" },
            restingAt(kiwi)
        )
        expect(eagle.autoZoom).toBeNull()
        expect(flightView(eagle)).toEqual(WORLD_VIEW)
    })

    it("goes to the world for a global text search where the reader zoomed in", () => {
        const zoomedIntoEurope = reduce(START, openSpecies(EUROPEAN_ROBIN))
        const europe = restingAt(zoomedIntoEurope)
        const readerInEurope = reduce(
            reduce(zoomedIntoEurope, { type: "moveMap" }, europe),
            { type: "closeSpecies" },
            europe
        )

        const eagle = reduce(
            readerInEurope,
            { type: "setTextFilter", text: "eagle" },
            europe
        )
        expect(eagle.autoZoom).toBeNull()
        expect(flightView(eagle)).toEqual(WORLD_VIEW)
    })

    it("goes back to the text's zoom when a species opened inside it closes", () => {
        const kiwi = reduce(START, { type: "setTextFilter", text: "kiwi" })
        const opened = reduce(
            kiwi,
            openSpecies(LITTLE_SPOTTED_KIWI),
            restingAt(kiwi)
        )
        expect(opened.autoZoom).toEqual({
            owner: { kind: "species", speciesIndex: LITTLE_SPOTTED_KIWI },
        })

        const closed = reduce(
            opened,
            { type: "closeSpecies" },
            restingAt(opened)
        )
        expect(closed.autoZoom).toEqual({
            owner: { kind: "text" },
        })
        expect(flightView(closed)).toEqual(flightView(kiwi))
    })

    it("goes back when Escape clears the text", () => {
        const kiwi = reduce(START, { type: "setTextFilter", text: "kiwi" })
        const cleared = reduce(
            kiwi,
            { type: "clearSearchField" },
            restingAt(kiwi)
        )
        expect(cleared.autoZoom).toBeNull()
        expect(flightView(cleared)).toEqual(WORLD_VIEW)
    })

    it("zooms to the only species a text search leaves", () => {
        const state = reduce(START, {
            type: "setTextFilter",
            text: "little spotted",
        })
        expect(state.openSpecies?.speciesIndex).toBe(LITTLE_SPOTTED_KIWI)
        expect(state.autoZoom?.owner).toEqual({
            kind: "species",
            speciesIndex: LITTLE_SPOTTED_KIWI,
        })

        const typed = reduce(
            state,
            { type: "setSearchInput", searchInput: "k" },
            restingAt(state)
        )
        expect(typed.mapFlightRequest).toBe(state.mapFlightRequest)
    })

    it("pans a population opened from its row into view, and not one clicked on the map", () => {
        const goldenEagle = reduce(START, openSpecies(GOLDEN_EAGLE))
        const europe = restingAt(reduce(START, openSpecies(EUROPEAN_ROBIN)))
        const readerInEurope = reduce(goldenEagle, { type: "moveMap" }, europe)
        const JAPAN = 8

        const fromRow = reduce(
            readerInEurope,
            { type: "openPopulation", populationIndex: JAPAN },
            europe
        )
        expect(fromRow.autoZoom).toBeNull()
        expect(flightView(fromRow).zoom).toBeCloseTo(
            europe.restingZoomTransform.scale
        )

        const fromDot = reduce(
            readerInEurope,
            { type: "clickDot", populationIndex: JAPAN },
            europe
        )
        expect(fromDot.mapFlightRequest).toBe(readerInEurope.mapFlightRequest)
    })

    it("never zooms on a dot click", () => {
        const state = reduce(START, {
            type: "clickDot",
            populationIndex: 0,
        })
        expect(state.openSpecies?.speciesIndex).toBe(NORTH_ISLAND_BROWN_KIWI)
        expect(state.autoZoom).toBeNull()
        expect(state.mapFlightRequest).toBeNull()
    })

    it("zooms to a species' dots in the place only when some are out of view, and stays when it closes", () => {
        const newZealand: Place = { kind: "country", name: "New Zealand" }
        const withPlace = reduce(START, {
            type: "setPlaceFilter",
            place: newZealand,
        })
        const inView = reduce(withPlace, openSpecies(NORTH_ISLAND_BROWN_KIWI))
        expect(inView.autoZoom).toBeNull()
        expect(inView.mapFlightRequest).toBeNull()

        const overEurope = restingAt(reduce(START, openSpecies(EUROPEAN_ROBIN)))
        const outOfView = reduce(
            withPlace,
            openSpecies(NORTH_ISLAND_BROWN_KIWI),
            overEurope
        )
        expect(outOfView.autoZoom?.owner).toEqual({
            kind: "species",
            speciesIndex: NORTH_ISLAND_BROWN_KIWI,
        })
        const closed = reduce(
            outOfView,
            { type: "closeSpecies" },
            restingAt(outOfView)
        )
        expect(closed.mapFlightRequest).toBe(outOfView.mapFlightRequest)
    })

    it("fits only the place's dots of a species", () => {
        const onlyEagleInSpain = reduce(START, {
            type: "setPlaceFilter",
            place: { kind: "country", name: "Spain" },
        })
        const withPlace = reduce(onlyEagleInSpain, { type: "closeSpecies" })
        const overAsia = cameraAt({ scale: 3, x: -2000, y: -300 })
        const state = reduce(withPlace, openSpecies(GOLDEN_EAGLE), overAsia)
        expect(flightView(state).zoom).toBeGreaterThan(2)
    })

    it("a place drops the automatic zoom", () => {
        const zoomed = reduce(START, openSpecies(NORTH_ISLAND_BROWN_KIWI))
        const replaced = reduce(
            zoomed,
            {
                type: "setPlaceFilter",
                place: { kind: "country", name: "New Zealand" },
            },
            restingAt(zoomed)
        )
        expect(replaced.autoZoom).toBeNull()
        expect(replaced.mapFlightRequest).toBe(zoomed.mapFlightRequest)
    })

    it("zooms to the open species' dots when the place is removed", () => {
        const withPlace = reduce(START, {
            type: "setPlaceFilter",
            place: { kind: "country", name: "New Zealand" },
        })
        const opened = reduce(withPlace, openSpecies(NORTH_ISLAND_BROWN_KIWI))
        const removed = reduce(opened, { type: "removeChip", kind: "place" })
        const speciesZoom = reduce(START, openSpecies(NORTH_ISLAND_BROWN_KIWI))
        expect(removed.autoZoom).toEqual(speciesZoom.autoZoom)
        expect(flightView(removed)).toEqual(flightView(speciesZoom))
    })

    it("flies back to the world when the place is removed with no species open", () => {
        const withPlace = reduce(START, {
            type: "setPlaceFilter",
            place: { kind: "country", name: "New Zealand" },
        })
        const removed = reduce(withPlace, { type: "removeChip", kind: "place" })
        expect(removed.autoZoom).toBeNull()
        expect(flightView(removed)).toEqual(WORLD_VIEW)
    })

    it("drops the automatic zoom on Reset without a flight of its own", () => {
        const zoomed = reduce(START, openSpecies(NORTH_ISLAND_BROWN_KIWI))
        const reset = reduce(zoomed, { type: "reset" }, restingAt(zoomed))
        expect(reset.autoZoom).toBeNull()
        expect(reset.mapFlightRequest).toBe(zoomed.mapFlightRequest)
    })

    it("returns the same state when nothing changes", () => {
        expect(reduce(START, { type: "moveMap" })).toBe(START)
    })
})

describe(createInitialLivingPlanetChartState, () => {
    const URL_SPECIES = {
        filters: NO_FILTERS,
        sort: DEFAULT_TABLE_SORT,
        openSpecies: {
            speciesIndex: NORTH_ISLAND_BROWN_KIWI,
            populationIndex: null,
            openedBy: "reader" as const,
        },
    }

    it("starts at a URL species' automatic zoom, and closing stays there", () => {
        const { state, zoomTransform } = createInitialLivingPlanetChartState(
            URL_SPECIES,
            METADATA,
            FITTED_LAYOUT
        )
        expect(zoomTransform.scale).toBeGreaterThanOrEqual(2)
        expect(state.autoZoom).toEqual({
            owner: { kind: "species", speciesIndex: NORTH_ISLAND_BROWN_KIWI },
        })

        const closed = reduce(
            state,
            { type: "closeSpecies" },
            cameraAt(zoomTransform)
        )
        expect(closed.autoZoom).toBeNull()
        expect(closed.mapFlightRequest).toBe(state.mapFlightRequest)
    })

    it("starts at the URL's view over its species' zoom, and closing stays there", () => {
        const view: WorldMapView = { longitude: 10, latitude: 50, zoom: 3 }
        const { state, zoomTransform } = createInitialLivingPlanetChartState(
            { ...URL_SPECIES, view },
            METADATA,
            FITTED_LAYOUT
        )
        expect(zoomTransform).toEqual(
            worldMapViewToZoomTransform(FITTED_LAYOUT, view, MAX_MAP_ZOOM)
        )
        expect(state.autoZoom).toBeNull()

        const closed = reduce(
            state,
            { type: "closeSpecies" },
            cameraAt(zoomTransform)
        )
        expect(closed.mapFlightRequest).toBeNull()
    })
})

function reduce(
    state: LivingPlanetChartState,
    action: LivingPlanetChartAction,
    camera: MapCamera = WORLD_CAMERA
): LivingPlanetChartState {
    return reducer(state, { action, camera })
}

function openSpecies(speciesIndex: number): LivingPlanetChartAction {
    return { type: "openSpecies", speciesIndex }
}

function flightView(state: LivingPlanetChartState): WorldMapView {
    if (!state.mapFlightRequest) throw new Error("No flight was requested")
    return state.mapFlightRequest.view
}

function cameraAt(zoomTransform: WorldMapZoomTransform): MapCamera {
    return { fittedLayout: FITTED_LAYOUT, restingZoomTransform: zoomTransform }
}

function restingAt(state: LivingPlanetChartState): MapCamera {
    return cameraAt(
        worldMapViewToZoomTransform(
            FITTED_LAYOUT,
            flightView(state),
            MAX_MAP_ZOOM
        )
    )
}

function makeSpecies(commonName: string): Species {
    return {
        commonName,
        scientificName: commonName,
        photo: null,
        redListStatus: null,
        group: "Birds",
    }
}

function makePopulation(
    speciesIndex: number,
    lat: number,
    lon: number
): Population {
    return {
        id: 0 as PopulationId,
        speciesIndex,
        group: "Birds",
        country: "",
        region: "",
        place: "",
        detail: "",
        lat,
        lon,
        annual: null,
        n: 2,
        firstYear: 2000,
        lastYear: 2010,
        units: "",
        unitNote: "",
    }
}

function chooseKiwi(): LivingPlanetChartAction {
    return {
        type: "chooseSpeciesSuggestion",
        speciesIndex: NORTH_ISLAND_BROWN_KIWI,
    }
}
