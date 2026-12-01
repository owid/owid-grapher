import type { ValuesByYearOffset } from "../core/livingPlanetDataHelpers.js"
import { SPARKLINE_TREND_COLORS } from "../core/constants.js"
import type { TrendClass } from "../core/populationHelpers.js"
import {
    POPULATION_ROW_HEIGHT_PX,
    type DecadeSpan,
    type YearAxis,
} from "../core/populationRowsHelpers.js"
import {
    getSparklinePoints,
    SPARKLINE_HEIGHT_PX,
    SPARKLINE_WIDTH_PX,
    type SparklinePoint,
} from "../core/sparklineHelpers.js"

export function Sparkline({
    values,
    firstYear,
    axis,
    shadedDecadeSpans,
    trendClass,
}: {
    values: ValuesByYearOffset | undefined
    firstYear: number
    axis: YearAxis
    shadedDecadeSpans: readonly DecadeSpan[]
    trendClass: TrendClass
}): React.ReactElement {
    const points = values ? getSparklinePoints({ values, firstYear, axis }) : []
    const color = SPARKLINE_TREND_COLORS[trendClass]
    return (
        <svg
            className="sparkline"
            width={SPARKLINE_WIDTH_PX}
            height={SPARKLINE_HEIGHT_PX}
            aria-hidden
        >
            {shadedDecadeSpans.map((span) => (
                <rect
                    key={span.decade}
                    x={span.startXPx}
                    y={-(POPULATION_ROW_HEIGHT_PX - SPARKLINE_HEIGHT_PX) / 2}
                    width={span.endXPx - span.startXPx}
                    height={POPULATION_ROW_HEIGHT_PX}
                    fill="#000"
                    fillOpacity={0.04}
                />
            ))}
            {points.length > 0 && (
                <>
                    <path
                        d={getLinePath(points)}
                        stroke={color}
                        strokeWidth={1}
                        fill="none"
                    />
                    {points.map((point) => (
                        <circle
                            key={point.xPx}
                            cx={point.xPx}
                            cy={point.yPx}
                            r={1.5}
                            fill={color}
                        />
                    ))}
                </>
            )}
        </svg>
    )
}

function getLinePath(points: readonly SparklinePoint[]): string {
    return points
        .map(
            ({ xPx, yPx }, index) =>
                `${index === 0 ? "M" : "L"}${xPx.toFixed(1)} ${yPx.toFixed(1)}`
        )
        .join(" ")
}
