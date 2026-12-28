import { describe, expect, it } from "vitest"
import { DataPageDataV2 } from "@ourworldindata/types"
import { makeJsonLdGrapherCreditText } from "./jsonLdHelpers.js"

describe(makeJsonLdGrapherCreditText, () => {
    const datapageData = {
        attributionShort: "UN WPP",
        origins: [{ producer: "United Nations" }],
    } as DataPageDataV2

    it("credits the primary indicator on a page of one indicator", () => {
        expect(makeJsonLdGrapherCreditText({}, datapageData)).toBe(
            "Data source: UN WPP. Chart: Our World in Data."
        )
    })

    it("credits every indicator's producers where each has a pane of its own", () => {
        expect(
            makeJsonLdGrapherCreditText({}, datapageData, [
                "United Nations",
                "Bolt and van Zanden",
            ])
        ).toBe(
            "Data source: United Nations, Bolt and van Zanden. Chart: Our World in Data."
        )
        // The chart's own credit still comes first
        expect(
            makeJsonLdGrapherCreditText(
                { sourceDesc: "Various sources" },
                datapageData,
                ["United Nations"]
            )
        ).toBe("Data source: Various sources. Chart: Our World in Data.")
    })
})
