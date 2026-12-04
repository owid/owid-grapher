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
import { getBackgroundColor, getColor } from "./colorSchemes.js"
import { formatFlopInWords } from "./formatFlop.js"
import {
    getComputeRange,
    RangeGradient,
    rangeGradientId,
    rangeOpacityAt,
    rangePeakPercent,
} from "./uncertainty.js"

// Semi-transparent so overlapping dots stay visible
const POINT_OPACITY = 0.8
/** Dashes that shorten towards the top, filling the headroom above the solid overhang */
const RANGE_OVERFLOW_DASHES = "6 3 5 3 3.5 2.5 2 2 1"

interface Scales {
    xScale: (year: number) => number
    yScale: (value: number) => number
    plot: Bounds
    colorBy: ColorBy
}

export interface RangeEnd {
    key: number
    x: number
    y: number
    /** The range's upper end, as against its lower one */
    isTop: boolean
    text: string
    color: string
    backgroundColor: string
}

/** A range's ends that lie beyond the plot's top or bottom */
export function getRangeEndsOutsidePlot(
    model: AiModel,
    { xScale, yScale, plot, colorBy }: Scales
): RangeEnd[] {
    const range = getComputeRange(model.trainingComputeFlop, model.confidence)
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

export interface ModelMarks {
    isActive: (model: AiModel) => boolean
    getDotProps: (model: AiModel) => React.SVGProps<SVGCircleElement>
    getRangeProps: (
        model: AiModel
    ) => React.SVGProps<SVGRectElement> | undefined
    /** The dashed continuation of a range cut off at the top of the plot */
    getRangeOverflow: (
        model: AiModel
    ) =>
        | (React.SVGProps<SVGLineElement> & { strokeOpacity: number })
        | undefined
    /** The gradients the ranges of these models are filled with */
    listRangeGradients: (
        models: AiModel[]
    ) => (RangeGradient & { id: string })[]
}

/** How each model's dot and range are drawn */
export function makeModelMarks({
    xScale,
    yScale,
    plot,
    yTop,
    colorBy,
    isLog,
    activeModels,
    labeledDots,
}: Scales & {
    /** Where the y axis's top value sits, below any headroom */
    yTop: number
    isLog: boolean
    /** The hovered and the selected model, drawn in full on top of the others */
    activeModels: ReadonlySet<AiModel>
    labeledDots: ReadonlySet<AiModel>
}): ModelMarks {
    const isActive = (model: AiModel): boolean => activeModels.has(model)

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

    const listRangeGradients = (
        models: AiModel[]
    ): (RangeGradient & { id: string })[] =>
        R.uniqueBy(
            models
                .filter((m) =>
                    getComputeRange(m.trainingComputeFlop, m.confidence)
                )
                .map((m) => {
                    const gradient = getRangeGradient(m)
                    return { id: rangeGradientId(gradient), ...gradient }
                }),
            (g) => g.id
        )

    return {
        isActive,
        getDotProps,
        getRangeProps,
        getRangeOverflow,
        listRangeGradients,
    }
}
