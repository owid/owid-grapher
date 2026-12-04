import { useMemo } from "react"
import * as R from "remeda"
import { useMediaQuery } from "usehooks-ts"

import {
    AiModel,
    ColorBy,
    NARROW_BREAKPOINT,
    SMALL_SCREEN_MEDIA_QUERY,
    YScaleType,
} from "../core/constants.js"
import { COLOR_SCHEMES, REPORTED_BY_DEVELOPER } from "../core/colorSchemes.js"
import { formatYTickLabel, getYAxis } from "../core/yAxis.js"
import {
    getAxisTitleBox,
    getTextWidth,
    layOutPlot,
} from "../core/plotLayout.js"
import { layoutModelLabels } from "../core/modelLabels.js"
import { layoutThousandfoldArrows } from "../core/thousandfoldArrows.js"
import { getRangeEndsOutsidePlot, makeModelMarks } from "../core/modelMarks.js"
import { findModelAt } from "../core/findModelAt.js"
import { useActiveModel } from "../core/useActiveModel.js"
import { hasRangeAbove } from "../core/uncertainty.js"
import { ActiveModel } from "./ActiveModel.js"
import { ChartXAxis } from "./ChartXAxis.js"
import { ChartYAxis } from "./ChartYAxis.js"
import { ComputeChartDefs } from "./ComputeChartDefs.js"
import { ComputeTooltip } from "./ComputeTooltip.js"
import { ModelDots } from "./ModelDots.js"
import { ModelLabels } from "./ModelLabels.js"
import { UncertaintyRanges } from "./UncertaintyRanges.js"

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
    const {
        plot,
        yTop,
        xScale,
        yScale,
        hasZeroLine,
        xLabelGap,
        yTicks,
        yearTicks,
    } = layOutPlot({
        width,
        height,
        yAxis,
        isLog,
        xDomain,
        hasCutRange:
            showUncertainty && hasRangeAbove(visibleModels, yAxis.domain[1]),
    })
    const [yMin, yMax] = yAxis.domain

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

    const scales = { xScale, yScale, plot, colorBy }
    const isActivatable = (model: AiModel): boolean =>
        visibleModels.includes(model) && isInFocus(model) && isInPlot(model)
    /** Whether a click keeps the model active: only when its range runs past the plot */
    const isSelectable = (model: AiModel): boolean =>
        showUncertainty && getRangeEndsOutsidePlot(model, scales).length > 0
    const {
        svgRef,
        containerRef,
        hover,
        isPinned,
        activeSelection,
        activeHover,
        tooltipTarget,
        onMouseMove,
        onClick,
        onMouseLeave,
    } = useActiveModel({
        findModelAt: (x, y) =>
            findModelAt(x, y, {
                models: visibleModels.filter(
                    (model) => isInFocus(model) && isInPlot(model)
                ),
                xScale,
                yScale,
                plot,
                showUncertainty,
            }),
        isActivatable,
        isSelectable,
    })

    // The selected range's ends beyond the plot are labeled there, while no
    // other dot is hovered
    const selectedRangeEnds =
        activeSelection && activeHover?.model === activeSelection.model
            ? getRangeEndsOutsidePlot(activeSelection.model, scales)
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
    const unfocusedModels = sortedModels.filter((m) => !isInFocus(m))
    const focusedModels = sortedModels.filter(isInFocus)

    const marks = makeModelMarks({
        ...scales,
        yTop,
        isLog,
        activeModels: new Set(
            [activeHover?.model, activeSelection?.model].filter(
                (model) => model !== undefined
            )
        ),
        labeledDots,
    })

    return (
        <div ref={containerRef} className="compute-chart">
            <svg
                ref={svgRef}
                width={width}
                height={height}
                viewBox={`0 0 ${width} ${height}`}
                onMouseMove={onMouseMove}
                onClick={onClick}
                onMouseLeave={onMouseLeave}
                style={{
                    cursor:
                        hover && isSelectable(hover.model)
                            ? "pointer"
                            : undefined,
                }}
                role="img"
                aria-label={`Scatter plot of the computation used to train notable AI models over time, on a ${isLog ? "logarithmic" : "linear"} scale`}
            >
                <ComputeChartDefs
                    plot={plot}
                    yTop={yTop}
                    rangeGradients={
                        showUncertainty
                            ? marks.listRangeGradients(visibleModels)
                            : []
                    }
                />
                <ChartYAxis
                    yAxis={yAxis}
                    ticks={yTicks}
                    plot={plot}
                    yScale={yScale}
                    isLog={isLog}
                    arrows={arrows}
                />
                <ChartXAxis
                    years={yearTicks}
                    plot={plot}
                    xScale={xScale}
                    hasZeroLine={hasZeroLine}
                    labelGap={xLabelGap}
                />
                {showUncertainty && (
                    <UncertaintyRanges
                        focusedModels={focusedModels}
                        unfocusedModels={unfocusedModels}
                        marks={marks}
                        isMuted={activeHover !== undefined}
                    />
                )}
                <ModelDots
                    focusedModels={focusedModels}
                    unfocusedModels={unfocusedModels}
                    marks={marks}
                />
                <ModelLabels labels={labels} />
                {activeSelection &&
                    activeSelection.model !== activeHover?.model && (
                        <ActiveModel
                            model={activeSelection.model}
                            marks={marks}
                            rangeEnds={[]}
                            showRange={showUncertainty}
                            isLeft={isSmallScreen}
                        />
                    )}
                {activeHover && (
                    <ActiveModel
                        model={activeHover.model}
                        marks={marks}
                        rangeEnds={selectedRangeEnds}
                        showRange={showUncertainty}
                        isLeft={isSmallScreen}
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
