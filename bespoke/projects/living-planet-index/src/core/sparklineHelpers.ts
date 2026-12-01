import type { ValuesByYearOffset } from "./livingPlanetDataHelpers.js"
import { getYearXPx, type YearAxis } from "./populationRowsHelpers.js"

export const SPARKLINE_WIDTH_PX = 200
export const SPARKLINE_HEIGHT_PX = 32

const SPARKLINE_PADDING_PX = 3.5

export interface SparklinePoint {
    xPx: number
    yPx: number
}

export function getSparklinePoints({
    values,
    firstYear,
    axis,
}: {
    values: ValuesByYearOffset
    firstYear: number
    axis: YearAxis
}): SparklinePoint[] {
    const observations: { year: number; value: number }[] = []
    for (const [offset, value] of values.entries()) {
        if (value === null) continue
        observations.push({ year: firstYear + offset, value })
    }

    const observedValues = observations.map(({ value }) => value)
    const minValue = Math.min(...observedValues)
    const maxValue = Math.max(...observedValues)
    const getXPx = (year: number): number =>
        getYearXPx(axis, SPARKLINE_WIDTH_PX, year)

    if (minValue === maxValue)
        return observations.map(({ year }) => ({
            xPx: getXPx(year),
            yPx: SPARKLINE_HEIGHT_PX / 2,
        }))

    const topPx = SPARKLINE_PADDING_PX
    const bottomPx = SPARKLINE_HEIGHT_PX - SPARKLINE_PADDING_PX
    return observations.map(({ year, value }) => ({
        xPx: getXPx(year),
        yPx:
            bottomPx -
            ((value - minValue) / (maxValue - minValue)) * (bottomPx - topPx),
    }))
}
