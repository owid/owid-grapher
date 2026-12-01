import { useMemo, useState } from "react"
import { useParentSize } from "@visx/responsive"

import type { LivingPlanetData } from "../core/data.js"
import { computeChartLayout } from "../core/chartLayoutHelpers.js"
import { useLivingPlanetUrlState } from "../core/useLivingPlanetUrlState.js"
import {
    aggregateSpecies,
    DEFAULT_TABLE_SORT,
    sortSpeciesRows,
} from "../core/speciesTableHelpers.js"
import { LivingPlanetMap } from "./LivingPlanetMap.js"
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
    const [sort, setSort] = useState(DEFAULT_TABLE_SORT)
    const aggregatedRows = useMemo(
        () => aggregateSpecies(data.metadata.populations),
        [data.metadata.populations]
    )
    const sortedRows = useMemo(
        () => sortSpeciesRows(aggregatedRows, sort, data.metadata.species),
        [aggregatedRows, sort, data.metadata.species]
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
                            populations={data.metadata.populations}
                            species={data.metadata.species}
                            initialView={initialUrlState.view}
                            onViewChange={(view) => writeUrlState({ view })}
                        />
                    </div>
                    <div
                        className="living-planet-index-chart__table"
                        style={{ height: layout.tableHeight }}
                    >
                        <SpeciesTable
                            rows={sortedRows}
                            species={data.metadata.species}
                            sort={sort}
                            onSortChange={setSort}
                        />
                    </div>
                </>
            )}
        </div>
    )
}
