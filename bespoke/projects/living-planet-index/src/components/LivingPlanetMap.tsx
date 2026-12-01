import classNames from "clsx"
import {
    useCallback,
    useEffect,
    useEffectEvent,
    useMemo,
    useRef,
    useState,
} from "react"
import type { Quadtree } from "d3-quadtree"

import { getRelativeMouse, type Point } from "@ourworldindata/utils"

import { WorldMap } from "../../../../components/WorldMap/WorldMap.js"
import {
    IDENTITY_ZOOM_TRANSFORM,
    findCountryFeature,
    fitWorldMap,
    worldMapViewToZoomTransform,
    zoomTransformToWorldMapView,
    type WorldMapInsets,
    type WorldMapView,
    type WorldMapZoomTransform,
} from "../../../../components/WorldMap/WorldMapHelpers.js"
import {
    WorldMapResetButton,
    WorldMapZoomButtons,
} from "../../../../components/WorldMap/WorldMapZoomControls.js"
import { useWorldMapZoom } from "../../../../components/WorldMap/useWorldMapZoom.js"
import { usePinnedTooltip } from "../../../../hooks/usePinnedTooltip.js"

import { MAX_MAP_ZOOM } from "../core/constants.js"
import type { Place } from "../core/filterHelpers.js"
import type { Population, Species } from "../core/livingPlanetDataHelpers.js"
import { findPlaceGeoBounds } from "../core/placeZoomHelpers.js"
import { DotLayer } from "./DotLayer.js"
import {
    buildDotQuadtree,
    dropCoveredDots,
    findDotAtPointer,
    orderDotsByShown,
    placeDots,
    type DotRank,
    type DrawnDot,
} from "./dotLayerHelpers.js"
import { PopulationTooltip } from "./PopulationTooltip.js"

const ZOOM_CONTROLS_SELECTOR =
    ".world-map-zoom-controls__zoom, .world-map-zoom-controls__reset"

type DotTooltipState =
    | { kind: "none" }
    | { kind: "hovering"; position: Point }
    | { kind: "pinned"; populationIndex: number }

export function LivingPlanetMap({
    width,
    height,
    globeInsets,
    populations,
    species,
    place,
    isShownByPopulationIndex,
    shownDotScale,
    initialView,
    onViewChange,
}: {
    width: number
    height: number
    globeInsets: WorldMapInsets
    populations: readonly Population[]
    species: readonly Species[]
    place: Place | null
    isShownByPopulationIndex: readonly boolean[]
    shownDotScale: number
    initialView: WorldMapView | undefined
    onViewChange: (view: WorldMapView) => void
}): React.ReactElement {
    const fittedLayout = useMemo(
        () => fitWorldMap(width, height, globeInsets),
        [width, height, globeInsets]
    )
    const dotsInDrawOrder = useMemo(
        () => placeDots(populations, fittedLayout),
        [populations, fittedLayout]
    )
    const drawnDots = useMemo(
        () =>
            dropCoveredDots(
                orderDotsByShown(dotsInDrawOrder, isShownByPopulationIndex)
            ),
        [dotsInDrawOrder, isShownByPopulationIndex]
    )
    const dotQuadtree = useMemo(() => buildDotQuadtree(drawnDots), [drawnDots])
    const [zoomTransform, setZoomTransform] = useState<WorldMapZoomTransform>(
        () =>
            initialView
                ? worldMapViewToZoomTransform(
                      fittedLayout,
                      initialView,
                      MAX_MAP_ZOOM
                  )
                : IDENTITY_ZOOM_TRANSFORM
    )
    const zoom = useWorldMapZoom(fittedLayout, {
        maxScale: MAX_MAP_ZOOM,
        zoomTransform,
        onZoomTransformChange: (next) => {
            setZoomTransform(next)
            onViewChange(zoomTransformToWorldMapView(fittedLayout, next))
        },
    })

    const placeKey = place ? `${place.kind}:${place.name}` : null
    const previousPlaceKeyRef = useRef(placeKey)
    const placeCountryFeature =
        place?.kind === "country" ? findCountryFeature(place.name) : undefined
    const zoomToPlace = useEffectEvent((): void => {
        if (!place) return zoom.reset()
        if (placeCountryFeature) return zoom.zoomToCountry(placeCountryFeature)
        zoom.zoomToBounds(findPlaceGeoBounds(place, populations))
    })
    useEffect(() => {
        if (previousPlaceKeyRef.current === placeKey) return
        previousPlaceKeyRef.current = placeKey
        zoomToPlace()
    }, [placeKey])

    const [tooltipState, setTooltipState] = useState<DotTooltipState>({
        kind: "none",
    })
    const dismissTooltip = useCallback(
        () => setTooltipState({ kind: "none" }),
        []
    )
    const { ref: pinnedRef, isPinned } = usePinnedTooltip<HTMLDivElement>(
        tooltipState.kind === "pinned",
        dismissTooltip
    )
    const setZoomContainer = zoom.containerProps.ref
    const setContainer = useCallback(
        (element: HTMLDivElement | null): void => {
            setZoomContainer(element)
            pinnedRef.current = element
        },
        [setZoomContainer, pinnedRef]
    )

    const shownPopulationIndex = getShownPopulationIndex(
        tooltipState,
        dotQuadtree,
        drawnDots,
        zoomTransform,
        shownDotScale
    )
    const isDotHovered =
        tooltipState.kind === "hovering" && shownPopulationIndex !== undefined

    function onPointerMove(event: React.PointerEvent<HTMLDivElement>): void {
        if (isPinned || event.pointerType === "touch") return
        if (isInZoomControls(event)) return dismissTooltip()
        setTooltipState({
            kind: "hovering",
            position: getContainerPosition(event),
        })
    }

    function onPointerLeave(): void {
        if (isPinned) return
        dismissTooltip()
    }

    function onTap(event: React.MouseEvent<HTMLDivElement>): void {
        if (!isPinned || isInZoomControls(event)) return
        const dot = findDotAtPointer(
            dotQuadtree,
            drawnDots,
            getContainerPosition(event),
            zoomTransform,
            shownDotScale
        )
        setTooltipState(
            dot
                ? { kind: "pinned", populationIndex: dot.populationIndex }
                : { kind: "none" }
        )
    }

    return (
        <div
            {...zoom.containerProps}
            ref={setContainer}
            className={classNames(
                "world-map-zoom living-planet-index-map",
                isDotHovered && "living-planet-index-map--dot-hovered"
            )}
            style={{ ...zoom.containerProps.style, width, height }}
            onPointerMove={onPointerMove}
            onPointerLeave={onPointerLeave}
            onClick={onTap}
        >
            <WorldMap
                layout={zoom.layout}
                outlinedCountry={placeCountryFeature}
            />
            <DotLayer
                width={width}
                height={height}
                drawnDots={drawnDots}
                shownDotScale={shownDotScale}
                zoomTransform={zoomTransform}
            />
            <WorldMapZoomButtons zoom={zoom} />
            {!zoom.isAtMinZoom && <WorldMapResetButton onClick={zoom.reset} />}
            {shownPopulationIndex !== undefined && (
                <PopulationTooltip
                    population={populations[shownPopulationIndex]}
                    species={
                        species[populations[shownPopulationIndex].speciesIndex]
                    }
                    placement={
                        tooltipState.kind === "hovering"
                            ? {
                                  kind: "hovering",
                                  position: tooltipState.position,
                              }
                            : { kind: "pinned" }
                    }
                    containerBounds={{ width, height }}
                />
            )}
        </div>
    )
}

function getShownPopulationIndex(
    tooltipState: DotTooltipState,
    dotQuadtree: Quadtree<DotRank>,
    drawnDots: readonly DrawnDot[],
    zoomTransform: WorldMapZoomTransform,
    shownDotScale: number
): number | undefined {
    if (tooltipState.kind === "pinned") return tooltipState.populationIndex
    if (tooltipState.kind !== "hovering") return undefined
    return findDotAtPointer(
        dotQuadtree,
        drawnDots,
        tooltipState.position,
        zoomTransform,
        shownDotScale
    )?.populationIndex
}

function isInZoomControls(event: React.SyntheticEvent): boolean {
    return (event.target as Element).closest(ZOOM_CONTROLS_SELECTOR) !== null
}

function getContainerPosition(event: React.MouseEvent<HTMLDivElement>): Point {
    const { x, y } = getRelativeMouse(event.currentTarget, event.nativeEvent)
    return { x, y }
}
