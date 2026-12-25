import { expect, it, describe } from "vitest"

import { CoreTable, ErrorValueTypes } from "@ourworldindata/core-table"
import { ColorScale } from "./ColorScale"
import { ColorScaleConfig } from "./ColorScaleConfig"
import {
    ColorScaleConfigInterface,
    ColorSchemeName,
} from "@ourworldindata/types"
import { rgb } from "d3-color"

const createColorScaleFromTable = (
    colorValuePairs: { value: number; color?: string }[],
    colorScaleConfig: ColorScaleConfigInterface
): ColorScale => {
    const table = new CoreTable([
        ["colorValues"],
        ...colorValuePairs.map((pair) => [pair.value]),
    ])
    const column = table.get("colorValues")

    return new ColorScale({ colorScaleConfig, colorScaleColumn: column })
}

describe(ColorScale, () => {
    it("can create one", () => {
        const scale = new ColorScale()
        expect(scale.isColorSchemeInverted).toEqual(false)
    })
    describe("numerical color scale", () => {
        const colorScaleConfig: ColorScaleConfigInterface = {
            binningStrategy: "manual",
            customNumericValues: [-10, 1, 2, 3],
            customNumericLabels: [],
            customNumericColorsActive: true,
            customNumericColors: ["#182f4d", "#3b4c61", "#5875a6"],
            customCategoryColors: {},
            customCategoryLabels: {},
            customHiddenCategories: {},
        }
        it("returns correct color", () => {
            const colorValuePairs = [
                { value: 0.9, color: "#182f4d" },
                { value: 1.1, color: "#3b4c61" },
                { value: 2.1, color: "#5875a6" },
                { value: 3.1, color: "#5875a6" },
            ]
            const scale = createColorScaleFromTable(
                colorValuePairs,
                colorScaleConfig
            )
            colorValuePairs.forEach(({ value, color }) =>
                expect(scale.getColor(value)).toEqual(color)
            )
        })

        it("returns correct bin indices", () => {
            const colorValuePairs = [
                { value: -10 },
                { value: 1.1 },
                { value: 2.1 },
                { value: 15 },
            ]
            const scale = createColorScaleFromTable(
                colorValuePairs,
                colorScaleConfig
            )
            const bins = scale.legendBins
            expect(scale.getBinForValue(-100)).toEqual(undefined) // doesn't belong in any bin
            expect(scale.getBinForValue(-10)).toEqual(bins[0])
            expect(scale.getBinForValue(0)).toEqual(bins[0])
            expect(scale.getBinForValue(0.9)).toEqual(bins[0])
            expect(scale.getBinForValue(1)).toEqual(bins[0])
            expect(scale.getBinForValue(1.1)).toEqual(bins[1])
            expect(scale.getBinForValue(2)).toEqual(bins[1])
            expect(scale.getBinForValue(3)).toEqual(bins[2])
            expect(scale.getBinForValue(15)).toEqual(bins[2])
        })
    })

    it("transforms all colors", () => {
        const colorScaleConfig: ColorScaleConfigInterface = {
            binningStrategy: "manual",
            customNumericValues: [0, 1, 2, 3],
            customNumericLabels: [],
            customNumericColorsActive: true,
            customNumericColors: ["#111", "#222", "#333"],
            customCategoryColors: { test: "#eee" },
            customCategoryLabels: {},
            customHiddenCategories: {},
        }
        const table = new CoreTable(
            [
                ["color"],
                [1],
                ["test"],
                [ErrorValueTypes.MissingValuePlaceholder],
            ],
            [{ slug: "color", skipParsing: true }]
        )
        const scale = new ColorScale({
            colorScaleConfig,
            colorScaleColumn: table.get("color"),
            hasNoDataBin: true,
            defaultNoDataColor: "#fff",
        })
        expect(scale.getColor(0.5)).toEqual("#111")
        expect(scale.getColor(undefined)).toEqual("#fff")
        expect(scale.getColor("test")).toEqual("#eee")
        expect(scale.noDataColor).toEqual("#fff")
        expect(scale.customNumericColors).toEqual(["#111", "#222", "#333"])
        expect(scale["customCategoryColors"]).toEqual({
            test: "#eee",
            "No data": "#fff",
        })
        expect(scale["defaultNoDataColor"]).toEqual("#fff")
    })
    describe("diverging color schemes", () => {
        const getBinColors = (
            config: Partial<ColorScaleConfigInterface>
        ): string[] =>
            createColorScaleFromTable([{ value: -20 }, { value: 60 }], {
                ...new ColorScaleConfig(),
                binningStrategy: "manual",
                baseColorScheme: ColorSchemeName.RdBu,
                customNumericValues: [-20, -10, 0, 10, 20, 30, 40, 50, 60],
                ...config,
            }).legendBins.map((bin) => bin.color)

        const isReddish = (color: string): boolean => {
            const { r, b } = rgb(color)
            return r > b
        }

        it("change sides at zero, even if there are more positive bins", () => {
            expect(getBinColors({}).map(isReddish)).toEqual([
                true,
                true,
                false,
                false,
                false,
                false,
                false,
                false,
            ])
        })

        it("change sides at zero if inverted", () => {
            const colors = getBinColors({ colorSchemeInvert: true })
            expect(colors.map(isReddish)).toEqual([
                false,
                false,
                true,
                true,
                true,
                true,
                true,
                true,
            ])
            // The side with more bins still gets the strongest color
            expect(colors[7]).toEqual("#67001f")
        })

        it("change sides at a custom midpoint", () => {
            expect(getBinColors({ midpoint: 50 }).map(isReddish)).toEqual([
                true,
                true,
                true,
                true,
                true,
                true,
                true,
                false,
            ])
        })

        it("change sides in the middle if the midpoint is turned off", () => {
            expect(
                getBinColors({ midpointMode: "none" }).map(isReddish)
            ).toEqual([true, true, true, true, false, false, false, false])
        })
    })
    describe("inapplicableColor", () => {
        it("defaults to light gray", () => {
            const scale = new ColorScale({ hasInapplicableBin: true })
            expect(scale.inapplicableColor).toEqual("#ccc")
        })
        it("uses the custom category color", () => {
            const scale = new ColorScale({
                colorScaleConfig: new ColorScaleConfig({
                    customCategoryColors: { "Not applicable": "#f4c9c9" },
                }),
                hasInapplicableBin: true,
            })
            expect(scale.inapplicableColor).toEqual("#f4c9c9")
        })
    })
})
