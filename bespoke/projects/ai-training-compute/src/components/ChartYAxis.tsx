import { Bounds } from "@ourworldindata/utils"
import {
    GRAY_30,
    GRAY_60,
    GRAY_70,
    GRAY_80,
} from "@ourworldindata/grapher/src/color/ColorConstants.js"

import { FONT_SIZE } from "../core/constants.js"
import {
    AXIS_TITLE,
    AXIS_TITLE_FONT_SIZE,
    LOG_SCALE_SUFFIX,
} from "../core/plotLayout.js"
import { ThousandfoldArrowLayout } from "../core/thousandfoldArrows.js"
import { YAxis, YTick } from "../core/yAxis.js"
import { ThousandfoldArrows } from "./ThousandfoldArrows.js"

/** Gridlines, the axis title above the plot, tick labels and 1,000× arrows */
export function ChartYAxis({
    yAxis,
    ticks,
    plot,
    yScale,
    isLog,
    arrows,
}: {
    yAxis: YAxis
    ticks: YTick[]
    plot: Bounds
    yScale: (value: number) => number
    isLog: boolean
    arrows?: ThousandfoldArrowLayout
}) {
    return (
        <>
            {/* Gridlines */}
            {yAxis.gridValues(plot.height).map((value) => (
                <line
                    key={`grid-${value}`}
                    x1={plot.left}
                    x2={plot.right}
                    y1={yScale(value)}
                    y2={yScale(value)}
                    stroke={GRAY_30}
                    strokeDasharray="3,3"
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
            {ticks.map(({ value, text, scientific }) => (
                <text
                    key={`y-${value}`}
                    x={plot.left - 6}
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
            {arrows && <ThousandfoldArrows layout={arrows} />}
        </>
    )
}
