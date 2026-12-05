import { describe, expect, it } from "vitest"
import { ChartRecord, ChartRecordType, PageRecord } from "@ourworldindata/types"
import {
    CHART_TITLES_PER_TOPIC,
    topChartTitlesByTopic,
    toPageRow,
    uniqueById,
    withOwnViews,
} from "./namespaces.js"

describe(uniqueById, () => {
    it("keeps the last row of a duplicated id, in the first one's place", () => {
        const { rows, duplicateIds } = uniqueById([
            { id: "a", rank: 1 },
            { id: "b", rank: 2 },
            { id: "a", rank: 3 },
        ])
        expect(rows).toEqual([
            { id: "a", rank: 3 },
            { id: "b", rank: 2 },
        ])
        expect(duplicateIds).toEqual(["a"])
    })
})

const record = (
    type: ChartRecordType,
    views_7d: number,
    chartConfigId?: string
): ChartRecord => ({ type, views_7d, chartConfigId }) as ChartRecord

describe(withOwnViews, () => {
    it("scores a multi-dim view by its own views, not its predecessor explorer's", () => {
        const [view, unseenView] = withOwnViews(
            [
                record(ChartRecordType.MultiDimView, 6611, "view-a"),
                record(ChartRecordType.MultiDimView, 6611, "view-b"),
            ],
            new Map([["view-a", 120]])
        )
        expect(view.views_7d).toBe(120)
        expect(unseenView.views_7d).toBe(0)
    })

    it("leaves charts and explorer views as they are", () => {
        const records = [
            record(ChartRecordType.Chart, 2134),
            record(ChartRecordType.ExplorerView, 50, "view-a"),
        ]
        expect(withOwnViews(records, new Map([["view-a", 1]]))).toEqual(records)
    })
})

describe(topChartTitlesByTopic, () => {
    const chart = (
        title: string,
        tags: string[],
        popularity: number,
        fmRank = 0
    ) => ({ title, tags, popularity, isFM: fmRank > 0, fmRank })

    it("lists a topic's featured metrics in their order, then its popular charts, each title once", () => {
        const titles = topChartTitlesByTopic([
            chart("Unemployment rate", ["Economic Growth"], 0.9),
            chart("GDP per capita", ["Economic Growth", "Poverty"], 0.8),
            chart("Gross domestic product (GDP)", ["Economic Growth"], 0.1, 2),
            chart("GDP per capita", ["Economic Growth"], 0.8, 1),
        ])
        expect(titles.get("Economic Growth")).toEqual([
            "GDP per capita",
            "Gross domestic product (GDP)",
            "Unemployment rate",
        ])
        expect(titles.get("Poverty")).toEqual(["GDP per capita"])
    })

    it("keeps at most CHART_TITLES_PER_TOPIC titles per topic", () => {
        const titles = topChartTitlesByTopic(
            Array.from({ length: 20 }, (_, i) =>
                chart(`Chart ${i}`, ["Energy"], i)
            )
        )
        expect(titles.get("Energy")).toHaveLength(CHART_TITLES_PER_TOPIC)
        expect(titles.get("Energy")?.[0]).toBe("Chart 19")
    })
})

describe(toPageRow, () => {
    const topicPage = {
        objectID: "economic-growth-0",
        type: "topic-page",
        path: "/economic-growth",
        slug: "economic-growth",
        title: "Economic Growth",
        excerpt: "See all our data on economic growth.",
        content: "Many of the things we care most about require goods.",
        score: 3000,
    } as PageRecord

    it("adds a topic page's chart titles to the text that is embedded and reranked", () => {
        const row = toPageRow(topicPage, {
            indexedAt: 1,
            maxScore: 3000,
            chartTitles: ["GDP per capita", "Unemployment rate"],
        })
        expect(row.chartTitles).toEqual(["GDP per capita", "Unemployment rate"])
        expect(row.search_text).toBe(
            "Economic Growth. See all our data on economic growth. Many of the things we care most about require goods. Charts: GDP per capita; Unemployment rate"
        )
    })

    it("leaves other pages' text as it was", () => {
        const row = toPageRow(topicPage, { indexedAt: 1, maxScore: 3000 })
        expect(row.chartTitles).toEqual([])
        expect(row.search_text).not.toContain("Charts:")
    })
})
