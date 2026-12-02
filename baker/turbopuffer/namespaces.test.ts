import { describe, expect, it } from "vitest"
import { ChartRecord, ChartRecordType } from "@ourworldindata/types"
import { withOwnViews } from "./namespaces.js"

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
        expect(withOwnViews(records, new Map([["view-a", 1]]))).toEqual(
            records
        )
    })
})
