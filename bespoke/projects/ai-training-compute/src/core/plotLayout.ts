import * as R from "remeda"
import { scaleLinear, ScaleLinear, scaleLog } from "d3-scale"

import { Box } from "@ourworldindata/types"
import { Bounds } from "@ourworldindata/utils"
import { TextWrap } from "@ourworldindata/components"

import { FONT_SIZE } from "./constants.js"
import { getYearTicks } from "./axes.js"
import { formatYTickLabel, YAxis, YTick } from "./yAxis.js"

/** Space between the y tick labels and the plot, in px */
const Y_TICK_LABEL_GAP = 6
/** Space left of the widest y tick label, in px */
const Y_TICK_LABEL_INSET = 2
/** Space between the y axis and the start of the time axis, in px */
const X_AXIS_INSET = 16
/** Distance from the plot's bottom edge to the year labels, in px */
const X_LABEL_GAP_BELOW_TICKS = 8
const X_LABEL_GAP_BELOW_GRIDLINE = 16
export const AXIS_TITLE = "Training compute, in FLOP"
export const AXIS_TITLE_FONT_SIZE = FONT_SIZE + 1
export const LOG_SCALE_SUFFIX = " — logarithmic scale"
/** Bottom of the axis title's descenders */
const AXIS_TITLE_BOTTOM = FONT_SIZE + 3
/** Least space between the axis title and the top tick's label */
const TICK_LABEL_TITLE_GAP = 16
const MIN_PLOT_TOP = FONT_SIZE + 18
/**
 * How far the y axis runs past its top value when a range is cut off, for
 * that range to continue dashed
 */
const Y_HEADROOM = 32

/** Where a y tick's label sits, in px */
export interface YTickLabelSpan {
    left: number
    right: number
    /** The middle of its power of ten, or of the whole label without one */
    anchor: number
}

export interface PlacedYTick extends YTick {
    labelSpan: YTickLabelSpan
}

export interface PlotLayout {
    plot: Bounds
    /** Where the y axis's top value sits, below any headroom */
    yTop: number
    xScale: ScaleLinear<number, number>
    yScale: (value: number) => number
    /** Whether the y axis starts at 0, with a solid baseline */
    hasZeroLine: boolean
    /** Distance from the plot's bottom edge to the year labels */
    xLabelGap: number
    yTicks: PlacedYTick[]
    yGridValues: number[]
    yearTicks: number[]
}

/**
 * The plot's box inside the chart, with room for the tick labels on the left,
 * the year labels below and the axis title above, and the scales and ticks
 * that go with it
 */
export function layOutPlot({
    width,
    height,
    yAxis,
    isLog,
    xDomain,
    hasCutRange,
}: {
    width: number
    height: number
    yAxis: YAxis
    isLog: boolean
    xDomain: [number, number]
    /** Whether a range runs past the top of the y axis */
    hasCutRange: boolean
}): PlotLayout {
    const hasZeroLine = yAxis.domain[0] === 0
    const xLabelGap = hasZeroLine
        ? X_LABEL_GAP_BELOW_TICKS
        : X_LABEL_GAP_BELOW_GRIDLINE
    const plotBottom = height - (xLabelGap + FONT_SIZE + 8)
    const yHeadroom = hasCutRange ? Y_HEADROOM : 0
    const { plotTop, ticks } = layOutYTicks(yAxis, isLog, plotBottom, yHeadroom)
    const tickLabelWidth = Math.max(
        0,
        ...ticks.map((tick) => getTextWidth(formatYTickLabel(tick)))
    )
    const plotLeft = Y_TICK_LABEL_INSET + tickLabelWidth + Y_TICK_LABEL_GAP
    const plot = new Bounds(
        plotLeft,
        plotTop,
        Math.max(0, width - plotLeft - 10),
        Math.max(0, plotBottom - plotTop)
    )

    // Inset from the y axis so the first year's label can center on it
    const xRangeLeft = plot.left + X_AXIS_INSET
    const xScale = scaleLinear().domain(xDomain).range([xRangeLeft, plot.right])
    const yTop = plot.top + yHeadroom
    const yScale = makeYScale(yAxis.domain, isLog, [plot.bottom, yTop])
    const yTicks = placeYTickLabels(ticks, plot.left - Y_TICK_LABEL_GAP)

    return {
        plot,
        yTop,
        xScale,
        yScale,
        hasZeroLine,
        xLabelGap,
        yTicks,
        yGridValues: yAxis.gridValues ?? yTicks.map((tick) => tick.value),
        yearTicks: getYearTicks(xDomain, plot.right - xRangeLeft),
    }
}

/** Width of a thin space in Lato, in em */
const THIN_SPACE_WIDTH = 0.125

/**
 * Estimated width of text at FONT_SIZE. The shared estimate counts characters
 * it has no width for as an "x", which is four times a thin space
 */
export function getTextWidth(text: string): number {
    const thinSpaceCount = text.split(" ").length - 1
    return (
        Bounds.forText(text.replaceAll(" ", ""), { fontSize: FONT_SIZE })
            .width +
        thinSpaceCount * THIN_SPACE_WIDTH * FONT_SIZE
    )
}

/** Tick labels right-aligned at `right` */
function placeYTickLabels(ticks: YTick[], right: number): PlacedYTick[] {
    return ticks.map((tick) => {
        const anchored = tick.scientific ? `(${tick.scientific})` : tick.text
        return {
            ...tick,
            labelSpan: {
                left: right - getTextWidth(formatYTickLabel(tick)),
                right,
                anchor: right - getTextWidth(anchored) / 2,
            },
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
 * The plot's top edge and the y ticks drawn below it. The top edge sits a
 * line below the axis title, and lower when the top tick's label would come
 * within TICK_LABEL_TITLE_GAP of the title
 */
function layOutYTicks(
    yAxis: YAxis,
    isLog: boolean,
    plotBottom: number,
    headroom: number
): { plotTop: number; ticks: YTick[] } {
    const plotTopFor = (ticks: YTick[]): number => {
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
    const estimatedTop = plotTopFor(yAxis.ticksFor(plotBottom - MIN_PLOT_TOP))
    const ticks = yAxis.ticksFor(Math.max(0, plotBottom - estimatedTop))
    // Fewer ticks at the lower top can end on a higher one. Lowering the top
    // further only moves the ticks down, so these ticks stay clear of the title
    return { plotTop: Math.max(estimatedTop, plotTopFor(ticks)), ticks }
}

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

export function getAxisTitleBox(isLog: boolean): Box {
    return {
        x: 0,
        y: 0,
        width: getAxisTitleWidth(isLog),
        height: FONT_SIZE + 4,
    }
}
