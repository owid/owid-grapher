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
