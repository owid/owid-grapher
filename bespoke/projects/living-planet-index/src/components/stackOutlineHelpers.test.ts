import { describe, it, expect } from "vitest"
import {
    buildStackOutline,
    measureStacks,
    selectOutlinedStacks,
    type FittedPoint,
    type Stack,
} from "./stackOutlineHelpers.js"
import type { PlacedDot } from "./dotLayerHelpers.js"

const IDENTITY_LAYOUT = {
    projectToContainer: (lon: number, lat: number): [number, number] => [
        lon,
        lat,
    ],
}

function buildDot(populationIndex: number, [x, y]: FittedPoint): PlacedDot {
    return { populationIndex, fittedX: x, fittedY: y, trend: "littleChange" }
}

function buildStack(spreadRadius: number, populationIndices: number[]): Stack {
    return { populationIndices, spreadRadius, dotCenterHull: [] }
}

function isStrictlyInside(point: FittedPoint, polygon: FittedPoint[]): boolean {
    const crosses = polygon.map(([x1, y1], index) => {
        const [x2, y2] = polygon[(index + 1) % polygon.length]
        return (x2 - x1) * (point[1] - y1) - (y2 - y1) * (point[0] - x1)
    })
    return (
        crosses.every((cross) => cross > 1e-9) ||
        crosses.every((cross) => cross < -1e-9)
    )
}

const STACK_DOT_CENTERS: FittedPoint[] = [
    [3, 4],
    [0, 0],
    [-3, 0],
    [0, -3],
    [1, 1],
]

function measureExampleStack(): Stack {
    const populations = [
        ...STACK_DOT_CENTERS.map(() => ({ lon: 0, lat: 0 })),
        { lon: 50, lat: 50 },
    ]
    const dots = [...STACK_DOT_CENTERS, [50, 50] as FittedPoint].map(
        (center, index) => buildDot(index, center)
    )
    const stacks = measureStacks(populations, dots, IDENTITY_LAYOUT)
    expect(stacks).toHaveLength(1)
    return stacks[0]
}

describe(measureStacks, () => {
    it("measures a stack from the recorded position and its extreme dots", () => {
        const stack = measureExampleStack()

        expect(stack.populationIndices).toEqual([0, 1, 2, 3, 4])
        expect(stack.spreadRadius).toBeCloseTo(5)
        expect(
            new Set(stack.dotCenterHull.map((point) => point.join(",")))
        ).toEqual(new Set(["3,4", "-3,0", "0,-3"]))
    })
})

describe(selectOutlinedStacks, () => {
    it("outlines a stack once its padded disc is at least 40px across", () => {
        const stack = buildStack(10, [0, 1])

        expect(selectOutlinedStacks([stack], 1.4, 3)).toEqual([])
        expect(selectOutlinedStacks([stack], 1.5, 3)).toEqual([stack])
    })
})

describe(buildStackOutline, () => {
    it("encloses every dot center with the padding in screen pixels", () => {
        const stack = measureExampleStack()
        const outline = buildStackOutline(stack, 2, 3)

        for (const center of STACK_DOT_CENTERS) {
            expect(isStrictlyInside(center, outline)).toBe(true)
        }
        expect(Math.max(...outline.map(([x]) => x))).toBeCloseTo(3 + 3)
        expect(Math.min(...outline.map(([, y]) => y))).toBeCloseTo(-3 - 3)
    })
})
