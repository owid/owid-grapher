import React from "react"
import { Time } from "@ourworldindata/types"
import { DualAxis } from "../axis/Axis"
import { LineChartState } from "./LineChartState"
import { RenderLineChartSeries } from "./LineChartConstants"
import { darkenColorForLine } from "../color/ColorUtils"
import { Emphasis } from "../interaction/Emphasis"
import { GRAPHER_OPACITY_MUTED } from "../core/GrapherConstants"
import { getSeriesKey } from "../chart/ChartUtils"
import { GRAPHER_BACKGROUND } from "../color/ColorConstants"
import { roundForSvg } from "@ourworldindata/utils"

interface LineChartActiveTimeMarkersProps {
    times: Time[]
    renderSeries: RenderLineChartSeries[]
    dualAxis: DualAxis
    chartState: LineChartState
    dotRadius: number
}

/** Vertical reference line and series-value circles drawn at each active time */
export function LineChartActiveTimeMarkers({
    times,
    renderSeries,
    dualAxis,
    chartState,
    dotRadius,
}: LineChartActiveTimeMarkersProps): React.ReactElement | null {
    const { horizontalAxis, verticalAxis } = dualAxis

    if (times.length === 0) return null

    const placeX = horizontalAxis.placer,
        placeY = verticalAxis.placer

    return (
        <>
            {times.map((time) => (
                <g
                    className="hoverIndicator"
                    key={time}
                    style={{ pointerEvents: "none" }}
                >
                    <line
                        x1={roundForSvg(placeX(time))}
                        y1={roundForSvg(verticalAxis.range[0])}
                        x2={roundForSvg(placeX(time))}
                        y2={roundForSvg(verticalAxis.range[1])}
                        stroke="rgba(180,180,180,.4)"
                    />
                    {renderSeries.map((series, index) => {
                        const point = series.points.find(
                            (point) => point.x === time
                        )
                        if (!point || series.hover.background) return null

                        const valueColor = chartState.hasColorScale
                            ? darkenColorForLine(
                                  chartState.getColorScaleColor(
                                      point.colorValue
                                  )
                              )
                            : series.color
                        const opacity =
                            series.emphasis === Emphasis.Muted
                                ? GRAPHER_OPACITY_MUTED
                                : 1

                        return (
                            <circle
                                key={getSeriesKey(series, index)}
                                cx={roundForSvg(placeX(point.x))}
                                cy={roundForSvg(placeY(point.y))}
                                r={roundForSvg(dotRadius)}
                                fill={valueColor}
                                fillOpacity={opacity}
                                stroke={GRAPHER_BACKGROUND}
                                strokeWidth={0.5}
                            />
                        )
                    })}
                </g>
            ))}
        </>
    )
}
