import { describe, expect, it } from "vitest"

import { seriesAttributions } from "./sources.js"

describe(seriesAttributions, () => {
    it("cites each producer once, with its latest year, and leaves out population picked up in processing", () => {
        expect(
            seriesAttributions([
                { producer: "Freedom House", datePublished: "2024-02-01" },
                { producer: "Freedom House", datePublished: "2026-03-01" },
                { producer: "Various sources", datePublished: "2024-07-15" },
            ])
        ).toEqual(["Freedom House (2026)"])
    })

    it("uses the short name when asked, as the standalone chart does", () => {
        const origin = {
            producer:
                "United Nations Inter-agency Group for Child Mortality Estimation",
            attributionShort: "UN IGME",
            datePublished: "2026-03-17",
        }
        expect(seriesAttributions([origin], { shortName: true })).toEqual([
            "UN IGME (2026)",
        ])
        expect(seriesAttributions([origin])[0]).toMatch(/^United Nations/)
    })
})
