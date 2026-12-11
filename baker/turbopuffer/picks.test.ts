import { describe, expect, it } from "vitest"
import {
    ChartRecord,
    ChartRecordType,
    DbPlainFeaturedMetricWithParentTagName,
    FeaturedMetricIncomeGroup,
} from "@ourworldindata/types"
import { recordPickKey, topicPicksByRecordKey } from "./picks.js"

const record = (
    type: ChartRecordType,
    slug: string,
    queryParams = ""
): ChartRecord => ({ type, slug, queryParams }) as ChartRecord

const pick = (
    url: string,
    parentTagName: string,
    ranking: number,
    incomeGroup = FeaturedMetricIncomeGroup.Default
): DbPlainFeaturedMetricWithParentTagName => ({
    id: 0,
    url,
    parentTagId: 0,
    parentTagName,
    ranking,
    incomeGroup,
    boostInSearch: false,
})

describe(topicPicksByRecordKey, () => {
    const gdp = record(ChartRecordType.Chart, "gdp-per-capita")
    const aidView = record(
        ChartRecordType.ExplorerView,
        "foreign-aid",
        "?metric=received"
    )

    it("lists every topic and income-group list a chart is picked for, with its rank", () => {
        const picks = topicPicksByRecordKey(
            [
                pick(
                    "https://ourworldindata.org/grapher/gdp-per-capita",
                    "Economic Growth",
                    1
                ),
                pick(
                    "https://ourworldindata.org/grapher/gdp-per-capita",
                    "Poverty",
                    3,
                    FeaturedMetricIncomeGroup.High
                ),
                // Query parameters in another order make the same view
                pick(
                    "https://ourworldindata.org/explorers/foreign-aid?metric=received",
                    "Foreign Aid",
                    2,
                    FeaturedMetricIncomeGroup.Low
                ),
            ],
            [gdp, aidView]
        )
        expect(picks.get(recordPickKey(gdp))).toEqual({
            pickedFor: ["Economic Growth|default", "Poverty|high"],
            pickOrder: ["Economic Growth|default|1", "Poverty|high|3"],
        })
        expect(picks.get(recordPickKey(aidView))).toEqual({
            pickedFor: ["Foreign Aid|low"],
            pickOrder: ["Foreign Aid|low|2"],
        })
    })

    it("tells an explorer view from a chart with the same slug", () => {
        const picks = topicPicksByRecordKey(
            [
                pick(
                    "https://ourworldindata.org/explorers/gdp-per-capita",
                    "Economic Growth",
                    1
                ),
            ],
            [gdp]
        )
        expect(picks.size).toBe(0)
    })
})
