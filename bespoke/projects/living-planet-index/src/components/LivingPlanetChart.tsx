import { useParentSize } from "@visx/responsive"

import type { LivingPlanetData } from "../core/data.js"
import { computeChartLayout } from "../core/chartLayoutHelpers.js"
import { useLivingPlanetUrlState } from "../core/useLivingPlanetUrlState.js"
import { LivingPlanetMap } from "./LivingPlanetMap.js"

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
    const populationCount = data.metadata.populations.length
    const speciesCount = data.metadata.species.length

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
                        {populationCount.toLocaleString("en-US")} populations of{" "}
                        {speciesCount.toLocaleString("en-US")} species
                    </div>
                </>
            )}
        </div>
    )
}
