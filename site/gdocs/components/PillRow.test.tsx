/**
 * @vitest-environment happy-dom
 */

import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { OwidGdocType } from "@ourworldindata/types"
import { DocumentContext } from "../DocumentContext.js"
import { PillRow } from "./PillRow.js"

const logSiteClick = vi.hoisted(() => vi.fn())

vi.mock(import("../../SiteAnalytics.js"), () => ({
    SiteAnalytics: class {
        logSiteClick = logSiteClick
    } as never,
}))

afterEach(() => {
    logSiteClick.mockClear()
})

const PILLS = [
    {
        text: "Population Growth",
        url: "https://ourworldindata.org/population-growth",
    },
    // Renders nothing, so it takes no visible slot.
    { url: "https://ourworldindata.org/no-text" },
    {
        text: "Life Expectancy",
        url: "https://ourworldindata.org/life-expectancy",
    },
]

function renderPillRow(gdocType: OwidGdocType, isPreviewing = false): void {
    render(
        <DocumentContext.Provider value={{ gdocType, isPreviewing }}>
            <PillRow
                type="pill-row"
                title="Popular pages"
                pills={PILLS}
                parseErrors={[]}
            />
        </DocumentContext.Provider>
    )
}

it("logs a homepage pill click with its visible slot and path", () => {
    renderPillRow(OwidGdocType.Homepage)

    fireEvent.click(screen.getByText("Life Expectancy"))

    expect(logSiteClick).toHaveBeenCalledExactlyOnceWith(
        "homepage-pills",
        "2:/life-expectancy",
        "editorial"
    )
})

it("ignores clicks between pills", () => {
    renderPillRow(OwidGdocType.Homepage)

    fireEvent.click(screen.getByRole("list"))

    expect(logSiteClick).not.toHaveBeenCalled()
})

it.each([
    ["on other page types", OwidGdocType.Article, false],
    ["in the homepage preview", OwidGdocType.Homepage, true],
])("doesn't log %s", (_, gdocType, isPreviewing) => {
    renderPillRow(gdocType, isPreviewing)

    fireEvent.click(screen.getByText("Population Growth"))

    expect(logSiteClick).not.toHaveBeenCalled()
})
