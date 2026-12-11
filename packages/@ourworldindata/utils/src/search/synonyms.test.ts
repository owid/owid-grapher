import { expect, it, describe, beforeEach } from "vitest"
import {
    buildSynonymMap,
    findQuerySynonyms,
    findWordSynonyms,
} from "./synonyms.js"
import { SynonymMap } from "@ourworldindata/types"

describe(buildSynonymMap, () => {
    let synonymMap: SynonymMap

    beforeEach(() => {
        synonymMap = buildSynonymMap()
    })

    it("should create a map with lowercase keys", () => {
        expect(synonymMap.has("ai")).toBe(true)
        expect(synonymMap.has("AI")).toBe(false)
    })

    it("should create bidirectional mappings for synonym groups", () => {
        const aiSynonyms = synonymMap.get("ai")
        const artificialIntelligenceSynonyms = synonymMap.get(
            "artificial intelligence"
        )

        expect(aiSynonyms).toContain("artificial intelligence")
        expect(artificialIntelligenceSynonyms).toContain("ai")
    })

    it("should not include the term itself in its synonym list", () => {
        const aiSynonyms = synonymMap.get("ai")
        expect(aiSynonyms).not.toContain("ai")
    })

    it("should handle terms that appear in multiple synonym groups", () => {
        // "population" appears in both pop group and people group
        const populationSynonyms = synonymMap.get("population")

        expect(populationSynonyms).toContain("pop")
        expect(populationSynonyms).toContain("people")
    })

    it("should include country alternative mappings", () => {
        // Test unidirectional country mappings
        expect(synonymMap.get("us")).toContain("united states")
        expect(synonymMap.get("usa")).toContain("united states")
        expect(synonymMap.get("uk")).toContain("united kingdom")
    })

    it("should be unidirectional for country alternatives", () => {
        // "us" should map to "united states" but not vice versa
        expect(synonymMap.get("us")).toContain("united states")

        const unitedStatesSynonyms = synonymMap.get("united states")
        expect(unitedStatesSynonyms).toBeUndefined() // No reverse mapping
    })

    it("should handle unicode characters correctly", () => {
        const co2Synonyms = synonymMap.get("co2")
        expect(co2Synonyms).toContain("co₂")
    })
})

describe(findQuerySynonyms, () => {
    const synonymMap = buildSynonymMap()

    it("finds synonyms of single words and multi-word phrases", () => {
        expect(findQuerySynonyms("defense", synonymMap)).toContain("military")
        expect(
            findQuerySynonyms("rate of natural increase", synonymMap)
        ).toContain("rni")
    })

    it("leaves out phrases the query already contains", () => {
        const found = findQuerySynonyms("defense military", synonymMap)
        expect(found).not.toContain("military")
        expect(found).not.toContain("defense")
    })

    it("returns nothing for a query without synonyms", () => {
        expect(findQuerySynonyms("tangerines", synonymMap)).toEqual([])
    })
})

describe(findWordSynonyms, () => {
    const synonymMap = buildSynonymMap()

    it("gives each word the synonyms of the phrases it's part of", () => {
        const [energy, uk] = findWordSynonyms("Energy UK", synonymMap)
        expect(energy).toEqual({ word: "energy", synonyms: [] })
        expect(uk.word).toBe("uk")
        expect(uk.synonyms).toContain("united kingdom")
        const [natural] = findWordSynonyms(
            "rate of natural increase",
            synonymMap
        ).slice(2)
        expect(natural.synonyms).toContain("rni")
    })
})
