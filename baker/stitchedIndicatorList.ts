import { StitchedIndicator } from "@ourworldindata/types"

/**
 * Whether a stitched pane lists its indicators. The list is left out only
 * when the indicators differ in nothing but their titles, since it would then
 * repeat the chart's legend. Anything else that differs, a short description
 * included, has nowhere else to go: the pane drops fields that differ.
 */
export function shouldShowIndicatorList(
    indicators: StitchedIndicator[]
): boolean {
    // Fields are only set on the indicators when they differ between them
    return indicators.some(
        (indicator) =>
            indicator.titleVariant ||
            indicator.unit ||
            indicator.descriptionKey ||
            indicator.descriptionShort
    )
}
