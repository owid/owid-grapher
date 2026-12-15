/**
 * @vitest-environment happy-dom
 */

import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { OwidGdocType, SlotOrder } from "@ourworldindata/types"
import { DocumentContext } from "../DocumentContext.js"
import { AttachmentsContext } from "../AttachmentsContext.js"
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

function renderPillRow(
    gdocType: OwidGdocType,
    isPreviewing = false,
    pillOrder?: SlotOrder
): void {
    render(
        <AttachmentsContext.Provider
            value={{
                linkedCharts: {},
                linkedIndicators: {},
                linkedDocuments: {},
                imageMetadata: {},
                tags: [],
                homepageMetadata: { pillOrder },
            }}
        >
            <DocumentContext.Provider value={{ gdocType, isPreviewing }}>
                <PillRow
                    type="pill-row"
                    title="Popular pages"
                    pills={PILLS}
                    parseErrors={[]}
                />
            </DocumentContext.Provider>
        </AttachmentsContext.Provider>
    )
}

const pillTexts = (): string[] =>
    screen.getAllByRole("link").map((link) => link.textContent ?? "")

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

const ROTATED: SlotOrder = {
    day: "2027-01-04",
    version: "rotation-v1",
    items: ["/life-expectancy", "/not-in-the-row", "/population-growth"],
}

it("shows the homepage pills in today's order and logs its version", () => {
    renderPillRow(OwidGdocType.Homepage, false, ROTATED)

    // A path that isn't in the authored row is skipped
    expect(pillTexts()).toEqual(["Life Expectancy", "Population Growth"])

    fireEvent.click(screen.getByText("Population Growth"))

    expect(logSiteClick).toHaveBeenCalledExactlyOnceWith(
        "homepage-pills",
        "2:/population-growth",
        "rotation-v1@2027-01-04"
    )
})

it("puts pills that today's order doesn't name after the ordered ones", () => {
    renderPillRow(OwidGdocType.Homepage, false, {
        day: "2027-01-04",
        version: "rotation-v1",
        items: ["/life-expectancy"],
    })

    expect(pillTexts()).toEqual(["Life Expectancy", "Population Growth"])
})

it("doesn't let pills that render nothing count as a match", () => {
    renderPillRow(OwidGdocType.Homepage, false, {
        day: "2027-01-04",
        version: "rotation-v1",
        items: ["/no-text"],
    })

    expect(pillTexts()).toEqual(["Population Growth", "Life Expectancy"])
})

it("keeps the authored order when no pill matches today's order", () => {
    renderPillRow(OwidGdocType.Homepage, false, {
        day: "2027-01-04",
        version: "rotation-v1",
        items: ["/somewhere-else"],
    })

    expect(pillTexts()).toEqual(["Population Growth", "Life Expectancy"])

    fireEvent.click(screen.getByText("Population Growth"))

    expect(logSiteClick).toHaveBeenCalledExactlyOnceWith(
        "homepage-pills",
        "1:/population-growth",
        "editorial"
    )
})

it("keeps the authored order in the homepage preview", () => {
    renderPillRow(OwidGdocType.Homepage, true, ROTATED)

    expect(pillTexts()).toEqual(["Population Growth", "Life Expectancy"])
})

it("keeps the authored order on editorial days", () => {
    renderPillRow(OwidGdocType.Homepage, false, {
        day: "2027-01-04",
        version: "editorial",
        items: ["/life-expectancy"],
    })

    expect(pillTexts()).toEqual(["Population Growth", "Life Expectancy"])
})
