import { GRAY_30 } from "@ourworldindata/grapher/src/color/ColorConstants.js"

export type VariantName = "scatter"

/** What the dot colors show, matching the multidim's "Color by" choices */
export const COLOR_BY_OPTIONS = ["reporting", "developer"] as const
export type ColorBy = (typeof COLOR_BY_OPTIONS)[number]

export const Y_SCALE_TYPES = ["log", "linear"] as const
export type YScaleType = (typeof Y_SCALE_TYPES)[number]

export interface AiModel {
    /** Entity name in the OWID data: Epoch AI's model name */
    model: string
    date: Date
    /** Fractional year, used as the x position */
    year: number
    trainingComputeFlop: number
    /** "Reported by the developer" or "Estimated by Epoch AI" */
    reporting?: string
    /** Google, Meta, OpenAI, Anthropic, xAI or Other */
    developer?: string
    /** Epoch AI's confidence in the estimate: Confident, Likely or Speculative */
    confidence?: string
}

export const NARROW_BREAKPOINT = 600

/** The site's small screens, up to its `$sm` breakpoint */
export const SMALL_SCREEN_MEDIA_QUERY = "(width <= 768px)"

/** The chart's background: OWID's beige (`$beige` in the site styles) */
export const BACKGROUND_COLOR = "#fbf9f3"

export const FONT_SIZE = 12
export const SMALL_FONT_SIZE = 11
export const POINT_RADIUS = 2.75
/** Labeled dots are bigger, leaving a thin gap inside their ring */
export const LABELED_POINT_RADIUS = 3.5
export const LABEL_RING_RADIUS = LABELED_POINT_RADIUS + 0.75
export const LABEL_RING_WIDTH = 1
export const RANGE_WIDTH = 1.25
/** How far a cut-off range stays solid past the top gridline, before its dashes */
export const RANGE_SOLID_OVERHANG = 4
/**
 * Opacity of the layers of dots and of ranges outside a focused color group,
 * each faded as a whole
 */
export const UNFOCUSED_OPACITY = 0.3

/** The dashed gridlines of both axes */
export const GRIDLINE_STYLE = { stroke: GRAY_30, strokeDasharray: "3,3" }
