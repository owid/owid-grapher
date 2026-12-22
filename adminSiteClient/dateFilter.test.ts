import { describe, expect, it } from "vitest"

import { dateFilterPredicate, parseDateFilter } from "./dateFilter.js"

describe(parseDateFilter, () => {
    it("rejects zero-length relative windows", () => {
        expect(parseDateFilter("0d")).toBeUndefined()
        expect(parseDateFilter("00m")).toBeUndefined()
        expect(parseDateFilter("1d")).toEqual({
            kind: "last",
            amount: 1,
            unit: "d",
        })
    })
})

describe(dateFilterPredicate, () => {
    it("counts months back from now", () => {
        const last4m = dateFilterPredicate(
            { kind: "last", amount: 4, unit: "m" },
            new Date("2026-12-09T12:00:00")
        )
        expect(last4m("2026-08-10T00:00:00")).toBe(true)
        expect(last4m("2026-08-08T00:00:00")).toBe(false)
    })

    it("includes both ends of a range of days, and allows open ends", () => {
        const q1 = dateFilterPredicate({
            kind: "between",
            from: "2026-01-01",
            to: "2026-03-31",
        })
        expect(q1("2026-01-01T00:00:00")).toBe(true)
        expect(q1("2026-03-31T23:59:00")).toBe(true)
        expect(q1("2026-04-01T00:00:00")).toBe(false)

        const untilApril = dateFilterPredicate({
            kind: "between",
            to: "2026-03-31",
        })
        expect(untilApril("2019-05-01T00:00:00")).toBe(true)
    })
})
