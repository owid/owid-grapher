import { describe, expect, it } from "vitest"
import { ColorSchemeName, GRAPHER_CHART_TYPES } from "@ourworldindata/types"
import { ColorSchemeDropdown } from "./ColorSchemeDropdown"

const getOfferedSchemes = (currentScheme?: ColorSchemeName): string[] =>
    new ColorSchemeDropdown({
        value: currentScheme,
        chartType: GRAPHER_CHART_TYPES.LineChart,
        invertedColorScheme: false,
        additionalOptions: [],
        onChange: () => undefined,
    }).allOptions.map((option) => option.value)

describe(ColorSchemeDropdown, () => {
    it("only offers discouraged schemes to charts that already use them", () => {
        const forNewChart = getOfferedSchemes()
        expect(forNewChart).toContain(ColorSchemeName.Blues)
        expect(forNewChart).not.toContain(ColorSchemeName.Set1)
        expect(forNewChart).not.toContain(ColorSchemeName.RdGy)

        const forChartWithSet1 = getOfferedSchemes(ColorSchemeName.Set1)
        expect(forChartWithSet1).toContain(ColorSchemeName.Set1)
        expect(forChartWithSet1).not.toContain(ColorSchemeName.RdGy)
    })
})
