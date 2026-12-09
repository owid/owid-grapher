import { describe, expect, it } from "vitest"

import {
    facetValuesOf,
    matchesDateFilter,
    matchesFacets,
    parseDatasetQuery,
    withDateFilter,
    withFacet,
} from "./datasetSearchQuery.js"

describe(parseDatasetQuery, () => {
    it("separates the filters from the words searched as text", () => {
        const query = parseDatasetQuery(
            'energy is:unpublished -is:non-redistributable used:multi-dims updated:4m created:2026-01-01.. "world bank"'
        )
        expect(query.words.map((word) => word.word)).toEqual([
            "energy",
            "world bank",
        ])
        expect(query.facets).toEqual({
            is: {
                included: ["unpublished"],
                excluded: ["non-redistributable"],
            },
            used: { included: ["multi-dims"], excluded: [] },
        })
        expect(query.dates).toEqual({
            updated: { kind: "last", amount: 4, unit: "m" },
            created: { kind: "between", from: "2026-01-01", to: undefined },
        })
    })

    it("searches terms that aren't filters as text, so nothing typed is silently dropped", () => {
        const query = parseDatasetQuery(
            "is:archived used:explorers updated:soon updated:.. -updated:4m namespace:who"
        )
        expect(query.words.map((word) => word.word)).toEqual([
            "is:archived",
            "used:explorers",
            "updated:soon",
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
                '"world bank" is:public -is:unpublished used:charts updated:4m',
                "is",
                ["unpublished", "non-redistributable"]
            )
        ).toBe(
            '"world bank" -is:unpublished used:charts updated:4m is:unpublished is:non-redistributable'
        )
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
    const both = facetValuesOf(dataset)
    const matches = (query: string, values = both): boolean =>
        matchesFacets(parseDatasetQuery(query), values)

    it("matches a dataset with any of a field's values, unless one is left out", () => {
        expect(matches("is:public")).toBe(false)
        expect(matches("is:public is:non-redistributable")).toBe(true)
        expect(matches("is:non-redistributable -is:unpublished")).toBe(false)
    })

    it("needs every field to match", () => {
        expect(matches("is:unpublished used:none")).toBe(true)
        expect(matches("is:unpublished used:charts")).toBe(false)
    })

    it("tells datasets used only by multi-dims from unused ones", () => {
        const inMultiDims = facetValuesOf({ ...dataset, numMultiDimViews: 12 })
        expect(matches("used:none", inMultiDims)).toBe(false)
        expect(matches("used:multi-dims", inMultiDims)).toBe(true)
        expect(matches("used:charts", inMultiDims)).toBe(false)
        expect(matches("-used:none", inMultiDims)).toBe(true)
    })

    it("tells datasets only drafts use from unused ones, which drafts would break", () => {
        const inDrafts = facetValuesOf({
            ...dataset,
            numDraftCharts: 2,
            numDraftMultiDimViews: 30,
        })
        expect(matches("used:drafts-only", inDrafts)).toBe(true)
        expect(matches("used:none", inDrafts)).toBe(false)
        // Drafts count as charts and multi-dims, as the list counts them
        expect(matches("used:charts used:multi-dims", inDrafts)).toBe(true)
        // Published use outweighs drafts
        const published = facetValuesOf({
            ...dataset,
            numCharts: 1,
            numDraftCharts: 2,
        })
        expect(matches("used:drafts-only", published)).toBe(false)
        expect(matches("used:charts", published)).toBe(true)
    })
})

describe(matchesDateFilter, () => {
    const now = new Date("2026-12-09T12:00:00")

    it("counts months back from now", () => {
        const last4m = { kind: "last", amount: 4, unit: "m" } as const
        expect(matchesDateFilter(last4m, "2026-08-10T00:00:00", now)).toBe(true)
        expect(matchesDateFilter(last4m, "2026-08-08T00:00:00", now)).toBe(
            false
        )
    })

    it("includes both ends of a range of days, and allows open ends", () => {
        const q1 = {
            kind: "between",
            from: "2026-01-01",
            to: "2026-03-31",
        } as const
        expect(matchesDateFilter(q1, "2026-01-01T00:00:00", now)).toBe(true)
        expect(matchesDateFilter(q1, "2026-03-31T23:59:00", now)).toBe(true)
        expect(matchesDateFilter(q1, "2026-04-01T00:00:00", now)).toBe(false)
        expect(
            matchesDateFilter(
                { kind: "between", to: "2026-03-31" },
                "2019-05-01T00:00:00",
                now
            )
        ).toBe(true)
    })
})
