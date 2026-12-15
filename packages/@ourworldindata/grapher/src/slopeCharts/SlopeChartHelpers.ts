import * as _ from "lodash-es"
import {
    AxisConfigInterface,
    PointVector,
    ScaleType,
    SeriesName,
} from "@ourworldindata/utils"
import { Time } from "@ourworldindata/types"
import { VerticalAxis } from "../axis/Axis"
import {
    PlacedSlopeChartSeries,
    RenderSlopeChartSeries,
    SlopeChartSeries,
} from "./SlopeChartConstants"
import {
    byHoverThenFocusState,
    getHoverStateForSeries,
} from "../chart/ChartUtils"
import { resolveEmphasis } from "../interaction/Emphasis"

export function getYAxisConfigDefaults(
    config?: AxisConfigInterface
): AxisConfigInterface {
    return {
        nice: config?.scaleType !== ScaleType.log,
        // Default to 0 if not set
        min: 0,
    }
}

export function getXAxisConfigSettings(
    config: AxisConfigInterface | undefined,
    { startTime, endTime }: { startTime: Time; endTime: Time }
): AxisConfigInterface {
    return {
        ticks: [
            { value: startTime, priority: 1, solid: true },
            { value: endTime, priority: 1, solid: true },
        ],
        // hideAxis is reinterpreted as hideTickLabels for slope chart x-axes
        // since the vertical lines should always be visible
        hideTickLabels: config?.hideTickLabels || config?.hideAxis,
        hideAxis: false,
    }
}

export function toPlacedSlopeChartSeries(
    series: SlopeChartSeries[],
    {
        yAxis,
        startX,
        endX,
    }: { yAxis: VerticalAxis; startX: number; endX: number }
): PlacedSlopeChartSeries[] {
    const placeY = yAxis.placer
    return series.map((series) => {
        const startY = placeY(series.start.value)
        const endY = placeY(series.end.value)

        const startPoint = new PointVector(startX, startY)
        const endPoint = new PointVector(endX, endY)

        return { ...series, startPoint, endPoint }
    })
}

export function toRenderSlopeChartSeries(
    placedSeries: PlacedSlopeChartSeries[],
    {
        isFocusModeActive = false,
        isHoverModeActive = false,
        hoveredSeriesNames = [],
    }: {
        isFocusModeActive?: boolean
        isHoverModeActive?: boolean
        hoveredSeriesNames?: SeriesName[]
    }
): RenderSlopeChartSeries[] {
    const series: RenderSlopeChartSeries[] = placedSeries.map((series) => {
        const hover = getHoverStateForSeries(series, {
            isHoverModeActive,
            hoveredSeriesNames,
        })
        const emphasis = resolveEmphasis({ hover, focus: series.focus })
        return { ...series, hover, emphasis }
    })

    // Sort by interaction state so that foreground series
    // are drawn on top of background series
    if (isHoverModeActive || isFocusModeActive) {
        return _.sortBy(series, byHoverThenFocusState)
    }

    return series
}
