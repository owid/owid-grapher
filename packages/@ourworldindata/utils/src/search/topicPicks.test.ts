import { describe, expect, it } from "vitest"
import { FeaturedMetricIncomeGroup } from "@ourworldindata/types"
import {
    incomeGroupOfCountries,
    orderTopicPicks,
    parseTopicPickOrders,
    topicPickOrder,
} from "./topicPicks.js"

describe(parseTopicPickOrders, () => {
    it("reads each list's rank back from a row's pickOrder", () => {
        const rankings = parseTopicPickOrders([
            topicPickOrder("Poverty", FeaturedMetricIncomeGroup.Default, 2),
            topicPickOrder("Poverty", FeaturedMetricIncomeGroup.High, 1),
        ])
        expect(rankings).toEqual(
            new Map([
                ["Poverty|default", 2],
                ["Poverty|high", 1],
            ])
        )
    })
})

describe(incomeGroupOfCountries, () => {
    it("is the countries' group when they share one", () => {
        expect(incomeGroupOfCountries(["Germany", "France"])).toBe(
            FeaturedMetricIncomeGroup.High
        )
        expect(incomeGroupOfCountries(["Uganda"])).toBe(
            FeaturedMetricIncomeGroup.Low
        )
    })

    it("is none when the countries span groups, or one has no group", () => {
        expect(incomeGroupOfCountries(["Germany", "Uganda"])).toBeUndefined()
        expect(incomeGroupOfCountries(["Germany", "World"])).toBeUndefined()
        expect(incomeGroupOfCountries([])).toBeUndefined()
    })
})

describe(orderTopicPicks, () => {
    const row = (
        slug: string,
        pickOrder: string[]
    ): { slug: string; pickOrder: string[] } => ({ slug, pickOrder })

    it("interleaves several topics' picks by rank, the first topic's first, each chart once", () => {
        const rows = [
            row("a", ["Energy|default|2"]),
            row("b", ["Health|default|1", "Energy|default|3"]),
            row("c", ["Energy|default|1"]),
            row("d", ["Health|high|1"]),
        ]
        expect(
            orderTopicPicks(rows, ["Energy", "Health"], undefined).map(
                (r) => r.slug
            )
        ).toEqual(["c", "b", "a"])
    })

    it("falls back to the default list for a topic without the income group's", () => {
        const rows = [
            row("a", ["Energy|default|1"]),
            row("b", ["Health|default|1"]),
            row("c", ["Health|high|1"]),
        ]
        expect(
            orderTopicPicks(
                rows,
                ["Energy", "Health"],
                FeaturedMetricIncomeGroup.High
            ).map((r) => r.slug)
        ).toEqual(["a", "c"])
    })
})
