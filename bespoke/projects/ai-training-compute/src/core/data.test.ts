import { describe, expect, it } from "vitest"

import { parseFeed } from "./data.js"
import { parseAspectRatio, parseFlopBound } from "./config.js"
import {
    getInitialYearRange,
    getTimeDomain,
    getYearExtent,
} from "./timeDomain.js"
import { formatYTickLabel, getYAxis } from "./yAxis.js"
import { getColor } from "./colorSchemes.js"
import { AiModel } from "./constants.js"

describe(parseFeed, () => {
    const feed = {
        title: "Computation used to train notable AI models",
        origins: [{ producer: "Epoch AI", title: "Data on AI Models" }],
        models: {
            model: ["Model A", "Model B", "Model C"],
            date: ["1949-01-01", "2024-07-02", "2025-01-01"],
            trainingComputeFlop: [1e20, 2e24, 0],
            reporting: [
                "Estimated by Epoch AI",
                "Reported by the developer",
                "Estimated by Epoch AI",
            ],
            developer: ["Other", "Google", "Meta"],
            confidence: [null, "Likely", "Speculative"],
        },
    }

    it("reads one model per entry of the feed's arrays", () => {
        const { models } = parseFeed(feed)
        expect(
            models.map((m) => [
                m.model,
                m.trainingComputeFlop,
                m.reporting,
                m.developer,
                m.confidence,
            ])
        ).toEqual([
            ["Model A", 1e20, "Estimated by Epoch AI", "Other", undefined],
            ["Model B", 2e24, "Reported by the developer", "Google", "Likely"],
        ])
        expect(models[0].date.toISOString()).toBe("1949-01-01T00:00:00.000Z")
        // 2024 is a leap year: July 2 is day 183 of 366
        expect(models[1].year).toBeCloseTo(2024.5)
    })

    it("skips values that aren't a positive number of FLOP", () => {
        expect(parseFeed(feed).models.map((m) => m.model)).not.toContain(
            "Model C"
        )
    })

    it("skips Epoch's record rows, which repeat a record-holding model", () => {
        const { models } = parseFeed({
            ...feed,
            models: {
                model: ["Model A", "Maximum compute"],
                date: ["2024-07-02", "2024-07-02"],
                trainingComputeFlop: [2e24, 2e24],
                reporting: [null, null],
                developer: [null, null],
                confidence: [null, null],
            },
        })
        expect(models.map((m) => m.model)).toEqual(["Model A"])
    })

    it("reads the provenance next to the models", () => {
        expect(parseFeed(feed).metadata).toMatchObject({
            title: "Computation used to train notable AI models",
            origins: [{ producer: "Epoch AI" }],
        })
    })
})

describe(parseFlopBound, () => {
    it.each([
        ["1e24", 1e24],
        // "10e24" is 10 × 10²⁴, as in code
        ["10e24", 1e25],
        ["10^24", 1e24],
        ["10²⁴", 1e24],
        ["3 × 10^24", 3e24],
        ["3x10²⁶", 3e26],
        ["1,000,000", 1e6],
    ])("%s → %d", (input, expected) => {
        expect(parseFlopBound(input)).toBe(expected)
    })

    it("rejects anything that isn't a positive number", () => {
        expect(() => parseFlopBound("a lot")).toThrow()
        expect(() => parseFlopBound("0")).toThrow()
        expect(() => parseFlopBound("-1e24")).toThrow()
    })
})

const model = (year: number, flop = 1e24): AiModel => ({
    model: `Model ${year}`,
    date: new Date(Date.UTC(Math.floor(year), 0, 1)),
    year,
    trainingComputeFlop: flop,
    developer: "Google",
    reporting: "Estimated by Epoch AI",
})

describe(getInitialYearRange, () => {
    const models = [model(1950.5), model(2026.7)]
    const extent = getYearExtent(models)

    it("spans the data's years unless the config narrows it", () => {
        expect(extent).toEqual([1950, 2026])
        expect(getInitialYearRange(extent, {})).toEqual([1950, 2026])
        expect(
            getInitialYearRange(extent, { startYear: 2010, endYear: 2020 })
        ).toEqual([2010, 2020])
    })

    it("keeps configured years within the data", () => {
        expect(
            getInitialYearRange(extent, { startYear: 1900, endYear: 2100 })
        ).toEqual([1950, 2026])
    })

    it("returns finite years when there are no models", () => {
        const [start, end] = getYearExtent([])
        expect(Number.isFinite(start)).toBe(true)
        expect(Number.isFinite(end)).toBe(true)
        expect(start).toBeLessThanOrEqual(end)
    })
})

describe(getTimeDomain, () => {
    it("includes the last year in full", () => {
        expect(getTimeDomain([2010, 2020])).toEqual([2010, 2021])
    })
})

describe(getYAxis, () => {
    it("fits a log axis to the data and labels every thousandfold step", () => {
        const axis = getYAxis({
            values: [40, 9.4e26],
            yScaleType: "log",
            yBounds: {},
            isNarrow: false,
        })
        expect(axis.domain[0]).toBe(1)
        expect(axis.ticksFor(500).map((t) => Math.log10(t.value))).toEqual([
            0, 3, 6, 9, 12, 15, 18, 21, 24, 27,
        ])
        expect(formatYTickLabel(axis.labelFor(1e6))).toBe("1 million (10⁶)")
    })

    it("takes configured bounds over the data's", () => {
        const axis = getYAxis({
            values: [40, 9.4e26],
            yScaleType: "log",
            yBounds: { min: 1e18, max: 1e27 },
            isNarrow: false,
        })
        expect(axis.domain).toEqual([1e18, 1e27])
        expect(axis.gridValues).toEqual([1e18, 1e21, 1e24, 1e27])
    })

    it("starts a linear axis at zero with round ticks", () => {
        const axis = getYAxis({
            values: [1e20, 9.4e26],
            yScaleType: "linear",
            yBounds: {},
            isNarrow: false,
        })
        expect(axis.domain[0]).toBe(0)
        expect(axis.domain[1]).toBeGreaterThanOrEqual(9.4e26)
        expect(formatYTickLabel(axis.ticksFor(500)[0])).toBe("0")
    })

    it("leaves headroom over the largest value on a linear axis", () => {
        for (const max of [4.8e26, 9.6e25, 3.1e24]) {
            const [, yMax] = getYAxis({
                values: [1e20, max],
                yScaleType: "linear",
                yBounds: {},
                isNarrow: false,
            }).domain
            expect(yMax).toBeGreaterThanOrEqual(max * 1.05)
            expect(yMax).toBeLessThan(max * 1.5)
        }
    })

    it("uses fewer linear ticks on short plots, within the domain", () => {
        const axis = getYAxis({
            values: [5.5e26],
            yScaleType: "linear",
            yBounds: {},
            isNarrow: false,
        })
        expect(axis.ticksFor(400).at(-1)!.value).toBeLessThanOrEqual(
            axis.domain[1]
        )
        expect(axis.ticksFor(120).length).toBeLessThan(
            axis.ticksFor(600).length
        )
    })

    it("keeps the domain ordered when yBounds exceed the data or invert", () => {
        const logHighMin = getYAxis({
            values: [40, 1e12],
            yScaleType: "log",
            yBounds: { min: 1e24 },
            isNarrow: false,
        })
        expect(logHighMin.domain).toEqual([1e24, 1e27])

        const logLowMax = getYAxis({
            values: [1e24, 1e26],
            yScaleType: "log",
            yBounds: { max: 1e18 },
            isNarrow: false,
        })
        expect(logLowMax.domain).toEqual([1e15, 1e18])

        const linearEmpty = getYAxis({
            values: [],
            yScaleType: "linear",
            yBounds: {},
            isNarrow: false,
        })
        expect(linearEmpty.domain).toEqual([0, 1])

        const linearInverted = getYAxis({
            values: [1e24],
            yScaleType: "linear",
            yBounds: { min: 1e25, max: 1e24 },
            isNarrow: false,
        })
        expect(linearInverted.domain[1]).toBeGreaterThan(
            linearInverted.domain[0]
        )
    })

    it("keeps linear word and scientific labels at matching precision", () => {
        const axis = getYAxis({
            values: [1e26, 1.5e26],
            yScaleType: "linear",
            yBounds: { min: 1e26, max: 1.5e26 },
            isNarrow: false,
        })
        expect(formatYTickLabel(axis.labelFor(1.25e26))).toBe(
            "125 septillion (1.25\u2009×\u200910²⁶)"
        )
    })
})

describe(getColor, () => {
    it("uses the multidim's colors for each group", () => {
        expect(getColor("developer", model(2020))).toBe("#4285F4")
        expect(getColor("reporting", model(2020))).toBe("#996D36")
    })
})

describe("narrow y axis labels", () => {
    it("use powers of ten alone", () => {
        const log = getYAxis({
            values: [40, 9.4e26],
            yScaleType: "log",
            yBounds: {},
            isNarrow: true,
        })
        expect(formatYTickLabel(log.labelFor(1e6))).toBe("10⁶")
        const linear = getYAxis({
            values: [9.4e26],
            yScaleType: "linear",
            yBounds: {},
            isNarrow: true,
        })
        expect(formatYTickLabel(linear.labelFor(2e26))).toBe(
            "2\u2009×\u200910²⁶"
        )
    })

    it("write a mantissa of 1 where other ticks have one, so they line up", () => {
        const linear = getYAxis({
            values: [9.4e26],
            yScaleType: "linear",
            yBounds: {},
            isNarrow: true,
        })
        const labels = linear.ticksFor(500).map(formatYTickLabel)
        expect(labels).toContain("1\u2009×\u200910²⁶")
        expect(
            labels.filter((label) => label !== "0" && !label.includes("×"))
        ).toEqual([])
    })
})

describe(parseAspectRatio, () => {
    it.each([
        ["16:9", 16 / 9],
        ["4/3", 4 / 3],
        ["1.6", 1.6],
    ])("%s → %d", (input, expected) => {
        expect(parseAspectRatio(input)).toBeCloseTo(expected)
    })

    it("rejects anything else", () => {
        expect(() => parseAspectRatio("wide")).toThrow()
        expect(() => parseAspectRatio("16:0")).toThrow()
    })
})
