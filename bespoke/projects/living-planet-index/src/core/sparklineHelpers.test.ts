import { describe, expect, it } from "vitest"

import { getSparklinePoints } from "./sparklineHelpers.js"

describe(getSparklinePoints, () => {
    const axis = { startYear: 1970, endYear: 2010 }

    it("puts a year at the same x in every row of a species", () => {
        const startingIn1970 = getSparklinePoints({
            values: [10, null, 30],
            firstYear: 1970,
            axis,
        })
        const startingIn1971 = getSparklinePoints({
            values: [10, 20],
            firstYear: 1971,
            axis,
        })
        expect(startingIn1970.map((point) => point.xPx)).toEqual([2.5, 12.25])
        expect(startingIn1971.map((point) => point.xPx)).toEqual([7.375, 12.25])
    })

    it("draws zero at the bottom and the largest value at the top", () => {
        const points = getSparklinePoints({
            values: [0, 15, 30],
            firstYear: 1970,
            axis,
        })
        expect(points.map((point) => point.yPx)).toEqual([28.5, 16, 3.5])
    })

    it("draws a series that barely changes as a nearly flat line", () => {
        const points = getSparklinePoints({
            values: [262, 267, 264],
            firstYear: 1970,
            axis,
        })
        const yPxs = points.map((point) => point.yPx)
        expect(Math.max(...yPxs) - Math.min(...yPxs)).toBeLessThan(1)
    })

    it("draws a series with one value throughout on the top line", () => {
        const points = getSparklinePoints({
            values: [5, 5],
            firstYear: 1970,
            axis,
        })
        expect(points.map((point) => point.yPx)).toEqual([3.5, 3.5])
    })

    it("draws a series of zeros on the bottom line", () => {
        const points = getSparklinePoints({
            values: [0, null, 0],
            firstYear: 1970,
            axis,
        })
        expect(points.map((point) => point.yPx)).toEqual([28.5, 28.5])
    })

    it("draws a lone observation as a dot on the top line", () => {
        expect(
            getSparklinePoints({
                values: [null, 4, null],
                firstYear: 1970,
                axis,
            })
        ).toEqual([{ xPx: 7.375, yPx: 3.5 }])
    })
})
