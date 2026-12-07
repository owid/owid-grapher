import { useMemo, useState } from "react"
import { Bounds } from "@ourworldindata/utils"
import {
    GRAPHER_LIGHT_TEXT,
    GRAY_30,
} from "@ourworldindata/grapher/src/color/ColorConstants.js"

import type {
    Population,
    ValuesByYearOffset,
} from "../core/livingPlanetDataHelpers.js"
import {
    DETAIL_CHART_HEIGHT_PX,
    DETAIL_FONT_SIZE_PX,
    DETAIL_HOVER_FONT_SIZE_PX,
    DETAIL_X_TICK_FONT_WEIGHT,
    getAnchoredLeftPx,
    getLabelAnchor,
    getObservations,
    layOutDetailChart,
    SOURCE_LABEL,
    type DetailSource,
    type DetailText,
    type DetailChartLayout,
} from "../core/populationDetailHelpers.js"

const HOVER_LINE_COLOR = "rgba(180, 180, 180, 0.4)"
const AXIS_LINE_COLOR = "#999"
const AXIS_TEXT_COLOR = "#444"
const DOT_RADIUS_PX = 3
const HOVER_DOT_RADIUS_PX = 4.5
const HOVER_TICK_LENGTH_PX = 5
const LABEL_OFFSET_ABOVE_PX = 11
const LABEL_OFFSET_BELOW_PX = 19
const LABEL_FLIP_DISTANCE_PX = 22
const LABEL_PADDING_X_PX = 4
const LABEL_PADDING_Y_PX = 1

export function PopulationDetail({
    population,
    values,
    text,
    chartWidthPx,
    color,
}: {
    population: Population
    values: ValuesByYearOffset | undefined
    text: DetailText
    chartWidthPx: number
    color: string
}): React.ReactElement {
    const { firstYear } = population
    const layout = useMemo(
        () =>
            values
                ? layOutDetailChart({
                      observations: getObservations(values, firstYear),
                      widthPx: chartWidthPx,
                  })
                : null,
        [values, firstYear, chartWidthPx]
    )
    return (
        <div className="population-detail">
            <p className="population-detail__units">
                {text.unitsLines.map((line, index) => (
                    <span key={index} className="population-detail__line">
                        {line}
                    </span>
                ))}
            </p>
            <DetailChart layout={layout} widthPx={chartWidthPx} color={color} />
            <Source source={text.source} />
        </div>
    )
}

function DetailChart({
    layout,
    widthPx,
    color,
}: {
    layout: DetailChartLayout | null
    widthPx: number
    color: string
}): React.ReactElement {
    const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)

    if (!layout)
        return (
            <svg
                className="population-detail__chart"
                width={widthPx}
                height={DETAIL_CHART_HEIGHT_PX}
                aria-hidden
            />
        )

    const hoveredPoint =
        hoveredIndex === null ? null : (layout.points[hoveredIndex] ?? null)

    const onPointerMove = (event: React.PointerEvent<SVGRectElement>): void => {
        const svg = event.currentTarget.ownerSVGElement
        if (!svg) return
        const pointerXPx = event.clientX - svg.getBoundingClientRect().left
        setHoveredIndex(getNearestPointIndex(layout, pointerXPx))
    }

    return (
        <svg
            className="population-detail__chart"
            width={widthPx}
            height={DETAIL_CHART_HEIGHT_PX}
            aria-hidden
        >
            {layout.yTicks.map(({ yPx, label }) => (
                <g key={label}>
                    <line
                        x1={layout.plotLeftPx}
                        x2={layout.plotRightPx}
                        y1={yPx}
                        y2={yPx}
                        stroke={GRAY_30}
                        strokeDasharray="4 4"
                    />
                    <text
                        x={layout.yLabelRightPx}
                        y={yPx}
                        dy="0.32em"
                        textAnchor="end"
                        fontSize={DETAIL_FONT_SIZE_PX}
                        fill={AXIS_TEXT_COLOR}
                    >
                        {label}
                    </text>
                </g>
            ))}
            <line
                x1={layout.plotLeftPx}
                x2={layout.plotRightPx}
                y1={layout.plotBottomPx}
                y2={layout.plotBottomPx}
                stroke={AXIS_LINE_COLOR}
            />
            {layout.xTicks.map(({ year, xPx, anchor }) => (
                <text
                    key={year}
                    x={xPx}
                    y={layout.xTickLabelBaselinePx}
                    textAnchor={anchor}
                    fontSize={DETAIL_FONT_SIZE_PX}
                    fontWeight={DETAIL_X_TICK_FONT_WEIGHT}
                    fill={AXIS_TEXT_COLOR}
                    opacity={hoveredPoint ? 0 : 1}
                >
                    {year}
                </text>
            ))}
            <path
                d={getLinePath(layout.points)}
                stroke={color}
                strokeWidth={2}
                strokeLinejoin="round"
                fill="none"
            />
            {layout.points.map(({ year, xPx, yPx }) => (
                <circle
                    key={year}
                    cx={xPx}
                    cy={yPx}
                    r={DOT_RADIUS_PX}
                    fill={color}
                />
            ))}
            <rect
                x={layout.plotLeftPx}
                y={layout.plotTopPx}
                width={layout.plotRightPx - layout.plotLeftPx}
                height={DETAIL_CHART_HEIGHT_PX - layout.plotTopPx}
                fill="transparent"
                onPointerMove={onPointerMove}
                onPointerLeave={() => setHoveredIndex(null)}
            />
            {hoveredPoint && (
                <HoverReadout
                    layout={layout}
                    point={hoveredPoint}
                    color={color}
                />
            )}
        </svg>
    )
}

function HoverReadout({
    layout,
    point,
    color,
}: {
    layout: DetailChartLayout
    point: DetailChartLayout["points"][number]
    color: string
}): React.ReactElement {
    const { xPx, yPx, year, label, yearAnchor } = point
    return (
        <g style={{ pointerEvents: "none" }}>
            <line
                x1={xPx}
                x2={xPx}
                y1={layout.plotTopPx}
                y2={layout.plotBottomPx}
                stroke={HOVER_LINE_COLOR}
            />
            <line
                x1={xPx}
                x2={xPx}
                y1={layout.plotBottomPx}
                y2={layout.plotBottomPx + HOVER_TICK_LENGTH_PX}
                stroke={GRAPHER_LIGHT_TEXT}
            />
            <circle
                cx={xPx}
                cy={yPx}
                r={HOVER_DOT_RADIUS_PX}
                fill={color}
                stroke="#fff"
                strokeWidth={1.5}
            />
            <ValueLabel
                text={label}
                xPx={xPx}
                yPx={yPx}
                isNearTop={yPx - layout.plotTopPx < LABEL_FLIP_DISTANCE_PX}
                layout={layout}
                color={color}
            />
            <text
                x={xPx}
                y={layout.xTickLabelBaselinePx}
                textAnchor={yearAnchor}
                fontSize={DETAIL_FONT_SIZE_PX}
                fontWeight={DETAIL_X_TICK_FONT_WEIGHT}
                fill={AXIS_TEXT_COLOR}
            >
                {year}
            </text>
        </g>
    )
}

function ValueLabel({
    text,
    xPx,
    yPx,
    isNearTop,
    layout,
    color,
}: {
    text: string
    xPx: number
    yPx: number
    isNearTop: boolean
    layout: DetailChartLayout
    color: string
}): React.ReactElement {
    const bounds = Bounds.forText(text, {
        fontSize: DETAIL_HOVER_FONT_SIZE_PX,
        fontWeight: 700,
    })
    const anchor = getLabelAnchor(
        xPx,
        bounds.width + 2 * LABEL_PADDING_X_PX,
        layout
    )
    const baselineYPx = isNearTop
        ? yPx + LABEL_OFFSET_BELOW_PX
        : yPx - LABEL_OFFSET_ABOVE_PX
    const textLeftPx = getAnchoredLeftPx(xPx, bounds.width, anchor)
    return (
        <>
            <rect
                x={textLeftPx - LABEL_PADDING_X_PX}
                y={baselineYPx - bounds.height + 1.5 - LABEL_PADDING_Y_PX}
                width={bounds.width + 2 * LABEL_PADDING_X_PX}
                height={bounds.height + 2 * LABEL_PADDING_Y_PX}
                rx={2}
                fill={color}
            />
            <text
                x={xPx}
                y={baselineYPx}
                textAnchor={anchor}
                fontSize={DETAIL_HOVER_FONT_SIZE_PX}
                fontWeight={700}
                fill="#fff"
            >
                {text}
            </text>
        </>
    )
}

function Source({ source }: { source: DetailSource }): React.ReactElement {
    if (source.status === "loading")
        return (
            <p className="population-detail__source population-detail__source--loading">
                …
            </p>
        )
    return (
        <p className="population-detail__source">
            {source.lines.map((line, index) => (
                <span key={index} className="population-detail__line">
                    {index === 0 ? (
                        <>
                            <strong>{SOURCE_LABEL}</strong>
                            {line.slice(SOURCE_LABEL.length)}
                        </>
                    ) : (
                        line
                    )}
                </span>
            ))}
        </p>
    )
}

function getNearestPointIndex(
    layout: DetailChartLayout,
    pointerXPx: number
): number | null {
    let nearestIndex: number | null = null
    let nearestDistancePx = Infinity
    for (const [index, { xPx }] of layout.points.entries()) {
        const distancePx = Math.abs(xPx - pointerXPx)
        if (distancePx < nearestDistancePx) {
            nearestIndex = index
            nearestDistancePx = distancePx
        }
    }
    return nearestIndex
}

function getLinePath(points: DetailChartLayout["points"]): string {
    return points
        .map(
            ({ xPx, yPx }, index) =>
                `${index === 0 ? "M" : "L"}${xPx.toFixed(1)} ${yPx.toFixed(1)}`
        )
        .join(" ")
}
