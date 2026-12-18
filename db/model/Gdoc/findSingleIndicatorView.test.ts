import { describe, expect, it } from "vitest"
import {
    MultiDimDataPageConfigEnriched,
    ViewEnriched,
} from "@ourworldindata/types"
import {
    findSingleIndicatorView,
    SingleIndicatorViewResult,
} from "./findSingleIndicatorView.js"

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
    const find = (queryStr: string): SingleIndicatorViewResult =>
        findSingleIndicatorView(config, new URLSearchParams(queryStr))

    it("returns the matching single-indicator view", () => {
        expect(find("?poverty_line=10&tab=map")).toMatchObject({
            status: "ok",
            view: { fullConfigId: "view-10" },
        })
    })

    it("uses the default view when no dimensions are given", () => {
        const expected = { status: "ok", view: { fullConfigId: "view-3" } }
        expect(find("")).toMatchObject(expected)
        expect(find("?tab=map")).toMatchObject(expected)
    })

    it("rejects views without a single y-indicator", () => {
        expect(find("?poverty_line=several")).toEqual({
            status: "multiple-indicators",
        })
    })

    it("reports not-found when no view matches the query params", () => {
        expect(find("?poverty_line=99")).toEqual({ status: "not-found" })
    })
})
