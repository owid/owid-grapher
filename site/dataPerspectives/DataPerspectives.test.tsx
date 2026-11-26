// @vitest-environment happy-dom
import { renderToStaticMarkup } from "react-dom/server"
import { cleanup, render } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { DataPerspectives } from "./DataPerspectives.js"
import { DATA_PERSPECTIVES_ARM_CLASS_PREFIX } from "./perspectivesArm.js"
import { type PerspectivePage } from "./perspectivePages.js"

// The `dataLayer` global is typed inside the grapher package, not here
const gtmWindow = window as unknown as {
    dataLayer: Record<string, unknown>[]
}

/** A fresh page per test: a visitor's setup is cached per page object. */
function makePage(): PerspectivePage {
    return {
        slug: "test-page",
        leadPerspectiveId: "p2",
        article: { slug: "page-article", title: "Page article" },
        perspectives: [1, 2, 3].map((n) => ({
            id: `p${n}`,
            questionTitle: `Question ${n}?`,
            claimTitle: `Claim ${n}`,
            config: { tab: "map", time: `${1990 + n}` },
        })),
    }
}

function renderPage(page: PerspectivePage, queryStr = "") {
    return render(
        <DataPerspectives page={page} queryStr={queryStr}>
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
            <DataPerspectives page={makePage()} queryStr={undefined}>
                {() => <div data-testid="chart" />}
            </DataPerspectives>
        )
        expect(html).toContain("Interesting views of this chart")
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

    it("behaves as control on a narrow screen, and says so by not logging", () => {
        isWide = false
        setArm("panel-lead-default")
        const { getByTestId } = renderPage(makePage())
        expect(getByTestId("chart").dataset.query).toBe("")
        expect(events().filter((e) => e.includes("eligible"))).toEqual([])
    })
})
