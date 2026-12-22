import { describe, expect, it } from "vitest"

import {
    matchesFacets,
    parseDatasetQuery,
    withDateFilter,
    withFacet,
} from "./datasetSearchQuery.js"

describe(parseDatasetQuery, () => {
    it("separates the filters from the words searched as text", () => {
        const query = parseDatasetQuery(
            'energy is:private -is:non-redistributable used:multi-dims updated:4m created:2026-01-01.. "world bank"'
        )
        expect(query.words.map((word) => word.word)).toEqual([
            "energy",
            "world bank",
        ])
        expect(query.facets).toEqual({
            is: {
                included: ["private"],
                excluded: ["non-redistributable"],
            },
            used: { included: ["multi-dims"], excluded: [] },
        })
        expect(query.dates).toEqual({
            updated: { kind: "last", amount: 4, unit: "m" },
            created: { kind: "between", from: "2026-01-01", to: undefined },
        })
    })

    it("keeps impossible dates as text and accepts leap days in leap years", () => {
        const query = parseDatasetQuery(
            "updated:2026-02-29.. created:..2026-02-31 updated:2024-02-29.."
        )
        expect(query.words.map((word) => word.word)).toEqual([
            "updated:2026-02-29..",
            "created:..2026-02-31",
        ])
        expect(query.dates).toEqual({
            updated: { kind: "between", from: "2024-02-29" },
        })
    })

    it("searches terms that aren't filters as text, so nothing typed is silently dropped", () => {
        const query = parseDatasetQuery(
            "is:archived used:explorers updated:soon updated:0d updated:.. -updated:4m namespace:who"
        )
        expect(query.words.map((word) => word.word)).toEqual([
            "is:archived",
            "used:explorers",
            "updated:soon",
            "updated:0d",
            "updated:..",
            "updated:4m",
            "namespace:who",
        ])
        expect(query.facets.is.included).toEqual([])
        expect(query.facets.used.included).toEqual([])
        expect(query.dates).toEqual({})
    })
})

describe("rewriting the query from a column's filter", () => {
    it("swaps one field's values and keeps everything else as typed", () => {
        expect(
            withFacet(
                '"world bank" -"european union" is:public -is:non-redistributable used:charts updated:4m',
                "is",
                ["private"]
            )
        ).toBe(
            '"world bank" -"european union" -is:non-redistributable used:charts updated:4m is:private'
        )
    })

    it("drops the exclusion of a value that's picked, as the two match nothing", () => {
        expect(withFacet("energy -is:private", "is", ["private"])).toBe(
            "energy is:private"
        )
    })

    it("leaves the query as typed when its values don't change", () => {
        const query = "is:private energy is:public"
        expect(withFacet(query, "is", ["public", "private"])).toBe(query)
    })

    it("swaps one date field's filter, leaving the other's", () => {
        const query = "energy updated:4m created:1y"
        expect(
            withDateFilter(query, "updated", {
                kind: "between",
                from: "2026-01-01",
                to: "2026-03-31",
            })
        ).toBe("energy created:1y updated:2026-01-01..2026-03-31")
        expect(withDateFilter(query, "created", undefined)).toBe(
            "energy updated:4m"
        )
    })

    it("leaves the query as typed when a date filter doesn't change", () => {
        const query = "updated:4m energy"
        expect(
            withDateFilter(query, "updated", {
                kind: "last",
                amount: 4,
                unit: "m",
            })
        ).toBe(query)
        expect(withDateFilter("energy", "created", undefined)).toBe("energy")
    })
})

describe(matchesFacets, () => {
    const dataset = {
        isPrivate: true,
        nonRedistributable: true,
        numCharts: 0,
        numDraftCharts: 0,
        numMultiDimViews: 0,
        numDraftMultiDimViews: 0,
    }
    const matches = (query: string, candidate = dataset): boolean =>
        matchesFacets(parseDatasetQuery(query), candidate)

    it("matches a dataset with any of a field's values, unless one is left out", () => {
        expect(matches("is:public")).toBe(false)
        expect(matches("is:public is:non-redistributable")).toBe(true)
        expect(matches("is:non-redistributable -is:private")).toBe(false)
    })

    it("needs every field to match", () => {
        expect(matches("is:private used:none")).toBe(true)
        expect(matches("is:private used:charts")).toBe(false)
    })

    it("tells datasets used only by multi-dims from unused ones", () => {
        const inMultiDims = { ...dataset, numMultiDimViews: 12 }
        expect(matches("used:none", inMultiDims)).toBe(false)
        expect(matches("used:multi-dims", inMultiDims)).toBe(true)
        expect(matches("used:charts", inMultiDims)).toBe(false)
        expect(matches("-used:none", inMultiDims)).toBe(true)
    })

    it("tells datasets only drafts use from unused ones, which drafts would break", () => {
        const inDrafts = {
            ...dataset,
            numDraftCharts: 2,
            numDraftMultiDimViews: 30,
        }
        expect(matches("used:drafts-only", inDrafts)).toBe(true)
        expect(matches("used:none", inDrafts)).toBe(false)
        // Drafts count as charts and multi-dims, as the list counts them
        expect(matches("used:charts used:multi-dims", inDrafts)).toBe(true)
        // Published use outweighs drafts
        const published = {
            ...dataset,
            numCharts: 1,
            numDraftCharts: 2,
        }
        expect(matches("used:drafts-only", published)).toBe(false)
        expect(matches("used:charts", published)).toBe(true)
    })
})
