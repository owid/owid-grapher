import { describe, expect, it } from "vitest"
import { ChartRecord, ChartRecordType } from "@ourworldindata/types"
import {
    popularityViews,
    uniqueById,
    VIEWS_FOR_A_PICK,
    VIEWS_PER_RELATED_ARTICLE,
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

describe(popularityViews, () => {
    it("credits related articles and being a pick on top of the chart's own views", () => {
        const chart = { views_7d: 100, numRelatedArticles: 2 }
        expect(popularityViews(chart, { isPick: true })).toBe(
            100 + 2 * VIEWS_PER_RELATED_ARTICLE + VIEWS_FOR_A_PICK
        )
        expect(popularityViews(chart, { isPick: false })).toBe(
            100 + 2 * VIEWS_PER_RELATED_ARTICLE
        )
    })
})
