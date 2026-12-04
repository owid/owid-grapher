import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import * as R from "remeda"
import { scaleLinear, scaleLog } from "d3-scale"
import { useMediaQuery } from "usehooks-ts"

import {
    Bounds,
    getRelativeMouse,
    isTouchDevice,
    Point,
} from "@ourworldindata/utils"
import { BezierArrow } from "@ourworldindata/grapher"
import { TextWrap } from "@ourworldindata/components"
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
    SMALL_SCREEN_MEDIA_QUERY,
    YScaleType,
} from "../core/constants.js"
import {
    COLOR_SCHEMES,
    getBackgroundColor,
    getColor,
    REPORTED_BY_DEVELOPER,
} from "../core/colorSchemes.js"
import { formatFlopInWords } from "../core/formatFlop.js"
import { getYearTicks } from "../core/axes.js"
import { formatYTickLabel, getYAxis, YAxis } from "../core/yAxis.js"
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
/** How far from a range, horizontally, the pointer still hovers it */
const RANGE_HOVER_DISTANCE = 8
const AXIS_TITLE = "Training compute, in FLOP"
const AXIS_TITLE_FONT_SIZE = FONT_SIZE + 1
const LOG_SCALE_SUFFIX = " — logarithmic scale"
/** Bottom of the axis title's descenders */
const AXIS_TITLE_BOTTOM = FONT_SIZE + 3
/** Least space between the axis title and the top tick's label */
const TICK_LABEL_TITLE_GAP = 16
const MIN_PLOT_TOP = FONT_SIZE + 18
const RANGE_WIDTH = 1.25
const RANGE_END_OPACITY = 0.2
/**
 * How far the y axis runs past its top value when a range is cut off, for
 * that range to continue dashed
 */
const Y_HEADROOM = 32
/** Dashes that shorten towards the top, filling the headroom above the solid overhang */
const RANGE_OVERFLOW_DASHES = "6 3 5 3 3.5 2.5 2 2 1"
/** How far a cut-off range stays solid past the top gridline, before its dashes */
const RANGE_SOLID_OVERHANG = 4
/**
 * Opacity of the layer of other ranges while a dot is active. The layer fades
 * as a whole: stacked ranges fade as much as single ones
 */
const HOVER_MUTED_RANGES_OPACITY = 0.5
/**
 * Opacity of the layers of dots and of ranges outside a focused color group,
 * each faded as a whole
 */
const UNFOCUSED_OPACITY = 0.3
/** Padding of the box behind a range's end label */
const RANGE_END_LABEL_BOX_PADDING = 2
/** Gap between a range's line and its end label's box */
const RANGE_END_LABEL_BOX_GAP = 2
/** Radius of the corners of the box behind a range's end label */
const RANGE_END_LABEL_BOX_RADIUS = 2

interface RangeGradient {
    color: string
    /** Where the estimate sits along the range, from its top, in % */
    peakPercent: number
    /** Opacity at the estimate */
    peakOpacity: number
}

/** A gradient id that is valid for any color string */
function rangeGradientId({
    color,
    peakPercent,
    peakOpacity,
}: RangeGradient): string {
    return `compute-chart-range-${color.replace(/[^a-zA-Z0-9]/g, "")}-${Math.round(peakPercent)}-${Math.round(peakOpacity * 100)}`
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

/** A range's opacity `share` of the way down from its top end */
function rangeOpacityAt(
    share: number,
    { peakPercent, peakOpacity }: RangeGradient
): number {
    const peak = peakPercent / 100
    const span = peakOpacity - RANGE_END_OPACITY
    return share <= peak
        ? RANGE_END_OPACITY + (span * share) / peak
        : peakOpacity - (span * (share - peak)) / (1 - peak)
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
    const [hover, setHover] = useState<ModelAtPosition | undefined>()
    /** A dot clicked to keep it active while the pointer moves elsewhere */
    const [selection, setSelection] = useState<ModelAtPosition | undefined>()
    const clearHover = useCallback((): void => setHover(undefined), [])
    const { ref: containerRef, isPinned } = usePinnedTooltip<HTMLDivElement>(
        hover !== undefined,
        clearHover
    )

    // A click outside the chart dismisses the selection
    useEffect(() => {
        if (!selection) return
        const onDocumentClick = (event: MouseEvent): void => {
            // The event's target is retargeted to the Shadow DOM host by the
            // time it reaches the document, so check its path instead
            const container = containerRef.current
            if (container && !event.composedPath().includes(container))
                setSelection(undefined)
        }
        document.addEventListener("click", onDocumentClick)
        return () => document.removeEventListener("click", onDocumentClick)
    }, [selection, containerRef])

    const isNarrow = width < NARROW_BREAKPOINT
    const isSmallScreen = useMediaQuery(SMALL_SCREEN_MEDIA_QUERY)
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
            .map((tick) => getTextWidth(formatYTickLabel(tick)))
    )
    const plotLeft = tickLabelWidth + 8
    const hasZeroLine = yAxis.domain[0] === 0
    const xLabelGap = hasZeroLine
        ? X_LABEL_GAP_BELOW_TICKS
        : X_LABEL_GAP_BELOW_GRIDLINE
    const plotBottom = height - (xLabelGap + FONT_SIZE + 8)
    const hasCutRange =
        showUncertainty &&
        visibleModels.some((model) => {
            const range = getComputeRange(
                model.trainingComputeFlop,
                model.confidence
            )
            return range !== undefined && range[1] > yAxis.domain[1]
        })
    const yHeadroom = hasCutRange ? Y_HEADROOM : 0
    const plotTop = getPlotTop(yAxis, isLog, plotBottom, yHeadroom)
    const plot = new Bounds(
        plotLeft,
        plotTop,
        Math.max(0, width - plotLeft - 10),
        Math.max(0, plotBottom - plotTop)
    )

    // Inset from the y axis so the first year's label can center on it
    const xRangeLeft = plot.left + X_AXIS_INSET
    const xScale = scaleLinear().domain(xDomain).range([xRangeLeft, plot.right])
    /** Where the y axis's top value sits, below any headroom */
    const yTop = plot.top + yHeadroom
    const yScale = makeYScale(yAxis.domain, isLog, [plot.bottom, yTop])

    const [yMin, yMax] = yAxis.domain
    const yTicks = yAxis.ticksFor(plot.height)
    const yearTicks = getYearTicks(xDomain, plot.right - xRangeLeft)
    const arrows = isLog
        ? layoutThousandfoldArrows({
              tickExponents: yTicks.map((t) => Math.round(Math.log10(t.value))),
              yScale,
              labelSpan: (value) => {
                  const label = yAxis.labelFor(value)
                  const right = plot.left - 6
                  const anchored = label.scientific
                      ? `(${label.scientific})`
                      : label.text
                  return {
                      left: right - getTextWidth(formatYTickLabel(label)),
                      right,
                      anchor: right - getTextWidth(anchored) / 2,
                  }
              },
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

    /** The nearest dot within reach, or else the nearest range under the pointer */
    const findNearest = (x: number, y: number): AiModel | undefined => {
        const hoverable = visibleModels.filter(
            (model) => isInFocus(model) && isInPlot(model)
        )
        const nearestDot = R.firstBy(
            hoverable
                .map((model) => ({
                    model,
                    distance: Math.hypot(
                        xScale(model.year) - x,
                        yScale(model.trainingComputeFlop) - y
                    ),
                }))
                .filter(({ distance }) => distance < HOVER_RADIUS),
            ({ distance }) => distance
        )
        if (nearestDot || !showUncertainty) return nearestDot?.model

        /** Horizontal distance to the model's range, if the pointer is level with it */
        const distanceToRange = (model: AiModel): number | undefined => {
            const range = getComputeRange(
                model.trainingComputeFlop,
                model.confidence
            )
            if (!range) return undefined
            const top = Math.max(yScale(range[1]), plot.top)
            const bottom = Math.min(yScale(range[0]), plot.bottom)
            if (y < top || y > bottom) return undefined
            return Math.abs(xScale(model.year) - x)
        }

        const nearestRange = R.firstBy(
            hoverable
                .map((model) => ({ model, distance: distanceToRange(model) }))
                .filter(
                    (
                        candidate
                    ): candidate is { model: AiModel; distance: number } =>
                        candidate.distance !== undefined &&
                        candidate.distance < RANGE_HOVER_DISTANCE
                ),
            ({ distance }) => distance
        )
        return nearestRange?.model
    }

    const onMouseMove = (event: React.MouseEvent<SVGSVGElement>): void => {
        if (!svgRef.current) return
        const position = getRelativeMouse(svgRef.current, event.nativeEvent)
        const model = findNearest(position.x, position.y)
        if (model) setHover({ model, position })
        else if (!isTouchDevice()) setHover(undefined)
    }

    const onClick = (event: React.MouseEvent<SVGSVGElement>): void => {
        if (!svgRef.current) return
        const position = getRelativeMouse(svgRef.current, event.nativeEvent)
        const model = findNearest(position.x, position.y)
        // On touch devices a tap also hovers, and the tooltip it pins
        // dismisses itself
        if (isTouchDevice() && !model) setHover(undefined)
        setSelection(
            model && isSelectable(model) ? { model, position } : undefined
        )
    }

    const isActivatable = (model: AiModel): boolean =>
        visibleModels.includes(model) && isInFocus(model) && isInPlot(model)
    /** Whether a click keeps the model active: only when its range runs past the plot */
    const isSelectable = (model: AiModel): boolean =>
        showUncertainty && getRangeEndsOutsidePlot(model).length > 0
    const activeSelection =
        selection &&
        isActivatable(selection.model) &&
        isSelectable(selection.model)
            ? selection
            : undefined
    const activeHover =
        hover && isActivatable(hover.model) ? hover : activeSelection
    // With a pointer, a selected dot shows its range's end labels in place of
    // a tooltip. A tap pins the tooltip alongside them
    const tooltipTarget =
        hover &&
        isActivatable(hover.model) &&
        (isPinned || hover.model !== activeSelection?.model)
            ? hover
            : undefined

    // The selected range's ends beyond the plot are labeled there, while no
    // other dot is hovered
    const selectedRangeEnds =
        activeSelection && activeHover?.model === activeSelection.model
            ? getRangeEndsOutsidePlot(activeSelection.model)
            : []

    const labeledDots = new Set(labels.map((label) => label.model))

    // Labeled dots on top, then reported figures over estimates, then bigger
    // runs on top
    const sortedModels = R.sortBy(
        visibleModels,
        (m) => (labeledDots.has(m) ? 1 : 0),
        (m) => (m.reporting === REPORTED_BY_DEVELOPER ? 1 : 0),
        (m) => m.trainingComputeFlop
    )

    const isActive = (model: AiModel): boolean => activeHover?.model === model

    const getRangeGradient = (model: AiModel): RangeGradient => ({
        color: getColor(colorBy, model),
        peakPercent: rangePeakPercent(isLog, model.confidence),
        peakOpacity: isActive(model) ? 1 : POINT_OPACITY,
    })

    const getDotProps = (model: AiModel): React.SVGProps<SVGCircleElement> => {
        const opacity =
            labeledDots.has(model) || isActive(model) ? 1 : POINT_OPACITY
        return {
            cx: xScale(model.year),
            cy: yScale(model.trainingComputeFlop),
            r: labeledDots.has(model) ? LABELED_POINT_RADIUS : POINT_RADIUS,
            fill: getColor(colorBy, model),
            fillOpacity: opacity,
            stroke: BACKGROUND_COLOR,
            strokeWidth: 0.6,
        }
    }

    const getRangeProps = (
        model: AiModel
    ): React.SVGProps<SVGRectElement> | undefined => {
        const range = getComputeRange(
            model.trainingComputeFlop,
            model.confidence
        )
        if (!range) return undefined
        return {
            x: xScale(model.year) - RANGE_WIDTH / 2,
            y: yScale(range[1]),
            width: RANGE_WIDTH,
            height: Math.max(0, yScale(range[0]) - yScale(range[1])),
            fill: `url(#${rangeGradientId(getRangeGradient(model))})`,
        }
    }

    /** The dashed continuation of a range cut off at the top of the plot */
    const getRangeOverflow = (
        model: AiModel
    ):
        | (React.SVGProps<SVGLineElement> & { strokeOpacity: number })
        | undefined => {
        const range = getComputeRange(
            model.trainingComputeFlop,
            model.confidence
        )
        if (!range) return undefined
        const top = yScale(range[1])
        const dashStart = yTop - RANGE_SOLID_OVERHANG
        if (top >= dashStart) return undefined
        const x = xScale(model.year)
        const share = (dashStart - top) / (yScale(range[0]) - top)
        return {
            x1: x,
            y1: dashStart,
            x2: x,
            y2: Math.max(top, plot.top),
            stroke: getColor(colorBy, model),
            strokeWidth: RANGE_WIDTH,
            strokeDasharray: RANGE_OVERFLOW_DASHES,
            strokeOpacity: rangeOpacityAt(share, getRangeGradient(model)),
        }
    }

    /** A range's ends that lie beyond the plot's top or bottom */
    function getRangeEndsOutsidePlot(model: AiModel): RangeEnd[] {
        const range = getComputeRange(
            model.trainingComputeFlop,
            model.confidence
        )
        if (!range) return []
        const x = xScale(model.year)
        return range
            .map((value) => ({ value, y: yScale(value) }))
            .filter(({ y }) => y < plot.top || y > plot.bottom)
            .map(({ value, y }) => ({
                key: value,
                x,
                y,
                isTop: value === range[1],
                text: `${formatFlopInWords(value)} FLOP`,
                color: getColor(colorBy, model),
                backgroundColor: getBackgroundColor(colorBy, model) ?? "#fff",
            }))
    }

    const unfocusedModels = sortedModels.filter((m) => !isInFocus(m))
    const focusedModels = sortedModels.filter(isInFocus)

    // The active range is drawn in full on top instead
    const renderRanges = (models: AiModel[]): React.ReactNode =>
        models.map((model) => {
            const rangeProps = getRangeProps(model)
            if (!rangeProps || isActive(model)) return null
            return (
                <rect
                    key={`range-${model.model}-${model.date.getTime()}`}
                    {...rangeProps}
                />
            )
        })
    const renderRangeOverflows = (models: AiModel[]): React.ReactNode =>
        models.map((model) => {
            const overflow = getRangeOverflow(model)
            if (!overflow || isActive(model)) return null
            return (
                <line
                    key={`range-overflow-${model.model}-${model.date.getTime()}`}
                    {...overflow}
                />
            )
        })
    const renderDots = (models: AiModel[]): React.ReactNode =>
        models.map((model) => (
            <circle
                key={`${model.model}-${model.date.getTime()}`}
                {...getDotProps(model)}
            />
        ))

    const rangeGradients = showUncertainty
        ? R.uniqueBy(
              visibleModels
                  .filter((m) =>
                      getComputeRange(m.trainingComputeFlop, m.confidence)
                  )
                  .map((m) => {
                      const gradient = getRangeGradient(m)
                      return { id: rangeGradientId(gradient), ...gradient }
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
                style={{
                    cursor:
                        hover && isSelectable(hover.model)
                            ? "pointer"
                            : undefined,
                }}
                role="img"
                aria-label={`Scatter plot of the computation used to train notable AI models over time, on a ${isLog ? "logarithmic" : "linear"} scale`}
            >
                <defs>
                    <clipPath id="compute-chart-range-clip">
                        <rect
                            x={plot.left - POINT_RADIUS - 2}
                            y={yTop - RANGE_SOLID_OVERHANG}
                            width={plot.width + 2 * POINT_RADIUS + 4}
                            height={
                                plot.bottom -
                                yTop +
                                RANGE_SOLID_OVERHANG +
                                POINT_RADIUS +
                                2
                            }
                        />
                    </clipPath>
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
                    {rangeGradients.map(
                        ({ id, color, peakPercent, peakOpacity }) => (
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
                                    stopOpacity={RANGE_END_OPACITY}
                                />
                                <stop
                                    offset={`${peakPercent}%`}
                                    stopColor={color}
                                    stopOpacity={peakOpacity}
                                />
                                <stop
                                    offset="100%"
                                    stopColor={color}
                                    stopOpacity={RANGE_END_OPACITY}
                                />
                            </linearGradient>
                        )
                    )}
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
                {yTicks.map(({ value, text, scientific }) => (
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
                {showUncertainty && (
                    <g opacity={activeHover ? HOVER_MUTED_RANGES_OPACITY : 1}>
                        <g clipPath="url(#compute-chart-range-clip)">
                            <g opacity={UNFOCUSED_OPACITY}>
                                {renderRanges(unfocusedModels)}
                            </g>
                            {renderRanges(focusedModels)}
                        </g>
                        <g opacity={UNFOCUSED_OPACITY}>
                            {renderRangeOverflows(unfocusedModels)}
                        </g>
                        {renderRangeOverflows(focusedModels)}
                    </g>
                )}
                <g clipPath="url(#compute-chart-plot-clip)">
                    <g opacity={UNFOCUSED_OPACITY}>
                        {renderDots(unfocusedModels)}
                    </g>
                    {renderDots(focusedModels)}
                </g>

                {labels.map((label) => (
                    <ModelLabel
                        key={`label-${label.model.model}`}
                        label={label}
                    />
                ))}

                {showUncertainty && activeHover && (
                    <rect
                        {...getRangeProps(activeHover.model)}
                        pointerEvents="none"
                    />
                )}
                {selectedRangeEnds.map((end) => {
                    const padding = RANGE_END_LABEL_BOX_PADDING
                    const textWidth = Bounds.forText(end.text, {
                        fontSize: FONT_SIZE,
                        fontWeight: 700,
                    }).width
                    const boxWidth = textWidth + 2 * padding
                    const boxHeight = FONT_SIZE + 2 * padding
                    // A box beside the line: on its left on small screens,
                    // where the newest models' labels would run off the
                    // right, otherwise on its right. Its top edge lines up
                    // with a top end, its bottom edge with a bottom end
                    const isLeft = isSmallScreen
                    const lineOffset = RANGE_WIDTH / 2 + RANGE_END_LABEL_BOX_GAP
                    const boxX = isLeft
                        ? end.x - lineOffset - boxWidth
                        : end.x + lineOffset
                    const boxY = end.isTop ? end.y : end.y - boxHeight
                    // The hanging baseline at a top end, the alphabetic one,
                    // about 0.2 em above the text's bottom, at a bottom end
                    const textY = end.isTop
                        ? boxY + padding
                        : boxY + padding + 0.8 * FONT_SIZE
                    return (
                        <g key={end.key} pointerEvents="none">
                            {/* Legible over whatever the page has outside
                                the chart */}
                            <rect
                                x={boxX}
                                y={boxY}
                                width={boxWidth}
                                height={boxHeight}
                                rx={RANGE_END_LABEL_BOX_RADIUS}
                                fill={end.backgroundColor}
                            />
                            <text
                                x={
                                    isLeft
                                        ? boxX + boxWidth - padding
                                        : boxX + padding
                                }
                                textAnchor={isLeft ? "end" : "start"}
                                y={textY}
                                dominantBaseline={
                                    end.isTop ? "hanging" : "auto"
                                }
                                fontSize={FONT_SIZE}
                                fontWeight={700}
                                fill={end.color}
                            >
                                {end.text}
                            </text>
                        </g>
                    )
                })}
                {activeHover && (
                    <circle
                        {...getDotProps(activeHover.model)}
                        r={LABELED_POINT_RADIUS}
                        pointerEvents="none"
                    />
                )}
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
            {tooltipTarget && (
                <ComputeTooltip
                    model={tooltipTarget.model}
                    position={tooltipTarget.position}
                    containerBounds={isPinned ? undefined : { width, height }}
                    isPinned={isPinned}
                    colorBy={colorBy}
                />
            )}
        </div>
    )
}

interface ModelAtPosition {
    model: AiModel
    position: { x: number; y: number }
}

interface RangeEnd {
    key: number
    x: number
    y: number
    /** The range's upper end, as against its lower one */
    isTop: boolean
    text: string
    color: string
    backgroundColor: string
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

/** Width of a thin space in Lato, in em */
const THIN_SPACE_WIDTH = 0.125

/**
 * Estimated width of text at FONT_SIZE. The shared estimate counts characters
 * it has no width for as an "x", which is four times a thin space
 */
function getTextWidth(text: string): number {
    const thinSpaceCount = text.split("\u2009").length - 1
    return (
        Bounds.forText(text.replaceAll("\u2009", ""), { fontSize: FONT_SIZE })
            .width +
        thinSpaceCount * THIN_SPACE_WIDTH * FONT_SIZE
    )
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
function getPlotTop(
    yAxis: YAxis,
    isLog: boolean,
    plotBottom: number,
    headroom: number
): number {
    const ticks = yAxis.ticksFor(plotBottom - MIN_PLOT_TOP)
    const topTick = R.firstBy(ticks, [(tick) => tick.value, "desc"])
    if (!topTick) return MIN_PLOT_TOP
    const y = makeYScale(yAxis.domain, isLog, [
        plotBottom,
        MIN_PLOT_TOP + headroom,
    ])(topTick.value)
    const labelTop = y - FONT_SIZE / 2
    const shortfall = AXIS_TITLE_BOTTOM + TICK_LABEL_TITLE_GAP - labelTop
    return MIN_PLOT_TOP + Math.max(0, shortfall)
}

const OPTIONS_PER_DISTANCE = 4

/** Width of the y axis's title, with the log scale's suffix if isLog */
export function getAxisTitleWidth(isLog: boolean): number {
    const titleWidth = new TextWrap({
        text: AXIS_TITLE,
        maxWidth: Infinity,
        fontSize: AXIS_TITLE_FONT_SIZE,
        fontWeight: 700,
    }).width
    const suffixWidth = isLog
        ? new TextWrap({
              text: LOG_SCALE_SUFFIX,
              maxWidth: Infinity,
              fontSize: AXIS_TITLE_FONT_SIZE,
          }).width
        : 0
    return titleWidth + suffixWidth
}

function getAxisTitleBox(isLog: boolean): Box {
    return {
        x: 0,
        y: 0,
        width: getAxisTitleWidth(isLog),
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

const ARROW_TEXT_GAP = 4
const ARROW_HEAD_LENGTH = 4
/** Half the arrowhead's width: BezierArrow's heads are at 45° */
const ARROW_HEAD_HALF_WIDTH = ARROW_HEAD_LENGTH * Math.SQRT1_2
/** Least space between an arrowhead and either end of its label */
const ARROW_LABEL_INSET = 2
/**
 * How far each 1,000× arrow's handles sit from its start and end, beside the
 * arrow towards its text and along it towards its middle, as a share of its
 * length
 */
const ARROW_HANDLE_OFFSET_SHARE = 6 / 22

/** How far a curve this long bulges towards its text: ¾ of its handles' offset */
function getArrowBulge(arrowLength: number): number {
    return (3 / 4) * ARROW_HANDLE_OFFSET_SHARE * arrowLength
}
const ARROW_TEXT_REST = "more compute"
const ARROW_LINE_HEIGHT = SMALL_FONT_SIZE
/** An arrow is as long as its two lines of text */
const ARROW_LENGTH = 2 * ARROW_LINE_HEIGHT
/** Length of an arrow beside "1,000×" alone */
const ARROW_SHORT_LENGTH = 14
/** Least space between an arrow and its text and the tick labels around them */
const ARROW_MIN_LABEL_GAP = 6
/**
 * How far an arrow's text may reach left of the chart, into the frame's
 * padding, before the text moves to the arrow's right
 */
const ARROW_TEXT_OVERHANG = 8

interface ThousandfoldArrowLayout {
    labels: {
        low: number
        /** Which side of the arrow its text is on */
        side: "left" | "right"
        showsRest: boolean
        textCenterX: number
        arrowX: number
        /** The arrow's tip; arrow and text center between the two ticks */
        tipY: number
        arrowLength: number
        factor: string
        box: Box
    }[]
}

/**
 * Curved arrows spelling out that each labeled gridline is a thousand times
 * the one below: between 1,000, 1 million and 1 billion when those are in
 * view, otherwise between the lowest labels in view. Each points up at the
 * upper tick's label, centered on its power of ten where it can, and never
 * nearer than ARROW_LABEL_INSET to either end of the label. Its text,
 * "1,000×" over "more compute", sits to its left, reaching at most
 * ARROW_TEXT_OVERHANG into the frame's padding and keeping
 * ARROW_MIN_LABEL_GAP from the tick labels above and below. Otherwise a
 * shorter arrow has "1,000×" alone on its left, or on its right, in the plot.
 */
function layoutThousandfoldArrows({
    tickExponents,
    yScale,
    labelSpan,
}: {
    tickExponents: number[]
    yScale: (value: number) => number
    /** A tick label's left and right edges, and the middle of its power of ten */
    labelSpan: (value: number) => {
        left: number
        right: number
        anchor: number
    }
}): ThousandfoldArrowLayout | undefined {
    const steps = tickExponents
        .slice(0, -1)
        .map((exp, i) => [exp, tickExponents[i + 1]] as const)
    const preferred = steps.filter(([low]) => low === 3 || low === 6)
    const pairs = (preferred.length === 2 ? preferred : steps).slice(0, 2)
    if (pairs.length === 0) return undefined

    const widthOf = (text: string): number =>
        Bounds.forText(text, { fontSize: SMALL_FONT_SIZE }).width
    const labels = pairs.map(([low, high]) => {
        const factor = formatFlopInWords(10 ** (high - low), {
            significantDigits: 1,
        })
        const factorWidth = widthOf(`${factor}×`)
        const stackedWidth = Math.max(factorWidth, widthOf(ARROW_TEXT_REST))
        const span = labelSpan(10 ** high)
        const inset = ARROW_HEAD_HALF_WIDTH + ARROW_LABEL_INSET
        const minX = span.left + inset
        const maxX = span.right - inset
        /** The arrow's x with text this wide on its left, if it fits */
        const leftArrowXFor = (
            textWidth: number,
            arrowLength: number
        ): number | undefined => {
            const leastX =
                textWidth -
                ARROW_TEXT_OVERHANG +
                ARROW_TEXT_GAP +
                getArrowBulge(arrowLength)
            const x = Math.max(span.anchor, leastX, minX)
            return x <= maxX ? x : undefined
        }
        const spaceBetweenLabels =
            yScale(10 ** low) - yScale(10 ** high) - FONT_SIZE
        const hasRoomForTwoLines =
            spaceBetweenLabels - ARROW_LENGTH >= 2 * ARROW_MIN_LABEL_GAP

        const stackedX = hasRoomForTwoLines
            ? leftArrowXFor(stackedWidth, ARROW_LENGTH)
            : undefined
        const factorOnlyX =
            stackedX === undefined
                ? leftArrowXFor(factorWidth, ARROW_SHORT_LENGTH)
                : undefined
        const leftX = stackedX ?? factorOnlyX
        const side: "left" | "right" = leftX === undefined ? "right" : "left"
        const showsRest = stackedX !== undefined
        const textWidth = showsRest ? stackedWidth : factorWidth
        const arrowLength = showsRest ? ARROW_LENGTH : ARROW_SHORT_LENGTH
        const tipY =
            (yScale(10 ** low) + yScale(10 ** high)) / 2 - arrowLength / 2
        const arrowX =
            leftX ??
            R.clamp(span.anchor, { min: minX, max: Math.max(minX, maxX) })
        const toText = getArrowBulge(arrowLength) + ARROW_TEXT_GAP
        const textLeft =
            side === "left" ? arrowX - toText - textWidth : arrowX + toText
        const boxLeft = Math.min(textLeft, arrowX - 2)
        const boxRight = Math.max(textLeft + textWidth, arrowX + 2)
        return {
            low,
            side,
            showsRest,
            textCenterX: textLeft + textWidth / 2,
            arrowX,
            tipY,
            arrowLength,
            factor,
            box: {
                x: boxLeft,
                y: tipY,
                width: boxRight - boxLeft,
                height: arrowLength,
            },
        }
    })
    return { labels }
}

function ThousandfoldArrows({ layout }: { layout: ThousandfoldArrowLayout }) {
    return (
        <g pointerEvents="none">
            {layout.labels.map(
                ({
                    low,
                    side,
                    showsRest,
                    textCenterX,
                    arrowX,
                    tipY,
                    arrowLength,
                    factor,
                }) => {
                    const midY = tipY + arrowLength / 2
                    const handleOffset = ARROW_HANDLE_OFFSET_SHARE * arrowLength
                    const towardsText =
                        side === "left" ? -handleOffset : handleOffset
                    return (
                        <g key={low}>
                            <BezierArrow
                                start={{ x: arrowX, y: tipY + arrowLength }}
                                startHandleOffset={{
                                    x: towardsText,
                                    y: -handleOffset,
                                }}
                                endHandleOffset={{
                                    x: towardsText,
                                    y: handleOffset,
                                }}
                                end={{ x: arrowX, y: tipY }}
                                color={GRAY_70}
                                width={1}
                                headLength={ARROW_HEAD_LENGTH}
                                headDirection="chord"
                            />
                            <text
                                x={textCenterX}
                                y={
                                    showsRest
                                        ? midY - ARROW_LINE_HEIGHT / 2
                                        : midY
                                }
                                textAnchor="middle"
                                dominantBaseline="middle"
                                fontSize={SMALL_FONT_SIZE}
                                fill={GRAY_70}
                            >
                                <tspan fontWeight={500}>{factor}×</tspan>
                                {showsRest && (
                                    <tspan
                                        x={textCenterX}
                                        dy={ARROW_LINE_HEIGHT}
                                    >
                                        {ARROW_TEXT_REST}
                                    </tspan>
                                )}
                            </text>
                        </g>
                    )
                }
            )}
        </g>
    )
}
