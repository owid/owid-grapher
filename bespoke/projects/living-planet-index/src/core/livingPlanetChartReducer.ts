import {
    IDENTITY_ZOOM_TRANSFORM,
    worldMapViewToZoomTransform,
    zoomTransformToWorldMapView,
    type WorldMapLayout,
    type WorldMapView,
    type WorldMapZoomTransform,
} from "../../../../components/WorldMap/WorldMapHelpers.js"
import {
    findPopulationPan,
    fitPopulations,
    fitPopulationsWithoutZoomingIn,
    isAnyPopulationOutOfView,
    isLocalFit,
    type MapCamera,
} from "./autoZoomHelpers.js"
import { MAX_MAP_ZOOM } from "./constants.js"
import { selectShownPopulationMask } from "./filterHelpers.js"
import type {
    LivingPlanetMetadata,
    Population,
} from "./livingPlanetDataHelpers.js"
import {
    createInitialLivingPlanetState,
    createLivingPlanetReducer,
    type LivingPlanetAction,
    type LivingPlanetState,
} from "./livingPlanetReducer.js"
import { zoomTransformForPlace } from "./placeZoomHelpers.js"
import type { UrlState } from "./urlStateHelpers.js"

export type AutoZoomOwner =
    | { kind: "species"; speciesIndex: number }
    | { kind: "text" }

export interface AutoZoom {
    owner: AutoZoomOwner
}

export interface MapFlightRequest {
    id: number
    view: WorldMapView
}

export interface LivingPlanetChartState extends LivingPlanetState {
    autoZoom: AutoZoom | null
    mapFlightRequest: MapFlightRequest | null
}

export type LivingPlanetChartAction = LivingPlanetAction | { type: "moveMap" }

export interface LivingPlanetChartActionWithCamera {
    action: LivingPlanetChartAction
    camera: MapCamera
}

interface AutoZoomResult {
    autoZoom: AutoZoom | null
    flightView: WorldMapView | null
}

export function createLivingPlanetChartReducer(
    metadata: LivingPlanetMetadata
): (
    state: LivingPlanetChartState,
    event: LivingPlanetChartActionWithCamera
) => LivingPlanetChartState {
    const reduceInner = createLivingPlanetReducer(metadata)

    return (state, { action, camera }) => {
        const innerNext =
            action.type === "moveMap" ? state : reduceInner(state, action)
        const { autoZoom, flightView: autoZoomFlightView } = reduceAutoZoom({
            previous: state,
            next: innerNext,
            action,
            camera,
            metadata,
        })
        const flightView =
            autoZoomFlightView ??
            findPopulationPanView(state, innerNext, action, camera, metadata)
        const mapFlightRequest = flightView
            ? { id: (state.mapFlightRequest?.id ?? 0) + 1, view: flightView }
            : state.mapFlightRequest
        if (
            innerNext === state &&
            autoZoom === state.autoZoom &&
            mapFlightRequest === state.mapFlightRequest
        )
            return state
        return { ...innerNext, autoZoom, mapFlightRequest }
    }
}

export function createInitialLivingPlanetChartState(
    urlState: UrlState,
    metadata: LivingPlanetMetadata,
    fittedLayout: WorldMapLayout
): { state: LivingPlanetChartState; zoomTransform: WorldMapZoomTransform } {
    const { filters, sort, openSpecies } = urlState
    const inner = createInitialLivingPlanetState(
        { filters, sort, openSpecies },
        metadata
    )
    const { autoZoom, zoomTransform } = findInitialZoom(
        urlState,
        inner,
        metadata,
        fittedLayout
    )
    return {
        state: { ...inner, autoZoom, mapFlightRequest: null },
        zoomTransform,
    }
}

function findPopulationPanView(
    previous: LivingPlanetState,
    next: LivingPlanetState,
    action: LivingPlanetChartAction,
    camera: MapCamera,
    metadata: LivingPlanetMetadata
): WorldMapView | null {
    if (action.type !== "openPopulation" || next === previous) return null
    const pan = findPopulationPan(
        camera,
        metadata.populations[action.populationIndex]
    )
    if (!pan) return null
    return zoomTransformToWorldMapView(camera.fittedLayout, pan)
}

function findInitialZoom(
    { view, filters }: UrlState,
    inner: LivingPlanetState,
    metadata: LivingPlanetMetadata,
    fittedLayout: WorldMapLayout
): { autoZoom: AutoZoom | null; zoomTransform: WorldMapZoomTransform } {
    if (view)
        return {
            autoZoom: null,
            zoomTransform: worldMapViewToZoomTransform(
                fittedLayout,
                view,
                MAX_MAP_ZOOM
            ),
        }
    if (filters.place)
        return {
            autoZoom: null,
            zoomTransform: zoomTransformForPlace(
                fittedLayout,
                filters.place,
                metadata.populations,
                MAX_MAP_ZOOM
            ),
        }
    return findSpeciesZoomFromWorld(inner, metadata, fittedLayout)
}

function findSpeciesZoomFromWorld(
    { openSpecies }: LivingPlanetState,
    metadata: LivingPlanetMetadata,
    fittedLayout: WorldMapLayout
): { autoZoom: AutoZoom | null; zoomTransform: WorldMapZoomTransform } {
    const world = { autoZoom: null, zoomTransform: IDENTITY_ZOOM_TRANSFORM }
    if (!openSpecies) return world
    const { speciesIndex } = openSpecies
    const fit = fitPopulations(
        fittedLayout,
        findSpeciesPopulations(metadata, speciesIndex)
    )
    if (!isLocalFit(fit)) return world
    return {
        autoZoom: { owner: { kind: "species", speciesIndex } },
        zoomTransform: fit,
    }
}

function reduceAutoZoom({
    previous,
    next,
    action,
    camera,
    metadata,
}: {
    previous: LivingPlanetChartState
    next: LivingPlanetState
    action: LivingPlanetChartAction
    camera: MapCamera
    metadata: LivingPlanetMetadata
}): AutoZoomResult {
    const { autoZoom } = previous
    const unchanged: AutoZoomResult = { autoZoom, flightView: null }
    const cleared: AutoZoomResult = { autoZoom: null, flightView: null }

    if (action.type === "moveMap" || action.type === "reset") return cleared
    if (isPlaceChanged(previous, next)) {
        if (next.filters.place) return cleared
        const { autoZoom: speciesZoom, zoomTransform } =
            findSpeciesZoomFromWorld(next, metadata, camera.fittedLayout)
        return {
            autoZoom: speciesZoom,
            flightView: zoomTransformToWorldMapView(
                camera.fittedLayout,
                zoomTransform
            ),
        }
    }

    const zoomTo = (
        owner: AutoZoomOwner,
        target: WorldMapZoomTransform
    ): AutoZoomResult => ({
        autoZoom: { owner },
        flightView: zoomTransformToWorldMapView(camera.fittedLayout, target),
    })

    const owner = findTriggeredOwner(previous, next, action)
    if (owner?.kind === "species" && next.filters.place) {
        const populations = findShownPopulations(metadata, next).filter(
            (population) => population.speciesIndex === owner.speciesIndex
        )
        if (isAnyPopulationOutOfView(camera, populations))
            return zoomTo(
                owner,
                fitPopulationsWithoutZoomingIn(camera, populations)
            )
    } else if (owner) {
        const populations =
            owner.kind === "species"
                ? findSpeciesPopulations(metadata, owner.speciesIndex)
                : findShownPopulations(metadata, next)
        const fit = fitPopulations(camera.fittedLayout, populations)
        if (isLocalFit(fit)) return zoomTo(owner, fit)
        if (isAnyPopulationOutOfView(camera, populations))
            return flyHome(next, camera, metadata)
    }

    if (autoZoom && !isOwnerPresent(autoZoom.owner, next))
        return release(autoZoom, next, action, camera, metadata)
    return unchanged
}

function findTriggeredOwner(
    previous: LivingPlanetState,
    next: LivingPlanetState,
    action: LivingPlanetChartAction
): AutoZoomOwner | null {
    const { openSpecies } = next
    if (
        openSpecies &&
        openSpecies.speciesIndex !== previous.openSpecies?.speciesIndex &&
        (action.type === "openSpecies" ||
            action.type === "chooseSpeciesSuggestion" ||
            openSpecies.openedBy === "onlySpecies")
    )
        return { kind: "species", speciesIndex: openSpecies.speciesIndex }
    if (
        action.type === "setTextFilter" &&
        next.filters.text !== "" &&
        next.filters.place === null &&
        openSpecies === null
    )
        return { kind: "text" }
    return null
}

function isOwnerPresent(
    owner: AutoZoomOwner,
    next: LivingPlanetState
): boolean {
    switch (owner.kind) {
        case "species":
            return next.openSpecies?.speciesIndex === owner.speciesIndex
        case "text":
            return next.filters.text !== ""
        default:
            return assertNever(owner)
    }
}

function release(
    released: AutoZoom,
    next: LivingPlanetState,
    action: LivingPlanetChartAction,
    camera: MapCamera,
    metadata: LivingPlanetMetadata
): AutoZoomResult {
    const fallback: AutoZoomResult =
        released.owner.kind === "species" && isSpeciesClosedByReader(action)
            ? { autoZoom: null, flightView: null }
            : flyHome(next, camera, metadata)
    if (
        released.owner.kind === "text" ||
        next.filters.text === "" ||
        next.filters.place ||
        next.openSpecies
    )
        return fallback
    const fit = fitPopulations(
        camera.fittedLayout,
        findShownPopulations(metadata, next)
    )
    if (!isLocalFit(fit)) return fallback
    return {
        autoZoom: { owner: { kind: "text" } },
        flightView: zoomTransformToWorldMapView(camera.fittedLayout, fit),
    }
}

/** Whether the reader closed the species rather than chose something new */
function isSpeciesClosedByReader(action: LivingPlanetChartAction): boolean {
    return (
        action.type === "closeSpecies" ||
        action.type === "closeInnermost" ||
        action.type === "clickDot" ||
        (action.type === "removeChip" && action.kind === "species")
    )
}

function flyHome(
    next: LivingPlanetState,
    camera: MapCamera,
    metadata: LivingPlanetMetadata
): AutoZoomResult {
    return {
        autoZoom: null,
        flightView: findHomeView(next, camera.fittedLayout, metadata),
    }
}

/** The chosen place's view, or the whole world without one */
function findHomeView(
    { filters }: LivingPlanetState,
    fittedLayout: WorldMapLayout,
    metadata: LivingPlanetMetadata
): WorldMapView {
    const zoomTransform = filters.place
        ? zoomTransformForPlace(
              fittedLayout,
              filters.place,
              metadata.populations,
              MAX_MAP_ZOOM
          )
        : IDENTITY_ZOOM_TRANSFORM
    return zoomTransformToWorldMapView(fittedLayout, zoomTransform)
}

function isPlaceChanged(a: LivingPlanetState, b: LivingPlanetState): boolean {
    return (
        a.filters.place?.kind !== b.filters.place?.kind ||
        a.filters.place?.name !== b.filters.place?.name
    )
}

function findSpeciesPopulations(
    metadata: LivingPlanetMetadata,
    speciesIndex: number
): Population[] {
    return metadata.populations.filter(
        (population) => population.speciesIndex === speciesIndex
    )
}

function findShownPopulations(
    metadata: LivingPlanetMetadata,
    state: LivingPlanetState
): Population[] {
    const mask = selectShownPopulationMask(
        metadata.populations,
        metadata.species,
        state.filters
    )
    return metadata.populations.filter((_, index) => mask[index])
}

function assertNever(value: never): never {
    throw new Error(`Unhandled value: ${JSON.stringify(value)}`)
}
