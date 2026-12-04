import { Bounds } from "@ourworldindata/utils"
import {
    GRAY_30,
    GRAY_60,
    GRAY_70,
} from "@ourworldindata/grapher/src/color/ColorConstants.js"

import { FONT_SIZE } from "../core/constants.js"

/**
 * A solid baseline only where the y axis starts at 0, otherwise a gridline,
 * and the year labels below it
 */
export function ChartXAxis({
    years,
    plot,
    xScale,
    hasZeroLine,
    labelGap,
}: {
    years: number[]
    plot: Bounds
    xScale: (year: number) => number
    hasZeroLine: boolean
    /** Distance from the plot's bottom edge to the year labels */
    labelGap: number
}) {
    return (
        <>
            <line
                x1={plot.left}
                x2={plot.right}
                y1={plot.bottom}
                y2={plot.bottom}
                {...(hasZeroLine
                    ? { stroke: GRAY_60 }
                    : { stroke: GRAY_30, strokeDasharray: "3,3" })}
            />
            {years.map((year) => (
                <g key={`x-${year}`}>
                    {/* Tick marks only hang from a solid baseline */}
                    {hasZeroLine && (
                        <line
                            x1={xScale(year)}
                            x2={xScale(year)}
                            y1={plot.bottom}
                            y2={plot.bottom + 4}
                            stroke={GRAY_60}
                        />
                    )}
                    <text
                        x={xScale(year)}
                        y={plot.bottom + labelGap}
                        textAnchor="middle"
                        dominantBaseline="hanging"
                        fontSize={FONT_SIZE}
                        fill={GRAY_70}
                    >
                        {year}
                    </text>
                </g>
            ))}
        </>
    )
}
