import { FeaturedMetricIncomeGroup } from "@ourworldindata/types"
import type { Filter } from "@turbopuffer/turbopuffer"
import type { OwidIncomeGroupCode } from "../regions/regionsTypes.js"
import { countriesByName, incomeGroupsByCode } from "../regions/regionsUtils.js"

/**
 * Topic picks: the charts editors list first for a topic (the admin's
 * featured metrics), as the turbopuffer charts namespace stores them. A
 * chart's row lists the pick lists it's on (`pickedFor`) and its place in each
 * (`pickOrder`), so browsing a topic looks its picks up instead of ranking
 * copies of them (see baker/turbopuffer/readme.md, "Topic picks").
 */

/** A topic's pick list: its default list, or an income group's override */
export const topicPickList = (
    topic: string,
    group: FeaturedMetricIncomeGroup
): string => `${topic}|${group}`

/** A chart's place in a pick list, 1 first */
export const topicPickOrder = (
    topic: string,
    group: FeaturedMetricIncomeGroup,
    ranking: number
): string => `${topicPickList(topic, group)}|${ranking}`

/** The rankings in a row's `pickOrder` by pick list */
export function parseTopicPickOrders(
    pickOrder: readonly string[]
): Map<string, number> {
    const rankings = new Map<string, number>()
    for (const entry of pickOrder) {
        const split = entry.lastIndexOf("|")
        const ranking = Number(entry.slice(split + 1))
        if (split > 0 && Number.isFinite(ranking))
            rankings.set(entry.slice(0, split), ranking)
    }
    return rankings
}

/** The OWID income group behind each featured-metric income group */
export const TOPIC_PICK_INCOME_GROUP_CODES: Record<
    Exclude<FeaturedMetricIncomeGroup, FeaturedMetricIncomeGroup.Default>,
    OwidIncomeGroupCode
> = {
    [FeaturedMetricIncomeGroup.Low]: "OWID_LIC",
    [FeaturedMetricIncomeGroup.LowerMiddle]: "OWID_LMC",
    [FeaturedMetricIncomeGroup.UpperMiddle]: "OWID_UMC",
    [FeaturedMetricIncomeGroup.High]: "OWID_HIC",
}

/**
 * The income group every one of the countries is in, whose override list a
 * topic browse uses when the topic has one; none when no country is given,
 * the countries span groups, or one is in no group (a territory, a region)
 */
export function incomeGroupOfCountries(
    countries: readonly string[]
): FeaturedMetricIncomeGroup | undefined {
    if (countries.length === 0) return undefined
    const groups = new Set(
        countries.map((name) => {
            const code = countriesByName()[name]?.code
            if (!code) return undefined
            return (
                Object.entries(TOPIC_PICK_INCOME_GROUP_CODES) as [
                    FeaturedMetricIncomeGroup,
                    OwidIncomeGroupCode,
                ][]
            ).find(([, groupCode]) =>
                incomeGroupsByCode()[groupCode]?.members.includes(code)
            )?.[0]
        })
    )
    const [group] = groups
    return groups.size === 1 ? group : undefined
}

/**
 * The charts on any of the topics' pick lists a browse could use: each
 * topic's default list, and its list for the income group if there's one
 * (`orderTopicPicks` chooses)
 */
export function topicPicksFilter(
    topics: readonly string[],
    group: FeaturedMetricIncomeGroup | undefined
): Filter {
    const lists = topics.flatMap((topic) => [
        topicPickList(topic, FeaturedMetricIncomeGroup.Default),
        ...(group && group !== FeaturedMetricIncomeGroup.Default
            ? [topicPickList(topic, group)]
            : []),
    ])
    return ["pickedFor", "ContainsAny", lists]
}

/**
 * The topics' picks in their editors' order, from the rows `topicPicksFilter`
 * found: for each topic, its income group's list when the group is given and
 * any of the rows is on that list, else its default list. Picks of several
 * topics interleave by rank, the first topic's first.
 */
export function orderTopicPicks<T extends Record<string, unknown>>(
    rows: readonly T[],
    topics: readonly string[],
    group: FeaturedMetricIncomeGroup | undefined
): T[] {
    const ranked = rows.map((row) => ({
        row,
        rankings: parseTopicPickOrders(
            Array.isArray(row.pickOrder) ? (row.pickOrder as string[]) : []
        ),
    }))
    const lists = topics.map((topic) => {
        const groupList = group ? topicPickList(topic, group) : undefined
        return groupList &&
            ranked.some(({ rankings }) => rankings.has(groupList))
            ? groupList
            : topicPickList(topic, FeaturedMetricIncomeGroup.Default)
    })
    return ranked
        .flatMap(({ row, rankings }) => {
            // The row's best place over the chosen lists
            const places = lists.flatMap((list, topicIndex) => {
                const rank = rankings.get(list)
                return rank === undefined ? [] : [{ rank, topicIndex }]
            })
            const [best] = places.sort(
                (a, b) => a.rank - b.rank || a.topicIndex - b.topicIndex
            )
            return best ? [{ row, ...best }] : []
        })
        .sort((a, b) => a.rank - b.rank || a.topicIndex - b.topicIndex)
        .map(({ row }) => row)
}
