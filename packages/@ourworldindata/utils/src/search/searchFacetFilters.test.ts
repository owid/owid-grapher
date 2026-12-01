import { expect, it, describe } from "vitest"
import { formatTopicFacetFilters } from "./searchFacetFilters.js"

describe(formatTopicFacetFilters, () => {
    it("returns empty array when no topics provided", () => {
        const result = formatTopicFacetFilters(new Set())
        expect(result).toEqual([[]])
    })

    it("formats a single topic", () => {
        const result = formatTopicFacetFilters(new Set(["Health"]))
        expect(result).toEqual([["tags:Health"]])
    })

    it("formats multiple topics with OR logic", () => {
        const result = formatTopicFacetFilters(
            new Set(["Health", "Education", "Climate"])
        )
        expect(result).toEqual([
            ["tags:Health", "tags:Education", "tags:Climate"],
        ])
    })
})
