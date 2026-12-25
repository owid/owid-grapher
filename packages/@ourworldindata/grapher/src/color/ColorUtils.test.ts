import { expect, it, describe } from "vitest"

import { rgb } from "d3-color"
import {
    darkenColorForText,
    getLeastUsedColor,
    isDarkColor,
} from "./ColorUtils"

describe(getLeastUsedColor, () => {
    it("returns unused color", () => {
        expect(getLeastUsedColor(["red", "green"], ["red"])).toEqual("green")
    })

    it("returns least used color", () => {
        expect(
            getLeastUsedColor(["red", "green"], ["red", "green", "green"])
        ).toEqual("red")
    })
})

describe(isDarkColor, () => {
    it("black is dark", () => expect(isDarkColor("#000")).toEqual(true))
    it("white is light", () => expect(isDarkColor("#fff")).toEqual(false))
    it("can handle rgb", () =>
        expect(isDarkColor("rgb(0, 0, 0)")).toEqual(true))
    it("yellow is light", () => expect(isDarkColor("#ff1")).toEqual(false))
    it("green is dark", () => expect(isDarkColor("#2b2")).toEqual(true))
})

describe(darkenColorForText, () => {
    const getYiq = (color: string): number => {
        const { r, g, b } = rgb(color)
        return (r * 299 + g * 587 + b * 114) / 1000
    }

    it.each(["#ffffcc", "#fed976", "#99d8c9", "#df9fdb", "yellow"])(
        "darkens %s just enough to reach the target brightness",
        (color) => {
            const yiq = getYiq(darkenColorForText(color))
            expect(yiq).toBeLessThanOrEqual(125.5)
            expect(yiq).toBeGreaterThan(120)
        }
    )

    it("doesn't change colors that are dark enough", () =>
        expect(darkenColorForText("#4c6a9c")).toEqual("#4c6a9c"))
})
