import { describe, expect, it } from "vitest"
import { countBinsAroundMidpoint } from "./ColorScaleMidpoint"

describe(countBinsAroundMidpoint, () => {
    it("counts the bins on each side", () => {
        expect(countBinsAroundMidpoint([-20, -10, 0, 10, 20, 50], 0)).toEqual({
            numBelow: 2,
            numAbove: 3,
            hasMidpointBin: false,
        })
    })

    it("supports midpoints other than 0", () => {
        expect(countBinsAroundMidpoint([0, 50, 75, 100], 50)).toEqual({
            numBelow: 1,
            numAbove: 2,
            hasMidpointBin: false,
        })
    })

    it("recognizes a bin that spans the midpoint", () => {
        expect(countBinsAroundMidpoint([-5, -1, 1, 5, 10], 0)).toEqual({
            numBelow: 1,
            numAbove: 2,
            hasMidpointBin: true,
        })
    })

    it("recognizes a bin that only contains the midpoint", () => {
        expect(countBinsAroundMidpoint([-5, 0, 0, 5], 0)).toEqual({
            numBelow: 1,
            numAbove: 1,
            hasMidpointBin: true,
        })
    })

    it("treats out-of-order outer thresholds as open-ended bins", () => {
        expect(countBinsAroundMidpoint([0, -10, -5, 0, 5, 0], 0)).toEqual({
            numBelow: 3,
            numAbove: 2,
            hasMidpointBin: false,
        })
    })

    it("returns undefined if all bins are on the same side", () => {
        expect(countBinsAroundMidpoint([0, 10, 20], 0)).toBeUndefined()
        expect(countBinsAroundMidpoint([0, 0, 1, 2], 0)).toBeUndefined()
        expect(countBinsAroundMidpoint([-20, -10, 0], 0)).toBeUndefined()
        expect(countBinsAroundMidpoint([], 0)).toBeUndefined()
    })
})
