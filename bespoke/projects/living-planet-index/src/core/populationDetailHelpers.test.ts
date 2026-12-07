import { describe, expect, it } from "vitest"

import {
    formatUnits,
    getDetailHeightPx,
    layOutDetailChart,
    layOutDetailText,
} from "./populationDetailHelpers.js"
import type { Population, PopulationId } from "./livingPlanetDataHelpers.js"

describe(formatUnits, () => {
    it.each([
        {
            units: "Individuals",
            unitNote: "",
            expected: "Individuals",
        },
        {
            units: "Individuals per km",
            unitNote: "Encounter rate",
            expected: "Individuals per km (encounter rate)",
        },
        { units: "g per hour", unitNote: "", expected: "g per hour" },
        {
            units: "",
            unitNote: 'Unclear what "modified catch" measures',
            expected: "Units not recorded",
        },
    ])("reads $expected", ({ units, unitNote, expected }) => {
        expect(formatUnits({ units, unitNote })).toBe(expected)
    })
})

describe(layOutDetailChart, () => {
    it("starts the y-axis at zero, unlabelled, with ticks up to a round maximum", () => {
        const layout = layOutDetailChart({
            observations: [
                { year: 1983, value: 1 },
                { year: 1986, value: 1.9 },
                { year: 1990, value: 0 },
            ],
            widthPx: 456,
        })
        expect(layout.yTicks.map((tick) => tick.label)).toEqual([
            "0.5",
            "1",
            "1.5",
            "2",
        ])
        expect(layout.points[2].yPx).toBe(layout.plotBottomPx)
        expect(layout.yTicks[3].yPx).toBe(layout.plotTopPx)
    })

    it.each([
        { maxValue: 108, expected: ["50", "100", "150"] },
        { maxValue: 9, expected: ["2.5", "5", "7.5", "10"] },
    ])(
        "labels at most four y ticks up to $maxValue",
        ({ maxValue, expected }) => {
            const layout = layOutDetailChart({
                observations: [
                    { year: 2000, value: 0 },
                    { year: 2001, value: maxValue },
                ],
                widthPx: 456,
            })
            expect(layout.yTicks.map((tick) => tick.label)).toEqual(expected)
        }
    )

    it.each([
        { maxValue: 0.09, expected: ["0.025", "0.05", "0.075", "0.1"] },
        { maxValue: 1100, expected: ["500", "1,000", "1,500"] },
        { maxValue: 2_400_000, expected: ["1M", "2M", "3M"] },
        { maxValue: 2.4e15, expected: ["1quad", "2quad", "3quad"] },
    ])(
        "gives y labels as many decimals as the step needs, abbreviating from a million",
        ({ maxValue, expected }) => {
            const layout = layOutDetailChart({
                observations: [{ year: 2000, value: maxValue }],
                widthPx: 456,
            })
            expect(layout.yTicks.map((tick) => tick.label)).toEqual(expected)
        }
    )

    it("gives the hover value one decimal more than the axis, and marks tinier values", () => {
        const layout = layOutDetailChart({
            observations: [
                { year: 2000, value: 2.17 },
                { year: 2001, value: 0.043 },
            ],
            widthPx: 456,
        })
        expect(layout.yTicks.map((tick) => tick.label)).toEqual(["1", "2", "3"])
        expect(layout.points.map((point) => point.label)).toEqual([
            "2.2",
            "<0.1",
        ])
    })

    it("shows values under 0.01 in a named scale, on the axis and in hover", () => {
        const layout = layOutDetailChart({
            observations: [
                { year: 2000, value: 0.0000015 },
                { year: 2001, value: 0.000002 },
            ],
            widthPx: 456,
        })
        expect(layout.yTicks.map((tick) => tick.label)).toEqual([
            "0.5",
            "1",
            "1.5",
            "2",
        ])
        expect(layout.points.map((point) => point.label)).toEqual(["1.5", "2"])
    })

    it("keeps values from 0.01 up unscaled", () => {
        const layout = layOutDetailChart({
            observations: [{ year: 2000, value: 0.04 }],
            widthPx: 456,
        })
        expect(layout.yTicks.map((tick) => tick.label)).toEqual([
            "0.01",
            "0.02",
            "0.03",
            "0.04",
        ])
    })

    it("steps years by the width and aligns labels on the plot's edges inward", () => {
        const layout = layOutDetailChart({
            observations: [
                { year: 1970, value: 1 },
                { year: 2020, value: 2 },
            ],
            widthPx: 456,
        })
        expect(layout.xTicks.map(({ year, anchor }) => [year, anchor])).toEqual(
            [
                [1970, "start"],
                [1980, "middle"],
                [1990, "middle"],
                [2000, "middle"],
                [2010, "middle"],
                [2020, "end"],
            ]
        )
    })

    it("aligns a label inward when centring it would cross the plot's edge", () => {
        const layout = layOutDetailChart({
            observations: [
                { year: 1949, value: 1 },
                { year: 2021, value: 2 },
            ],
            widthPx: 456,
        })
        expect(layout.xTicks[0]).toMatchObject({ year: 1950, anchor: "start" })
        expect(layout.xTicks.at(-1)).toMatchObject({
            year: 2020,
            anchor: "end",
        })
    })

    it("centres year labels that are not on an edge", () => {
        const layout = layOutDetailChart({
            observations: [
                { year: 1981, value: 1 },
                { year: 2019, value: 2 },
            ],
            widthPx: 456,
        })
        expect(layout.xTicks.map(({ year, anchor }) => [year, anchor])).toEqual(
            [
                [1985, "middle"],
                [1990, "middle"],
                [1995, "middle"],
                [2000, "middle"],
                [2005, "middle"],
                [2010, "middle"],
                [2015, "middle"],
            ]
        )
    })

    it("draws a series of zeros on the x-axis", () => {
        const layout = layOutDetailChart({
            observations: [
                { year: 2000, value: 0 },
                { year: 2001, value: 0 },
            ],
            widthPx: 456,
        })
        expect(layout.points.map((point) => point.yPx)).toEqual([
            layout.plotBottomPx,
            layout.plotBottomPx,
        ])
    })

    it("centres a single observation and labels only its year", () => {
        const layout = layOutDetailChart({
            observations: [{ year: 2001, value: 5 }],
            widthPx: 456,
        })
        expect(layout.points[0].xPx).toBeCloseTo(
            (layout.plotLeftPx + layout.plotRightPx) / 2
        )
        expect(layout.xTicks).toEqual([
            { year: 2001, xPx: layout.points[0].xPx, anchor: "middle" },
        ])
    })
})

describe(layOutDetailText, () => {
    it("names the values' scale in the units once the values load", () => {
        const population = makePopulation({
            units: "Weight per unit tow effort",
        })
        expect(
            layOutDetailText({
                population,
                values: undefined,
                citation: undefined,
                widthPx: 454,
            }).unitsLines
        ).toEqual(["Weight per unit tow effort"])
        expect(
            layOutDetailText({
                population,
                values: [0.0000015, null, 0.000002],
                citation: undefined,
                widthPx: 454,
            }).unitsLines
        ).toEqual(["Weight per unit tow effort, in millionths"])
    })

    it("has no source lines until the citations load", () => {
        expect(
            layOutDetailText({
                population: makePopulation({ units: "Individuals" }),
                values: undefined,
                citation: undefined,
                widthPx: 454,
            }).source
        ).toEqual({ status: "loading" })
    })

    it("starts the source with its label and wraps it to the width", () => {
        const { source } = layOutDetailText({
            population: makePopulation({ units: "Individuals" }),
            values: undefined,
            citation:
                "Smith (2001). A long survey of the birds of a small island. ".repeat(
                    4
                ),
            widthPx: 200,
        })
        if (source.status !== "loaded") throw new Error("expected loaded")
        expect(source.lines[0].startsWith("Source: Smith (2001).")).toBe(true)
        expect(source.lines.length).toBeGreaterThan(1)
    })
})

describe(getDetailHeightPx, () => {
    it("adds 13px per source line and keeps one line's space while the source loads", () => {
        const loading = getDetailHeightPx({
            unitsLines: ["Individuals"],
            source: { status: "loading" },
        })
        const oneLine = getDetailHeightPx({
            unitsLines: ["Individuals"],
            source: { status: "loaded", lines: ["a"] },
        })
        const threeLines = getDetailHeightPx({
            unitsLines: ["Individuals"],
            source: { status: "loaded", lines: ["a", "b", "c"] },
        })
        expect(oneLine).toBe(166)
        expect(loading).toBe(oneLine)
        expect(threeLines - oneLine).toBe(26)
    })
})

function makePopulation({ units }: { units: string }): Population {
    return {
        id: 0 as PopulationId,
        speciesIndex: 0,
        group: "Birds",
        country: "",
        region: "",
        place: "",
        detail: "",
        lat: 0,
        lon: 0,
        annual: null,
        n: 2,
        firstYear: 2000,
        lastYear: 2002,
        units,
        unitNote: "",
    }
}
