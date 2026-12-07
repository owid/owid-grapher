import classNames from "clsx"
import { useCallback, useEffect, useEffectEvent, useMemo, useRef } from "react"

import { getRelativeMouse, type Point } from "@ourworldindata/utils"

import { WorldMap } from "../../../../components/WorldMap/WorldMap.js"
import {
    findCountryFeature,
    type WorldMapLayout,
    type WorldMapZoomTransform,
} from "../../../../components/WorldMap/WorldMapHelpers.js"
import {
    WorldMapResetButton,
    WorldMapZoomButtons,
} from "../../../../components/WorldMap/WorldMapZoomControls.js"
import type { WorldMapZoom } from "../../../../components/WorldMap/useWorldMapZoom.js"
import { usePinnedTooltip } from "../../../../hooks/usePinnedTooltip.js"

import type { Place } from "../core/filterHelpers.js"
import type {
    Population,
    Species,
    SpreadPositions,
} from "../core/livingPlanetDataHelpers.js"
import { findPlaceGeoBounds } from "../core/placeZoomHelpers.js"
import { DotLayer } from "./DotLayer.js"
import {
    buildDotQuadtree,
    getDotOutlineRadiusPx,
    findDotAtPointer,
    orderDotsByHighlight,
    placeDots,
    type PlacedDot,
} from "./dotLayerHelpers.js"
import {
    HoveredDotTooltip,
    type HoveredDotTooltipHandle,
} from "./HoveredDotTooltip.js"
import { OffscreenMarkers } from "./OffscreenMarkers.js"
import {
    buildStackOutline,
    measureStacks,
    selectOutlinedStacks,
} from "./stackOutlineHelpers.js"

const ZOOM_CONTROLS_SELECTOR =
    ".world-map-zoom-controls__zoom, .world-map-zoom-controls__reset"

export function LivingPlanetMap({
    width,
    height,
    fittedLayout,
    zoom,
    zoomTransform,
    populations,
    spreadPositions,
    species,
    place,
    isHighlightedByPopulationIndex,
    highlightedDotScale,
    areHighlightedDotsOpaque,
    hoveredPopulationIndex,
    ringedPopulationIndex,
    isInitialState,
    shouldShowOffscreenMarkers,
    onDotHover,
    onDotClick,
    onReset,
}: {
    width: number
    height: number
    fittedLayout: WorldMapLayout
    zoom: WorldMapZoom
    zoomTransform: WorldMapZoomTransform
    populations: readonly Population[]
    spreadPositions: SpreadPositions
    species: readonly Species[]
    place: Place | null
    isHighlightedByPopulationIndex: readonly boolean[]
    highlightedDotScale: number
    areHighlightedDotsOpaque: boolean
    hoveredPopulationIndex: number | null
    ringedPopulationIndex: number | null
    isInitialState: boolean
    shouldShowOffscreenMarkers: boolean
    onDotHover: (populationIndex: number | null) => void
    onDotClick: (populationIndex: number | null) => void
    onReset: () => void
}): React.ReactElement {
    const dotsInDrawOrder = useMemo(
        () => placeDots(populations, spreadPositions, fittedLayout),
        [populations, spreadPositions, fittedLayout]
    )
    const stacks = useMemo(
        () => measureStacks(populations, dotsInDrawOrder, fittedLayout),
        [populations, dotsInDrawOrder, fittedLayout]
    )
    const stackOutlines = useMemo(() => {
        const zoomScale = zoomTransform.scale
        const dotRadiusPx = getDotOutlineRadiusPx(
            zoomScale,
            highlightedDotScale
        )
        return selectOutlinedStacks(stacks, zoomScale, dotRadiusPx).map(
            (stack) => buildStackOutline(stack, zoomScale, dotRadiusPx)
        )
    }, [stacks, zoomTransform.scale, highlightedDotScale])
    const drawnDots = useMemo(
        () =>
            orderDotsByHighlight(
                dotsInDrawOrder,
                isHighlightedByPopulationIndex
            ),
        [dotsInDrawOrder, isHighlightedByPopulationIndex]
    )
    const dotQuadtree = useMemo(() => buildDotQuadtree(drawnDots), [drawnDots])
    const hoveredDot = useMemo(() => {
        const dot = findDotOfPopulation(drawnDots, hoveredPopulationIndex)
        return dot?.isHighlighted ? dot : null
    }, [drawnDots, hoveredPopulationIndex])
    const ringedDot = useMemo(
        () => findDotOfPopulation(dotsInDrawOrder, ringedPopulationIndex),
        [dotsInDrawOrder, ringedPopulationIndex]
    )

    const markedDotPoints = useMemo((): Point[] => {
        if (!shouldShowOffscreenMarkers) return []
        const { scale, x, y } = zoomTransform
        return dotsInDrawOrder
            .filter(
                (dot) => isHighlightedByPopulationIndex[dot.populationIndex]
            )
            .map((dot) => ({
                x: scale * dot.fittedX + x,
                y: scale * dot.fittedY + y,
            }))
    }, [
        shouldShowOffscreenMarkers,
        dotsInDrawOrder,
        isHighlightedByPopulationIndex,
        zoomTransform,
    ])

    const placeKey = place ? `${place.kind}:${place.name}` : null
    const previousPlaceKeyRef = useRef(placeKey)
    const placeCountryFeature =
        place?.kind === "country" ? findCountryFeature(place.name) : undefined
    const zoomToPlace = useEffectEvent((): void => {
        if (!place) return
        if (placeCountryFeature) return zoom.zoomToCountry(placeCountryFeature)
        zoom.zoomToBounds(findPlaceGeoBounds(place, populations))
    })
    useEffect(() => {
        if (previousPlaceKeyRef.current === placeKey) return
        previousPlaceKeyRef.current = placeKey
        zoomToPlace()
    }, [placeKey])

    const pointerRef = useRef<Point | null>(null)
    const tooltipRef = useRef<HoveredDotTooltipHandle>(null)
    const clearHover = useCallback((): void => {
        pointerRef.current = null
        onDotHover(null)
    }, [onDotHover])
    const { ref: containerRef, isPinned } = usePinnedTooltip<HTMLDivElement>(
        hoveredPopulationIndex !== null,
        clearHover
    )
    const setZoomContainer = zoom.containerProps.ref
    const setContainer = useCallback(
        (element: HTMLDivElement | null): void => {
            setZoomContainer(element)
            containerRef.current = element
        },
        [setZoomContainer, containerRef]
    )

    const findPopulationIndexAt = useCallback(
        (pointer: Point): number | null =>
            findDotAtPointer(
                dotQuadtree,
                drawnDots,
                pointer,
                zoomTransform,
                highlightedDotScale
            )?.populationIndex ?? null,
        [dotQuadtree, drawnDots, zoomTransform, highlightedDotScale]
    )
    useEffect(() => {
        const pointer = pointerRef.current
        if (isPinned || !pointer) return
        onDotHover(findPopulationIndexAt(pointer))
    }, [isPinned, findPopulationIndexAt, onDotHover])

    function onPointerMove(event: React.PointerEvent<HTMLDivElement>): void {
        if (isPinned || event.pointerType === "touch") return
        if (isInZoomControls(event)) return clearHover()
        const pointer = getContainerPosition(event)
        pointerRef.current = pointer
        tooltipRef.current?.followPointer(pointer)
        onDotHover(findPopulationIndexAt(pointer))
    }

    function onPointerLeave(): void {
        if (isPinned) return
        clearHover()
    }

    function onClick(event: React.MouseEvent<HTMLDivElement>): void {
        if (isInZoomControls(event)) return
        const pointer = getContainerPosition(event)
        const populationIndex = findPopulationIndexAt(pointer)
        if (populationIndex !== null)
            tooltipRef.current?.hideUntilPointerMoves(pointer)
        if (isPinned) onDotHover(populationIndex)
        onDotClick(populationIndex)
    }

    return (
        <div
            {...zoom.containerProps}
            ref={setContainer}
            className={classNames(
                "world-map-zoom living-planet-index-map",
                hoveredPopulationIndex !== null &&
                    "living-planet-index-map--dot-hovered"
            )}
            style={{ ...zoom.containerProps.style, width, height }}
            onPointerMove={onPointerMove}
            onPointerLeave={onPointerLeave}
            onClick={onClick}
        >
            <WorldMap
                layout={zoom.layout}
                outlinedCountry={placeCountryFeature}
            />
            <DotLayer
                width={width}
                height={height}
                drawnDots={drawnDots}
                stackOutlines={stackOutlines}
                highlightedDotScale={highlightedDotScale}
                areHighlightedDotsOpaque={areHighlightedDotsOpaque}
                hoveredDot={hoveredDot}
                ringedDot={ringedDot}
                zoomTransform={zoomTransform}
            />
            {shouldShowOffscreenMarkers && (
                <OffscreenMarkers
                    dots={markedDotPoints}
                    width={width}
                    height={height}
                    containerRef={containerRef}
                />
            )}
            <WorldMapZoomButtons zoom={zoom} />
            {(!isInitialState || !zoom.isAtMinZoom) && (
                <WorldMapResetButton onClick={onReset} />
            )}
            <HoveredDotTooltip
                ref={tooltipRef}
                populationIndex={hoveredPopulationIndex}
                populations={populations}
                species={species}
                isPinned={isPinned}
                containerBounds={{ width, height }}
            />
        </div>
    )
}

function findDotOfPopulation<Dot extends PlacedDot>(
    dots: readonly Dot[],
    populationIndex: number | null
): Dot | null {
    if (populationIndex === null) return null
    return dots.find((dot) => dot.populationIndex === populationIndex) ?? null
}

function isInZoomControls(event: React.SyntheticEvent): boolean {
    return (event.target as Element).closest(ZOOM_CONTROLS_SELECTOR) !== null
}

function getContainerPosition(event: React.MouseEvent<HTMLDivElement>): Point {
    const { x, y } = getRelativeMouse(event.currentTarget, event.nativeEvent)
    return { x, y }
}
