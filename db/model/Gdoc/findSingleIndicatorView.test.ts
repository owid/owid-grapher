import { describe, expect, it } from "vitest"
import {
    MultiDimDataPageConfigEnriched,
    ViewEnriched,
} from "@ourworldindata/types"
// Load db.ts first: it and GdocBase.ts import each other.
import "../../db.js"
import { findSingleIndicatorView } from "./GdocBase.js"

const makeView = (
    povertyLine: string,
    indicatorIds: number[]
): ViewEnriched => ({
    dimensions: { poverty_line: povertyLine },
    indicators: { y: indicatorIds.map((id) => ({ id })) },
    fullConfigId: `view-${povertyLine}`,
})

const config: MultiDimDataPageConfigEnriched = {
    title: { title: "Poverty" },
    dimensions: [
        {
            slug: "poverty_line",
            name: "Poverty line",
            choices: [
                { slug: "3", name: "$3 a day" },
                { slug: "10", name: "$10 a day" },
                { slug: "several", name: "Several lines" },
            ],
        },
    ],
    views: [
        makeView("3", [1]),
        makeView("10", [2]),
        makeView("several", [1, 2]),
    ],
}

describe(findSingleIndicatorView, () => {
    const findViewId = (queryStr: string): string | undefined =>
        findSingleIndicatorView(config, new URLSearchParams(queryStr))
            ?.fullConfigId

    it("finds the view that the query params select", () => {
        expect(findViewId("?poverty_line=10&tab=map")).toBe("view-10")
    })

    it("uses the default view when no dimensions are given", () => {
        expect(findViewId("")).toBe("view-3")
        expect(findViewId("?tab=map")).toBe("view-3")
    })

    it("finds nothing when the view has several indicators", () => {
        expect(findViewId("?poverty_line=several")).toBeUndefined()
    })

    it("finds nothing when the view doesn't exist", () => {
        expect(findViewId("?poverty_line=99")).toBeUndefined()
    })
})
