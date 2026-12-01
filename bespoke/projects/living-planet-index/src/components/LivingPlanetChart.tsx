import { useMemo, useReducer } from "react"
import { useParentSize } from "@visx/responsive"

import type { LivingPlanetData } from "../core/data.js"
import { computeChartLayout } from "../core/chartLayoutHelpers.js"
import { useLivingPlanetUrlState } from "../core/useLivingPlanetUrlState.js"
import { selectShownPopulationMask } from "../core/filterHelpers.js"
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
import { DevFilterControls } from "./DevFilterControls.js"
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

    const suggestionIndex = useMemo(
        () => buildSuggestionIndex(data.metadata),
        [data.metadata]
    )

    const { initialUrlState, writeUrlState } = useLivingPlanetUrlState()

    return (
        <div ref={parentRef} className="living-planet-index-chart">
            {width > 0 && height > 0 && (
                <>
                    {import.meta.env.DEV && (
                        <DevFilterControls dispatch={dispatch} />
                    )}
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
                            populations={populations}
                            species={species}
                            isShownByPopulationIndex={isShownByPopulationIndex}
                            shownDotScale={shownDotScale}
                            initialView={initialUrlState.view}
                            onViewChange={(view) => writeUrlState({ view })}
                        />
                        <SearchPanel
                            filters={filters}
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
                            onSortColumnSelect={(column) =>
                                dispatch({ type: "selectSortColumn", column })
                            }
                        />
                    </div>
                </>
            )}
        </div>
    )
}
