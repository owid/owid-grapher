import { StitchedIndicator } from "@ourworldindata/types"

/**
 * Whether a stitched pane lists its indicators. The list is left out only when
 * the indicators differ in nothing but their titles, since it would then only
 * repeat the chart's legend.
 *
 * Short descriptions, title variants, units or "What you should know" that
 * differ are always listed, whatever the indicators are split by: the pane
 * drops them, so the list is the only place they appear.
 */
export function shouldShowIndicatorList(
    indicators: StitchedIndicator[]
): boolean {
    // Fields are only set on the indicators when they differ between them
    return indicators.some(
        (indicator) =>
            indicator.descriptionShort ||
            indicator.titleVariant ||
            indicator.unit ||
            indicator.descriptionKey
    )
}
