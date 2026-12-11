import { describe, expect, it } from "vitest"

import { matchesDateFilter } from "./dateFilter.js"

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
