import { describe, it, expect } from "vitest"
import {
    DOT_FILL_COLORS,
    dropCoveredDots,
    getDotCoreRadiusPx,
    getVisibleFittedBounds,
    orderPopulationsForDrawing,
    type PlacedDot,
} from "./dotLayerHelpers.js"

describe(getDotCoreRadiusPx, () => {
    it("grows with the fourth root of the zoom", () => {
        expect(getDotCoreRadiusPx(1)).toBeCloseTo(1.5)
        expect(getDotCoreRadiusPx(4)).toBeCloseTo(1.5 * Math.SQRT2)
    })

    it("stops growing at twice the base radius", () => {
        expect(getDotCoreRadiusPx(16)).toBeCloseTo(3)
        expect(getDotCoreRadiusPx(24)).toBeCloseTo(3)
    })
})

describe(orderPopulationsForDrawing, () => {
    const populations = [{ n: 5 }, { n: 1 }, { n: 9 }, { n: 1 }, { n: 1 }]

    it("draws the populations with the most observations last", () => {
        const order = orderPopulationsForDrawing(populations)
        expect(order.map((index) => populations[index].n)).toEqual([
            1, 1, 1, 5, 9,
        ])
    })

    it("orders equal observation counts the same way on every call", () => {
        expect(orderPopulationsForDrawing(populations)).toEqual(
            orderPopulationsForDrawing(populations)
        )
    })

    it("does not leave equal observation counts in input order", () => {
        const ties = Array.from({ length: 10 }, () => ({ n: 1 }))
        expect(orderPopulationsForDrawing(ties)).not.toEqual([
            0, 1, 2, 3, 4, 5, 6, 7, 8, 9,
        ])
    })
})

describe("dot fill colors", () => {
    it("matches the design's declining dot, #a33d1e at 92% over white", () => {
        expect(DOT_FILL_COLORS.declining).toBe("#aa4d30")
    })
})

describe(getVisibleFittedBounds, () => {
    it("inverts the zoom and widens the box by the margin in screen pixels", () => {
        expect(
            getVisibleFittedBounds(
                { scale: 2, x: -100, y: -50 },
                { width: 200, height: 100 },
                4
            )
        ).toEqual({ minX: 48, minY: 23, maxX: 152, maxY: 77 })
    })
})

describe(dropCoveredDots, () => {
    it("keeps the last dot at a shared position", () => {
        const dots: PlacedDot[] = [
            {
                populationIndex: 0,
                fittedX: 10,
                fittedY: 20,
                trend: "declining",
            },
            {
                populationIndex: 1,
                fittedX: 30,
                fittedY: 40,
                trend: "increasing",
            },
            {
                populationIndex: 2,
                fittedX: 10,
                fittedY: 20,
                trend: "increasing",
            },
            {
                populationIndex: 3,
                fittedX: 50,
                fittedY: 60,
                trend: "littleChange",
            },
        ]
        expect(dropCoveredDots(dots).map((dot) => dot.populationIndex)).toEqual(
            [1, 2, 3]
        )
    })
})
