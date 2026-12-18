import { useMemo } from "react"
import * as R from "remeda"
import { useMediaQuery } from "usehooks-ts"

import { isTouchDevice } from "@ourworldindata/utils"

import {
    AiModel,
    ColorBy,
    NARROW_BREAKPOINT,
    SMALL_SCREEN_MEDIA_QUERY,
    YScaleType,
} from "../core/constants.js"
import { COLOR_SCHEMES, REPORTED_BY_DEVELOPER } from "../core/colorSchemes.js"
import { getYAxis } from "../core/yAxis.js"
import { getAxisTitleBox, layOutPlot, PlotLayout } from "../core/plotLayout.js"
import { layoutModelLabels, ModelLabelPlacement } from "../core/modelLabels.js"
import {
    layoutThousandfoldArrows,
    ThousandfoldArrow,
} from "../core/thousandfoldArrows.js"
import {
    getRangeEndsOutsidePlot,
    getRangeTopMultiple,
    makeModelMarks,
    ModelMarks,
} from "../core/modelMarks.js"
import { findModelAt, ModelPosition } from "../core/findModelAt.js"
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

interface ComputeChartProps {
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
    /** Whether a click draws a range cut off at the plot in full, with a note in the tooltip */
    canRevealRanges: boolean
    /** Model names to label, most important first */
    labeledModels: string[]
    /** A legend group to bring forward; the others fade */
    focusedGroup?: string
}

export function ComputeChart(props: ComputeChartProps) {
    const {
        width,
        height,
        models,
        colorBy,
        yScaleType,
        xDomain,
        yBounds: { min: yMin, max: yMax },
        showUncertainty,
        canRevealRanges,
        labeledModels,
        focusedGroup,
    } = props
    const isSmallScreen = useMediaQuery(SMALL_SCREEN_MEDIA_QUERY)

    const layout = useMemo(
        () =>
            layOutComputeChart({
                width,
                height,
                models,
                colorBy,
                yScaleType,
                xDomain,
                yBounds: { min: yMin, max: yMax },
                showUncertainty,
                labeledModels,
                focusedGroup,
            }),
        [
            width,
            height,
            models,
            colorBy,
            yScaleType,
            xDomain,
            yMin,
            yMax,
            showUncertainty,
            labeledModels,
            focusedGroup,
        ]
    )
    const {
        isLog,
        visibleModels,
        plot,
        yTop,
        xScale,
        yScale,
        hasZeroLine,
        xLabelGap,
        yTicks,
        yGridValues,
        yearTicks,
        yAxisMax,
        arrows,
        labels,
        interactiveDots,
        focusedModels,
        unfocusedModels,
        marks,
    } = layout

    const interactiveModels = new Set(interactiveDots.map((dot) => dot.model))
    const scales = { xScale, yScale, plot }
    /**
     * Whether a click keeps the model active and draws its range in full:
     * only on desktop, when its range runs past the plot
     */
    const isSelectable = (model: AiModel): boolean =>
        canRevealRanges &&
        !isTouchDevice() &&
        showUncertainty &&
        getRangeEndsOutsidePlot(model, scales).length > 0
    const {
        svgRef,
        containerRef,
        hover,
        isPinned,
        activeModels,
        tooltipTarget,
        onMouseMove,
        onClick,
        onMouseLeave,
    } = useActiveModel({
        findModelAt: (x, y) =>
            findModelAt(x, y, {
                dots: interactiveDots,
                yScale,
                plot,
                showUncertainty,
            }),
        isActivatable: (model) => interactiveModels.has(model),
        isSelectable,
    })
    const activeModelSet = new Set(activeModels.map(({ model }) => model))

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
                            ? marks.listRangeGradients(
                                  visibleModels,
                                  activeModelSet
                              )
                            : []
                    }
                />
                <ChartYAxis
                    ticks={yTicks}
                    gridValues={yGridValues}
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
                        activeModels={activeModelSet}
                    />
                )}
                <ModelDots
                    focusedModels={focusedModels}
                    unfocusedModels={unfocusedModels}
                    marks={marks}
                    activeModels={activeModelSet}
                />
                <ModelLabels labels={labels} />
                {activeModels.map(
                    ({ model, showsFullRange, showsRangeEnds }) => (
                        <ActiveModel
                            key={`${model.model}-${model.date.getTime()}`}
                            model={model}
                            marks={marks}
                            colorBy={colorBy}
                            rangeEnds={
                                showsRangeEnds
                                    ? getRangeEndsOutsidePlot(model, scales)
                                    : []
                            }
                            showRange={showUncertainty}
                            showFullRange={showsFullRange}
                            isLeft={isSmallScreen}
                        />
                    )
                )}
            </svg>
            {tooltipTarget && (
                <ComputeTooltip
                    model={tooltipTarget.model}
                    position={tooltipTarget.position}
                    containerBounds={isPinned ? undefined : { width, height }}
                    isPinned={isPinned}
                    colorBy={colorBy}
                    isRangeRevealed={activeModels.some(
                        ({ model, showsFullRange }) =>
                            model === tooltipTarget.model && showsFullRange
                    )}
                    rangeTopMultiple={
                        canRevealRanges && showUncertainty && !isLog
                            ? getRangeTopMultiple(
                                  tooltipTarget.model,
                                  scales,
                                  yAxisMax
                              )
                            : undefined
                    }
                />
            )}
        </div>
    )
}

interface ComputeChartLayout extends PlotLayout {
    isLog: boolean
    /** The y axis's top value */
    yAxisMax: number
    visibleModels: AiModel[]
    arrows: ThousandfoldArrow[]
    labels: ModelLabelPlacement[]
    interactiveDots: ModelPosition[]
    focusedModels: AiModel[]
    unfocusedModels: AiModel[]
    marks: ModelMarks
}

/** Everything about the chart that doesn't change as the pointer moves */
function layOutComputeChart({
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
}: Omit<ComputeChartProps, "canRevealRanges">): ComputeChartLayout {
    const isNarrow = width < NARROW_BREAKPOINT
    const isLog = yScaleType === "log"
    const [domainStart, domainEnd] = xDomain

    const visibleModels = models.filter(
        (m) => m.year >= domainStart && m.year < domainEnd
    )
    const isInFocus = (model: AiModel): boolean =>
        !focusedGroup || COLOR_SCHEMES[colorBy].groupOf(model) === focusedGroup

    const yAxis = getYAxis({
        values: visibleModels.map((m) => m.trainingComputeFlop),
        yScaleType,
        yBounds,
        isNarrow,
    })
    const plotLayout = layOutPlot({
        width,
        height,
        yAxis,
        isLog,
        xDomain,
        hasCutRange:
            showUncertainty && hasRangeAbove(visibleModels, yAxis.domain[1]),
    })
    const { plot, yTop, xScale, yScale, yTicks } = plotLayout
    const yMax = yAxis.domain[1]

    const arrows = isLog
        ? layoutThousandfoldArrows({ ticks: yTicks, yScale })
        : []

    const interactiveDots: ModelPosition[] = visibleModels
        .filter(isInFocus)
        .map((model) => ({
            model,
            x: xScale(model.year),
            y: yScale(model.trainingComputeFlop),
        }))
        .filter(({ y }) => y >= yTop - 1 && y <= plot.bottom + 1)

    const labels = layoutModelLabels({
        models: interactiveDots
            .map(({ model }) => model)
            .filter((m) => isLog || m.trainingComputeFlop >= 0.03 * yMax),
        labeledModels,
        dots: interactiveDots,
        xScale,
        yScale,
        plot,
        obstacles: [
            getAxisTitleBox(isLog),
            ...arrows.map((arrow) => arrow.box),
        ],
        padding: isLog ? 2 : 6,
    })
    const labeledDots = new Set(labels.map((label) => label.model))

    const sortedModels = R.sortBy(
        visibleModels,
        (m) => (labeledDots.has(m) ? 1 : 0),
        (m) => (m.reporting === REPORTED_BY_DEVELOPER ? 1 : 0),
        (m) => m.trainingComputeFlop
    )

    return {
        ...plotLayout,
        isLog,
        yAxisMax: yMax,
        visibleModels,
        arrows,
        labels,
        interactiveDots,
        focusedModels: sortedModels.filter(isInFocus),
        unfocusedModels: sortedModels.filter((m) => !isInFocus(m)),
        marks: makeModelMarks({
            xScale,
            yScale,
            plot,
            yTop,
            colorBy,
            isLog,
            labeledDots,
        }),
    }
}
