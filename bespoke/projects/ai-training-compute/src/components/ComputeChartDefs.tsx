import { Bounds } from "@ourworldindata/utils"

import { POINT_RADIUS, RANGE_SOLID_OVERHANG } from "../core/constants.js"
import { RANGE_END_OPACITY, RangeGradient } from "../core/uncertainty.js"

/** The clip paths for ranges and dots, and the ranges' gradients */
export function ComputeChartDefs({
    plot,
    yTop,
    rangeGradients,
}: {
    plot: Bounds
    /** Where the y axis's top value sits, below any headroom */
    yTop: number
    rangeGradients: (RangeGradient & { id: string })[]
}) {
    return (
        <defs>
            <clipPath id="compute-chart-range-clip">
                <rect
                    x={plot.left - POINT_RADIUS - 2}
                    y={yTop - RANGE_SOLID_OVERHANG}
                    width={plot.width + 2 * POINT_RADIUS + 4}
                    height={
                        plot.bottom -
                        yTop +
                        RANGE_SOLID_OVERHANG +
                        POINT_RADIUS +
                        2
                    }
                />
            </clipPath>
            <clipPath id="compute-chart-plot-clip">
                <rect
                    x={plot.left - POINT_RADIUS - 2}
                    y={plot.top - POINT_RADIUS - 2}
                    width={plot.width + 2 * POINT_RADIUS + 4}
                    height={plot.height + 2 * POINT_RADIUS + 4}
                />
            </clipPath>
            {/* Uncertainty ranges fade from their estimate out to
                their ends */}
            {rangeGradients.map(({ id, color, peakPercent, peakOpacity }) => (
                <linearGradient key={id} id={id} x1={0} y1={0} x2={0} y2={1}>
                    <stop
                        offset="0%"
                        stopColor={color}
                        stopOpacity={RANGE_END_OPACITY}
                    />
                    <stop
                        offset={`${peakPercent}%`}
                        stopColor={color}
                        stopOpacity={peakOpacity}
                    />
                    <stop
                        offset="100%"
                        stopColor={color}
                        stopOpacity={RANGE_END_OPACITY}
                    />
                </linearGradient>
            ))}
        </defs>
    )
}
