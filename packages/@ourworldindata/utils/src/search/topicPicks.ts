import { FeaturedMetricIncomeGroup } from "@ourworldindata/types"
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
