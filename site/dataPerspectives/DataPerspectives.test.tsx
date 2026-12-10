// @vitest-environment happy-dom
import { renderToStaticMarkup } from "react-dom/server"
import { cleanup, fireEvent, render } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { DataPerspectives } from "./DataPerspectives.js"
import { DATA_PERSPECTIVES_ARM_CLASS_PREFIX } from "./perspectivesArm.js"
import { type PerspectivePage } from "./perspectivePages.js"

// The `dataLayer` global is typed inside the grapher package, not here
const gtmWindow = window as unknown as {
    dataLayer: Record<string, unknown>[]
}

/** A fresh page per test: a visitor's setup is cached per page object. */
function makePage(count = 3): PerspectivePage {
    return {
        slug: "test-page",
        leadPerspectiveId: "p2",
        article: { slug: "page-article", title: "Page article" },
        perspectives: Array.from({ length: count }, (_, i) => i + 1).map(
            (n) => ({
                id: `p${n}`,
                questionTitle: `Question ${n}?`,
                claimTitle: `Claim ${n}`,
                config: { tab: "map", time: `${1990 + n}` },
            })
        ),
    }
}

function renderPage(page: PerspectivePage, queryStr = "") {
    return render(
        <DataPerspectives page={page} queryStr={queryStr} hasRelatedCharts>
            {(chartQueryStr) => (
                <div data-testid="chart" data-query={chartQueryStr ?? ""} />
            )}
        </DataPerspectives>
    )
}

const events = (): string[] =>
    gtmWindow.dataLayer.map((e) => `${e.eventAction} ${e.eventTarget}`)

function setArm(arm: string | undefined): void {
    document.body.className = arm
        ? `DataPage ${DATA_PERSPECTIVES_ARM_CLASS_PREFIX}${arm}`
        : "DataPage"
}

let isWide = true

beforeEach(() => {
    isWide = true
    gtmWindow.dataLayer = []
    window.localStorage.clear()
    window.history.replaceState(null, "", "/grapher/test-page")
    vi.stubGlobal("matchMedia", () => ({ matches: isWide }))
    // Everything observed counts as on screen right away
    vi.stubGlobal(
        "IntersectionObserver",
        class {
            constructor(
                private readonly callback: (
                    entries: { isIntersecting: boolean }[]
                ) => void
            ) {}
            observe(): void {
                this.callback([{ isIntersecting: true }])
            }
            disconnect(): void {
                return undefined
            }
        }
    )
})

afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    setArm(undefined)
})

describe(DataPerspectives, () => {
    it("bakes the same markup for every arm: heading, empty list, chart", () => {
        const html = renderToStaticMarkup(
            <DataPerspectives
                page={makePage()}
                queryStr={undefined}
                hasRelatedCharts
            >
                {() => <div data-testid="chart" />}
            </DataPerspectives>
        )
        expect(html).toContain("Try these views")
        expect(html).toContain('data-testid="chart"')
        expect(html).not.toContain("perspectives-panel__button")
    })

    it("does nothing outside the experiment", () => {
        setArm(undefined)
        const { queryAllByRole, getByTestId } = renderPage(makePage())
        expect(queryAllByRole("button", { pressed: false })).toHaveLength(0)
        expect(getByTestId("chart").dataset.query).toBe("")
        expect(events()).toEqual([])
    })

    it("only logs eligibility in the control arm", () => {
        setArm("control")
        const { container } = renderPage(makePage())
        expect(
            container.querySelectorAll(".perspectives-panel__button")
        ).toHaveLength(0)
        expect(events()).toEqual(["data_perspectives_eligible control"])
    })

    it("shows the perspectives in the panel arm, none of them chosen", () => {
        setArm("panel")
        const { container, getByTestId } = renderPage(makePage())
        const buttons = [
            ...container.querySelectorAll(".perspectives-panel__button"),
        ]
        expect(buttons).toHaveLength(3)
        for (const button of buttons) {
            expect(button.getAttribute("aria-pressed")).toBe("false")
            expect(button.textContent).toMatch(/^(Question \d\?|Claim \d)$/)
        }
        // The chart opens as usual
        expect(getByTestId("chart").dataset.query).toBe("")
        expect(events()[0]).toBe("data_perspectives_eligible panel")
        expect(events()[1]).toMatch(
            /^data_perspectives_shown (p\d:[qc]\|){2}p\d:[qc]$/
        )
        expect(events()).toHaveLength(2)
    })

    it("opens the chart on the lead and lists it first in the lead arms", () => {
        setArm("panel-lead-default")
        const { container, getByTestId } = renderPage(makePage())
        const query = new URLSearchParams(getByTestId("chart").dataset.query)
        expect(Object.fromEntries(query)).toEqual({ tab: "map", time: "1992" })
        expect(
            container.querySelector(".perspectives-panel__button")?.textContent
        ).toMatch(/^(Question 2\?|Claim 2)$/)
    })

    it("opens on the lead without a panel in the lead-default arm", () => {
        setArm("lead-default")
        const { container, getByTestId } = renderPage(makePage())
        expect(getByTestId("chart").dataset.query).toContain("time=1992")
        expect(
            container.querySelectorAll(".perspectives-panel__button")
        ).toHaveLength(0)
        expect(events()).toEqual(["data_perspectives_eligible lead-default"])
    })

    it("keeps the view of a link that already sets up the chart", () => {
        setArm("lead-default")
        window.history.replaceState(null, "", "?country=~FRA")
        const { getByTestId } = renderPage(makePage(), "?country=~FRA")
        expect(getByTestId("chart").dataset.query).toBe("?country=~FRA")
    })

    it("shows five entries, and the rest when asked for more", () => {
        setArm("panel")
        const { container, getByText, queryByText } = renderPage(makePage(7))
        const count = (): number =>
            container.querySelectorAll(".perspectives-panel__button").length
        expect(count()).toBe(5)
        expect(events()[1]).toMatch(
            /^data_perspectives_shown (p\d:[qc]\|){4}p\d:[qc]$/
        )
        fireEvent.click(getByText("Show more views"))
        expect(count()).toBe(7)
        expect(queryByText("Show more views")).toBeNull()
        expect(events()[2]).toMatch(
            /^data_perspectives_more p\d:[qc]\|p\d:[qc]$/
        )
    })

    it("collapses to a rail and comes back", () => {
        setArm("panel")
        const { container, getByLabelText } = renderPage(makePage())
        const isCollapsed = (): boolean =>
            !!container.querySelector(".data-perspectives__layout--collapsed")
        fireEvent.click(getByLabelText("Hide the panel of views"))
        expect(isCollapsed()).toBe(true)
        fireEvent.click(getByLabelText("Show the panel of views"))
        expect(isCollapsed()).toBe(false)
        expect(events().slice(-2)).toEqual([
            "data_perspectives_collapse panel",
            "data_perspectives_expand panel",
        ])
    })

    it("links to the page's related charts, if it has any", () => {
        setArm("panel")
        const { getByText } = renderPage(makePage())
        expect(getByText("Related charts").getAttribute("href")).toBe(
            "#related-charts"
        )
    })

    it("behaves as control on a narrow screen, and says so by not logging", () => {
        isWide = false
        setArm("panel-lead-default")
        const { getByTestId } = renderPage(makePage())
        expect(getByTestId("chart").dataset.query).toBe("")
        expect(events().filter((e) => e.includes("eligible"))).toEqual([])
    })
})
