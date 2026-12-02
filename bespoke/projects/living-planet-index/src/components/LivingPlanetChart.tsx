import {
    useCallback,
    useEffect,
    useEffectEvent,
    useMemo,
    useReducer,
    useRef,
    useState,
} from "react"
import { useParentSize } from "@visx/responsive"

import {
    fitWorldMap,
    worldMapViewToZoomTransform,
    zoomTransformToWorldMapView,
    type WorldMapView,
    type WorldMapZoomTransform,
} from "../../../../components/WorldMap/WorldMapHelpers.js"
import { useWorldMapZoom } from "../../../../components/WorldMap/useWorldMapZoom.js"

import type { LivingPlanetData } from "../core/data.js"
import {
    computeChartLayout,
    type ChartLayout,
} from "../core/chartLayoutHelpers.js"
import {
    MAX_MAP_ZOOM,
    SIDE_BY_SIDE_GLOBE_INSETS,
    STACKED_GLOBE_INSETS,
} from "../core/constants.js"
import { useLivingPlanetUrlState } from "../core/useLivingPlanetUrlState.js"
import type {
    DescriptionsByScientificName,
    ValuesByYearOffset,
} from "../core/livingPlanetDataHelpers.js"
import {
    selectShownPopulationMask,
    selectAvailableGroups,
} from "../core/filterHelpers.js"
import {
    createInitialLivingPlanetChartState,
    createLivingPlanetChartReducer,
    type LivingPlanetChartAction,
} from "../core/livingPlanetChartReducer.js"
import { isInitialState } from "../core/livingPlanetReducer.js"
import {
    aggregateSpecies,
    sortSpeciesRows,
    type SortColumn,
} from "../core/speciesTableHelpers.js"
import { groupSortedPopulationIndexesBySpecies } from "../core/populationRowsHelpers.js"
import { getSpeciesName } from "../core/populationHelpers.js"
import { shouldShowOffscreenMarkers } from "./offscreenMarkerHelpers.js"
import { buildSuggestionIndex } from "../core/suggestionHelpers.js"
import {
    areHoveredRowsEqual,
    type HoveredRow,
} from "../core/hoveredRowHelpers.js"
import {
    getHighlightedDotScale,
    selectHighlightedPopulationMask,
    selectRingedPopulationIndex,
} from "./dotLayerHelpers.js"
import { LivingPlanetMap } from "./LivingPlanetMap.js"
import { SearchPanel } from "./SearchPanel.js"
import { SpeciesTable } from "./SpeciesTable.js"

export function LivingPlanetChart({
    data,
    descriptions,
    values,
    citations,
    hasLoadError,
    isStacked,
}: {
    data: LivingPlanetData
    descriptions: DescriptionsByScientificName | undefined
    values: ValuesByYearOffset[] | undefined
    citations: string[] | undefined
    hasLoadError: boolean
    isStacked: boolean
}): React.ReactElement {
    const { parentRef, width, height } = useParentSize({ debounceTime: 0 })
    const layout = computeChartLayout({
        areaWidth: width,
        areaHeight: height,
        isStacked,
    })
    return (
        <div ref={parentRef} className="living-planet-index-chart">
            {width > 0 && height > 0 && (
                <LivingPlanetChartContent
                    data={data}
                    descriptions={descriptions}
                    values={values}
                    citations={citations}
                    hasLoadError={hasLoadError}
                    isStacked={isStacked}
                    layout={layout}
                />
            )}
        </div>
    )
}

function LivingPlanetChartContent({
    data,
    descriptions,
    values,
    citations,
    hasLoadError,
    isStacked,
    layout,
}: {
    data: LivingPlanetData
    descriptions: DescriptionsByScientificName | undefined
    values: ValuesByYearOffset[] | undefined
    citations: string[] | undefined
    hasLoadError: boolean
    isStacked: boolean
    layout: ChartLayout
}): React.ReactElement {
    const { populations, species } = data.metadata
    const { initialUrlState, writeUrlState } = useLivingPlanetUrlState(
        data.metadata
    )
    const reducer = useMemo(
        () => createLivingPlanetChartReducer(data.metadata),
        [data.metadata]
    )
    const globeInsets = isStacked
        ? STACKED_GLOBE_INSETS
        : SIDE_BY_SIDE_GLOBE_INSETS
    const fittedLayout = useMemo(
        () => fitWorldMap(layout.mapWidth, layout.mapHeight, globeInsets),
        [layout.mapWidth, layout.mapHeight, globeInsets]
    )
    const [initial] = useState(() =>
        createInitialLivingPlanetChartState(
            initialUrlState,
            data.metadata,
            fittedLayout
        )
    )
    const [state, dispatch] = useReducer(reducer, initial.state)
    const [zoomTransform, setZoomTransform] = useState<WorldMapZoomTransform>(
        initial.zoomTransform
    )
    const zoomTransformRef = useRef(initial.zoomTransform)
    const flightTargetRef = useRef<WorldMapZoomTransform | null>(null)
    const lastFlownRequestIdRef = useRef(0)
    const { filters, sort, searchInput, openSpecies } = state
    const isShownByPopulationIndex = useMemo(
        () => selectShownPopulationMask(populations, species, filters),
        [populations, species, filters]
    )
    const shownPopulations = useMemo(
        () => populations.filter((_, index) => isShownByPopulationIndex[index]),
        [populations, isShownByPopulationIndex]
    )
    const [hoveredRow, setHoveredRow] = useState<HoveredRow | null>(null)
    const [hoveredPopulationIndex, setHoveredPopulationIndex] = useState<
        number | null
    >(null)
    const highlightedSpeciesIndex =
        hoveredRow?.speciesIndex ?? openSpecies?.speciesIndex ?? null
    const isHighlightedByPopulationIndex = useMemo(
        () =>
            selectHighlightedPopulationMask({
                populations,
                isShownByPopulationIndex,
                highlightedSpeciesIndex,
            }),
        [populations, isShownByPopulationIndex, highlightedSpeciesIndex]
    )
    const highlightedDotScale = getHighlightedDotScale(
        filters.text !== "" ||
            filters.place !== null ||
            highlightedSpeciesIndex !== null
    )
    const ringedPopulationIndex = selectRingedPopulationIndex(
        hoveredRow,
        openSpecies
    )
    const aggregatedRows = useMemo(
        () => aggregateSpecies(shownPopulations),
        [shownPopulations]
    )
    const sortedRows = useMemo(
        () => sortSpeciesRows(aggregatedRows, sort, species),
        [aggregatedRows, sort, species]
    )

    const sortedPopulationIndexesBySpecies = useMemo(
        () =>
            groupSortedPopulationIndexesBySpecies(populations, species.length),
        [populations, species]
    )

    const availableGroups = useMemo(
        () => selectAvailableGroups(populations, species, filters),
        [populations, species, filters]
    )

    const suggestionIndex = useMemo(
        () => buildSuggestionIndex(data.metadata),
        [data.metadata]
    )

    const dispatchAction = useCallback(
        (action: LivingPlanetChartAction): void => {
            dispatch({
                action,
                camera: {
                    fittedLayout,
                    restingZoomTransform:
                        flightTargetRef.current ?? zoomTransformRef.current,
                },
            })
        },
        [fittedLayout]
    )

    function changeZoomTransform(next: WorldMapZoomTransform): void {
        zoomTransformRef.current = next
        setZoomTransform(next)
    }

    const zoom = useWorldMapZoom(fittedLayout, {
        maxScale: MAX_MAP_ZOOM,
        zoomTransform,
        onZoomTransformChange: changeZoomTransform,
        onReaderMove: () => dispatchAction({ type: "moveMap" }),
    })
    const { mapFlightRequest } = state
    const flyToRequest = useEffectEvent((view: WorldMapView): void => {
        const target = worldMapViewToZoomTransform(
            fittedLayout,
            view,
            MAX_MAP_ZOOM
        )
        flightTargetRef.current = target
        void zoom.flyTo(target).then(() => {
            if (flightTargetRef.current === target)
                flightTargetRef.current = null
        })
    })
    useEffect(() => {
        if (!mapFlightRequest) return
        if (mapFlightRequest.id <= lastFlownRequestIdRef.current) return
        lastFlownRequestIdRef.current = mapFlightRequest.id
        flyToRequest(mapFlightRequest.view)
    }, [mapFlightRequest])
    const isMapMoving = zoom.isInteracting
    useEffect(() => {
        if (isMapMoving) return
        writeUrlState({
            view: zoomTransformToWorldMapView(fittedLayout, zoomTransform),
            filters,
            sort,
            openSpecies,
        })
    }, [
        writeUrlState,
        isMapMoving,
        fittedLayout,
        zoomTransform,
        filters,
        sort,
        openSpecies,
    ])
    const tableScrollBoxRef = useRef<HTMLDivElement | null>(null)

    function onEscape(event: React.KeyboardEvent): void {
        if (event.key === "Escape") dispatchAction({ type: "closeInnermost" })
    }

    const resetZoom = zoom.reset
    const reset = useCallback((): void => {
        dispatchAction({ type: "reset" })
        resetZoom()
        tableScrollBoxRef.current?.scrollTo({ top: 0 })
    }, [dispatchAction, resetZoom])

    const onRowHover = useCallback((next: HoveredRow | null): void => {
        setHoveredRow((current) =>
            areHoveredRowsEqual(current, next) ? current : next
        )
    }, [])
    const speciesTableHandlers = useMemo(
        () => ({
            onSortColumnSelect: (column: SortColumn): void =>
                dispatchAction({ type: "selectSortColumn", column }),
            onSpeciesOpen: (speciesIndex: number): void =>
                dispatchAction({ type: "openSpecies", speciesIndex }),
            onSpeciesClose: (): void =>
                dispatchAction({ type: "closeSpecies" }),
            onShowMorePopulations: (
                speciesIndex: number,
                shownCount: number,
                rowCount: number
            ): void =>
                dispatchAction({
                    type: "showMorePopulations",
                    speciesIndex,
                    shownCount,
                    rowCount,
                }),
            onPopulationOpen: (populationIndex: number): void =>
                dispatchAction({ type: "openPopulation", populationIndex }),
            onPopulationClose: (): void =>
                dispatchAction({ type: "closePopulation" }),
        }),
        [dispatchAction]
    )

    return (
        <>
            <div
                className="living-planet-index-chart__map"
                style={{
                    width: layout.mapWidth,
                    height: layout.mapHeight,
                }}
                onKeyDown={onEscape}
            >
                <LivingPlanetMap
                    width={layout.mapWidth}
                    height={layout.mapHeight}
                    fittedLayout={fittedLayout}
                    zoom={zoom}
                    zoomTransform={zoomTransform}
                    populations={populations}
                    species={species}
                    place={filters.place}
                    isHighlightedByPopulationIndex={
                        isHighlightedByPopulationIndex
                    }
                    highlightedDotScale={highlightedDotScale}
                    areHighlightedDotsOpaque={openSpecies !== null}
                    hoveredPopulationIndex={hoveredPopulationIndex}
                    ringedPopulationIndex={ringedPopulationIndex}
                    isInitialState={isInitialState(state)}
                    shouldShowOffscreenMarkers={shouldShowOffscreenMarkers({
                        zoomScale: zoomTransform.scale,
                        hoveredRow,
                        openSpecies,
                        hasPlaceFilter: filters.place !== null,
                        isMapMoving,
                    })}
                    onDotHover={setHoveredPopulationIndex}
                    onDotClick={(populationIndex) =>
                        dispatchAction({ type: "clickDot", populationIndex })
                    }
                    onReset={reset}
                />
                <SearchPanel
                    filters={filters}
                    openSpeciesName={
                        openSpecies
                            ? getSpeciesName(species[openSpecies.speciesIndex])
                            : null
                    }
                    input={searchInput}
                    availableGroups={availableGroups}
                    suggestionIndex={suggestionIndex}
                    dispatch={dispatchAction}
                />
            </div>
            <div
                className="living-planet-index-chart__table"
                style={{ height: layout.tableHeight }}
                onKeyDown={onEscape}
            >
                <SpeciesTable
                    rows={sortedRows}
                    species={species}
                    sort={sort}
                    filters={filters}
                    openSpecies={openSpecies}
                    descriptions={descriptions}
                    values={values}
                    citations={citations}
                    hasLoadError={hasLoadError}
                    populations={populations}
                    isShownByPopulationIndex={isShownByPopulationIndex}
                    sortedPopulationIndexesBySpecies={
                        sortedPopulationIndexesBySpecies
                    }
                    populationPaging={state.populationPaging}
                    openSpeciesScrollRequestCount={
                        state.openSpeciesScrollRequestCount
                    }
                    mapHoveredPopulationIndex={hoveredPopulationIndex}
                    onRowHover={onRowHover}
                    {...speciesTableHandlers}
                    scrollBoxRef={tableScrollBoxRef}
                    onReset={reset}
                />
            </div>
        </>
    )
}
