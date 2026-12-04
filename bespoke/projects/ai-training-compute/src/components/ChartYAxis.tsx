import { Bounds } from "@ourworldindata/utils"
import {
    GRAY_60,
    GRAY_70,
    GRAY_80,
} from "@ourworldindata/grapher/src/color/ColorConstants.js"

import { FONT_SIZE, GRIDLINE_STYLE } from "../core/constants.js"
import {
    AXIS_TITLE,
    AXIS_TITLE_FONT_SIZE,
    LOG_SCALE_SUFFIX,
    PlacedYTick,
} from "../core/plotLayout.js"
import { ThousandfoldArrow } from "../core/thousandfoldArrows.js"
import { ThousandfoldArrows } from "./ThousandfoldArrows.js"

/** Gridlines, the axis title above the plot, tick labels and 1,000× arrows */
export function ChartYAxis({
    ticks,
    gridValues,
    plot,
    yScale,
    isLog,
    arrows,
}: {
    ticks: PlacedYTick[]
    gridValues: number[]
    plot: Bounds
    yScale: (value: number) => number
    isLog: boolean
    arrows: ThousandfoldArrow[]
}) {
    return (
        <>
            {/* Gridlines */}
            {gridValues.map((value) => (
                <line
                    key={`grid-${value}`}
                    x1={plot.left}
                    x2={plot.right}
                    y1={yScale(value)}
                    y2={yScale(value)}
                    {...GRIDLINE_STYLE}
                />
            ))}

            {/* Y axis: the title on a line of its own above the plot */}
            <text
                x={0}
                y={FONT_SIZE}
                fontSize={AXIS_TITLE_FONT_SIZE}
                fill={GRAY_80}
            >
                <tspan fontWeight={700}>{AXIS_TITLE}</tspan>
                {isLog && <tspan fill={GRAY_70}>{LOG_SCALE_SUFFIX}</tspan>}
            </text>
            {ticks.map(({ value, text, scientific, labelSpan }) => (
                <text
                    key={`y-${value}`}
                    x={labelSpan.right}
                    y={yScale(value)}
                    textAnchor="end"
                    dominantBaseline="middle"
                    fontSize={FONT_SIZE}
                    fill={GRAY_70}
                >
                    {text}
                    {scientific && (
                        <tspan fill={GRAY_60}> ({scientific})</tspan>
                    )}
                </text>
            ))}
            {arrows.length > 0 && <ThousandfoldArrows arrows={arrows} />}
        </>
    )
}
