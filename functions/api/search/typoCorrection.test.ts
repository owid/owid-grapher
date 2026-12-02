import { describe, expect, it } from "vitest"
import { correctTypos, prefixEditDistance } from "./typoCorrection.js"

describe(prefixEditDistance, () => {
    it("counts the edits to the start of the word, not the whole word", () => {
        expect(prefixEditDistance("popul", "population")).toBe(0)
        expect(prefixEditDistance("popultio", "population")).toBe(1)
        expect(prefixEditDistance("popultion", "population")).toBe(1)
        expect(prefixEditDistance("poulation", "population")).toBe(1)
        expect(prefixEditDistance("asdf", "population")).toBe(4)
    })

    it("counts swapped adjacent letters as one edit", () => {
        expect(prefixEditDistance("poplu", "population")).toBe(1)
        expect(prefixEditDistance("popultoin", "population")).toBe(2)
    })
})

describe(correctTypos, () => {
    const titles = ["Population", "Population density", "Energy production"]

    it("replaces a typed word with the title word it's a typo of", () => {
        expect(correctTypos("popultion", titles)).toBe("population")
        expect(correctTypos("popultio", titles)).toBe("population")
        expect(correctTypos("energy productoin", titles)).toBe(
            "energy production"
        )
    })

    it("keeps a last word that starts a title word and other words that are one, and returns undefined when nothing changes", () => {
        expect(correctTypos("population dens", titles)).toBeUndefined()
        // Titles match only the last word as a prefix
        expect(correctTypos("popul dens", titles)).toBe("population dens")
    })

    it("allows one typo from 4 letters and two from 8, as Algolia does", () => {
        // Too short for a typo
        expect(correctTypos("enx", titles)).toBeUndefined()
        expect(correctTypos("enegy", titles)).toBe("energy")
        // Two typos in 8 letters, but not in 7
        expect(correctTypos("pplation", ["Population"])).toBe("population")
        expect(correctTypos("pplatin", ["Population"])).toBeUndefined()
        expect(correctTypos("asdfghjk", titles)).toBeUndefined()
    })
})
