import { describe, it, expect } from "vitest"
import {
    DOT_FILL_COLORS,
    buildDotQuadtree,
    dropCoveredDots,
    findDotAtPointer,
    getDotCoreRadiusPx,
    getShownDotScale,
    getVisibleFittedBounds,
    orderDotsByShown,
    orderPopulationsForDrawing,
    type DrawnDot,
    type PlacedDot,
} from "./dotLayerHelpers.js"
import { NO_FILTERS } from "../core/filterHelpers.js"

describe(getDotCoreRadiusPx, () => {
    it("grows with the fourth root of the zoom", () => {
        expect(getDotCoreRadiusPx(1, 1)).toBeCloseTo(1.5)
        expect(getDotCoreRadiusPx(4, 1)).toBeCloseTo(1.5 * Math.SQRT2)
    })

    it("stops growing at twice the base radius", () => {
        expect(getDotCoreRadiusPx(16, 1)).toBeCloseTo(3)
        expect(getDotCoreRadiusPx(24, 1)).toBeCloseTo(3)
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

describe(getShownDotScale, () => {
    const withText = { ...NO_FILTERS, text: "eagle" }
    const withPlace = {
        ...NO_FILTERS,
        place: { kind: "country" as const, name: "Germany" },
    }

    it("enlarges shown dots 1.6× up to 100, shrinking linearly to 1× at 500", () => {
        expect(getShownDotScale(withText, 40)).toBe(1.6)
        expect(getShownDotScale(withText, 100)).toBe(1.6)
        expect(getShownDotScale(withText, 300)).toBeCloseTo(1.3)
        expect(getShownDotScale(withPlace, 400)).toBeCloseTo(1.15)
        expect(getShownDotScale(withPlace, 500)).toBe(1)
        expect(getShownDotScale(withPlace, 3000)).toBe(1)
    })

    it("keeps shown dots at 1× without a text or place filter", () => {
        expect(getShownDotScale(NO_FILTERS, 40)).toBe(1)
        expect(getShownDotScale({ ...NO_FILTERS, group: "Birds" }, 40)).toBe(1)
    })
})

describe(orderDotsByShown, () => {
    const dots: PlacedDot[] = [
        { populationIndex: 0, fittedX: 10, fittedY: 20, trend: "declining" },
        { populationIndex: 1, fittedX: 30, fittedY: 40, trend: "increasing" },
        { populationIndex: 2, fittedX: 10, fittedY: 20, trend: "increasing" },
        { populationIndex: 3, fittedX: 50, fittedY: 60, trend: "declining" },
    ]

    it("draws faded dots first, each part in draw order", () => {
        expect(
            orderDotsByShown(dots, [true, false, false, true]).map((dot) => [
                dot.populationIndex,
                dot.isShown,
            ])
        ).toEqual([
            [1, false],
            [2, false],
            [0, true],
            [3, true],
        ])
    })

    it("lets a shown dot cover a faded dot drawn later at its position", () => {
        expect(
            dropCoveredDots(
                orderDotsByShown(dots, [true, false, false, true])
            ).map((dot) => dot.populationIndex)
        ).toEqual([1, 0, 3])
    })
})

describe(findDotAtPointer, () => {
    const IDENTITY = { scale: 1, x: 0, y: 0 }

    function findPopulationAt(
        drawnDots: DrawnDot[],
        pointer: { x: number; y: number },
        zoomTransform = IDENTITY
    ): number | undefined {
        return findDotAtPointer(
            buildDotQuadtree(drawnDots),
            drawnDots,
            pointer,
            zoomTransform,
            1
        )?.populationIndex
    }

    function dotAt(populationIndex: number, x: number, y: number): DrawnDot {
        return {
            populationIndex,
            fittedX: x,
            fittedY: y,
            trend: "declining",
            isShown: true,
        }
    }

    it("picks the dot drawn last among those under the pointer, not the nearest", () => {
        const drawnDots = [dotAt(0, 100.5, 100), dotAt(1, 101.7, 100)]
        expect(findPopulationAt(drawnDots, { x: 100, y: 100 })).toBe(1)
    })

    it("ignores a later dot whose paint stops short of the pointer", () => {
        const drawnDots = [dotAt(0, 100.3, 100), dotAt(1, 102.2, 100)]
        expect(findPopulationAt(drawnDots, { x: 100, y: 100 })).toBe(0)
    })

    it("falls back to the nearest dot within 8px when none is under the pointer", () => {
        const drawnDots = [dotAt(0, 104, 100), dotAt(1, 107, 100)]
        expect(findPopulationAt(drawnDots, { x: 100, y: 100 })).toBe(0)
    })

    it("picks nothing beyond 8px", () => {
        const drawnDots = [dotAt(0, 108.5, 100)]
        expect(findPopulationAt(drawnDots, { x: 100, y: 100 })).toBeUndefined()
    })

    it("never picks a faded dot, even right under the pointer", () => {
        const fadedDot = { ...dotAt(0, 100, 100), isShown: false }
        const drawnDots = [fadedDot, dotAt(1, 106, 100)]
        expect(findPopulationAt(drawnDots, { x: 100, y: 100 })).toBe(1)
    })

    it("measures the distances in screen pixels when zoomed", () => {
        const drawnDots = [dotAt(0, 105, 100)]
        const zoomed = { scale: 2, x: -100, y: -50 }
        expect(
            findPopulationAt(drawnDots, { x: 100, y: 150 }, zoomed)
        ).toBeUndefined()
        expect(findPopulationAt(drawnDots, { x: 110, y: 150 }, zoomed)).toBe(0)
    })
})
