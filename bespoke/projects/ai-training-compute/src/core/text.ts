import { ColorBy } from "./constants.js"

/**
 * The multidim's subtitles for its training-compute views, which differ
 * only in what the colors show. A chart without an authored subtitle uses
 * the one for its current color.
 */
export const DEFAULT_SUBTITLES: Record<ColorBy, string> = {
    reporting:
        "Each dot is a notable AI model, marking its publication date and the computation used to train it. Colors show whether compute was directly reported by the developer or indirectly estimated by Epoch AI. About half of notable models have no compute figure and are not shown.",
    developer:
        "Each dot is a notable AI model, shown by its publication date and the computation used to train it. Colors show the company that developed it. About half of notable models have no compute figure and are not shown.",
}

/**
 * Words in a color-keyed subtitle that are colored but not clickable,
 * because no dots belong to them (models without a compute figure)
 */
export const HIGHLIGHTED_PHRASES: { phrase: string; color: string }[] = [
    { phrase: "no compute figure", color: "#883039" },
]
