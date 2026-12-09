import { describe, expect, it } from "vitest"

import {
    matchesDateFilter,
    matchesStatuses,
    parseDatasetQuery,
    statusesOf,
    withDateFilter,
    withStatuses,
} from "./datasetSearchQuery.js"

describe(parseDatasetQuery, () => {
    it("separates the filters from the words searched as text", () => {
        const query = parseDatasetQuery(
            'energy is:unpublished -is:non-redistributable updated:4m created:2026-01-01.. "world bank"'
        )
        expect(query.words.map((word) => word.word)).toEqual([
            "energy",
            "world bank",
        ])
        expect(query.statuses).toEqual(["unpublished"])
        expect(query.excludedStatuses).toEqual(["non-redistributable"])
        expect(query.dates).toEqual({
            updated: { kind: "last", amount: 4, unit: "m" },
            created: { kind: "between", from: "2026-01-01", to: undefined },
        })
    })

    it("searches terms that aren't filters as text, so nothing typed is silently dropped", () => {
        const query = parseDatasetQuery(
            "is:archived updated:soon updated:.. -updated:4m namespace:who"
        )
        expect(query.words.map((word) => word.word)).toEqual([
            "is:archived",
            "updated:soon",
            "updated:..",
            "updated:4m",
            "namespace:who",
        ])
        expect(query.statuses).toEqual([])
        expect(query.dates).toEqual({})
    })
})

describe("rewriting the query from a column's filter", () => {
    it("swaps the statuses and keeps everything else as typed", () => {
        expect(
            withStatuses('"world bank" is:public -is:unpublished updated:4m', [
                "unpublished",
                "non-redistributable",
            ])
        ).toBe(
            '"world bank" -is:unpublished updated:4m is:unpublished is:non-redistributable'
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

describe(matchesStatuses, () => {
    const both = statusesOf({ isPrivate: true, nonRedistributable: true })

    it("matches a dataset with any of the statuses, unless one is left out", () => {
        expect(matchesStatuses(parseDatasetQuery("is:public"), both)).toBe(
            false
        )
        expect(
            matchesStatuses(
                parseDatasetQuery("is:public is:non-redistributable"),
                both
            )
        ).toBe(true)
        expect(
            matchesStatuses(
                parseDatasetQuery("is:non-redistributable -is:unpublished"),
                both
            )
        ).toBe(false)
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
