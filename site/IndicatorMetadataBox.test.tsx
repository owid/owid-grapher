// @vitest-environment happy-dom
import { renderToStaticMarkup } from "react-dom/server"
import { fireEvent, render } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type {
    DataPageDataV2,
    FaqEntryData,
    MultiIndicatorMetadata,
    StitchedIndicator,
} from "@ourworldindata/types"
import IndicatorMetadataBox from "./IndicatorMetadataBox.js"
import { SiteAnalytics } from "./SiteAnalytics.js"
import { ArticleBlocks } from "./gdocs/components/ArticleBlocks.js"

const datapageData: DataPageDataV2 = {
    status: "draft",
    title: { title: "Example indicator" },
    descriptionShort: "An example indicator.",
    attributions: ["Example producer"],
    origins: [],
    source: undefined,
    chartConfig: {},
    lastUpdated: "2025-01-01",
    dateRange: "2000-2025",
    relatedCharts: [],
    relatedResearch: [],
}
const faqEntries: FaqEntryData = {
    faqs: [
        {
            type: "heading",
            level: 3,
            text: [
                { spanType: "span-simple-text", text: "How is this measured?" },
            ],
            parseErrors: [],
        },
        {
            type: "text",
            value: [{ spanType: "span-simple-text", text: "Using surveys." }],
            parseErrors: [],
        },
        {
            type: "heading",
            level: 3,
            supertitle: [{ spanType: "span-simple-text", text: "Measurement" }],
            text: [
                { spanType: "span-simple-text", text: "What is GDP (PPP)?" },
            ],
            parseErrors: [],
        },
    ],
}
const box = (
    <IndicatorMetadataBox
        datapageData={datapageData}
        faqEntries={faqEntries}
        canonicalUrl="https://ourworldindata.org/grapher/example"
        archiveContext={undefined}
        id="about-this-data"
    />
)

beforeEach(() => {
    window.history.replaceState(null, "", "/grapher/example")
    vi.spyOn(HTMLElement.prototype, "scrollIntoView").mockImplementation(
        () => undefined
    )
})
afterEach(() => vi.restoreAllMocks())

function getDetails() {
    const question = document.getElementById(
        "how-is-this-measured"
    ) as HTMLDetailsElement
    const outer = question.parentElement!.closest("details")!
    return { question, outer }
}

describe("FAQ fragment compatibility", () => {
    it("gives each question the ID its heading had in the previous ArticleBlocks layout, including supertitles", () => {
        const previous = renderToStaticMarkup(
            <ArticleBlocks blocks={faqEntries.faqs} containerType="datapage" />
        )
        const current = renderToStaticMarkup(box)
        for (const id of [
            "how-is-this-measured",
            "measurement-what-is-gdp-ppp",
        ]) {
            expect(previous).toContain(`id="${id}"`)
            expect(current).toContain(`id="${id}"`)
        }
    })

    it("opens the box and only the linked question for a fragment, even an encoded one", () => {
        window.history.replaceState(null, "", "#%68ow-is-this-measured")
        render(box)
        const { question, outer } = getDetails()
        expect(question.open).toBe(true)
        expect(outer.open).toBe(true)
        expect(question.scrollIntoView).toHaveBeenCalled()
        expect(
            (
                document.getElementById(
                    "measurement-what-is-gdp-ppp"
                ) as HTMLDetailsElement
            ).open
        ).toBe(false)
    })

    it("opens the box at the citations for the old layout's #reuse-this-work", () => {
        window.history.replaceState(null, "", "#reuse-this-work")
        const view = render(box)
        const heading = view.getByRole("heading", { name: "How to cite" })
        expect(document.getElementById("reuse-this-work")).toBe(heading)
        expect(heading.closest("details")!.open).toBe(true)
        expect(
            vi.mocked(HTMLElement.prototype.scrollIntoView).mock.contexts
        ).toContain(heading)
    })

    it.each(["#%E0%A4%A", "#outside"])(
        "ignores malformed fragments and targets outside the box: %s",
        (hash) => {
            window.history.replaceState(null, "", hash)
            render(
                <>
                    <div id="outside" />
                    {box}
                </>
            )
            const { question, outer } = getDetails()
            expect(question.open).toBe(false)
            expect(outer.open).toBe(false)
            expect(HTMLElement.prototype.scrollIntoView).not.toHaveBeenCalled()
        }
    )
})

describe("a chart with several indicators", () => {
    const multiIndicatorBox = (
        props: Partial<React.ComponentProps<typeof IndicatorMetadataBox>>
    ): React.ReactElement => (
        <IndicatorMetadataBox
            datapageData={datapageData}
            faqEntries={undefined}
            canonicalUrl="https://ourworldindata.org/grapher/example"
            archiveContext={undefined}
            {...props}
        />
    )
    const stitched = (
        indicators: StitchedIndicator[],
        fields: Partial<
            Extract<MultiIndicatorMetadata, { type: "stitched" }>
        > = {}
    ): MultiIndicatorMetadata => ({
        type: "stitched",
        indicators,
        indicatorListMode: "all",
        sourcesWithIndicatorLinks: [],
        ...fields,
    })
    const switcher: MultiIndicatorMetadata = {
        type: "switcher",
        additionalPanes: [
            {
                datapageData: {
                    ...datapageData,
                    title: { title: "Another indicator" },
                    descriptionProcessing: "We took the average.",
                },
                faqEntries,
            },
        ],
    }

    it("lists a stitched pane's indicators, and each one's link to a source they share", () => {
        const view = render(
            multiIndicatorBox({
                datapageData: {
                    ...datapageData,
                    origins: [{ producer: "World Bank" }],
                },
                multiIndicator: stitched(
                    [
                        { title: "Urban population" },
                        {
                            title: "Rural population",
                            descriptionShort: "People living elsewhere.",
                        },
                    ],
                    {
                        sourcesWithIndicatorLinks: [
                            {
                                originIndex: 0,
                                indicatorLinks: [
                                    {
                                        label: "Rural population",
                                        retrievedFrom:
                                            "https://data.worldbank.org/rural",
                                    },
                                ],
                            },
                        ],
                    }
                ),
                chartTitle: "Urban and rural population",
            })
        )
        expect(
            view.getByRole("heading", { name: "About this data" })
        ).toBeTruthy()
        expect(view.getByRole("heading", { name: "2 indicators" })).toBeTruthy()
        expect(view.getByText("People living elsewhere.")).toBeTruthy()
        expect(
            view.getByRole("link", { name: "https://data.worldbank.org/rural" })
        ).toBeTruthy()
        expect(view.container.textContent).toContain(
            "Data Page: Urban and rural population"
        )
    })

    it("runs an indicator's note on from its short description", () => {
        const view = render(
            multiIndicatorBox({
                multiIndicator: stitched([
                    {
                        title: "Conflict and terrorism",
                        descriptionShort: "Deaths from conflict.",
                        descriptionKey: "Spread evenly across years.",
                    },
                    { title: "Malaria", descriptionShort: "Deaths." },
                ]),
            })
        )
        expect(
            view.getByText("Deaths from conflict. Spread evenly across years.")
        ).toBeTruthy()
    })

    it("leaves a stitched pane's list out when it would repeat the chart's legend", () => {
        const view = render(
            multiIndicatorBox({
                multiIndicator: stitched(
                    [{ title: "Coal" }, { title: "Gas" }],
                    {
                        indicatorListMode: "none",
                    }
                ),
            })
        )
        expect(view.queryByRole("heading", { name: "2 indicators" })).toBeNull()
    })

    it("folds a short list of indicators that differ only by age after its first three", () => {
        const ages = ["0-4", "5-9", "10-14", "15-19", "20-24"]
        const view = render(
            multiIndicatorBox({
                multiIndicator: stitched(
                    ages.map((age) => ({
                        title: `Ages ${age}`,
                        descriptionShort: `Deaths among people aged ${age}.`,
                    })),
                    { indicatorListMode: "firstFew" }
                ),
            })
        )
        const getListed = (): boolean[] =>
            ages.map(
                (age) =>
                    !view
                        .getByText(`Deaths among people aged ${age}.`)
                        .closest("li")?.hidden
            )
        expect(getListed()).toEqual([true, true, true, false, false])
        fireEvent.click(
            view.getByRole("button", { name: /Show more indicators/ })
        )
        expect(getListed()).toEqual([true, true, true, true, true])
    })

    it("lists all of a short list of indicators that differ only by sex", () => {
        const view = render(
            multiIndicatorBox({
                multiIndicator: stitched(
                    [
                        { title: "Men", descriptionShort: "Deaths among men." },
                        {
                            title: "Women",
                            descriptionShort: "Deaths among women.",
                        },
                    ],
                    { indicatorListMode: "firstFew" }
                ),
            })
        )
        expect(view.getByText("Deaths among women.")).toBeTruthy()
        expect(
            view.queryByRole("button", { name: /Show more indicators/ })
        ).toBeNull()
    })

    it("puts every indicator's pane in the HTML, without repeating an id", () => {
        const html = renderToStaticMarkup(
            multiIndicatorBox({
                faqEntries,
                multiIndicator: switcher,
                id: "about-this-data",
            })
        )
        expect(html).toContain("Example indicator")
        expect(html).toContain("We took the average.")
        const ids = [...html.matchAll(/ id="([^"]+)"/g)]
            .map((match) => match[1])
            .filter((id) => !id.startsWith("react-aria"))
        expect(ids).toEqual([...new Set(ids)])
    })

    it("opens the pane the reader switches to, and gives it the plain ids", () => {
        const logSiteClick = vi.spyOn(SiteAnalytics.prototype, "logSiteClick")
        const view = render(
            multiIndicatorBox({
                faqEntries,
                multiIndicator: switcher,
                id: "about-this-data",
            })
        )
        fireEvent.click(view.getByRole("button", { name: /Switch indicator/ }))
        fireEvent.click(view.getByRole("option", { name: "Another indicator" }))

        const details = document.getElementById(
            "about-this-data-details"
        ) as HTMLDetailsElement
        expect(details.closest("[hidden]")).toBeNull()
        expect(details.open).toBe(true)
        expect(details.textContent).toContain("We took the average.")
        expect(logSiteClick.mock.calls.map(([event]) => event)).toEqual([
            "metadata_box_indicator_switch",
        ])
    })
})
