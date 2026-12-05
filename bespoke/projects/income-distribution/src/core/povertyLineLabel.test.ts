import { describe, expect, it } from "vitest"

import {
    layoutPovertyLineLabel,
    makeCurveTopAt,
    POVERTY_LINE_LABEL,
} from "./povertyLineLabel.js"

const { ballRadius, gap, clearSize, lineHeight } = POVERTY_LINE_LABEL

const layout = (
    overrides: Partial<Parameters<typeof layoutPovertyLineLabel>[0]> = {}
) =>
    layoutPovertyLineLabel({
        x: 200,
        ballY: 10,
        width: 600,
        label: "Poverty line: $91",
        hasClear: false,
        ...overrides,
    })

describe(layoutPovertyLineLabel, () => {
    it("puts the label right of the ball when it fits there", () => {
        const result = layout()
        expect(result.fitsRight).toBe(true)
        expect(result.textX).toBe(200 + ballRadius + gap)
        expect(result.box.left).toBe(200 - ballRadius)
        expect(result.box.right).toBeGreaterThan(result.textX)
        expect(result.box.right).toBeLessThanOrEqual(600)
    })

    it("flips left of the ball when the label would overflow the chart", () => {
        const result = layout({ x: 580 })
        expect(result.fitsRight).toBe(false)
        expect(result.textX).toBe(580 - ballRadius - gap)
        expect(result.box.right).toBe(580 + ballRadius)
        expect(result.box.left).toBeGreaterThanOrEqual(0)
    })

    it("flips left of an obstacle on its right, such as a button over the plot", () => {
        const clear = layout({ x: 300 })
        const blocked = layout({
            x: 300,
            obstacles: [{ left: 320, right: 400, top: 0, bottom: 30 }],
        })
        expect(clear.fitsRight).toBe(true)
        expect(blocked.fitsRight).toBe(false)
    })

    it("ignores an obstacle below the label's lines", () => {
        const result = layout({
            x: 300,
            obstacles: [{ left: 320, right: 400, top: 40, bottom: 60 }],
        })
        expect(result.fitsRight).toBe(true)
    })

    it("with room on both sides, takes the side where it covers less of the curve", () => {
        // A peak right of the line reaches up to the label; left of it, nothing
        const peakOnRight = (x: number): number => (x > 300 ? 0 : Infinity)
        const peakOnLeft = (x: number): number => (x < 300 ? 0 : Infinity)
        expect(layout({ x: 300, curveTopAt: peakOnRight }).fitsRight).toBe(
            false
        )
        expect(layout({ x: 300, curveTopAt: peakOnLeft }).fitsRight).toBe(true)
        // Only the right has room, so it goes there whatever it covers
        expect(layout({ x: 20, curveTopAt: peakOnRight }).fitsRight).toBe(true)
    })

    it("leaves room for the × after the first line", () => {
        const without = layout()
        const withClear = layout({ hasClear: true })
        expect(withClear.box.right - without.box.right).toBe(
            gap / 2 + clearSize
        )
        expect(withClear.clearCenterX).toBe(withClear.clearX + clearSize / 2)
        expect(withClear.clearX).toBeGreaterThan(withClear.textX)
    })

    it("grows the box by a line for a title above and a hint below", () => {
        const plain = layout()
        const titled = layout({ title: "International poverty line" })
        const hinted = layout({ hint: "Drag to try your own poverty line" })
        expect(titled.box.bottom - plain.box.bottom).toBe(lineHeight)
        expect(hinted.box.bottom - plain.box.bottom).toBe(lineHeight)
        expect(plain.box.top).toBe(10 - clearSize / 2)
    })
})

describe(makeCurveTopAt, () => {
    const curveTopAt = makeCurveTopAt([0, 10, 20], [100, 50, 100])

    it("interpolates between the points", () => {
        expect(curveTopAt(10)).toBe(50)
        expect(curveTopAt(5)).toBe(75)
        expect(curveTopAt(0)).toBe(100)
    })

    it("has nothing drawn outside them", () => {
        expect(curveTopAt(-1)).toBe(Infinity)
        expect(curveTopAt(21)).toBe(Infinity)
    })
})
