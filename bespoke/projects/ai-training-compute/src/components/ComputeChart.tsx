import { useCallback, useMemo, useRef, useState } from "react"
import * as R from "remeda"
import { scaleLinear, scaleLog } from "d3-scale"

import { Bounds, getRelativeMouse, isTouchDevice } from "@ourworldindata/utils"
import {
    GRAY_30,
    GRAY_60,
    GRAY_70,
    GRAY_80,
} from "@ourworldindata/grapher/src/color/ColorConstants.js"
import { BezierArrow } from "@ourworldindata/grapher/src/arrows/BezierArrow.js"

import { usePinnedTooltip } from "../../../../hooks/usePinnedTooltip.js"
import {
    AiModel,
    ColorBy,
    BACKGROUND_COLOR,
    NARROW_BREAKPOINT,
    YScaleType,
} from "../core/constants.js"
import {
    getColor,
    COLOR_SCHEMES,
    REPORTED_BY_DEVELOPER,
} from "../core/colorSchemes.js"
import { formatFlopInWords } from "../core/formatFlop.js"
import { getYearTicks } from "../core/axes.js"
import { getYAxis } from "../core/yAxis.js"
import { Box, placeLabels } from "../core/labelPlacement.js"
import { LANDMARKS } from "../core/landmarks.js"
import { CONFIDENCE_FACTORS, getComputeRange } from "../core/uncertainty.js"
import { ComputeTooltip } from "./ComputeTooltip.js"

const FONT_SIZE = 12
const SMALL_FONT_SIZE = 11
const POINT_RADIUS = 2.75
/** Labeled dots are bigger, leaving a thin gap inside their ring */
const LABELED_POINT_RADIUS = 3.5
/** Space between the y axis and the start of the time axis, in px */
const X_AXIS_INSET = 16
/** Distance from the plot's bottom edge to the year labels, in px */
const X_LABEL_GAP_BELOW_TICKS = 8
const X_LABEL_GAP_BELOW_GRIDLINE = 16
// Semi-transparent so overlapping dots stay visible
const POINT_OPACITY = 0.8
const HOVER_RADIUS = 14
const AXIS_TITLE = "Training compute (FLOP)"
const RANGE_WIDTH = 1.25

/** A gradient id that is valid for any color string */
function rangeGradientId(color: string, peakPercent: number): string {
    return `compute-chart-range-${color.replace(/[^a-zA-Z0-9]/g, "")}-${Math.round(peakPercent)}`
}

/**
 * Where the dot sits along its vertical uncertainty bar (from top, in %).
 * On a log scale [v/f, v*f] is symmetric around v (50%); on a linear scale
 * (v*f - v) / (v*f - v/f) simplifies to f / (f + 1), independent of v.
 */
function rangePeakPercent(isLog: boolean, confidence?: string): number {
    if (isLog) return 50
    const factor = confidence ? CONFIDENCE_FACTORS[confidence] : undefined
    return factor ? (factor / (factor + 1)) * 100 : 50
}

export function ComputeChart({
    width,
    height,
    models,
    colorBy,
    yScaleType,
    xDomain,
    yBounds,
    showUncertainty,
    labeledModels,
    focusedGroup,
}: {
    width: number
    height: number
    models: AiModel[]
    colorBy: ColorBy
    yScaleType: YScaleType
    /** First and last year of the time axis */
    xDomain: [number, number]
    /** Fixed ends of the y axis in FLOP; either may be left to the data */
    yBounds: { min?: number; max?: number }
    showUncertainty: boolean
    /** Model names to label, most important first */
    labeledModels: string[]
    /** A legend group to bring forward; the others fade */
    focusedGroup?: string
}) {
    const svgRef = useRef<SVGSVGElement>(null)
    const [hover, setHover] = useState<
        { model: AiModel; position: { x: number; y: number } } | undefined
    >()
    const clearHover = useCallback((): void => setHover(undefined), [])
    const { ref: containerRef, isPinned } = usePinnedTooltip<HTMLDivElement>(
        hover !== undefined,
        clearHover
    )

    const isNarrow = width < NARROW_BREAKPOINT
    const isLog = yScaleType === "log"
    const [startYear, endYear] = xDomain

    const visibleModels = models.filter(
        (m) => m.year >= startYear && m.year <= endYear
    )
    const isInFocus = (model: AiModel): boolean =>
        !focusedGroup || COLOR_SCHEMES[colorBy].groupOf(model) === focusedGroup

    const yAxis = getYAxis({
        values: visibleModels.map((m) => m.trainingComputeFlop),
        yScaleType,
        yBounds,
        isNarrow,
    })

    const tickLabelWidth = Math.max(
        0,
        ...yAxis
            .ticksFor(height)
            .flatMap((tick) => tick.lines)
            .map((line) => Bounds.forText(line, { fontSize: FONT_SIZE }).width)
    )
    const plotLeft = tickLabelWidth + 8
    // The axis title sits on its own line above the plot
    const plotTop = FONT_SIZE + 18
    const hasZeroLine = yAxis.domain[0] === 0
    const xLabelGap = hasZeroLine
        ? X_LABEL_GAP_BELOW_TICKS
        : X_LABEL_GAP_BELOW_GRIDLINE
    const plotBottomMargin = xLabelGap + FONT_SIZE + 8
    const plot = new Bounds(
        plotLeft,
        plotTop,
        Math.max(0, width - plotLeft - 10),
        Math.max(0, height - plotTop - plotBottomMargin)
    )

    // Inset from the y axis so the first year's label can center on it
    const xRangeLeft = plot.left + X_AXIS_INSET
    const xScale = scaleLinear().domain(xDomain).range([xRangeLeft, plot.right])
    const yScale = (
        isLog
            ? scaleLog().domain(yAxis.domain)
            : scaleLinear().domain(yAxis.domain)
    ).range([plot.bottom, plot.top])

    const [yMin, yMax] = yAxis.domain
    const yTicks = yAxis.ticksFor(plot.height)
    const yearTicks = getYearTicks(xDomain, plot.right - xRangeLeft)
    const arrows = isLog
        ? layoutThousandfoldArrows({
              tickExponents: yTicks.map((t) => Math.round(Math.log10(t.value))),
              yScale,
              labelLeft: (value) =>
                  plot.left -
                  6 -
                  Math.max(
                      ...yAxis
                          .linesFor(value)
                          .map(
                              (line) =>
                                  Bounds.forText(line, { fontSize: FONT_SIZE })
                                      .width
                          )
                  ),
              labelHalfHeight: (yAxis.linesFor(1).length * FONT_SIZE) / 2 + 2,
              isNarrow,
          })
        : undefined

    const isInPlot = (model: AiModel): boolean => {
        const y = yScale(model.trainingComputeFlop)
        return y >= plot.top - 1 && y <= plot.bottom + 1
    }

    const labels = useMemo(
        () =>
            layoutModelLabels({
                // On the linear axis most models sit on the baseline, where
                // labels would only crowd each other
                models: visibleModels.filter(
                    (m) =>
                        isInFocus(m) &&
                        isInPlot(m) &&
                        (isLog || m.trainingComputeFlop >= 0.03 * yMax)
                ),
                labeledModels,
                xScale,
                yScale,
                plot,
                obstacles: arrows?.labels.map((label) => label.box) ?? [],
                // The linear axis has room to spare, so labels can sit
                // further apart than on the crowded log axis
                padding: isLog ? 2 : 6,
            }),
        // Everything here derives from these inputs
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [
            models,
            labeledModels,
            startYear,
            endYear,
            width,
            height,
            colorBy,
            yScaleType,
            focusedGroup,
            yMin,
            yMax,
        ]
    )

    const findNearest = (x: number, y: number): AiModel | undefined => {
        let best: AiModel | undefined
        let bestDistance = HOVER_RADIUS
        for (const model of visibleModels) {
            if (!isInFocus(model) || !isInPlot(model)) continue
            const distance = Math.hypot(
                xScale(model.year) - x,
                yScale(model.trainingComputeFlop) - y
            )
            if (distance < bestDistance) {
                best = model
                bestDistance = distance
            }
        }
        return best
    }

    const onMouseMove = (event: React.MouseEvent<SVGSVGElement>): void => {
        if (!svgRef.current) return
        const position = getRelativeMouse(svgRef.current, event.nativeEvent)
        const model = findNearest(position.x, position.y)
        if (model) setHover({ model, position })
        else if (!isTouchDevice()) setHover(undefined)
    }

    const onClick = (event: React.MouseEvent<SVGSVGElement>): void => {
        if (!isTouchDevice() || !svgRef.current) return
        const position = getRelativeMouse(svgRef.current, event.nativeEvent)
        if (!findNearest(position.x, position.y)) setHover(undefined)
    }

    const activeHover =
        hover &&
        visibleModels.includes(hover.model) &&
        isInFocus(hover.model) &&
        isInPlot(hover.model)
            ? hover
            : undefined

    // Focused group on top, then reported figures over estimates, then
    // bigger runs on top
    const sortedModels = R.sortBy(
        visibleModels,
        (m) => (focusedGroup && isInFocus(m) ? 1 : 0),
        (m) => (m.reporting === REPORTED_BY_DEVELOPER ? 1 : 0),
        (m) => m.trainingComputeFlop
    )

    const labeledDots = new Set(labels.map((label) => label.model))

    const rangeGradients = showUncertainty
        ? R.uniqueBy(
              visibleModels
                  .filter((m) =>
                      getComputeRange(m.trainingComputeFlop, m.confidence)
                  )
                  .map((m) => {
                      const color = getColor(colorBy, m)
                      const peakPercent = rangePeakPercent(isLog, m.confidence)
                      return {
                          id: rangeGradientId(color, peakPercent),
                          color,
                          peakPercent,
                      }
                  }),
              (g) => g.id
          )
        : []

    return (
        <div ref={containerRef} className="compute-chart">
            <svg
                ref={svgRef}
                width={width}
                height={height}
                viewBox={`0 0 ${width} ${height}`}
                onMouseMove={onMouseMove}
                onClick={onClick}
                onMouseLeave={() => {
                    if (!isTouchDevice()) setHover(undefined)
                }}
                role="img"
                aria-label={`Scatter plot of the computation used to train notable AI models over time, on a ${isLog ? "logarithmic" : "linear"} scale`}
            >
                <defs>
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
                    {rangeGradients.map(({ id, color, peakPercent }) => (
                        <linearGradient
                            key={id}
                            id={id}
                            x1={0}
                            y1={0}
                            x2={0}
                            y2={1}
                        >
                            <stop
                                offset="0%"
                                stopColor={color}
                                stopOpacity={0.2}
                            />
                            <stop
                                offset={`${peakPercent}%`}
                                stopColor={color}
                                stopOpacity={0.4}
                            />
                            <stop
                                offset="100%"
                                stopColor={color}
                                stopOpacity={0.2}
                            />
                        </linearGradient>
                    ))}
                </defs>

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
                    fontSize={FONT_SIZE + 1}
                    fill={GRAY_80}
                >
                    <tspan fontWeight={700}>{AXIS_TITLE}</tspan>
                    {isLog && (
                        <tspan fill={GRAY_70}> — logarithmic scale</tspan>
                    )}
                </text>
                {yTicks.map(({ value, lines }) => (
                    <text
                        key={`y-${value}`}
                        x={plot.left - 6}
                        y={yScale(value) - ((lines.length - 1) * FONT_SIZE) / 2}
                        textAnchor="end"
                        dominantBaseline="middle"
                        fontSize={FONT_SIZE}
                        fill={GRAY_70}
                    >
                        {lines.map((line, i) => (
                            <tspan
                                key={line}
                                x={plot.left - 6}
                                dy={i === 0 ? 0 : FONT_SIZE}
                            >
                                {line}
                            </tspan>
                        ))}
                    </text>
                ))}
                {arrows && <ThousandfoldArrows layout={arrows} />}

                {/* X axis: a solid baseline only where the y axis starts at
                    0, otherwise a gridline */}
                <line
                    x1={plot.left}
                    x2={plot.right}
                    y1={plot.bottom}
                    y2={plot.bottom}
                    {...(hasZeroLine
                        ? { stroke: GRAY_60 }
                        : { stroke: GRAY_30, strokeDasharray: "3,3" })}
                />
                {yearTicks.map((year) => (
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
                            y={plot.bottom + xLabelGap}
                            textAnchor="middle"
                            dominantBaseline="hanging"
                            fontSize={FONT_SIZE}
                            fill={GRAY_70}
                        >
                            {year}
                        </text>
                    </g>
                ))}

                <g clipPath="url(#compute-chart-plot-clip)">
                    {showUncertainty &&
                        sortedModels.map((model) => {
                            const range = getComputeRange(
                                model.trainingComputeFlop,
                                model.confidence
                            )
                            if (!range) return null
                            const x = xScale(model.year)
                            return (
                                <rect
                                    key={`range-${model.model}-${model.date.getTime()}`}
                                    x={x - RANGE_WIDTH / 2}
                                    y={yScale(range[1])}
                                    width={RANGE_WIDTH}
                                    // Clipped to the plot where it runs past
                                    height={Math.max(
                                        0,
                                        yScale(range[0]) - yScale(range[1])
                                    )}
                                    fill={`url(#${rangeGradientId(
                                        getColor(colorBy, model),
                                        rangePeakPercent(
                                            isLog,
                                            model.confidence
                                        )
                                    )})`}
                                    fillOpacity={isInFocus(model) ? 1 : 0.15}
                                />
                            )
                        })}
                    {sortedModels.map((model) => (
                        <circle
                            key={`${model.model}-${model.date.getTime()}`}
                            cx={xScale(model.year)}
                            cy={yScale(model.trainingComputeFlop)}
                            r={
                                labeledDots.has(model)
                                    ? LABELED_POINT_RADIUS
                                    : POINT_RADIUS
                            }
                            fill={getColor(colorBy, model)}
                            fillOpacity={
                                !isInFocus(model)
                                    ? 0.12
                                    : labeledDots.has(model)
                                      ? 1
                                      : POINT_OPACITY
                            }
                            stroke={BACKGROUND_COLOR}
                            strokeWidth={0.6}
                        />
                    ))}
                </g>

                {labels.map((label) => (
                    <ModelLabel
                        key={`label-${label.model.model}`}
                        label={label}
                    />
                ))}

                {activeHover && (
                    <circle
                        cx={xScale(activeHover.model.year)}
                        cy={yScale(activeHover.model.trainingComputeFlop)}
                        r={POINT_RADIUS + 2}
                        fill="none"
                        stroke={GRAY_80}
                        strokeWidth={1.5}
                        pointerEvents="none"
                    />
                )}
            </svg>
            {activeHover && (
                <ComputeTooltip
                    model={activeHover.model}
                    position={activeHover.position}
                    containerBounds={isPinned ? undefined : { width, height }}
                    isPinned={isPinned}
                    colorBy={colorBy}
                />
            )}
        </div>
    )
}

function ModelLabel({ label }: { label: ModelLabelPlacement }) {
    const { box, textX, anchor, dotX, dotY, name } = label
    const textY = box.y + box.height / 2
    // The arrow leaves the label at its end nearest the dot, and bends
    // towards the dot, stopping just short of it
    const start = {
        x: anchor === "end" ? box.x + box.width + 3 : box.x - 3,
        y: textY,
    }
    const angle = Math.atan2(dotY - start.y, dotX - start.x)
    const gap = POINT_RADIUS + 2
    const end = {
        x: dotX - gap * Math.cos(angle),
        y: dotY - gap * Math.sin(angle),
    }
    return (
        <g pointerEvents="none">
            <BezierArrow
                start={start}
                end={end}
                startHandle={{ x: end.x, y: start.y }}
                endHandle={{ x: end.x, y: start.y }}
                color={GRAY_60}
                width={1}
                headLength={4}
            />
            {/* Picks the labeled dot out of the crowd around it */}
            <circle
                cx={dotX}
                cy={dotY}
                r={POINT_RADIUS + 1.5}
                fill="none"
                stroke={GRAY_80}
                strokeWidth={1}
            />
            <text
                x={textX}
                y={textY}
                textAnchor={anchor}
                dominantBaseline="middle"
                fontSize={FONT_SIZE}
                fill={GRAY_80}
                stroke={BACKGROUND_COLOR}
                strokeWidth={3}
                paintOrder="stroke"
            >
                {name}
            </text>
        </g>
    )
}

interface ModelLabelPlacement {
    model: AiModel
    name: string
    box: Box
    textX: number
    anchor: "start" | "end"
    dotX: number
    dotY: number
}

/**
 * Name labels for the landmark models in view, in priority order, each with
 * a curved arrow to its dot. Each tries a few spots diagonally off its dot,
 * nearest first, and is dropped when none is free.
 */
function layoutModelLabels({
    models,
    labeledModels,
    xScale,
    yScale,
    plot,
    obstacles,
    padding,
}: {
    models: AiModel[]
    labeledModels: string[]
    xScale: (year: number) => number
    yScale: (value: number) => number
    plot: Bounds
    obstacles: Box[]
    /** Minimum gap between labels */
    padding: number
}): ModelLabelPlacement[] {
    const candidates = labeledModels.flatMap((name) => {
        const model = models.find((m) => m.model === name)
        if (!model) return []
        const label = LANDMARKS[name]?.displayName ?? name
        const width = Bounds.forText(label, { fontSize: FONT_SIZE }).width
        const x = xScale(model.year)
        const y = yScale(model.trainingComputeFlop)
        const height = FONT_SIZE + 2
        // Above-left on the crowded right side of the chart, as the frontier
        // rises to the right; below-right elsewhere
        const sides =
            x > plot.left + plot.width * 0.5
                ? (["left", "right"] as const)
                : (["right", "left"] as const)
        const positions = [
            [14, 18],
            [24, 30],
            [40, 44],
            [64, 60],
        ].flatMap(([gap, rise]) =>
            sides.flatMap((side) =>
                (side === "left" ? [-rise, rise] : [rise, -rise]).map((dy) => {
                    const textX = side === "left" ? x - gap : x + gap
                    const anchor: "start" | "end" =
                        side === "left" ? "end" : "start"
                    return {
                        box: {
                            x: side === "left" ? textX - width : textX,
                            y: y + dy - height / 2,
                            width,
                            height,
                        },
                        textX,
                        anchor,
                    }
                })
            )
        )
        return [{ model, label, x, y, positions }]
    })

    const placed = placeLabels(
        candidates.map((candidate, i) => ({
            item: i,
            options: candidate.positions.map((p) => p.box),
        })),
        { x: plot.left, y: plot.top, width: plot.width, height: plot.height },
        { obstacles, padding }
    )

    return placed.map(({ item, optionIndex }) => {
        const candidate = candidates[item]
        const position = candidate.positions[optionIndex]
        return {
            model: candidate.model,
            name: candidate.label,
            dotX: candidate.x,
            dotY: candidate.y,
            ...position,
        }
    })
}

const ARROW_OFFSET_X = 5
const ARROW_INSET_Y = 3

interface ThousandfoldArrowLayout {
    x: number
    bulge: number
    isNarrow: boolean
    labels: {
        low: number
        y1: number
        y2: number
        midY: number
        factor: string
        textX: number
        box: Box
    }[]
}

/**
 * Curved arrows spelling out that each labeled gridline is a thousand times
 * the one below: between 1,000, 1 million and 1 billion when those are in
 * view, otherwise between the lowest labels in view. They run from label to
 * label in the y-axis label column, curving right towards their text.
 */
function layoutThousandfoldArrows({
    tickExponents,
    yScale,
    labelLeft,
    labelHalfHeight,
    isNarrow,
}: {
    tickExponents: number[]
    yScale: (value: number) => number
    labelLeft: (value: number) => number
    labelHalfHeight: number
    isNarrow: boolean
}): ThousandfoldArrowLayout | undefined {
    const steps = tickExponents
        .slice(0, -1)
        .map((exp, i) => [exp, tickExponents[i + 1]] as const)
    const preferred = steps.filter(([low]) => low === 3 || low === 6)
    const pairs = (preferred.length === 2 ? preferred : steps).slice(0, 2)
    if (pairs.length === 0) return undefined

    // Both arrows start a little right of the leftmost of the labels they
    // connect, and stay a few pixels clear of the labels at either end
    const x =
        Math.min(
            ...pairs.flatMap(([low, high]) => [
                labelLeft(10 ** low),
                labelLeft(10 ** high),
            ])
        ) + ARROW_OFFSET_X
    const bulge = isNarrow ? 10 : 14
    const labels = pairs.map(([low, high]) => {
        const y1 = yScale(10 ** low) - labelHalfHeight - ARROW_INSET_Y
        const y2 = yScale(10 ** high) + labelHalfHeight + ARROW_INSET_Y
        const midY = (y1 + y2) / 2
        const factor = formatFlopInWords(10 ** (high - low), {
            significantDigits: 1,
        })
        const textX = x + bulge + 5
        const text = isNarrow ? `${factor}×` : `${factor}× more compute`
        const width = Bounds.forText(text, {
            fontSize: SMALL_FONT_SIZE,
            fontWeight: 700,
        }).width
        return {
            low,
            y1,
            y2,
            midY,
            factor,
            textX,
            box: {
                x: x - 2,
                y: midY - SMALL_FONT_SIZE / 2 - 1,
                width: textX - x + width + 2,
                height: SMALL_FONT_SIZE + 2,
            },
        }
    })
    return { x, bulge, labels, isNarrow }
}

function ThousandfoldArrows({ layout }: { layout: ThousandfoldArrowLayout }) {
    const { x, bulge, labels, isNarrow } = layout
    return (
        <g pointerEvents="none">
            <defs>
                <marker
                    id="compute-chart-arrowhead"
                    viewBox="0 0 10 10"
                    refX={8}
                    refY={5}
                    markerWidth={6}
                    markerHeight={6}
                    orient="auto-start-reverse"
                >
                    <path d="M0,1 L9,5 L0,9 z" fill={GRAY_70} />
                </marker>
            </defs>
            {labels.map(({ low, y1, y2, midY, factor, textX }) => (
                <g key={low}>
                    <path
                        d={`M${x},${y1} Q${x + bulge * 2},${midY} ${x},${y2}`}
                        fill="none"
                        stroke={GRAY_70}
                        strokeWidth={1.2}
                        markerEnd="url(#compute-chart-arrowhead)"
                    />
                    <text
                        x={textX}
                        y={midY}
                        dominantBaseline="middle"
                        fontSize={SMALL_FONT_SIZE}
                        fill={GRAY_80}
                        stroke={BACKGROUND_COLOR}
                        strokeWidth={3}
                        paintOrder="stroke"
                    >
                        <tspan fontWeight={700}>{factor}×</tspan>
                        {!isNarrow && <tspan> more compute</tspan>}
                    </text>
                </g>
            ))}
        </g>
    )
}
