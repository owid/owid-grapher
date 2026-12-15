import * as R from "remeda"

import { Bounds } from "@ourworldindata/utils"

import {
    AiModel,
    BACKGROUND_COLOR,
    ColorBy,
    LABELED_POINT_RADIUS,
    POINT_RADIUS,
    RANGE_SOLID_OVERHANG,
    RANGE_WIDTH,
} from "./constants.js"
import { getColor } from "./colorSchemes.js"
import { formatFlopInWords } from "./formatFlop.js"
import {
    getComputeRange,
    RangeGradient,
    rangeGradientId,
    rangeOpacityAt,
    rangePeakPercent,
} from "./uncertainty.js"

const POINT_OPACITY = 0.8
/** Dashes that shorten towards the top, filling the headroom above the solid overhang */
const RANGE_OVERFLOW_DASHES = "6 3 5 3 3.5 2.5 2 2 1"

interface Scales {
    xScale: (year: number) => number
    yScale: (value: number) => number
    plot: Bounds
}

export interface RangeEnd {
    key: number
    x: number
    y: number
    /** The range's upper end, as against its lower one */
    isTop: boolean
    text: string
}

export interface Rect {
    x: number
    y: number
    width: number
    height: number
}

/** The area ranges are clipped to unless drawn in full */
export function getRangeClipRect(plot: Bounds, yTop: number): Rect {
    return {
        x: plot.left - POINT_RADIUS - 2,
        y: yTop - RANGE_SOLID_OVERHANG,
        width: plot.width + 2 * POINT_RADIUS + 4,
        height: plot.bottom - yTop + RANGE_SOLID_OVERHANG + POINT_RADIUS + 2,
    }
}

/** A range's upper bound over the y axis's top value, if it runs past the plot's top */
export function getRangeTopMultiple(
    model: AiModel,
    { yScale, plot }: Pick<Scales, "yScale" | "plot">,
    yAxisMax: number
): number | undefined {
    const range = getComputeRange(model)
    return range && yScale(range[1]) < plot.top
        ? range[1] / yAxisMax
        : undefined
}

/** A range's ends that lie beyond the plot's top or bottom */
export function getRangeEndsOutsidePlot(
    model: AiModel,
    { xScale, yScale, plot }: Scales
): RangeEnd[] {
    const range = getComputeRange(model)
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
        }))
}

/** How each model's dot and range are drawn */
export interface ModelMarks {
    getDotProps: (
        model: AiModel,
        isActive: boolean
    ) => React.SVGProps<SVGCircleElement>
    getRangeProps: (
        model: AiModel,
        isActive: boolean
    ) => (Rect & { fill: string }) | undefined
    /** The dashed continuation of a range cut off at the top of the plot */
    getRangeOverflow: (
        model: AiModel,
        isActive: boolean
    ) =>
        | (React.SVGProps<SVGLineElement> & { strokeOpacity: number })
        | undefined
    /** The area ranges are clipped to unless drawn in full */
    rangeClipRect: Rect
    /** The gradients the ranges of these models are filled with */
    listRangeGradients: (
        models: AiModel[],
        activeModels: ReadonlySet<AiModel>
    ) => (RangeGradient & { id: string })[]
}

export function makeModelMarks({
    xScale,
    yScale,
    plot,
    yTop,
    colorBy,
    isLog,
    labeledDots,
}: Scales & {
    /** Where the y axis's top value sits, below any headroom */
    yTop: number
    colorBy: ColorBy
    isLog: boolean
    labeledDots: ReadonlySet<AiModel>
}): ModelMarks {
    const getRangeGradient = (
        model: AiModel,
        isActive: boolean
    ): RangeGradient => ({
        color: getColor(colorBy, model),
        peakPercent: rangePeakPercent(isLog, model.confidence),
        peakOpacity: isActive ? 1 : POINT_OPACITY,
    })

    const getDotProps = (
        model: AiModel,
        isActive: boolean
    ): React.SVGProps<SVGCircleElement> => {
        const opacity = labeledDots.has(model) || isActive ? 1 : POINT_OPACITY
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
        model: AiModel,
        isActive: boolean
    ): (Rect & { fill: string }) | undefined => {
        const range = getComputeRange(model)
        if (!range) return undefined
        return {
            x: xScale(model.year) - RANGE_WIDTH / 2,
            y: yScale(range[1]),
            width: RANGE_WIDTH,
            height: Math.max(0, yScale(range[0]) - yScale(range[1])),
            fill: `url(#${rangeGradientId(getRangeGradient(model, isActive))})`,
        }
    }

    const getRangeOverflow = (
        model: AiModel,
        isActive: boolean
    ):
        | (React.SVGProps<SVGLineElement> & { strokeOpacity: number })
        | undefined => {
        const range = getComputeRange(model)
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
            strokeOpacity: rangeOpacityAt(
                share,
                getRangeGradient(model, isActive)
            ),
        }
    }

    const listRangeGradients = (
        models: AiModel[],
        activeModels: ReadonlySet<AiModel>
    ): (RangeGradient & { id: string })[] =>
        R.uniqueBy(
            models
                .filter((m) => getComputeRange(m))
                .map((m) => {
                    const gradient = getRangeGradient(m, activeModels.has(m))
                    return { id: rangeGradientId(gradient), ...gradient }
                }),
            (g) => g.id
        )

    return {
        getDotProps,
        getRangeProps,
        getRangeOverflow,
        rangeClipRect: getRangeClipRect(plot, yTop),
        listRangeGradients,
    }
}
