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

    it("draws the largest value at the top and the smallest at the bottom", () => {
        const points = getSparklinePoints({
            values: [10, 20, 30],
            firstYear: 1970,
            axis,
        })
        expect(points.map((point) => point.yPx)).toEqual([28.5, 16, 3.5])
    })

    it("draws a series with one value throughout on the middle line", () => {
        const points = getSparklinePoints({
            values: [5, 5],
            firstYear: 1970,
            axis,
        })
        expect(points.map((point) => point.yPx)).toEqual([16, 16])
    })

    it("draws a lone observation as a dot on the middle line", () => {
        expect(
            getSparklinePoints({
                values: [null, 4, null],
                firstYear: 1970,
                axis,
            })
        ).toEqual([{ xPx: 7.375, yPx: 16 }])
    })
})
