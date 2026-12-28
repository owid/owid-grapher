import { describe, expect, it } from "vitest"
import { ColorRamp, ColorSchemeName } from "@ourworldindata/types"
import {
    getRampColors,
    getRampColorsAroundMidpoint,
    makeMonotoneSpline,
} from "./ColorRamp"
import { oklabDistance, toOklab } from "./Oklab"
import { RampColorSchemes } from "./RampColorSchemes"

/**
 * Ramps turn a few key colors into any number of colors. Readers rely on their
 * order (darker means more) and on being able to tell neighbors apart, so these
 * tests check both for every ramp that authors can choose.
 */

const lightness = (color: string): number => toOklab(color)[0]

const isBlue = (color: string): boolean => toOklab(color)[2] < -0.01
const isRed = (color: string): boolean => toOklab(color)[1] > 0.01

const getRamp = (name: ColorSchemeName): ColorRamp =>
    RampColorSchemes.find((scheme) => scheme.name === name)!.ramp

const redBlue = getRamp(ColorSchemeName.RdBu)

describe(makeMonotoneSpline, () => {
    it("passes through all points", () => {
        const spline = makeMonotoneSpline([0, 1, 3, 4], [5, 4, 1, 0])
        expect([0, 1, 3, 4].map(spline)).toEqual([5, 4, 1, 0])
    })

    it("doesn't overshoot next to a sudden change", () => {
        // A natural cubic spline would dip below 0 and rise above 1 here
        const spline = makeMonotoneSpline([0, 1, 2, 3], [0, 0, 1, 1])
        for (let x = 0; x <= 3; x += 0.05) {
            expect(spline(x)).toBeGreaterThanOrEqual(0)
            expect(spline(x)).toBeLessThanOrEqual(1)
        }
    })
})

describe(getRampColors, () => {
    it.each([1, 2, 3, 7, 25])("returns exactly %i colors", (numColors) => {
        for (const { ramp } of RampColorSchemes) {
            const colors = getRampColors(ramp, numColors)
            expect(colors).toHaveLength(numColors)
            for (const color of colors) expect(color).toMatch(/^#[0-9a-f]{6}$/)
        }
    })

    it("starts and ends at the outermost key colors if there are many colors", () => {
        const colors = getRampColors(redBlue, 11)
        expect(colors[0]).toEqual("#67001f")
        expect(colors[5]).toEqual("#f7f7f7")
        expect(colors[10]).toEqual("#053061")
    })

    it("uses both sides of a diverging ramp for two colors", () => {
        const [low, high] = getRampColors(redBlue, 2)
        expect(isRed(low)).toBe(true)
        expect(isBlue(high)).toBe(true)
    })

    it("doesn't use the pale neutral color if there is only one color", () => {
        expect(isRed(getRampColors(redBlue, 1)[0])).toBe(true)
    })

    it("reaches both ends of a full-range ramp for any number of colors", () => {
        const viridis = getRamp(ColorSchemeName.Viridis)
        for (const numColors of [2, 5, 12]) {
            const colors = getRampColors(viridis, numColors)
            expect(colors[0]).toEqual("#440154")
            expect(colors[numColors - 1]).toEqual("#fde725")
        }
    })

    describe.each(RampColorSchemes)("$name", ({ ramp }) => {
        it.each([5, 9, 12])("orders %i colors by lightness", (numColors) => {
            const values = getRampColors(ramp, numColors).map(lightness)
            const middle = (numColors - 1) / 2
            for (let i = 1; i < numColors; i++) {
                const change = values[i] - values[i - 1]
                if (ramp.type === "sequential") expect(change).toBeLessThan(0)
                else if (ramp.type !== "diverging")
                    expect(change).toBeGreaterThan(0)
                else if (i <= middle) expect(change).toBeGreaterThan(0)
                else if (i - 1 >= middle) expect(change).toBeLessThan(0)
            }
        })

        it("has similar steps between neighbors", () => {
            const colors = getRampColors(ramp, 9).map(toOklab)
            const steps = colors
                .slice(1)
                .map((color, i) => oklabDistance(colors[i], color))
            // The two sides of a diverging ramp may differ in length
            const sides =
                ramp.type === "diverging"
                    ? [steps.slice(0, 4), steps.slice(4)]
                    : [steps]
            for (const side of sides)
                expect(Math.max(...side) / Math.min(...side)).toBeLessThan(1.5)
        })
    })
})

describe(getRampColorsAroundMidpoint, () => {
    it("matches the plain ramp if both sides have the same number of bins", () => {
        expect(
            getRampColorsAroundMidpoint(redBlue, {
                numBelow: 3,
                numAbove: 3,
                hasMidpointBin: false,
            })
        ).toEqual(getRampColors(redBlue, 6))
    })

    it("changes sides at the midpoint if the sides are uneven", () => {
        const colors = getRampColorsAroundMidpoint(redBlue, {
            numBelow: 2,
            numAbove: 6,
            hasMidpointBin: false,
        })
        expect(colors.map(isRed)).toEqual([
            true,
            true,
            false,
            false,
            false,
            false,
            false,
            false,
        ])
        expect(colors.slice(2).map(isBlue)).toEqual(Array(6).fill(true))
    })

    it("gives the neutral color to the bin that contains the midpoint", () => {
        const colors = getRampColorsAroundMidpoint(redBlue, {
            numBelow: 1,
            numAbove: 3,
            hasMidpointBin: true,
        })
        expect(colors).toHaveLength(5)
        expect(colors[1]).toEqual("#f7f7f7")
    })
    it("gives the neutral color to a lone bin that contains the midpoint", () => {
        expect(
            getRampColorsAroundMidpoint(redBlue, {
                numBelow: 0,
                numAbove: 0,
                hasMidpointBin: true,
            })
        ).toEqual(["#f7f7f7"])
    })
})
