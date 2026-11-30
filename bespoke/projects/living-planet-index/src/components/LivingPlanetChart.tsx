import { useParentSize } from "@visx/responsive"

import type { LivingPlanetData } from "../core/data.js"
import { computeChartLayout } from "../core/chartLayoutHelpers.js"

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
                    />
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
