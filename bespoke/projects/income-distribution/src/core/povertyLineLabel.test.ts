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

    it("stays within the chart when it's too wide for either side of the ball", () => {
        const hint = "Drag to try your own poverty line"
        for (const x of [60, 100, 140, 180]) {
            const result = layout({ x, width: 240, hint })
            expect(result.box.left).toBeGreaterThanOrEqual(0)
            expect(result.box.right).toBeLessThanOrEqual(240)
        }
    })

    // A control over the plot's left, a legend over its right
    const control = { left: 0, right: 250, top: 0, bottom: 50 }
    const hint = "Drag to try your own poverty line"

    it("leaves out the hint where only the hint would run into an obstacle", () => {
        // The legend starts just below the label's first line
        const legend = { left: 320, right: 600, top: 30, bottom: 260 }
        const result = layout({
            x: 300,
            maxBallY: 240,
            hint,
            obstacles: [control, legend],
        })
        expect(result.showHint).toBe(false)
        expect(result.ballY).toBe(10)
        expect(result.fitsRight).toBe(true)
        expect(result.box.bottom).toBeLessThan(legend.top)
    })

    it("moves down when the ball itself would sit against an obstacle", () => {
        // The text has room right of the ball, but the ball is at the
        // control's edge
        const result = layout({
            x: control.right + 2,
            maxBallY: 240,
            obstacles: [control],
        })
        expect(result.ballY).toBeGreaterThan(control.bottom)
    })

    it("keeps the hint where there's room for it", () => {
        expect(layout({ hint }).showHint).toBe(true)
    })

    it("moves down the line, below an obstacle, when neither side is clear at the top", () => {
        // The legend reaches the top of the plot
        const legend = { left: 320, right: 600, top: 0, bottom: 260 }
        const result = layout({
            x: 300,
            maxBallY: 240,
            hint,
            obstacles: [control, legend],
        })
        // Below the control (the smaller drop), on its side
        expect(result.fitsRight).toBe(false)
        expect(result.box.top).toBeGreaterThan(control.bottom)
        expect(result.ballY).toBeLessThan(legend.bottom)
        expect(result.showHint).toBe(true)
    })

    it("stays at the top without room to move down", () => {
        const result = layout({
            x: 300,
            obstacles: [{ left: 0, right: 600, top: 0, bottom: 30 }],
        })
        expect(result.ballY).toBe(10)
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
