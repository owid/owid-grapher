import type { FrameEditCountriesMode, FrameLegendMode } from "./presentation.js"
import type { View } from "./types.js"

export interface FrameLayoutInput {
    legend: FrameLegendMode
    editCountries: FrameEditCountriesMode
    view: View
    isNarrow: boolean
    /** Countries view with nothing to draw */
    hasNoCountries: boolean
    /** A poverty line is set, so the legend can show the shares below it */
    hasPovertyLine: boolean
}

export interface FrameLayout {
    /** The legend floating over the plot's top-right corner (wide charts) */
    showOverlayLegend: boolean
    /** The legend in the row above the plot (narrow charts) */
    showInlineLegend: boolean
    /**
     * The shares below the poverty line on a card across the bottom of the
     * plot (narrow charts); the inline legend then stays a row of swatches
     */
    showSheetLegend: boolean
    /** "Edit countries" anywhere at all */
    showEditCountries: boolean
    /** "Edit countries" as a button over the plot's corner (wide charts) */
    showOverlayEditCountries: boolean
    /** "Edit countries" as a link at the overlay legend's foot */
    showLegendEditCountries: boolean
    /**
     * The inline legend goes below the plot's axis rather than above the
     * plot: in the global view on narrow charts, where nothing else shares
     * its row
     */
    showLegendBelowPlot: boolean
    /** The row above the plot holding the inline legend and the button (narrow charts) */
    showToolbar: boolean
}

/**
 * Where the frame puts the legend and "Edit countries" for the chart's width
 * and state. On wide charts the legend floats over the plot's top-right
 * corner and turns into the share bars when a poverty line is set, so setting
 * a line never pushes the plot down; narrow charts keep it above the plot,
 * where it doesn't cover the mountains (the global view's below the axis),
 * and with a poverty line the shares below it go on a card under the plot. "Edit countries" sits at the overlay
 * legend's foot; with no legend there (no countries picked) it's a button
 * over the plot's corner, and on narrow charts a button in the row above the
 * plot.
 */
export function resolveFrameLayout({
    legend,
    editCountries,
    view,
    isNarrow,
    hasNoCountries,
    hasPovertyLine,
}: FrameLayoutInput): FrameLayout {
    const showEditCountries = view === "countries" && editCountries !== "hidden"
    const hasLegend = !hasNoCountries && legend !== "hidden"
    const showOverlayLegend = !isNarrow && hasLegend
    const showInlineLegend = isNarrow && hasLegend
    const showLegendEditCountries = showEditCountries && showOverlayLegend
    const showLegendBelowPlot = showInlineLegend && view === "global"
    return {
        showOverlayLegend,
        showInlineLegend,
        showSheetLegend:
            showInlineLegend && hasPovertyLine && legend !== "swatches",
        showEditCountries,
        showOverlayEditCountries:
            showEditCountries &&
            !isNarrow &&
            editCountries === "auto" &&
            !showLegendEditCountries,
        showLegendEditCountries,
        showLegendBelowPlot,
        showToolbar:
            isNarrow &&
            ((showInlineLegend && !showLegendBelowPlot) || showEditCountries),
    }
}
