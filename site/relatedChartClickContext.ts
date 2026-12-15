import { RelatedChart } from "@ourworldindata/types"

/**
 * `<tier>[:<ranking version>]`: which tier supplied the card and, for a stored
 * ranking that has one, the version of the order the page was baked with, so
 * a click can be matched to the cards shown next to it
 */
export function relatedChartClickContext(
    chart: Pick<RelatedChart, "tier" | "rankingVersion">
): string | undefined {
    if (!chart.tier) return undefined
    return chart.rankingVersion
        ? `${chart.tier}:${chart.rankingVersion}`
        : chart.tier
}
