import { OwidVariableRow, SeriesName, Time } from "@ourworldindata/types"
import { ChartSeries } from "../chart/ChartInterface"
import { Point } from "@ourworldindata/utils"
import { InteractionState } from "../interaction/InteractionState.js"
import { Emphasis } from "../interaction/Emphasis"
import { LegendStyleConfig } from "../legend/LegendStyleConfig"
import {
    GRAPHER_AREA_OPACITY_DEFAULT,
    GRAPHER_AREA_OPACITY_HIGHLIGHTED,
    GRAPHER_AREA_OPACITY_MUTED,
} from "../core/GrapherConstants.js"
import { GRAY_80 } from "../color/ColorConstants.js"

// With negative values around, the zero line separates the categories stacked
// upwards from those stacked downwards, so it is drawn on top of the stack
export const STACKED_ZERO_LINE_STYLE = {
    stroke: GRAY_80,
    strokeWidth: 1.5,
}

export interface StackedAreaStyleConfig {
    fillOpacity: number
    borderOpacity: number
    borderWidth: number
}

export interface StackedBarStyleConfig {
    opacity: number
}

const DEFAULT_STACKED_AREA_STYLE: StackedAreaStyleConfig = {
    fillOpacity: GRAPHER_AREA_OPACITY_DEFAULT,
    borderOpacity: 0.7,
    borderWidth: 0.5,
}

export const STACKED_AREA_STYLE: Record<Emphasis, StackedAreaStyleConfig> = {
    [Emphasis.Default]: DEFAULT_STACKED_AREA_STYLE,
    [Emphasis.Elevated]: DEFAULT_STACKED_AREA_STYLE,
    [Emphasis.Highlighted]: {
        fillOpacity: GRAPHER_AREA_OPACITY_HIGHLIGHTED,
        borderOpacity: 1,
        borderWidth: 1.5,
    },
    [Emphasis.Muted]: {
        fillOpacity: GRAPHER_AREA_OPACITY_MUTED,
        borderOpacity: 0.3,
        borderWidth: 0.5,
    },
}

export const STACKED_BAR_STYLE: Record<Emphasis, StackedBarStyleConfig> = {
    [Emphasis.Default]: { opacity: GRAPHER_AREA_OPACITY_DEFAULT },
    [Emphasis.Elevated]: { opacity: GRAPHER_AREA_OPACITY_DEFAULT },
    [Emphasis.Highlighted]: { opacity: GRAPHER_AREA_OPACITY_HIGHLIGHTED },
    [Emphasis.Muted]: { opacity: GRAPHER_AREA_OPACITY_MUTED },
}

export const LEGEND_STYLE_FOR_STACKED_CHARTS: LegendStyleConfig = {
    marker: {
        default: { opacity: GRAPHER_AREA_OPACITY_DEFAULT },
        highlighted: { opacity: GRAPHER_AREA_OPACITY_HIGHLIGHTED },
        muted: { opacity: GRAPHER_AREA_OPACITY_MUTED },
    },
    text: {
        muted: { opacity: GRAPHER_AREA_OPACITY_MUTED },
    },
}

/** Either categorical (e.g. country names), or ordinal (e.g. years)  */
export type StackedPointPositionType = string | number

export interface StackedPoint<PositionType extends StackedPointPositionType> {
    position: PositionType
    value: number
    valueOffset: number
    time: number
    formattedTime?: string
    color?: string
    missing?: boolean
    interpolated?: boolean
}

export interface PlacedStackedPoint<
    PositionType extends StackedPointPositionType,
> extends StackedPoint<PositionType> {
    x: number
    y: number
    barWidth: number
    barHeight: number
}

export interface StackedRawSeries<
    PositionType extends StackedPointPositionType,
> {
    seriesName: SeriesName
    isProjection?: boolean
    rows: OwidVariableRow<PositionType>[]
    focus: InteractionState
    shortEntityName?: string
}

export interface StackedSeries<
    PositionType extends StackedPointPositionType,
> extends ChartSeries {
    points: StackedPoint<PositionType>[]
    columnSlug?: string
    isProjection?: boolean
    isAllZeros?: boolean
    shortEntityName?: string
    focus?: InteractionState
}

export interface PlacedStackedBarSeries<
    PositionType extends StackedPointPositionType,
> extends StackedSeries<PositionType> {
    placedPoints: PlacedStackedPoint<PositionType>[]
}

export interface PlacedStackedAreaSeries<
    PositionType extends StackedPointPositionType,
> extends StackedSeries<PositionType> {
    /** Top edge border of each piece of the area */
    placedPoints: Point[][]
    /** Points defining the filled polygon of each piece of the area */
    areaPoints: Point[][]
}

export interface RenderStackedBarSeries<
    PositionType extends StackedPointPositionType,
> extends PlacedStackedBarSeries<PositionType> {
    emphasis?: Emphasis
    hover?: InteractionState
    hoverTime?: Time
}

export interface RenderStackedAreaSeries<
    PositionType extends StackedPointPositionType,
> extends PlacedStackedAreaSeries<PositionType> {
    emphasis?: Emphasis
    hover?: InteractionState
}
