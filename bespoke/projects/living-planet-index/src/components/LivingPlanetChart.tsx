import { useEffect, useMemo, useReducer, useRef, useState } from "react"
import { useParentSize } from "@visx/responsive"

import {
    IDENTITY_ZOOM_TRANSFORM,
    fitWorldMap,
    worldMapViewToZoomTransform,
    zoomTransformToWorldMapView,
    type WorldMapLayout,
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
import type { UrlState } from "../core/urlStateHelpers.js"
import { zoomTransformForPlace } from "../core/placeZoomHelpers.js"
import type {
    DescriptionsByScientificName,
    ValuesByYearOffset,
    Population,
} from "../core/livingPlanetDataHelpers.js"
import {
    selectShownPopulationMask,
    selectAvailableGroups,
} from "../core/filterHelpers.js"
import {
    createInitialLivingPlanetState,
    createLivingPlanetReducer,
    isInitialState,
} from "../core/livingPlanetReducer.js"
import {
    aggregateSpecies,
    sortSpeciesRows,
} from "../core/speciesTableHelpers.js"
import { groupSortedPopulationIndexesBySpecies } from "../core/populationRowsHelpers.js"
import { buildSuggestionIndex } from "../core/suggestionHelpers.js"
import { getShownDotScale } from "./dotLayerHelpers.js"
import { LivingPlanetMap } from "./LivingPlanetMap.js"
import { SearchPanel } from "./SearchPanel.js"
import { SpeciesTable } from "./SpeciesTable.js"

export function LivingPlanetChart({
    data,
    descriptions,
    values,
    citations,
    isStacked,
}: {
    data: LivingPlanetData
    descriptions: DescriptionsByScientificName | undefined
    values: ValuesByYearOffset[] | undefined
    citations: string[] | undefined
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
    isStacked,
    layout,
}: {
    data: LivingPlanetData
    descriptions: DescriptionsByScientificName | undefined
    values: ValuesByYearOffset[] | undefined
    citations: string[] | undefined
    isStacked: boolean
    layout: ChartLayout
}): React.ReactElement {
    const { populations, species } = data.metadata
    const { initialUrlState, writeUrlState } = useLivingPlanetUrlState(
        data.metadata
    )
    const reducer = useMemo(
        () => createLivingPlanetReducer(data.metadata),
        [data.metadata]
    )
    const [state, dispatch] = useReducer(reducer, undefined, () =>
        createInitialLivingPlanetState(initialUrlState, data.metadata)
    )
    const { filters, sort, searchInput, openSpecies } = state
    const isShownByPopulationIndex = useMemo(
        () => selectShownPopulationMask(populations, species, filters),
        [populations, species, filters]
    )
    const shownPopulations = useMemo(
        () => populations.filter((_, index) => isShownByPopulationIndex[index]),
        [populations, isShownByPopulationIndex]
    )
    const shownDotScale = getShownDotScale(filters, shownPopulations.length)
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

    const globeInsets = isStacked
        ? STACKED_GLOBE_INSETS
        : SIDE_BY_SIDE_GLOBE_INSETS
    const fittedLayout = useMemo(
        () => fitWorldMap(layout.mapWidth, layout.mapHeight, globeInsets),
        [layout.mapWidth, layout.mapHeight, globeInsets]
    )
    const [zoomTransform, setZoomTransform] = useState<WorldMapZoomTransform>(
        () =>
            findInitialZoomTransform(fittedLayout, initialUrlState, populations)
    )
    const zoom = useWorldMapZoom(fittedLayout, {
        maxScale: MAX_MAP_ZOOM,
        zoomTransform,
        onZoomTransformChange: setZoomTransform,
    })
    useEffect(() => {
        writeUrlState({
            view: zoomTransformToWorldMapView(fittedLayout, zoomTransform),
            filters,
            sort,
            openSpecies,
        })
    }, [writeUrlState, fittedLayout, zoomTransform, filters, sort, openSpecies])
    const tableScrollBoxRef = useRef<HTMLDivElement | null>(null)

    function reset(): void {
        dispatch({ type: "reset" })
        zoom.reset()
        tableScrollBoxRef.current?.scrollTo({ top: 0 })
    }

    return (
        <>
            <div
                className="living-planet-index-chart__map"
                style={{
                    width: layout.mapWidth,
                    height: layout.mapHeight,
                }}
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
                    isShownByPopulationIndex={isShownByPopulationIndex}
                    shownDotScale={shownDotScale}
                    isInitialState={isInitialState(state)}
                    onReset={reset}
                />
                <SearchPanel
                    filters={filters}
                    input={searchInput}
                    availableGroups={availableGroups}
                    suggestionIndex={suggestionIndex}
                    dispatch={dispatch}
                    onReset={reset}
                />
            </div>
            <div
                className="living-planet-index-chart__table"
                style={{ height: layout.tableHeight }}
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
                    populations={populations}
                    isShownByPopulationIndex={isShownByPopulationIndex}
                    sortedPopulationIndexesBySpecies={
                        sortedPopulationIndexesBySpecies
                    }
                    populationPaging={state.populationPaging}
                    onSortColumnSelect={(column) =>
                        dispatch({ type: "selectSortColumn", column })
                    }
                    onSpeciesOpen={(speciesIndex) =>
                        dispatch({ type: "openSpecies", speciesIndex })
                    }
                    onSpeciesClose={() => dispatch({ type: "closeSpecies" })}
                    onShowMorePopulations={(
                        speciesIndex,
                        shownCount,
                        rowCount
                    ) =>
                        dispatch({
                            type: "showMorePopulations",
                            speciesIndex,
                            shownCount,
                            rowCount,
                        })
                    }
                    onPopulationOpen={(populationIndex) =>
                        dispatch({ type: "openPopulation", populationIndex })
                    }
                    onPopulationClose={() =>
                        dispatch({ type: "closePopulation" })
                    }
                    scrollBoxRef={tableScrollBoxRef}
                    onReset={reset}
                />
            </div>
        </>
    )
}

function findInitialZoomTransform(
    fittedLayout: WorldMapLayout,
    urlState: UrlState,
    populations: readonly Population[]
): WorldMapZoomTransform {
    if (urlState.view)
        return worldMapViewToZoomTransform(
            fittedLayout,
            urlState.view,
            MAX_MAP_ZOOM
        )
    if (urlState.filters.place)
        return zoomTransformForPlace(
            fittedLayout,
            urlState.filters.place,
            populations,
            MAX_MAP_ZOOM
        )
    return IDENTITY_ZOOM_TRANSFORM
}
