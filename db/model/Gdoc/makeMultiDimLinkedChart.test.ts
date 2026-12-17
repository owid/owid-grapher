import { describe, expect, it } from "vitest"
import { MultiDimDataPageConfigEnriched } from "@ourworldindata/types"
// Load db.ts first: it and GdocBase.ts import each other.
import "../../db.js"
import { makeMultiDimLinkedChart } from "./GdocBase.js"

const config: MultiDimDataPageConfigEnriched = {
    title: { title: "Poverty", titleVariant: "World Bank" },
    dimensions: [],
    views: [],
}

describe(makeMultiDimLinkedChart, () => {
    it("includes the title variant in the title of a plain multi-dim", () => {
        expect(makeMultiDimLinkedChart(config, "poverty").title).toBe(
            "Poverty World Bank"
        )
    })

    it("leaves the title variant out for a multi-dim shown as a data explorer", () => {
        const explorerConfig: MultiDimDataPageConfigEnriched = {
            ...config,
            presentation: {
                pageType: "data-explorer",
                explorerSubtitle: "Explore World Bank data on poverty.",
            },
        }
        expect(makeMultiDimLinkedChart(explorerConfig, "poverty").title).toBe(
            "Poverty"
        )
    })
})
