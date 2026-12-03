import { useCallback, useMemo, useRef, useState } from "react"
import * as R from "remeda"
import { scaleLinear, scaleLog } from "d3-scale"

import {
    Bounds,
    getRelativeMouse,
    isTouchDevice,
    Point,
} from "@ourworldindata/utils"
import { BezierArrow } from "@ourworldindata/grapher"
import {
    GRAY_30,
    GRAY_60,
    GRAY_70,
    GRAY_80,
} from "@ourworldindata/grapher/src/color/ColorConstants.js"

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
import { getYAxis, YAxis } from "../core/yAxis.js"
import { Box, placeLabels } from "../core/labelPlacement.js"
import { LANDMARKS } from "../core/landmarks.js"
import { CONFIDENCE_FACTORS, getComputeRange } from "../core/uncertainty.js"
import { ComputeTooltip } from "./ComputeTooltip.js"

const FONT_SIZE = 12
const SMALL_FONT_SIZE = 11
const POINT_RADIUS = 2.75
/** Labeled dots are bigger, leaving a thin gap inside their ring */
const LABELED_POINT_RADIUS = 3.5
const LABEL_RING_RADIUS = LABELED_POINT_RADIUS + 0.75
const LABEL_RING_WIDTH = 1
/** Background-colored outline around a label's text, in px */
const LABEL_HALO_WIDTH = 2.5
/** Background-colored outline around a label's arrow, in px */
const LABEL_ARROW_HALO_WIDTH = 1
/** Space between a label's arrowhead and the ring around its dot */
const LABEL_ARROW_GAP = 2
/**
 * What covering an unlabeled dot costs a label, against 1 for each step further
 * from its own dot: labels have a halo, so dots under them stay readable
 */
const LABEL_DOT_COST = 0.1
/** What an arrow crossing another label or labeled dot costs a label */
const LABEL_CROSSING_COST = 3
/** Space between the y axis and the start of the time axis, in px */
const X_AXIS_INSET = 16
/** Distance from the plot's bottom edge to the year labels, in px */
const X_LABEL_GAP_BELOW_TICKS = 8
const X_LABEL_GAP_BELOW_GRIDLINE = 16
// Semi-transparent so overlapping dots stay visible
const POINT_OPACITY = 0.8
const HOVER_RADIUS = 14
const AXIS_TITLE = "Training compute (FLOP)"
const AXIS_TITLE_FONT_SIZE = FONT_SIZE + 1
const LOG_SCALE_SUFFIX = " — logarithmic scale"
/** Bottom of the axis title's descenders */
const AXIS_TITLE_BOTTOM = FONT_SIZE + 3
/** Least space between the axis title and the top tick's label */
const TICK_LABEL_TITLE_GAP = 16
const MIN_PLOT_TOP = FONT_SIZE + 18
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
    const hasZeroLine = yAxis.domain[0] === 0
    const xLabelGap = hasZeroLine
        ? X_LABEL_GAP_BELOW_TICKS
        : X_LABEL_GAP_BELOW_GRIDLINE
    const plotBottom = height - (xLabelGap + FONT_SIZE + 8)
    const plotTop = getPlotTop(yAxis, isLog, plotBottom)
    const plot = new Bounds(
        plotLeft,
        plotTop,
        Math.max(0, width - plotLeft - 10),
        Math.max(0, plotBottom - plotTop)
    )

    // Inset from the y axis so the first year's label can center on it
    const xRangeLeft = plot.left + X_AXIS_INSET
    const xScale = scaleLinear().domain(xDomain).range([xRangeLeft, plot.right])
    const yScale = makeYScale(yAxis.domain, isLog, [plot.bottom, plot.top])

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
                dots: visibleModels
                    .filter((m) => isInFocus(m) && isInPlot(m))
                    .map((m) => ({
                        x: xScale(m.year),
                        y: yScale(m.trainingComputeFlop),
                    })),
                xScale,
                yScale,
                plot,
                obstacles: [
                    getAxisTitleBox(isLog),
                    ...(arrows?.labels.map((label) => label.box) ?? []),
                ],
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

    const labeledDots = new Set(labels.map((label) => label.model))

    // Focused group on top, then labeled dots, then reported figures over
    // estimates, then bigger runs on top
    const sortedModels = R.sortBy(
        visibleModels,
        (m) => (focusedGroup && isInFocus(m) ? 1 : 0),
        (m) => (labeledDots.has(m) ? 1 : 0),
        (m) => (m.reporting === REPORTED_BY_DEVELOPER ? 1 : 0),
        (m) => m.trainingComputeFlop
    )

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
                    fontSize={AXIS_TITLE_FONT_SIZE}
                    fill={GRAY_80}
                >
                    <tspan fontWeight={700}>{AXIS_TITLE}</tspan>
                    {isLog && <tspan fill={GRAY_70}>{LOG_SCALE_SUFFIX}</tspan>}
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
    const arrow = getModelLabelArrow(box, anchor, { x: dotX, y: dotY })
    return (
        <g pointerEvents="none">
            <BezierArrow
                {...arrow}
                color={BACKGROUND_COLOR}
                width={1 + 2 * LABEL_ARROW_HALO_WIDTH}
                headLength={4}
            />
            <BezierArrow {...arrow} color={GRAY_70} width={1} headLength={4} />
            {/* Picks the labeled dot out of the crowd around it */}
            <circle
                cx={dotX}
                cy={dotY}
                r={LABEL_RING_RADIUS}
                fill="none"
                stroke={GRAY_80}
                strokeWidth={LABEL_RING_WIDTH}
            />
            <text
                x={textX}
                y={textY}
                textAnchor={anchor}
                dominantBaseline="middle"
                fontSize={FONT_SIZE}
                fill={GRAY_80}
                stroke={BACKGROUND_COLOR}
                strokeWidth={2 * LABEL_HALO_WIDTH}
                strokeLinejoin="round"
                paintOrder="stroke"
            >
                {name}
            </text>
        </g>
    )
}

type LabelArrow = {
    start: Point
    end: Point
    startHandle: Point
    endHandle: Point
}

function getModelLabelArrow(
    box: Box,
    anchor: "start" | "end",
    dot: Point
): LabelArrow {
    return getLabelArrow(
        {
            x: anchor === "end" ? box.x + box.width + 3 : box.x - 3,
            y: box.y + box.height / 2,
        },
        dot,
        LABEL_RING_RADIUS + LABEL_RING_WIDTH / 2 + LABEL_ARROW_GAP
    )
}

/** Points along an arrow's curve, from start to end */
function sampleLabelArrow(
    { start, startHandle, endHandle, end }: LabelArrow,
    count = 16
): Point[] {
    return R.range(0, count + 1).map((i) => {
        const t = i / count
        const u = 1 - t
        const at = (key: "x" | "y"): number =>
            u * u * u * start[key] +
            3 * u * u * t * startHandle[key] +
            3 * u * t * t * endHandle[key] +
            t * t * t * end[key]
        return { x: at("x"), y: at("y") }
    })
}

function isInBox(point: Point, box: Box): boolean {
    return (
        point.x > box.x &&
        point.x < box.x + box.width &&
        point.y > box.y &&
        point.y < box.y + box.height
    )
}

/**
 * How far a label's arrow turns away from the straight line as it leaves the
 * label, in radians: more for short arrows, which would look straight otherwise
 */
const LABEL_ARROW_TURN = {
    short: { length: 20, angle: (50 * Math.PI) / 180 },
    long: { length: 80, angle: (30 * Math.PI) / 180 },
}

/** Handle lengths as shares of the distance from the label to the dot */
const LABEL_ARROW_START_HANDLE = 0.5
const LABEL_ARROW_END_HANDLE = 0.25

/**
 * A curved arrow from a label to its dot, stopping `gap` short of the dot's
 * center. It leaves the label turned away from the straight line, to whichever
 * side is nearer horizontal, bends near the label and runs straight into the
 * dot, heading for its center
 */
function getLabelArrow(start: Point, dot: Point, gap: number): LabelArrow {
    const length = Math.hypot(dot.x - start.x, dot.y - start.y)
    if (length <= gap)
        return { start, end: start, startHandle: start, endHandle: start }
    const direction = {
        x: (dot.x - start.x) / length,
        y: (dot.y - start.y) / length,
    }

    const { short, long } = LABEL_ARROW_TURN
    const progress = R.clamp(
        (length - short.length) / (long.length - short.length),
        {
            min: 0,
            max: 1,
        }
    )
    const turn = short.angle + (long.angle - short.angle) * progress
    // Leave on the side nearer horizontal
    const departureTurn =
        Math.abs(rotate(direction, -turn).y) <=
        Math.abs(rotate(direction, turn).y)
            ? -turn
            : turn
    const departure = rotate(direction, departureTurn)
    const startHandle = {
        x: start.x + departure.x * length * LABEL_ARROW_START_HANDLE,
        y: start.y + departure.y * length * LABEL_ARROW_START_HANDLE,
    }

    // Start handle, end handle and end on one line, so the curve is straight
    // where it meets the head
    const towardsDot = {
        x: dot.x - startHandle.x,
        y: dot.y - startHandle.y,
    }
    const towardsDotLength = Math.hypot(towardsDot.x, towardsDot.y)
    const arrival = {
        x: towardsDot.x / towardsDotLength,
        y: towardsDot.y / towardsDotLength,
    }
    const end = { x: dot.x - arrival.x * gap, y: dot.y - arrival.y * gap }
    return {
        start,
        startHandle,
        end,
        endHandle: {
            x: end.x - arrival.x * length * LABEL_ARROW_END_HANDLE,
            y: end.y - arrival.y * length * LABEL_ARROW_END_HANDLE,
        },
    }
}

function rotate(vector: Point, angle: number): Point {
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    return {
        x: vector.x * cos - vector.y * sin,
        y: vector.x * sin + vector.y * cos,
    }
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
 * a curved arrow to its dot. Each takes the nearest free spot diagonally off
 * its dot, the one covering fewer dots among equally near ones. Its arrow
 * avoids other labels and labeled dots where it can, and it never covers a
 * labeled dot. A label is dropped when no spot is free.
 */
function layoutModelLabels({
    models,
    labeledModels,
    dots,
    xScale,
    yScale,
    plot,
    obstacles,
    padding,
}: {
    models: AiModel[]
    labeledModels: string[]
    /** Every dot drawn in full, which labels try not to cover */
    dots: { x: number; y: number }[]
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
        // OPTIONS_PER_DISTANCE spots at each distance: two sides, above and below
        const positions = [
            [14, 18],
            [24, 30],
            [40, 44],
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
        // Up to the top of the chart, as the line above the plot holds only
        // the axis title, on the left
        { x: plot.left, y: 0, width: plot.width, height: plot.bottom },
        {
            obstacles,
            padding,
            cost: ({ item, box, optionIndex }, placedSoFar) => {
                const isOverLabeledDot = candidates.some((other) =>
                    coversDot(box, other, LABEL_RING_RADIUS + LABEL_RING_WIDTH)
                )
                if (isOverLabeledDot) return Infinity

                const candidate = candidates[item]
                const arrow = sampleLabelArrow(
                    getModelLabelArrow(
                        box,
                        candidate.positions[optionIndex].anchor,
                        candidate
                    )
                )
                const crossings =
                    placedSoFar.filter((other) => {
                        const placedCandidate = candidates[other.item]
                        const placedArrow = sampleLabelArrow(
                            getModelLabelArrow(
                                other.box,
                                placedCandidate.positions[other.optionIndex]
                                    .anchor,
                                placedCandidate
                            )
                        )
                        return (
                            arrow.some((point) => isInBox(point, other.box)) ||
                            placedArrow.some((point) => isInBox(point, box))
                        )
                    }).length +
                    candidates.filter(
                        (other) =>
                            other !== candidate &&
                            arrow.some(
                                (point) =>
                                    Math.hypot(
                                        point.x - other.x,
                                        point.y - other.y
                                    ) <
                                    LABEL_RING_RADIUS + LABEL_RING_WIDTH
                            )
                    ).length
                return (
                    Math.floor(optionIndex / OPTIONS_PER_DISTANCE) +
                    dots.filter((dot) => coversDot(box, dot)).length *
                        LABEL_DOT_COST +
                    crossings * LABEL_CROSSING_COST
                )
            },
        }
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

function makeYScale(
    domain: [number, number],
    isLog: boolean,
    range: [number, number]
): (value: number) => number {
    return (isLog ? scaleLog() : scaleLinear()).domain(domain).range(range)
}

/**
 * The plot's top edge: a line below the axis title, and lower when the top
 * tick's label would come within TICK_LABEL_TITLE_GAP of the title
 */
function getPlotTop(yAxis: YAxis, isLog: boolean, plotBottom: number): number {
    const ticks = yAxis.ticksFor(plotBottom - MIN_PLOT_TOP)
    const topTick = R.firstBy(ticks, [(tick) => tick.value, "desc"])
    if (!topTick) return MIN_PLOT_TOP
    const y = makeYScale(yAxis.domain, isLog, [plotBottom, MIN_PLOT_TOP])(
        topTick.value
    )
    const labelTop = y - (topTick.lines.length * FONT_SIZE) / 2
    const shortfall = AXIS_TITLE_BOTTOM + TICK_LABEL_TITLE_GAP - labelTop
    return MIN_PLOT_TOP + Math.max(0, shortfall)
}

const OPTIONS_PER_DISTANCE = 4

function getAxisTitleBox(isLog: boolean): Box {
    const titleWidth = Bounds.forText(AXIS_TITLE, {
        fontSize: AXIS_TITLE_FONT_SIZE,
        fontWeight: 700,
    }).width
    const suffixWidth = isLog
        ? Bounds.forText(LOG_SCALE_SUFFIX, { fontSize: AXIS_TITLE_FONT_SIZE })
              .width
        : 0
    return {
        x: 0,
        y: 0,
        width: titleWidth + suffixWidth,
        height: FONT_SIZE + 4,
    }
}

function coversDot(
    box: Box,
    dot: { x: number; y: number },
    radius = POINT_RADIUS
): boolean {
    return (
        dot.x > box.x - radius &&
        dot.x < box.x + box.width + radius &&
        dot.y > box.y - radius &&
        dot.y < box.y + box.height + radius
    )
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
