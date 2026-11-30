import {
    GRAPHER_CHART_TYPES,
    GrapherChartType,
    ScaleType,
} from "@ourworldindata/types"

export function isRelativeModeBlockedByScale(
    chartType: GrapherChartType | undefined,
    yScaleType: ScaleType | undefined
): boolean {
    const isLineOrSlopeChart =
        chartType === GRAPHER_CHART_TYPES.LineChart ||
        chartType === GRAPHER_CHART_TYPES.SlopeChart
    return isLineOrSlopeChart && yScaleType === ScaleType.log
}
