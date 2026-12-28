// @vitest-environment happy-dom
import { renderToStaticMarkup } from "react-dom/server"
import { cleanup, fireEvent, render } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import * as _ from "lodash-es"
import type {
    DataPageDataV2,
    FaqEntryData,
    StitchedIndicatorMetadata,
    SwitcherIndicatorMetadata,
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
    const citedPage = {
        title: "Urban and rural population",
        producers: ["World Bank"],
    }
    const stitched = (
        fields: Partial<StitchedIndicatorMetadata> = {}
    ): StitchedIndicatorMetadata => ({
        type: "stitched",
        citedPage,
        indicatorReferencesByOriginIndex: {},
        ...fields,
    })
    const switcher: SwitcherIndicatorMetadata = {
        type: "switcher",
        citedPage,
        options: [
            { label: "Example indicator", isAuxiliary: false },
            { label: "Another indicator", isAuxiliary: false },
        ],
        additionalPanes: [
            {
                metadata: {
                    ...datapageData,
                    title: { title: "Another indicator" },
                    descriptionProcessing: "We took the average.",
                },
                faqEntries,
            },
        ],
    }

    it("titles a stitched pane for all of its indicators, and lists them", () => {
        const view = render(
            multiIndicatorBox({
                multiIndicatorMetadata: stitched({
                    indicatorList: [
                        {
                            label: "Conflict and terrorism",
                            descriptionShort: "Deaths from conflict.",
                            descriptionKey: "Spread evenly across years.",
                        },
                        { label: "Malaria", descriptionShort: "Deaths." },
                    ],
                }),
            })
        )
        expect(
            view.getByRole("heading", { name: "About this data" })
        ).toBeTruthy()
        expect(view.getByRole("heading", { name: "2 indicators" })).toBeTruthy()
        // An indicator's note runs on from its short description
        expect(
            view.getByText("Deaths from conflict. Spread evenly across years.")
        ).toBeTruthy()
    })

    it("shows a title variant that all of a stitched pane's indicators share in its heading", () => {
        const titleVariants = (titleVariant: string): string[] =>
            Array.from(
                render(
                    multiIndicatorBox({
                        datapageData: { ...datapageData, titleVariant },
                        multiIndicatorMetadata: stitched(),
                    })
                ).container.querySelectorAll(
                    ".indicator-metadata-box__title .indicator-metadata-box__title-variant"
                ),
                (element) => element.textContent ?? ""
            )
        // Also without a list of indicators to carry it
        expect(titleVariants("period tables")).toEqual(["period tables"])
        cleanup()
        expect(titleVariants("  ")).toEqual([])
    })

    it("keeps the bullets of a listed indicator's note, under its description", () => {
        const view = render(
            multiIndicatorBox({
                multiIndicatorMetadata: stitched({
                    indicatorList: [
                        {
                            label: "Omicron (JN)",
                            descriptionShort: "Share of sequences.",
                            descriptionKey:
                                "A group of lineages:\n- JN.1\n- JN.1.11.1",
                        },
                        { label: "Others", descriptionShort: "The rest." },
                    ],
                }),
            })
        )
        // The description stands alone, and no longer runs into the note
        expect(view.getByText("Share of sequences.")).toBeTruthy()
        const bullet = view.getByText("JN.1")
        expect(bullet.tagName).toBe("LI")
        expect(bullet.parentElement!.children).toHaveLength(2)
        expect(
            bullet.closest(".indicator-metadata-box__indicator-list-note")
        ).toBeTruthy()
    })

    it("gives no date range for months or ages kept where the years go", () => {
        const view = render(
            multiIndicatorBox({
                datapageData: { ...datapageData, dateRange: "1-12" },
                multiIndicatorMetadata: stitched({
                    indicatorList: [
                        { label: "Born in 1950", dateRange: "12-55" },
                        { label: "Born in 1990", dateRange: "1950-2020" },
                    ],
                }),
            })
        )
        expect(view.getAllByText("Date range")).toHaveLength(1)
        expect(view.getByText("1950–2020")).toBeTruthy()
        expect(view.queryByText("12–55")).toBeNull()

        view.rerender(
            multiIndicatorBox({
                datapageData: { ...datapageData, dateRange: "1-12" },
            })
        )
        expect(view.queryByText("Date range")).toBeNull()
    })

    it("says where the links and details on demand of a stitched list are, for analytics", () => {
        const html = renderToStaticMarkup(
            multiIndicatorBox({
                multiIndicatorMetadata: stitched({
                    indicatorList: [
                        {
                            label: "Conflict and terrorism",
                            descriptionShort:
                                "Deaths per [capita](#dod:capita).",
                            descriptionKey:
                                "See [the paper](https://example.org/paper) on [PPP](#dod:ppp).",
                        },
                        { label: "Malaria", descriptionShort: "Deaths." },
                    ],
                }),
            })
        )
        expect(html).toContain('data-dod-track-note="indicator_list"')
        expect(html).toContain('data-dod-track-note="wysk/indicator_list"')
        expect(html).toContain(
            '<a href="https://example.org/paper" data-track-note="wysk_link">'
        )
    })

    it("shows the first few of a long list of indicators until asked for the rest", () => {
        const view = render(
            multiIndicatorBox({
                multiIndicatorMetadata: stitched({
                    indicatorList: _.range(1, 7).map((i) => ({
                        label: `Indicator ${i}`,
                        unit: `unit ${i}`,
                    })),
                }),
            })
        )
        const isListed = (label: string): boolean =>
            !view.getByText(label).closest("li")!.hidden
        expect(isListed("Indicator 3")).toBe(true)
        expect(isListed("Indicator 4")).toBe(false)

        fireEvent.click(view.getByRole("button", { name: "3 more indicators" }))
        expect(isListed("Indicator 6")).toBe(true)

        fireEvent.click(
            view.getByRole("button", { name: "Show fewer indicators" })
        )
        expect(isListed("Indicator 4")).toBe(false)
    })

    it("shows each indicator's producer documentation and source link on a stitched pane", () => {
        const view = render(
            multiIndicatorBox({
                datapageData: {
                    ...datapageData,
                    origins: [{ producer: "World Bank" }],
                },
                multiIndicatorMetadata: stitched({
                    producerDocs: [
                        { label: "Urban population", text: "Urban docs." },
                        { label: "Rural population", text: "Rural docs." },
                    ],
                    indicatorReferencesByOriginIndex: {
                        0: [
                            {
                                label: "Rural population",
                                retrievedFrom:
                                    "https://data.worldbank.org/rural",
                            },
                        ],
                    },
                }),
            })
        )
        expect(view.getByText("Urban docs.")).toBeTruthy()
        expect(view.getByText("Rural docs.")).toBeTruthy()
        expect(
            view.getByRole("link", { name: "https://data.worldbank.org/rural" })
        ).toBeTruthy()
    })

    it("cites the page by the chart's title, as part of the same publication in every pane", () => {
        const html = renderToStaticMarkup(
            multiIndicatorBox({
                datapageData: {
                    ...datapageData,
                    primaryTopic: {
                        topicTag: "Urbanization",
                        citation: "Example author (2024) - “Urbanization”",
                    },
                },
                multiIndicatorMetadata: switcher,
            })
        )
        const pageCitations = html.match(/Data Page: [^<]*/g)
        expect(pageCitations).toHaveLength(2)
        expect(new Set(pageCitations).size).toBe(1)
        expect(pageCitations?.[0]).toContain(
            "Data Page: Urban and rural population”, part of the following publication: Example author (2024)"
        )
    })

    it("names a switcher pane's indicator as the dataset in its citation, but not a stitched pane's", () => {
        const withOrigins = {
            ...datapageData,
            origins: [{ producer: "World Bank", title: "World Development" }],
        }
        const switcherHtml = renderToStaticMarkup(
            multiIndicatorBox({
                datapageData: withOrigins,
                multiIndicatorMetadata: {
                    ...switcher,
                    additionalPanes: switcher.additionalPanes.map((pane) => ({
                        ...pane,
                        metadata: {
                            ...pane.metadata,
                            origins: withOrigins.origins,
                        },
                    })),
                },
            })
        )
        expect(switcherHtml).toContain("“Another indicator” [dataset].")
        const stitchedHtml = renderToStaticMarkup(
            multiIndicatorBox({
                datapageData: withOrigins,
                multiIndicatorMetadata: stitched(),
            })
        )
        expect(stitchedHtml).not.toContain("[dataset]")
    })

    it("puts every indicator's pane in the HTML, without repeating an id", () => {
        const html = renderToStaticMarkup(
            multiIndicatorBox({
                faqEntries,
                multiIndicatorMetadata: switcher,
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

    describe("switching indicator", () => {
        const switchIndicator = (): HTMLDetailsElement => {
            const view = render(
                multiIndicatorBox({
                    faqEntries,
                    multiIndicatorMetadata: switcher,
                    id: "about-this-data",
                })
            )
            fireEvent.click(
                view.getByRole("button", { name: /Switch indicator/ })
            )
            fireEvent.click(
                view.getByRole("option", { name: "Another indicator" })
            )
            return document.getElementById(
                "about-this-data-details"
            ) as HTMLDetailsElement
        }

        it("opens the indicator's pane, and gives it the plain ids", () => {
            const details = switchIndicator()
            expect(details.closest("[hidden]")).toBeNull()
            expect(details.open).toBe(true)
            expect(details.textContent).toContain("We took the average.")
        })

        it("is logged as a switch, and not as the reader expanding the box", () => {
            const logSiteClick = vi.spyOn(
                SiteAnalytics.prototype,
                "logSiteClick"
            )
            switchIndicator()
            expect(logSiteClick.mock.calls).toEqual([
                ["metadata_box_indicator_switch", "Another indicator"],
            ])
        })
    })
})
