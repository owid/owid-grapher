import { describe, expect, it } from "vitest"

import { facetLayout } from "./layout.js"

describe(facetLayout, () => {
    it("uses Grapher's largest facet title for wide panels, and two columns", () => {
        expect(facetLayout(1200)).toMatchObject({ columns: 2, fontSize: 15 })
    })

    it("stacks narrow layouts in one column with smaller titles and ticks at 0.9 of them", () => {
        const layout = facetLayout(360)
        expect(layout.columns).toBe(1)
        expect(layout.fontSize).toBeLessThan(15)
        expect(layout.fontSize).toBeGreaterThanOrEqual(11)
        expect(layout.tickFontSize).toBeCloseTo(0.9 * layout.fontSize, 1)
    })
})
