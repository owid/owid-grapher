import { describe, expect, it } from "vitest"

import { resolveFrameLayout, type FrameLayoutInput } from "./frameLayout.js"

const base: FrameLayoutInput = {
    legend: "auto",
    editCountries: "auto",
    view: "global",
    isNarrow: false,
    hasNoCountries: false,
}
const layout = (overrides: Partial<FrameLayoutInput>) =>
    resolveFrameLayout({ ...base, ...overrides })

describe(resolveFrameLayout, () => {
    it("floats the legend over a wide chart, and puts it above a narrow one", () => {
        expect(layout({})).toMatchObject({
            showOverlayLegend: true,
            showInlineLegend: false,
            showToolbar: false,
            showEditCountries: false,
        })
        expect(layout({ isNarrow: true })).toMatchObject({
            showOverlayLegend: false,
            showInlineLegend: true,
            showToolbar: true,
        })
        // The countries view always lists its countries too
        expect(layout({ view: "countries" })).toMatchObject({
            showOverlayLegend: true,
        })
    })

    it("hides every legend when asked, or when there's nothing to draw", () => {
        expect(layout({ legend: "hidden" })).toMatchObject({
            showOverlayLegend: false,
            showInlineLegend: false,
        })
        expect(
            layout({ view: "countries", hasNoCountries: true })
        ).toMatchObject({
            showOverlayLegend: false,
            showInlineLegend: false,
        })
    })

    it("puts Edit countries in the legend, over the plot without one, in the toolbar, or nowhere", () => {
        const countries = { view: "countries" as const }
        expect(layout(countries)).toMatchObject({
            showEditCountries: true,
            showOverlayEditCountries: false,
            showLegendEditCountries: true,
            showToolbar: false,
        })
        // No countries picked, so no legend to hold it
        expect(layout({ ...countries, hasNoCountries: true })).toMatchObject({
            showOverlayEditCountries: true,
            showLegendEditCountries: false,
        })
        // Only ever in the legend when asked for there
        expect(
            layout({
                ...countries,
                editCountries: "legend",
                hasNoCountries: true,
            })
        ).toMatchObject({
            showOverlayEditCountries: false,
            showLegendEditCountries: false,
        })
        expect(layout({ ...countries, isNarrow: true })).toMatchObject({
            showOverlayEditCountries: false,
            showLegendEditCountries: false,
            showToolbar: true,
        })
        expect(layout({ ...countries, editCountries: "hidden" })).toMatchObject(
            {
                showEditCountries: false,
                showToolbar: false,
            }
        )
    })
})
