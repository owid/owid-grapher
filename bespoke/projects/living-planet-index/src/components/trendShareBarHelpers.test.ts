import { describe, it, expect } from "vitest"
import {
    layoutTrendShareBar,
    type TrendShareBarSegment,
} from "./trendShareBarHelpers.js"

describe(layoutTrendShareBar, () => {
    it("omits trends without populations and sizes the rest by count", () => {
        const segments = layoutTrendShareBar(
            { declining: 1, littleChange: 0, increasing: 3 },
            101
        )
        expect(segments.map(({ trend }) => trend)).toEqual([
            "declining",
            "increasing",
        ])
        expect(segments.map(({ widthPx }) => widthPx)).toEqual([25, 75])
    })

    it("labels the first segment at the start and the last at the end", () => {
        const segments = layoutTrendShareBar(
            { declining: 2, littleChange: 0, increasing: 1 },
            161
        )
        expect(segments.map(toLabel)).toEqual([
            { shareText: "67%", labelSide: "start" },
            { shareText: "33%", labelSide: "end" },
        ])
    })

    it("labels a lone segment at the start", () => {
        const segments = layoutTrendShareBar(
            { declining: 0, littleChange: 4, increasing: 0 },
            162
        )
        expect(segments.map(toLabel)).toEqual([
            { shareText: "100%", labelSide: "start" },
        ])
    })

    it("drops a label that does not fit its segment", () => {
        const segments = layoutTrendShareBar(
            { declining: 19, littleChange: 0, increasing: 81 },
            162
        )
        expect(segments.map(toLabel)).toEqual([
            { shareText: "19%", labelSide: undefined },
            { shareText: "81%", labelSide: "end" },
        ])
    })

    it("never labels the middle of three segments", () => {
        const segments = layoutTrendShareBar(
            { declining: 1, littleChange: 1, increasing: 1 },
            300
        )
        expect(segments.map(({ labelSide }) => labelSide)).toEqual([
            "start",
            undefined,
            "end",
        ])
    })
})

function toLabel({
    shareText,
    labelSide,
}: TrendShareBarSegment): Pick<
    TrendShareBarSegment,
    "shareText" | "labelSide"
> {
    return { shareText, labelSide }
}
