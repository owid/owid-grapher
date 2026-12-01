import { useMemo, useReducer } from "react"
import { useParentSize } from "@visx/responsive"

import type { LivingPlanetData } from "../core/data.js"
import { computeChartLayout } from "../core/chartLayoutHelpers.js"
import {
    SIDE_BY_SIDE_GLOBE_INSETS,
    STACKED_GLOBE_INSETS,
} from "../core/constants.js"
import { useLivingPlanetUrlState } from "../core/useLivingPlanetUrlState.js"
import {
    selectShownPopulationMask,
    selectAvailableGroups,
} from "../core/filterHelpers.js"
import {
    INITIAL_LIVING_PLANET_STATE,
    livingPlanetReducer,
} from "../core/livingPlanetReducer.js"
import {
    aggregateSpecies,
    sortSpeciesRows,
} from "../core/speciesTableHelpers.js"
import { buildSuggestionIndex } from "../core/suggestionHelpers.js"
import { getShownDotScale } from "./dotLayerHelpers.js"
import { LivingPlanetMap } from "./LivingPlanetMap.js"
import { SearchPanel } from "./SearchPanel.js"
import { SpeciesTable } from "./SpeciesTable.js"

export function LivingPlanetChart({
    data,
    isStacked,
}: {
    data: LivingPlanetData
    isStacked: boolean
}): React.ReactElement {
    const { parentRef, width, height } = useParentSize()
    const layout = computeChartLayout({
        areaWidth: width,
        areaHeight: height,
        isStacked,
    })
    const [{ filters, sort }, dispatch] = useReducer(
        livingPlanetReducer,
        INITIAL_LIVING_PLANET_STATE
    )
    const { populations, species } = data.metadata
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

    const availableGroups = useMemo(
        () => selectAvailableGroups(populations, species, filters),
        [populations, species, filters]
    )

    const suggestionIndex = useMemo(
        () => buildSuggestionIndex(data.metadata),
        [data.metadata]
    )

    const { initialUrlState, writeUrlState } = useLivingPlanetUrlState()

    return (
        <div ref={parentRef} className="living-planet-index-chart">
            {width > 0 && height > 0 && (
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
                            globeInsets={
                                isStacked
                                    ? STACKED_GLOBE_INSETS
                                    : SIDE_BY_SIDE_GLOBE_INSETS
                            }
                            populations={populations}
                            species={species}
                            place={filters.place}
                            isShownByPopulationIndex={isShownByPopulationIndex}
                            shownDotScale={shownDotScale}
                            initialView={initialUrlState.view}
                            onViewChange={(view) => writeUrlState({ view })}
                        />
                        <SearchPanel
                            filters={filters}
                            availableGroups={availableGroups}
                            suggestionIndex={suggestionIndex}
                            dispatch={dispatch}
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
                            onSortColumnSelect={(column) =>
                                dispatch({ type: "selectSortColumn", column })
                            }
                            onReset={() => dispatch({ type: "reset" })}
                        />
                    </div>
                </>
            )}
        </div>
    )
}
