import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react"

import { Bounds, getRelativeMouse } from "@ourworldindata/utils"
import { GRAY_70 } from "@ourworldindata/grapher/src/color/ColorConstants.js"
import { BezierArrow } from "@ourworldindata/grapher/src/arrows/BezierArrow.js"

import { ResponsiveContainer } from "../../../../components/ResponsiveContainer/ResponsiveContainer.js"
import { DrawnPath } from "../../../../components/DrawnPath/DrawnPath.js"
import { usePinnedTooltip } from "../../../../hooks/usePinnedTooltip.js"
import { argMax } from "../core/argMax.js"
import type { IncomeDistributionChartModel } from "../core/chartModel.js"
import { formatCurrencyLabel, formatIncome } from "../core/currency.js"
import { timeIntervalNoun } from "../core/format.js"
import type { LabelBox } from "../core/curveLabels.js"
import type {
    Currency,
    IncomeDistributionYear,
    TimeInterval,
} from "../core/types.js"
import {
    INTERNATIONAL_DOLLAR,
    WORLD_COLOR,
    WORLD_ENTITY_NAME,
} from "../core/constants.js"
import { displayEntityName } from "../core/entityLabels.js"
import { annotationTargetPoint, placeAnnotation } from "../core/annotations.js"
import {
    computeAxisTicks,
    LABELLED_MULTIPLIERS,
    LABELLED_MULTIPLIERS_NARROW,
} from "../core/axisTicks.js"
import {
    computeAreaPaths,
    computeTopLinePaths,
    computeTotalPaths,
    makeXScale,
    makeYScale,
    plotRect,
} from "../core/chartGeometry.js"
import { makeCurveTopAt } from "../core/povertyLineLabel.js"
import type { ChartPresentation } from "../core/presentation.js"
import { IncomeDistributionTooltip } from "./IncomeDistributionTooltip.js"
import {
    AreaLayer,
    CountryLabelLayer,
    DIMMED_OPACITY,
    seriesKeyOf,
} from "./chart/AreaLayer.js"
import { AxisEndLabels, XAxis } from "./chart/XAxis.js"
import {
    internationalPovertyLineAmount,
    PointerLine,
    PovertyLine,
    usePovertyLineInteraction,
    type PovertyLineText,
    type Position,
} from "./chart/PovertyLine.js"
import {
    COUNTRY_LABEL_HEADROOM,
    povertyLineObstacles,
    useChartLabels,
} from "./chart/useChartLabels.js"

export interface IncomeDistributionChartProps extends ChartPresentation {
    model: IncomeDistributionChartModel
    /** For the share below the line in the tooltip */
    yearData: IncomeDistributionYear
    currency: Currency
    timeInterval: TimeInterval
    /** Poverty line in int-$/day, null when unset */
    povertyLine: number | null
    /** Whether the line reads as the international poverty line in the current units */
    isInternationalPovertyLine: boolean
    /**
     * Called with the income to move the line to, while it's dragged or
     * moved with the arrow keys (it's added from the controls, not the plot)
     */
    onSetPovertyLine: (income: number) => void
    /** Removes the line; without it the line has no × and ignores Delete */
    onClearPovertyLine?: () => void
    /** Shared with the legend */
    hoveredEntity: string | null
    onHoverEntity: (key: string | null) => void
    /**
     * Compare-countries view: every country under the pointer (as the
     * tooltip lists them), so the legend can highlight them all
     */
    onCountriesAtPointerChange?: (keys: string[]) => void
    isNarrow: boolean
    /**
     * Boxes over the plot (in the chart's own coordinates) that the country
     * labels and the poverty line's label keep clear of, e.g. a button
     */
    obstacles?: LabelBox[]
    /**
     * A box over the plot that the country labels keep clear of, whose
     * contents don't depend on them: the overlay legend listing every
     * country
     */
    legendBox?: LabelBox
}

/** The areas while a threshold (the poverty line, or the hover line) splits them */
const FADED_OPACITY = 0.35
/** The areas behind an emphasised outline or fill (ghostSeries) */
const GHOST_OPACITY = 0.18

/** The outline label sits this far right of the peak, in px */
const OUTLINE_LABEL_OFFSET = 28
/** The emphasised outline draws itself in over this long when it appears */
const OUTLINE_DRAW_MS = 1500

export function IncomeDistributionChart(
    props: IncomeDistributionChartProps
): React.ReactElement {
    return (
        // Measured at once, before each paint: the frame settles its layout
        // (e.g. the walkthroughs' rail) just after the chart mounts, and a
        // debounced size would leave it drawn at the old one meanwhile
        <ResponsiveContainer immediate>
            {(dimensions) => (
                <IncomeDistributionChartContent {...props} {...dimensions} />
            )}
        </ResponsiveContainer>
    )
}

interface PointerState {
    /** Int-$/day under the pointer */
    income: number
    /** Relative to the chart container */
    position: Position
}

function IncomeDistributionChartContent({
    model,
    yearData,
    currency,
    timeInterval,
    povertyLine,
    isInternationalPovertyLine,
    onSetPovertyLine,
    onClearPovertyLine,
    hoveredEntity,
    onHoverEntity,
    onCountriesAtPointerChange,
    isNarrow,
    obstacles,
    legendBox,
    ghostSeries = false,
    outlineTotal,
    fillBelowLine = false,
    showSeriesLabels = true,
    axisEndLabels,
    annotations,
    povertyLineHint,
    isPovertyLineFixed = false,
    isInteractive = true,
    width,
    height,
}: IncomeDistributionChartProps & {
    width: number
    height: number
}): React.ReactElement {
    const plot = plotRect(width, height, isNarrow)
    const {
        left: plotLeft,
        right: plotRight,
        top: plotTop,
        bottom: plotBottom,
    } = plot
    const tickFontSize = isNarrow ? 11 : 12

    const incomes = model.grid.incomes
    const { isStacked } = model

    const xScale = useMemo(
        () => makeXScale(incomes, [plotLeft, plotRight]),
        [incomes, plotLeft, plotRight]
    )
    // Unstacked curves get room above them for their labels
    const yTop = isStacked
        ? plotTop
        : Math.min(plotTop + COUNTRY_LABEL_HEADROOM, plotBottom)
    const yScale = useMemo(
        () => makeYScale(model.yMax, [plotBottom, yTop]),
        [model.yMax, plotBottom, yTop]
    )

    const paths = useMemo(
        () => computeAreaPaths(model.series, incomes, xScale, yScale),
        [model.series, incomes, xScale, yScale]
    )
    const topPaths = useMemo(
        () => computeTopLinePaths(model.series, incomes, xScale, yScale),
        [model.series, incomes, xScale, yScale]
    )

    const [pointer, setPointer] = useState<PointerState | null>(null)

    // The world's line along the top of the stack, in World's colour (the
    // legend's World entry), unless a walkthrough outlines the total its own way
    const showWorldLine = isStacked && !outlineTotal

    // The top of the stack, for its outlines and the fill below the line
    const totalTop = isStacked
        ? model.series[model.series.length - 1]?.y1
        : undefined
    const needsTotalPaths =
        outlineTotal !== undefined || fillBelowLine || showWorldLine
    const totalPaths = useMemo(
        () =>
            totalTop && needsTotalPaths
                ? computeTotalPaths(totalTop, incomes, xScale, yScale)
                : undefined,
        [totalTop, needsTotalPaths, incomes, xScale, yScale]
    )
    const totalPeak = useMemo(() => {
        const i = totalTop ? argMax(totalTop) : undefined
        if (!totalTop || i === undefined) return undefined
        return { x: xScale(incomes[i]), y: yScale(totalTop[i]) }
    }, [totalTop, incomes, xScale, yScale])

    const placedAnnotations = useMemo(
        () =>
            (annotations ?? []).map((annotation) =>
                placeAnnotation(annotation, {
                    target: annotationTargetPoint(annotation.target, {
                        model,
                        xScale,
                        yScale,
                        plotTop,
                        plotBottom,
                    }),
                    width,
                })
            ),
        [annotations, model, xScale, yScale, plotTop, plotBottom, width]
    )

    const ticks = useMemo(
        () =>
            computeAxisTicks(
                xScale,
                currency,
                timeInterval,
                isNarrow ? LABELLED_MULTIPLIERS_NARROW : LABELLED_MULTIPLIERS,
                tickFontSize
            ),
        [xScale, currency, timeInterval, isNarrow, tickFontSize]
    )

    // Either line is named on its own line, with its amount below. The
    // international line is always $3 a day, whatever the chart is measured
    // in, so its amount also gives the chosen units'; a custom line's is in
    // the chosen units, e.g. "$300 per month"
    const povertyLineText = useMemo(
        (): PovertyLineText | null =>
            povertyLine === null
                ? null
                : isInternationalPovertyLine
                  ? {
                        income: povertyLine,
                        title: "International Poverty Line",
                        label: internationalPovertyLineAmount(
                            currency,
                            timeInterval
                        ),
                    }
                  : {
                        income: povertyLine,
                        title: "Custom poverty line",
                        label: `${formatIncome(povertyLine, currency, timeInterval, { short: true })} per ${timeIntervalNoun(timeInterval)}`,
                        hint: povertyLineHint,
                    },
        [
            povertyLine,
            isInternationalPovertyLine,
            currency,
            timeInterval,
            povertyLineHint,
        ]
    )

    const svgRef = useRef<SVGSVGElement>(null)

    // Touch only: a tap outside the chart or scrolling it away also ends
    // the entity highlight a tap on an area started
    const dismissPointer = useCallback(() => {
        setPointer(null)
        onHoverEntity(null)
    }, [onHoverEntity])
    const { ref: chartRef, isPinned } = usePinnedTooltip<HTMLDivElement>(
        pointer !== null,
        dismissPointer
    )

    const pointerStateFromEvent = useCallback(
        (event: { clientX: number; clientY: number }): PointerState | null => {
            if (!svgRef.current) return null
            const position = getRelativeMouse(svgRef.current, event)
            return {
                income: xScale.invert(position.x),
                position: { x: position.x, y: position.y },
            }
        },
        [xScale]
    )
    const incomeAtEvent = useCallback(
        (event: { clientX: number; clientY: number }): number | null =>
            pointerStateFromEvent(event)?.income ?? null,
        [pointerStateFromEvent]
    )
    const hidePointer = useCallback(() => setPointer(null), [])

    const {
        lineHandlers,
        isDraggingRef,
        dragStartLine,
        clearHintAt,
        setClearHintAt,
        clearPovertyLine,
    } = usePovertyLineInteraction({
        povertyLine,
        povertyLineText,
        xScale,
        incomeAtEvent,
        onSetPovertyLine,
        onClearPovertyLine,
        onDragStart: hidePointer,
    })

    const incomeXs = useMemo(
        () => incomes.map((income) => xScale(income)),
        [incomes, xScale]
    )

    // The top of what's drawn, for the poverty line's label to cover as
    // little of as it can: the stack's top, or the highest country's curve
    const curveTopAt = useMemo(() => {
        const tops = isStacked
            ? (model.series[model.series.length - 1]?.y1 ?? [])
            : incomes.map((_, i) =>
                  Math.max(0, ...model.series.map((s) => s.y1[i]))
              )
        return makeCurveTopAt(
            incomeXs,
            tops.map((y) => yScale(y))
        )
    }, [isStacked, model.series, incomes, incomeXs, yScale])

    const { regionLabels, countryLabels, countryLabelFontSize } =
        useChartLabels({
            model,
            xScale,
            yScale,
            plot,
            width,
            isNarrow,
            showSeriesLabels,
            ghostSeries,
            lineForLabels: dragStartLine ?? povertyLineText,
            hasClearButton: onClearPovertyLine !== undefined,
            obstacles,
            legendBox,
            curveTopAt,
        })

    const povertyLineLabelObstacles = useMemo(
        () => povertyLineObstacles(obstacles, legendBox),
        [obstacles, legendBox]
    )

    const seriesColors = useMemo(
        () => new Map(model.series.map((s) => [s.key, s.color])),
        [model.series]
    )

    // World is what's pointed at when it's hovered in the legend, or when the
    // tooltip shows its figures (hovering the global view off any region,
    // without a poverty line): then only the World line stands out
    const isWorldTarget =
        showWorldLine &&
        (hoveredEntity === WORLD_ENTITY_NAME ||
            (hoveredEntity === null &&
                pointer !== null &&
                povertyLine === null))

    // Compare-countries view: every country whose area the pointer is
    // inside, as overlapping areas are all under it at once
    const countriesAtPointer = useMemo((): string[] => {
        if (isStacked || !pointer) return []
        const { x, y } = pointer.position
        const i = incomeXs.findIndex((px) => px >= x)
        if (i < 0 || y > plotBottom) return []
        return model.series
            .filter((s) => {
                const yVal =
                    i === 0
                        ? s.y1[0]
                        : s.y1[i - 1] +
                          ((x - incomeXs[i - 1]) /
                              (incomeXs[i] - incomeXs[i - 1])) *
                              (s.y1[i] - s.y1[i - 1])
                return y >= yScale(yVal)
            })
            .map((s) => s.key)
    }, [isStacked, pointer, incomeXs, yScale, plotBottom, model.series])

    const countriesAtPointerId = countriesAtPointer.join("\n")
    useEffect(() => {
        onCountriesAtPointerChange?.(
            countriesAtPointerId ? countriesAtPointerId.split("\n") : []
        )
        return () => onCountriesAtPointerChange?.([])
    }, [countriesAtPointerId, onCountriesAtPointerChange])

    // A region (hovered in the legend or on the plot) is the target
    const isWorldDimmed =
        hoveredEntity !== null && hoveredEntity !== WORLD_ENTITY_NAME

    // Series the hovered entity covers: itself, or the countries of a hovered
    // region; none, so every area dims, when World is the target. Keyed on
    // the countries' id rather than the array, which is new on every pointer
    // move, so the memoised area layers only redraw when the set changes
    const highlightedKeys = useMemo(() => {
        if (isWorldTarget) return new Set<string>()
        // Every country the tooltip lists
        if (countriesAtPointerId)
            return new Set(countriesAtPointerId.split("\n"))
        if (hoveredEntity === null) return undefined
        const keys = new Set(
            model.series
                .filter(
                    (series) =>
                        series.key === hoveredEntity ||
                        series.region === hoveredEntity
                )
                .map((series) => series.key)
        )
        return keys.size > 0 ? keys : undefined
    }, [model.series, hoveredEntity, isWorldTarget, countriesAtPointerId])

    // The plot only: outside it (over the axis or margins) there's no hover
    // line or tooltip
    const plotPointerFromEvent = useCallback(
        (event: { clientX: number; clientY: number }): PointerState | null => {
            const state = pointerStateFromEvent(event)
            if (!state) return null
            const { x, y } = state.position
            return x >= plotLeft &&
                x <= plotRight &&
                y >= plotTop &&
                y <= plotBottom
                ? state
                : null
        },
        [pointerStateFromEvent, plotLeft, plotRight, plotTop, plotBottom]
    )
    // Touch: a finger put down on the plot drags the hover line along with
    // it (the SVG lets horizontal drags through, see touch-action in
    // IncomeDistributionChart.scss), staying on the plot if it strays outside
    const scrubbingPointerIdRef = useRef<number | null>(null)
    const scrubPointerFromEvent = useCallback(
        (event: { clientX: number; clientY: number }): PointerState | null => {
            const state = pointerStateFromEvent(event)
            if (!state) return null
            const x = Math.min(Math.max(state.position.x, plotLeft), plotRight)
            const y = Math.min(Math.max(state.position.y, plotTop), plotBottom)
            return {
                income: xScale.invert(x),
                position: { x, y },
            }
        },
        [
            pointerStateFromEvent,
            plotLeft,
            plotRight,
            plotTop,
            plotBottom,
            xScale,
        ]
    )
    const handlePointerMove = useCallback(
        (event: React.PointerEvent<SVGSVGElement>) => {
            if (isDraggingRef.current) return
            if (event.pointerType === "mouse")
                setPointer(plotPointerFromEvent(event))
            else if (scrubbingPointerIdRef.current === event.pointerId)
                setPointer(scrubPointerFromEvent(event))
        },
        [plotPointerFromEvent, scrubPointerFromEvent, isDraggingRef]
    )
    const handlePointerUp = useCallback(
        (event: React.PointerEvent<SVGSVGElement>) => {
            if (scrubbingPointerIdRef.current === event.pointerId)
                scrubbingPointerIdRef.current = null
        },
        []
    )
    const handlePointerLeave = useCallback(
        (event: React.PointerEvent<SVGSVGElement>) => {
            // On touch devices, dismissal is handled by usePinnedTooltip
            if (event.pointerType === "mouse") setPointer(null)
        },
        []
    )
    const handlePointerDown = useCallback(
        (event: React.PointerEvent<SVGSVGElement>) => {
            if (event.pointerType === "mouse") return
            // With a poverty line set, a tap adds no second line beside it:
            // touch screens show the hover line only when there's none
            if (povertyLine !== null) return
            const state = plotPointerFromEvent(event)
            setPointer(state)
            if (state) {
                scrubbingPointerIdRef.current = event.pointerId
                event.currentTarget.setPointerCapture(event.pointerId)
            }
        },
        [plotPointerFromEvent, povertyLine]
    )

    // Entity hover, delegated from the area paths via their data-key
    const handleAreaPointerOver = useCallback(
        (event: React.PointerEvent<SVGGElement>) => {
            if (event.pointerType !== "mouse") return
            const key = seriesKeyOf(event.target)
            if (key !== null) onHoverEntity(key)
        },
        [onHoverEntity]
    )
    const handleAreaPointerLeave = useCallback(
        (event: React.PointerEvent<SVGGElement>) => {
            if (event.pointerType === "mouse") onHoverEntity(null)
        },
        [onHoverEntity]
    )
    const handleAreaPointerDown = useCallback(
        (event: React.PointerEvent<SVGGElement>) => {
            if (event.pointerType === "mouse") return
            const key = seriesKeyOf(event.target)
            if (key !== null) onHoverEntity(key === hoveredEntity ? null : key)
        },
        [onHoverEntity, hoveredEntity]
    )

    const chartId = useId().replace(/[^a-zA-Z0-9_-]/g, "")
    const clipPathId = `income-distribution-highlight-${chartId}`
    const plotClipId = `income-distribution-plot-${chartId}`

    const hoveredIncome = pointer?.income ?? null
    const threshold = povertyLine ?? hoveredIncome
    const thresholdX = threshold !== null ? xScale(threshold) : null
    const [minIncome, maxIncome] = xScale.domain()

    const containerBounds = useMemo(
        () => new Bounds(0, 0, width, height),
        [width, height]
    )

    // The tooltip's entities: World or a region hovered in the legend
    // (global view), or the countries under the pointer
    const tooltipEntities = useMemo(() => {
        if (isStacked) {
            const key = hoveredEntity ?? WORLD_ENTITY_NAME
            return [
                {
                    key,
                    color:
                        key === WORLD_ENTITY_NAME
                            ? WORLD_COLOR
                            : seriesColors.get(key),
                },
            ]
        }
        // Right on an outline the geometry may miss the hovered area
        const keys =
            countriesAtPointer.length > 0 || hoveredEntity === null
                ? countriesAtPointer
                : [hoveredEntity]
        return keys.map((key) => ({ key, color: seriesColors.get(key) }))
    }, [isStacked, hoveredEntity, countriesAtPointer, seriesColors])

    const noun = timeIntervalNoun(timeInterval)
    const ariaLabel = isStacked
        ? `Distribution of the world population by income per ${noun} in ${yearData.year}, stacked by world region, on a logarithmic income axis.`
        : `Distribution of income per ${noun} in ${yearData.year} in ${model.legend.map((entry) => entry.key).join(", ")}, on a logarithmic income axis.`

    return (
        <div ref={chartRef} className="income-distribution-chart">
            <svg
                ref={svgRef}
                className="income-distribution-chart__svg"
                width={width}
                height={height}
                // Not "img", which would hide the poverty line's slider and
                // its remove button from assistive tech
                role="group"
                aria-label={ariaLabel}
                onPointerMove={isInteractive ? handlePointerMove : undefined}
                onPointerLeave={isInteractive ? handlePointerLeave : undefined}
                onPointerDown={isInteractive ? handlePointerDown : undefined}
                onPointerUp={isInteractive ? handlePointerUp : undefined}
                onPointerCancel={isInteractive ? handlePointerUp : undefined}
                style={isInteractive ? undefined : { cursor: "default" }}
            >
                <defs>
                    <clipPath id={plotClipId}>
                        <rect
                            x={plotLeft}
                            y={0}
                            width={Math.max(plotRight - plotLeft, 0)}
                            // The baseline's stroke reaches a little below
                            height={plotBottom + 2}
                        />
                    </clipPath>
                    <clipPath id={clipPathId}>
                        <rect
                            x={0}
                            y={0}
                            width={Math.max(thresholdX ?? width, 0)}
                            height={height}
                        />
                    </clipPath>
                </defs>

                <XAxis
                    ticks={ticks}
                    xScale={xScale}
                    plotTop={plotTop}
                    plotBottom={plotBottom}
                    plotLeft={plotLeft}
                    plotRight={plotRight}
                    fontSize={tickFontSize}
                    isNarrow={isNarrow}
                    per={noun}
                    currencyLabel={
                        currency.code === INTERNATIONAL_DOLLAR.code
                            ? "international-$"
                            : formatCurrencyLabel(currency)
                    }
                />

                {/* What's drawn from the data stays inside the plot, whatever
                    size it was laid out for */}
                <g clipPath={`url(#${plotClipId})`}>
                    <g
                        className="income-distribution-chart__areas"
                        opacity={
                            ghostSeries
                                ? GHOST_OPACITY
                                : thresholdX !== null
                                  ? FADED_OPACITY
                                  : 1
                        }
                        onPointerOver={
                            isInteractive ? handleAreaPointerOver : undefined
                        }
                        onPointerLeave={
                            isInteractive ? handleAreaPointerLeave : undefined
                        }
                        onPointerDown={
                            isInteractive ? handleAreaPointerDown : undefined
                        }
                    >
                        <AreaLayer
                            series={model.series}
                            paths={paths}
                            topPaths={topPaths}
                            isStacked={isStacked}
                            highlightedKeys={highlightedKeys}
                            xScale={xScale}
                            plotTop={plotTop}
                            plotBottom={plotBottom}
                            maskIdBase={`${clipPathId}-fade`}
                        />
                    </g>
                    {fillBelowLine && totalPaths && povertyLine !== null && (
                        <path
                            className="income-distribution-chart__fill-below-line"
                            d={totalPaths.area}
                            fill={WORLD_COLOR}
                            clipPath={`url(#${clipPathId})`}
                            pointerEvents="none"
                        />
                    )}
                    {thresholdX !== null && !ghostSeries && (
                        <g
                            className="income-distribution-chart__areas income-distribution-chart__areas--highlight"
                            clipPath={`url(#${clipPathId})`}
                        >
                            <AreaLayer
                                series={model.series}
                                paths={paths}
                                topPaths={topPaths}
                                isStacked={isStacked}
                                highlightedKeys={highlightedKeys}
                                xScale={xScale}
                                plotTop={plotTop}
                                plotBottom={plotBottom}
                                maskIdBase={`${clipPathId}-fade-highlight`}
                            />
                        </g>
                    )}

                    {showWorldLine && totalPaths && (
                        // Faded right of the hover or poverty line, like the
                        // areas: a faded copy, and a full one clipped to its left
                        <g
                            className="income-distribution-chart__world-line"
                            // Dimmed like the areas while a region is the target
                            opacity={isWorldDimmed ? DIMMED_OPACITY : undefined}
                            fill="none"
                            stroke={WORLD_COLOR}
                            strokeWidth={2}
                            strokeLinejoin="round"
                            pointerEvents="none"
                        >
                            <path
                                d={totalPaths.outline}
                                opacity={
                                    thresholdX !== null ? FADED_OPACITY : 1
                                }
                            />
                            {thresholdX !== null && (
                                <path
                                    d={totalPaths.outline}
                                    clipPath={`url(#${clipPathId})`}
                                />
                            )}
                        </g>
                    )}

                    {outlineTotal && totalPaths && totalPeak && (
                        <g
                            className="income-distribution-chart__outline"
                            pointerEvents="none"
                        >
                            <DrawnPath
                                d={totalPaths.outline}
                                durationMs={OUTLINE_DRAW_MS}
                                fill="none"
                                stroke={WORLD_COLOR}
                                strokeWidth={2}
                                strokeLinejoin="round"
                            />
                            {/* Once the outline has drawn itself */}
                            <g className="income-distribution-chart__outline-extras">
                                {outlineTotal.label && (
                                    <text
                                        className="income-distribution-chart__outline-label"
                                        x={totalPeak.x + OUTLINE_LABEL_OFFSET}
                                        y={totalPeak.y}
                                        dy="0.71em"
                                        fontSize={isNarrow ? 13 : 14}
                                        fill={WORLD_COLOR}
                                    >
                                        {outlineTotal.label}
                                    </text>
                                )}
                            </g>
                        </g>
                    )}
                </g>

                {axisEndLabels && (
                    <AxisEndLabels
                        {...axisEndLabels}
                        plotLeft={plotLeft}
                        plotRight={plotRight}
                        y={plotBottom - 8}
                        fontSize={isNarrow ? 12 : 14}
                    />
                )}

                {placedAnnotations.map(
                    ({ key, arrow }) =>
                        arrow && (
                            <BezierArrow
                                key={key}
                                className="income-distribution-chart__annotation-arrow"
                                {...arrow}
                                color={GRAY_70}
                                width={1}
                            />
                        )
                )}

                {regionLabels.map((label) => (
                    <text
                        key={label.region}
                        className="income-distribution-chart__region-label"
                        x={label.x}
                        y={label.y}
                        fontSize={label.fontSize}
                        textAnchor="middle"
                        dominantBaseline="central"
                    >
                        {displayEntityName(label.region)}
                    </text>
                ))}

                {countryLabels && (
                    <g
                        className="income-distribution-chart__country-labels"
                        onPointerOver={
                            isInteractive ? handleAreaPointerOver : undefined
                        }
                        onPointerLeave={
                            isInteractive ? handleAreaPointerLeave : undefined
                        }
                        onPointerDown={
                            isInteractive ? handleAreaPointerDown : undefined
                        }
                    >
                        <CountryLabelLayer
                            labels={countryLabels.labels}
                            colors={seriesColors}
                            fontSize={countryLabelFontSize}
                            highlightedKeys={highlightedKeys}
                        />
                    </g>
                )}

                {povertyLine !== null && povertyLineText && (
                    <PovertyLine
                        x={xScale(povertyLine)}
                        plotTop={plotTop}
                        plotBottom={plotBottom}
                        width={width}
                        obstacles={povertyLineLabelObstacles}
                        title={povertyLineText.title}
                        label={povertyLineText.label}
                        hint={povertyLineText.hint}
                        isFixed={isPovertyLineFixed}
                        valueNow={povertyLine}
                        valueMin={minIncome}
                        valueMax={maxIncome}
                        handlers={lineHandlers}
                        onClear={clearPovertyLine}
                        onClearHintChange={setClearHintAt}
                        curveTopAt={curveTopAt}
                    />
                )}

                {hoveredIncome !== null && (
                    <PointerLine
                        x={xScale(hoveredIncome)}
                        plotTop={plotTop}
                        plotBottom={plotBottom}
                        width={width}
                        fontSize={tickFontSize}
                        label={formatIncome(
                            hoveredIncome,
                            currency,
                            timeInterval
                        )}
                    />
                )}
            </svg>

            {/* With a line set, its figure is fixed by the line and the
                legend already shows it. In the compare-countries view off
                any country, there's no figure that matches what's drawn */}
            {pointer && povertyLine === null && tooltipEntities.length > 0 && (
                <IncomeDistributionTooltip
                    position={pointer.position}
                    containerBounds={containerBounds}
                    isPinned={isPinned}
                    onDismiss={dismissPointer}
                    line={pointer.income}
                    entities={tooltipEntities}
                    asList={!isStacked}
                    yearData={yearData}
                    currency={currency}
                    timeInterval={timeInterval}
                />
            )}

            {placedAnnotations.map(({ key, content, style }) => (
                <div
                    key={key}
                    className="income-distribution-chart__annotation"
                    style={style}
                >
                    {content}
                </div>
            ))}

            {clearHintAt && (
                <div
                    className="income-distribution-hint"
                    style={{ left: clearHintAt.x, top: clearHintAt.y }}
                    aria-hidden
                >
                    Remove poverty line
                </div>
            )}
        </div>
    )
}
