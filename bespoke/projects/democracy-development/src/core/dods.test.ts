import { describe, expect, it } from "vitest"

import { parseDods, stripDods } from "./dods.js"

describe(parseDods, () => {
    it("splits Grapher's DoD markup into text and terms", () => {
        expect(
            parseDods("[V-Dem](#dod:v-dem)'s Liberal Democracy Index")
        ).toEqual([
            { term: "V-Dem", dod: "v-dem" },
            "'s Liberal Democracy Index",
        ])
        expect(
            parseDods("a country's [gross domestic product](#dod:gdp) divided")
        ).toEqual([
            "a country's ",
            { term: "gross domestic product", dod: "gdp" },
            " divided",
        ])
    })

    it("leaves text without markup alone", () => {
        expect(parseDods("Plain text.")).toEqual(["Plain text."])
        expect(stripDods("[Freedom House](#dod:freedom-house)'s")).toBe(
            "Freedom House's"
        )
    })
})
