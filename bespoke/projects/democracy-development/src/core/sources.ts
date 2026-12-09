import { formatAttributions } from "@ourworldindata/utils"

import { Y_VARS } from "./constants.js"
import type { Feed } from "./feed.js"
import type { FeedOrigin, IndexKey, OutcomeKey, SeriesKey } from "./types.js"

/**
 * One series' citation, as its standalone chart gives it: "Producer (year)" per producer, the latest
 * year when a producer's data comes in several releases. Population origins that a democracy index
 * picks up in processing are left out; population is cited on its own when bubbles are sized by it.
 */
export function seriesAttributions(
    origins: FeedOrigin[],
    { shortName = false, isPopulation = false } = {}
): string[] {
    const latest = new Map<string, { label: string; date: string }>()
    for (const origin of origins) {
        if (!isPopulation && origin.producer === "Various sources") continue
        const name =
            (shortName ? origin.attributionShort : undefined) ??
            origin.producer ??
            origin.title
        if (!name) continue
        const date = origin.datePublished ?? ""
        const year = date.slice(0, 4)
        const label = origin.attribution ?? (year ? `${name} (${year})` : name)
        const prev = latest.get(name)
        if (!prev || date > prev.date) latest.set(name, { label, date })
    }
    return [...latest.values()].map((d) => d.label)
}

/** The footer's source line: the democracy index shown, the four outcomes, and population if it sizes the bubbles */
export function sourceLine(
    feed: Feed,
    xKey: IndexKey,
    sizeByPopulation: boolean
): string {
    const keys: SeriesKey[] = [
        xKey,
        ...(Object.keys(Y_VARS) as OutcomeKey[]),
        ...(sizeByPopulation ? (["population"] as const) : []),
    ]
    const fragments = keys.flatMap((key) =>
        seriesAttributions(feed.indicators[key]?.origins ?? [], {
            shortName:
                key in Y_VARS && !!Y_VARS[key as OutcomeKey].citeShortName,
            isPopulation: key === "population",
        })
    )
    return formatAttributions([...new Set(fragments)])
}
