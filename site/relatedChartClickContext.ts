import { RelatedChart } from "@ourworldindata/types"

/** GA4 cuts text parameters at 100 characters */
const MAX_CONTEXT_LENGTH = 100

/**
 * `<tier>:[<ranking version>]:<shown chart ids>`: which tier supplied the
 * clicked card, the version of the stored order the page was baked with (empty
 * when there is none), and the ids of every card shown, in display order and
 * comma-separated, so a click can be matched to the cards shown next to it
 * without looking the order up. The ids are left out (`<tier>[:<version>]`)
 * when they would push the value past GA4's limit.
 */
export function relatedChartClickContext(
    chart: Pick<RelatedChart, "tier" | "rankingVersion">,
    shownChartIds: number[] = []
): string | undefined {
    if (!chart.tier) return undefined
    const withoutIds = chart.rankingVersion
        ? `${chart.tier}:${chart.rankingVersion}`
        : chart.tier
    if (shownChartIds.length === 0) return withoutIds
    const withIds = `${chart.tier}:${chart.rankingVersion ?? ""}:${shownChartIds.join(",")}`
    return withIds.length <= MAX_CONTEXT_LENGTH ? withIds : withoutIds
}
