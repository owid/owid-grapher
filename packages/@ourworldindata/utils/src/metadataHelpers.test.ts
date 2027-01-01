import { afterEach, describe, expect, it, vi } from "vitest"

import {
    formatSourceDate,
    getAttributionFragmentsFromVariable,
    getAttributionShortFromVariable,
    getChartCitations,
    getIndicatorCitations,
    getDateRange,
    getDateRangeLabel,
    getETLPathComponents,
    getLastUpdatedFromVariable,
    getNextUpdateFromVariable,
    getOriginAttributions,
    getProcessingPhraseForAttribution,
    prepareSourcesForDisplay,
} from "./metadataHelpers.js"
import dayjs from "./dayjs.js"

describe(getOriginAttributions, () => {
    it("returns an empty array for undefined origins", () => {
        expect(getOriginAttributions(undefined)).toEqual([])
    })

    it("returns an empty array for no origins", () => {
        expect(getOriginAttributions([])).toEqual([])
    })

    it("prefers an explicit attribution over producer and year", () => {
        expect(
            getOriginAttributions([
                {
                    attribution: "Custom attribution",
                    producer: "Producer",
                    datePublished: "2019-01-01",
                },
            ])
        ).toEqual([{ label: "Custom attribution", url: undefined }])
    })

    it("appends the publication year to the producer", () => {
        expect(
            getOriginAttributions([
                { producer: "Producer", datePublished: "2019-01-01" },
            ])
        ).toEqual([{ label: "Producer (2019)", url: undefined }])
    })

    it("accepts a year-only publication date", () => {
        expect(
            getOriginAttributions([
                { producer: "Producer", datePublished: "2019" },
            ])
        ).toEqual([{ label: "Producer (2019)", url: undefined }])
    })

    it("omits the year if there is no publication date", () => {
        expect(getOriginAttributions([{ producer: "Producer" }])).toEqual([
            { label: "Producer", url: undefined },
        ])
    })

    it("omits the year if the publication date is unparseable", () => {
        expect(
            getOriginAttributions([
                { producer: "Producer", datePublished: "not a date" },
            ])
        ).toEqual([{ label: "Producer", url: undefined }])
    })

    it("carries the origin's url", () => {
        expect(
            getOriginAttributions([
                { producer: "Producer", urlMain: "https://example.org" },
            ])
        ).toEqual([{ label: "Producer", url: "https://example.org" }])
    })

    it("falls back to the title if there is no producer", () => {
        expect(
            getOriginAttributions([{ title: "Title", datePublished: "2019" }])
        ).toEqual([{ label: "Title (2019)", url: undefined }])
    })

    it("falls back to the url if there is no producer or title", () => {
        expect(
            getOriginAttributions([
                { urlMain: "https://example.org", datePublished: "2019" },
            ])
        ).toEqual([
            {
                label: "https://example.org (2019)",
                url: "https://example.org",
            },
        ])
    })

    it("drops an origin with nothing to name it", () => {
        expect(
            getOriginAttributions([
                { datePublished: "2019" },
                { producer: "Producer" },
            ])
        ).toEqual([{ label: "Producer", url: undefined }])
    })

    it("ignores an empty attribution and uses the producer", () => {
        expect(
            getOriginAttributions([{ attribution: "", producer: "Producer" }])
        ).toEqual([{ label: "Producer", url: undefined }])
    })

    it("keeps duplicates and preserves the order of origins", () => {
        expect(
            getOriginAttributions([
                { producer: "B" },
                { producer: "A" },
                { producer: "B" },
            ])
        ).toEqual([
            { label: "B", url: undefined },
            { label: "A", url: undefined },
            { label: "B", url: undefined },
        ])
    })
})

describe(getAttributionFragmentsFromVariable, () => {
    it("uses the presentation attribution if there is one", () => {
        expect(
            getAttributionFragmentsFromVariable({
                presentation: { attribution: "Custom attribution" },
                origins: [{ producer: "Producer" }],
                source: { name: "Source" },
            })
        ).toEqual(["Custom attribution"])
    })

    it("ignores an empty presentation attribution", () => {
        expect(
            getAttributionFragmentsFromVariable({
                presentation: { attribution: "" },
                source: { name: "Source" },
            })
        ).toEqual(["Source"])
    })

    it("lists the source name before the origin attributions", () => {
        expect(
            getAttributionFragmentsFromVariable({
                origins: [
                    { producer: "Producer", datePublished: "2019" },
                    { attribution: "Other" },
                ],
                source: { name: "Source" },
            })
        ).toEqual(["Source", "Producer (2019)", "Other"])
    })

    it("deduplicates fragments", () => {
        expect(
            getAttributionFragmentsFromVariable({
                origins: [{ producer: "Source" }, { producer: "Source" }],
                source: { name: "Source" },
            })
        ).toEqual(["Source"])
    })

    it("returns an empty array if there is nothing to attribute", () => {
        expect(getAttributionFragmentsFromVariable({})).toEqual([])
    })
})

describe(getAttributionShortFromVariable, () => {
    it("prefers the indicator's own short attribution", () => {
        expect(
            getAttributionShortFromVariable({
                presentation: { attributionShort: "Indicator" },
                origins: [{ attributionShort: "Origin" }],
            })
        ).toEqual("Indicator")
    })

    it("falls back to the short attribution shared by all origins", () => {
        expect(
            getAttributionShortFromVariable({
                presentation: { attributionShort: "" },
                origins: [{ attributionShort: "WHO" }],
            })
        ).toEqual("WHO")
        expect(
            getAttributionShortFromVariable({
                origins: [
                    { attributionShort: "WHO" },
                    { attributionShort: "WHO" },
                ],
            })
        ).toEqual("WHO")
    })

    it("returns undefined when the origins are ambiguous", () => {
        expect(
            getAttributionShortFromVariable({
                origins: [
                    { attributionShort: "WHO" },
                    { attributionShort: "UN" },
                ],
            })
        ).toBeUndefined()
        expect(
            getAttributionShortFromVariable({
                origins: [{ attributionShort: "WHO" }, { producer: "UN" }],
            })
        ).toBeUndefined()
        expect(getAttributionShortFromVariable({})).toBeUndefined()
    })
})

describe(getETLPathComponents, () => {
    it("splits a full catalog path into its components", () => {
        expect(
            getETLPathComponents(
                "grapher/un/2024-07-12/world_population_prospects/population#population"
            )
        ).toEqual({
            channel: "grapher",
            producer: "un",
            version: "2024-07-12",
            dataset: "world_population_prospects",
            table: "population",
            indicator: "population",
        })
    })

    it("leaves trailing components undefined for a short path", () => {
        expect(getETLPathComponents("grapher/un")).toEqual({
            channel: "grapher",
            producer: "un",
            version: undefined,
            dataset: undefined,
            table: undefined,
            indicator: undefined,
        })
    })

    it("handles an empty path", () => {
        expect(getETLPathComponents("")).toEqual({
            channel: "",
            producer: undefined,
            version: undefined,
            dataset: undefined,
            table: undefined,
            indicator: undefined,
        })
    })

    it("ignores components beyond the indicator", () => {
        expect(getETLPathComponents("a/b/c/d/e/f/g")).toEqual({
            channel: "a",
            producer: "b",
            version: "c",
            dataset: "d",
            table: "e",
            indicator: "f",
        })
    })
})

describe(getLastUpdatedFromVariable, () => {
    it("extracts the date from the catalog path version", () => {
        expect(
            getLastUpdatedFromVariable({
                catalogPath: "grapher/un/2024-07-12/dataset/table",
                origins: [{ dateAccessed: "2020-01-01" }],
            })
        ).toEqual("2024-07-12")
    })

    it("falls back to the origins if the version is not a full date", () => {
        expect(
            getLastUpdatedFromVariable({
                catalogPath: "grapher/un/2024/dataset/table",
                origins: [{ dateAccessed: "2020-01-01" }],
            })
        ).toEqual("2020-01-01")
    })

    it("falls back to the origins if the version is not zero-padded", () => {
        expect(
            getLastUpdatedFromVariable({
                catalogPath: "grapher/un/2024-7-1/dataset/table",
                origins: [{ dateAccessed: "2020-01-01" }],
            })
        ).toEqual("2020-01-01")
    })

    it("picks the latest date accessed across origins", () => {
        expect(
            getLastUpdatedFromVariable({
                origins: [
                    { dateAccessed: "2020-01-01" },
                    { dateAccessed: "2022-05-05" },
                    { dateAccessed: "2021-12-31" },
                ],
            })
        ).toEqual("2022-05-05")
    })

    it("ignores origins without a date accessed", () => {
        expect(
            getLastUpdatedFromVariable({
                origins: [
                    { producer: "Producer" },
                    { dateAccessed: "2020-01-01" },
                ],
            })
        ).toEqual("2020-01-01")
    })

    it("returns undefined if no origin has a date accessed", () => {
        expect(
            getLastUpdatedFromVariable({ origins: [{ producer: "Producer" }] })
        ).toBeUndefined()
    })

    it("returns undefined if there is nothing to go on", () => {
        expect(getLastUpdatedFromVariable({})).toBeUndefined()
    })
})

describe(getNextUpdateFromVariable, () => {
    afterEach(() => {
        vi.useRealTimers()
    })

    it("returns undefined if there is no update period", () => {
        expect(
            getNextUpdateFromVariable({
                catalogPath: "grapher/un/2024-07-12/dataset/table",
            })
        ).toBeUndefined()
    })

    it("adds the update period to the last update", () => {
        vi.useFakeTimers()
        vi.setSystemTime(new Date("2024-08-01T12:00:00Z"))
        expect(
            getNextUpdateFromVariable({
                catalogPath: "grapher/un/2024-07-12/dataset/table",
                updatePeriodDays: 365,
            })
        ).toEqual("2025-07-12")
    })

    it("falls back to a month from now if the next update is overdue", () => {
        vi.useFakeTimers()
        vi.setSystemTime(new Date("2024-08-01T12:00:00Z"))
        expect(
            getNextUpdateFromVariable({
                catalogPath: "grapher/un/2024-07-12/dataset/table",
                updatePeriodDays: 7,
            })
        ).toEqual(dayjs().add(1, "month").format("YYYY-MM-DD"))
    })

    it("counts from today if the last update is unknown", () => {
        vi.useFakeTimers()
        vi.setSystemTime(new Date("2024-08-01T12:00:00Z"))
        expect(getNextUpdateFromVariable({ updatePeriodDays: 30 })).toEqual(
            dayjs().add(30, "day").format("YYYY-MM-DD")
        )
    })
})

describe(getProcessingPhraseForAttribution, () => {
    const attribution = "Producer"

    it("describes major processing", () => {
        expect(getProcessingPhraseForAttribution(attribution, "major")).toEqual(
            "with major processing"
        )
    })

    it("describes minor processing", () => {
        expect(getProcessingPhraseForAttribution(attribution, "minor")).toEqual(
            "with minor processing"
        )
    })

    it("falls back to a generic phrase", () => {
        expect(
            getProcessingPhraseForAttribution(attribution, undefined)
        ).toEqual("processed")
    })

    it("says nothing when we are the only attribution", () => {
        expect(
            getProcessingPhraseForAttribution("Our World in Data", "major")
        ).toBeUndefined()
    })

    it("ignores the case of our own name", () => {
        expect(
            getProcessingPhraseForAttribution("our world in data", "major")
        ).toBeUndefined()
    })

    it("accepts the fragments as a list", () => {
        expect(
            getProcessingPhraseForAttribution(["Our World in Data"], "major")
        ).toBeUndefined()
    })

    it("still describes processing when we are one of several attributions", () => {
        expect(
            getProcessingPhraseForAttribution(
                ["Our World in Data", "Producer"],
                "major"
            )
        ).toEqual("with major processing")
    })

    it("still describes processing when the joined attribution names others", () => {
        expect(
            getProcessingPhraseForAttribution(
                "Our World in Data; Producer",
                "major"
            )
        ).toEqual("with major processing")
    })

    it("describes processing when there is no attribution at all", () => {
        expect(getProcessingPhraseForAttribution([], "major")).toEqual(
            "with major processing"
        )
    })
})

describe(prepareSourcesForDisplay, () => {
    it("returns an empty array if there is nothing to display", () => {
        expect(prepareSourcesForDisplay({})).toEqual([])
    })

    it("includes the source if it has a name and any provenance field", () => {
        expect(
            prepareSourcesForDisplay({
                source: {
                    name: "Source",
                    dataPublishedBy: "Publisher",
                    retrievedDate: "2024-01-01",
                    link: "https://example.com",
                },
            })
        ).toEqual([
            {
                label: "Source",
                dataPublishedBy: "Publisher",
                retrievedOn: "2024-01-01",
                retrievedFrom: "https://example.com",
            },
        ])
    })

    it("omits a source that only has a name", () => {
        expect(
            prepareSourcesForDisplay({ source: { name: "Source" } })
        ).toEqual([])
    })

    it("omits a source without a name", () => {
        expect(
            prepareSourcesForDisplay({
                source: { link: "https://example.com" },
            })
        ).toEqual([])
    })

    it("maps origins to display sources after the source", () => {
        expect(
            prepareSourcesForDisplay({
                source: { name: "Source", link: "https://example.com" },
                origins: [
                    {
                        producer: "Producer",
                        title: "Title",
                        description: "Description",
                        dateAccessed: "2024-02-02",
                        urlMain: "https://origin.example.com",
                        citationFull: "Citation",
                    },
                ],
            })
        ).toEqual([
            {
                label: "Source",
                retrievedFrom: "https://example.com",
            },
            {
                label: "Producer – Title",
                description: "Description",
                retrievedOn: "2024-02-02",
                retrievedFrom: "https://origin.example.com",
                citation: "Citation",
                producer: "Producer",
            },
        ])
    })

    it("labels an origin with its producer only", () => {
        expect(
            prepareSourcesForDisplay({ origins: [{ producer: "Producer" }] })
        ).toEqual([{ label: "Producer", producer: "Producer" }])
    })

    it("does not repeat the producer if the title matches it", () => {
        expect(
            prepareSourcesForDisplay({
                origins: [{ producer: "Producer", title: "Producer" }],
            })
        ).toEqual([{ label: "Producer", producer: "Producer" }])
    })

    it("omits the separator when an origin has no producer", () => {
        expect(
            prepareSourcesForDisplay({ origins: [{ title: "Title" }] })
        ).toEqual([{ label: "Title" }])
    })

    it("keeps the order of the origins", () => {
        expect(
            prepareSourcesForDisplay({
                origins: [{ producer: "B" }, { producer: "A" }],
            })
        ).toEqual([
            { label: "B", producer: "B" },
            { label: "A", producer: "A" },
        ])
    })

    it("carries the fields only the data-download readme renders", () => {
        // The Sources UIs read the fields above; the readme lists each source once and
        // has room to say who published it, when, where the file is and on what terms.
        expect(
            prepareSourcesForDisplay({
                origins: [
                    {
                        producer: "Producer",
                        datePublished: "2024-01-01",
                        urlDownload: "https://example.com/data.csv",
                        license: {
                            name: "CC BY 4.0",
                            url: "https://example.com/license",
                        },
                    },
                ],
            })
        ).toEqual([
            {
                label: "Producer",
                producer: "Producer",
                datePublished: "2024-01-01",
                urlDownload: "https://example.com/data.csv",
                license: {
                    name: "CC BY 4.0",
                    url: "https://example.com/license",
                },
            },
        ])
    })
})

describe(getChartCitations, () => {
    afterEach(() => {
        vi.useRealTimers()
    })

    it("cites the chart with the original data of all its indicators", () => {
        vi.useFakeTimers()
        vi.setSystemTime(new Date("2026-12-17T12:00:00Z"))
        const { full, bibtex } = getChartCitations({
            citationShort:
                "HMD (2025); Bolt and van Zanden (2023) – with major processing by Our World in Data",
            chartTitle: "Life expectancy vs. GDP per capita",
            origins: [
                { producer: "Human Mortality Database", title: "HMD" },
                { producer: "Gapminder", title: "Population v7" },
                { producer: "Gapminder", title: "Population v7" },
            ],
            sourceNames: [],
            citationUrl: "https://ourworldindata.org/grapher/chart",
        })
        expect(full).toEqual(
            "HMD (2025); Bolt and van Zanden (2023) – with major processing by Our World in Data. " +
                "“Life expectancy vs. GDP per capita” [dataset]. " +
                "Human Mortality Database, “HMD”; Gapminder, “Population v7” [original data]. " +
                "Retrieved December 17, 2026 from https://ourworldindata.org/grapher/chart"
        )
        expect(bibtex).toContain(
            "@misc{owid_life_expectancy_vs_gdp_per_capita,"
        )
        expect(bibtex).toContain(
            "note = {Original data: Human Mortality Database, “HMD”; Gapminder, “Population v7”}"
        )
    })

    it("falls back to the source names without origins", () => {
        expect(
            getChartCitations({
                citationShort: "A – processed by Our World in Data",
                chartTitle: "Chart",
                origins: [],
                sourceNames: ["Source A", "Source B", "Source A"],
            }).full
        ).toEqual(
            "A – processed by Our World in Data. “Chart” [dataset]. Source A; Source B [original data]."
        )
    })
})

describe(getIndicatorCitations, () => {
    const citations = (
        overrides: Partial<Parameters<typeof getIndicatorCitations>[0]> = {}
    ): ReturnType<typeof getIndicatorCitations> =>
        getIndicatorCitations({
            indicatorTitle: { title: "Indicator" },
            origins: [],
            attributions: ["Attribution"],
            ...overrides,
        })

    const citationUrl = "https://ourworldindata.org/grapher/indicator"

    describe("bibtex", () => {
        afterEach(() => {
            vi.useRealTimers()
        })

        it("builds a misc entry from the full citation's parts", () => {
            vi.useFakeTimers()
            vi.setSystemTime(new Date("2026-12-17T12:00:00Z"))
            expect(
                citations({
                    indicatorTitle: { title: "CO₂ emissions per capita" },
                    attributions: ["Global Carbon Budget (2026)"],
                    owidProcessingLevel: "major",
                    origins: [
                        {
                            producer: "Global Carbon Project",
                            title: "Global Carbon Budget",
                        },
                    ],
                    citationUrl,
                }).bibtex
            ).toEqual(
                [
                    "@misc{owid_co_emissions_per_capita,",
                    "  author = {{Global Carbon Budget (2026) – with major processing by Our World in Data}},",
                    "  title = {CO₂ emissions per capita [dataset]},",
                    "  year = {2026},",
                    "  publisher = {Our World in Data},",
                    "  note = {Original data: Global Carbon Project, “Global Carbon Budget”},",
                    `  url = {${citationUrl}},`,
                    "  urldate = {2026-12-17}",
                    "}",
                ].join("\n")
            )
        })

        it("escapes characters that BibTeX treats as special", () => {
            expect(citations({ attributions: ["R&D_100%"] }).bibtex).toContain(
                "author = {{R\\&D\\_100\\% – processed by Our World in Data}}"
            )
        })
    })

    it("omits the datapage citation without a citation url", () => {
        expect(citations().datapage).toBeUndefined()
    })

    it("omits the datapage citation when the citation url is empty", () => {
        expect(citations({ citationUrl: "" }).datapage).toBeUndefined()
    })

    describe("short", () => {
        it("joins the attributions with the processing phrase", () => {
            expect(
                citations({
                    attributions: ["Producer A (2024)", "Producer B"],
                    owidProcessingLevel: "major",
                }).short
            ).toEqual(
                "Producer A (2024); Producer B – with major processing by Our World in Data"
            )
        })

        it("uses the generic processing phrase if the level is unknown", () => {
            expect(citations({ attributions: ["Producer A"] }).short).toEqual(
                "Producer A – processed by Our World in Data"
            )
        })

        it("keeps three attributions", () => {
            expect(
                citations({
                    attributions: ["A", "B", "C"],
                    owidProcessingLevel: "minor",
                }).short
            ).toEqual("A; B; C – with minor processing by Our World in Data")
        })

        it("shortens more than three attributions", () => {
            expect(
                citations({
                    attributions: ["A", "B", "C", "D"],
                    owidProcessingLevel: "minor",
                }).short
            ).toEqual(
                "A and other sources – with minor processing by Our World in Data"
            )
        })

        it("credits nobody when there is nothing to credit", () => {
            expect(citations({ attributions: [] }).short).toEqual(
                " – processed by Our World in Data"
            )
        })

        it("does not say we processed data that is only ours", () => {
            expect(
                citations({
                    attributions: ["Our World in Data"],
                    owidProcessingLevel: "minor",
                }).short
            ).toEqual("Our World in Data")
        })

        it("ignores the origins when there are no attributions", () => {
            expect(
                citations({
                    origins: [
                        { producer: "Producer", dateAccessed: "2024-07-11" },
                    ],
                    attributions: [],
                }).short
            ).toEqual(" – processed by Our World in Data")
        })
    })

    describe("long", () => {
        it("assembles a full citation", () => {
            expect(
                citations({
                    origins: [
                        {
                            producer: "Producer",
                            title: "Title",
                            versionProducer: "v2",
                            dateAccessed: "2024-03-07",
                        },
                    ],
                    attributions: ["Producer (2024)"],
                    attributionShort: "Short",
                    titleVariant: "Variant",
                    owidProcessingLevel: "minor",
                    citationUrl,
                }).long
            ).toEqual(
                "Producer (2024) – with minor processing by Our World in Data. " +
                    "“Indicator – Short – Variant” [dataset]. " +
                    "Producer, “Title v2” [original data]. " +
                    `Retrieved ${dayjs().format("MMMM D, YYYY")} from ${citationUrl}`
            )
        })

        it("credits nobody when there is nothing to credit", () => {
            expect(
                citations({
                    origins: [
                        {
                            producer: "Producer",
                            title: "Title",
                            dateAccessed: "2024-07-11",
                        },
                    ],
                    attributions: [],
                }).long
            ).toEqual(
                " – processed by Our World in Data. " +
                    "“Indicator” [dataset]. " +
                    "Producer, “Title” [original data]."
            )
        })

        it("uses only the attribution short if there is no title variant", () => {
            expect(citations({ attributionShort: "Short" }).long).toEqual(
                "Attribution – processed by Our World in Data. “Indicator – Short” [dataset]."
            )
        })

        it("uses only the title variant if there is no attribution short", () => {
            expect(citations({ titleVariant: "Variant" }).long).toEqual(
                "Attribution – processed by Our World in Data. “Indicator – Variant” [dataset]."
            )
        })

        it("uses the bare title if there is neither", () => {
            expect(citations().long).toEqual(
                "Attribution – processed by Our World in Data. “Indicator” [dataset]."
            )
        })

        it("joins multiple attributions", () => {
            expect(
                citations({ attributions: ["A", "B", "C", "D"] }).long
            ).toEqual(
                "A; B; C; D – processed by Our World in Data. “Indicator” [dataset]."
            )
        })

        it("deduplicates identical origins and joins the rest", () => {
            expect(
                citations({
                    origins: [
                        { producer: "A", title: "One" },
                        { producer: "B", title: "Two" },
                        { producer: "A", title: "One" },
                    ],
                }).long
            ).toEqual(
                "Attribution – processed by Our World in Data. " +
                    "“Indicator” [dataset]. " +
                    "A, “One”; B, “Two” [original data]."
            )
        })

        it("omits the quoted title when an origin has none", () => {
            expect(
                citations({ origins: [{ producer: "Producer" }] }).long
            ).toEqual(
                "Attribution – processed by Our World in Data. " +
                    "“Indicator” [dataset]. " +
                    "Producer [original data]."
            )
        })

        it("omits the producer when an origin has none", () => {
            expect(citations({ origins: [{ title: "Title" }] }).long).toEqual(
                "Attribution – processed by Our World in Data. " +
                    "“Indicator” [dataset]. " +
                    "“Title” [original data]."
            )
        })

        it("falls back to the title snapshot of an origin", () => {
            expect(
                citations({
                    origins: [
                        { producer: "Producer", titleSnapshot: "Snapshot" },
                    ],
                }).long
            ).toEqual(
                "Attribution – processed by Our World in Data. " +
                    "“Indicator” [dataset]. " +
                    "Producer, “Snapshot” [original data]."
            )
        })

        it("falls back to the source name if there are no origins", () => {
            expect(citations({ source: { name: "Source" } }).long).toEqual(
                "Attribution – processed by Our World in Data. " +
                    "“Indicator” [dataset]. " +
                    "Source [original data]."
            )
        })

        it("omits the original data sentence if there is neither", () => {
            expect(citations({ source: {} }).long).toEqual(
                "Attribution – processed by Our World in Data. “Indicator” [dataset]."
            )
        })

        it("appends the archival date to the retrieval sentence", () => {
            expect(
                citations({ citationUrl, archivalDate: "20250414-074331" }).long
            ).toEqual(
                "Attribution – processed by Our World in Data. " +
                    "“Indicator” [dataset]. " +
                    `Retrieved ${dayjs().format("MMMM D, YYYY")} from ${citationUrl} (archived on April 14, 2025).`
            )
        })

        it("ignores the archival date if there is no citation url", () => {
            expect(citations({ archivalDate: "20250414-074331" }).long).toEqual(
                "Attribution – processed by Our World in Data. “Indicator” [dataset]."
            )
        })
    })

    describe("datapage", () => {
        it("cites the primary topic publication", () => {
            expect(
                citations({
                    origins: [{ producer: "Producer" }],
                    primaryTopic: {
                        topicTag: "Topic",
                        citation: "Author (2023) – “Topic”",
                    },
                    citationUrl,
                }).datapage
            ).toEqual(
                "“Data Page: Indicator”, part of the following publication: " +
                    "Author (2023) – “Topic”. " +
                    "Data adapted from Producer. " +
                    `Retrieved from ${citationUrl} [online resource]`
            )
        })

        it("does not add a period after a question mark", () => {
            expect(
                citations({
                    primaryTopic: {
                        topicTag: "Topic",
                        citation: "Author (2023) – Why?",
                    },
                    citationUrl,
                }).datapage
            ).toEqual(
                "“Data Page: Indicator”, part of the following publication: " +
                    "Author (2023) – Why? " +
                    `Retrieved from ${citationUrl} [online resource]`
            )
        })

        it("does not add a second period", () => {
            expect(
                citations({
                    primaryTopic: {
                        topicTag: "Topic",
                        citation: "Author (2023).",
                    },
                    citationUrl,
                }).datapage
            ).toEqual(
                "“Data Page: Indicator”, part of the following publication: " +
                    "Author (2023). " +
                    `Retrieved from ${citationUrl} [online resource]`
            )
        })

        it("credits Our World in Data if there is no primary topic", () => {
            expect(citations({ citationUrl }).datapage).toEqual(
                `“Data Page: Indicator”. Our World in Data (${dayjs().year()}). ` +
                    `Retrieved from ${citationUrl} [online resource]`
            )
        })

        it("lists the deduplicated producers", () => {
            expect(
                citations({
                    origins: [
                        { producer: "A" },
                        { producer: "B" },
                        { producer: "A" },
                    ],
                    source: { name: "Source" },
                    citationUrl,
                }).datapage
            ).toContain("Data adapted from A, B.")
        })

        it("falls back to the source name if there are no origins", () => {
            expect(
                citations({ source: { name: "Source" }, citationUrl }).datapage
            ).toContain("Data adapted from Source.")
        })

        it("omits the adapted-from sentence if there is neither", () => {
            expect(
                citations({ source: {}, citationUrl }).datapage
            ).not.toContain("Data adapted from")
        })

        it("appends the archival date", () => {
            expect(
                citations({ citationUrl, archivalDate: "20250414-074331" })
                    .datapage
            ).toEqual(
                `“Data Page: Indicator”. Our World in Data (${dayjs().year()}). ` +
                    `Retrieved from ${citationUrl} [online resource] (archived on April 14, 2025).`
            )
        })
    })
})

describe(formatSourceDate, () => {
    it("returns null for an undefined date", () => {
        expect(formatSourceDate(undefined, "MMMM D, YYYY")).toBeNull()
    })

    it("returns null for an empty date", () => {
        expect(formatSourceDate("", "MMMM D, YYYY")).toBeNull()
    })

    it("formats an ISO date", () => {
        expect(formatSourceDate("2024-03-07", "MMMM D, YYYY")).toEqual(
            "March 7, 2024"
        )
    })

    it("formats a day-first date", () => {
        expect(formatSourceDate("07/03/2024", "MMMM D, YYYY")).toEqual(
            "March 7, 2024"
        )
    })

    it("honours the requested format", () => {
        expect(formatSourceDate("2024-03-07", "MMMM YYYY")).toEqual(
            "March 2024"
        )
    })

    it("returns the input unchanged if it cannot be parsed", () => {
        expect(formatSourceDate("not a date", "MMMM D, YYYY")).toEqual(
            "not a date"
        )
    })

    it("returns a year-only date unchanged", () => {
        expect(formatSourceDate("2024", "MMMM D, YYYY")).toEqual("2024")
    })
})

describe(getDateRange, () => {
    it("joins two CE years with an en dash", () => {
        expect(getDateRange("1990-2020")).toEqual("1990–2020")
    })

    it("accepts an en dash separator and surrounding whitespace", () => {
        expect(getDateRange("  1990 – 2020  ")).toEqual("1990–2020")
    })

    it("marks both years as BCE", () => {
        expect(getDateRange("-5000--200")).toEqual("5000 BCE – 200 BCE")
    })

    it("marks a BCE start and a CE end", () => {
        expect(getDateRange("-5000-2020")).toEqual("5000 BCE – 2020 CE")
    })

    it("shows a range within a single year as that year", () => {
        expect(getDateRange("2023-2023")).toEqual("2023")
        expect(getDateRange("-500--500")).toEqual("500 BCE")
    })

    it("shows a single year as that year", () => {
        expect(getDateRange("1990")).toEqual("1990")
    })

    it("returns null for an unrecognised separator", () => {
        expect(getDateRange("1990 to 2020")).toBeNull()
    })

    it("returns null for non-numeric years", () => {
        expect(getDateRange("nineteen-ninety")).toBeNull()
    })

    it("returns null for trailing junk", () => {
        expect(getDateRange("1990-2020 (approx)")).toBeNull()
    })

    it("returns null for an empty string", () => {
        expect(getDateRange("")).toBeNull()
    })
})

describe(getDateRangeLabel, () => {
    it("is Year when both ends are the same year", () => {
        expect(getDateRangeLabel("2023-2023")).toBe("Year")
        expect(getDateRangeLabel("-500--500")).toBe("Year")
    })

    it("is Year for a single year written on its own", () => {
        expect(getDateRangeLabel("2023")).toBe("Year")
    })

    it("is Date range for a range or anything that isn't a timespan", () => {
        expect(getDateRangeLabel("1990-2020")).toBe("Date range")
        expect(getDateRangeLabel("")).toBe("Date range")
    })
})
