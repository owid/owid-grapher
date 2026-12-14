import { describe, expect, it } from "vitest"
import { FeaturedMetricIncomeGroup } from "@ourworldindata/types"
import {
    incomeGroupOfCountries,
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
