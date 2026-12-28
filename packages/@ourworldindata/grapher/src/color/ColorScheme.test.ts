import { describe, expect, it } from "vitest"
import { ColorSchemeName } from "@ourworldindata/types"
import { ColorScheme } from "./ColorScheme"
import { ColorSchemes } from "./ColorSchemes"
import { toOklab } from "./Oklab"

it("can load every color scheme", () => {
    for (const name of Object.values(ColorSchemeName))
        expect(ColorSchemes.get(name).palette.length).toBeGreaterThan(0)
})

describe("categorical schemes", () => {
    const scheme = new ColorScheme({
        name: "test",
        colorSets: [
            ["#000080", "#ffcccc"],
            ["#111111", "#222222", "#333333"],
        ],
    })

    it("uses the smallest list that has enough colors", () => {
        expect(scheme.getColors(1)).toEqual(["#000080"])
        expect(scheme.getColors(2)).toEqual(["#000080", "#ffcccc"])
        expect(scheme.getColors(3)).toEqual(["#111111", "#222222", "#333333"])
    })

    it("repeats colors in other shades instead of blending neighbors", () => {
        const twoColors = new ColorScheme({
            name: "test",
            colorSets: [["#000080", "#ffcccc"]],
        })
        const colors = twoColors.getColors(6)
        expect(colors.slice(0, 2)).toEqual(["#000080", "#ffcccc"])
        expect(new Set(colors).size).toEqual(6)

        const [dark, light, lighterDark, darkerLight] = colors.map(
            (color) => toOklab(color)[0]
        )
        expect(lighterDark).toBeGreaterThan(dark)
        expect(darkerLight).toBeLessThan(light)
    })

    it("keeps using the same color if there is only one", () => {
        expect(
            ColorSchemes.get(ColorSchemeName.SingleColorDenim).getColors(3)
        ).toEqual(["#4c6a9c", "#4c6a9c", "#4c6a9c"])
    })
})
