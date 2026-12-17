import { expect, it, describe } from "vitest"
import * as _ from "lodash-es"
import {
    IndicatorPaneData,
    IndicatorPaneMetadata,
    OwidOrigin,
} from "@ourworldindata/types"
import {
    StitchBlocker,
    getStitchBlocker,
    pickDistinctLabels,
    stitchIndicatorPanes,
} from "./stitchIndicatorPanes.js"

const origin = (overrides: Partial<OwidOrigin> = {}): OwidOrigin => ({
    producer: "UN",
    title: "World Population Prospects",
    citationFull: "UN (2024).",
    dateAccessed: "2024-07-15",
    urlMain: "https://population.un.org",
    ...overrides,
})

const pane = (
    overrides: Partial<IndicatorPaneMetadata> = {},
    faqEntries: IndicatorPaneData["faqEntries"] = undefined
): IndicatorPaneData => ({
    metadata: {
        title: { title: "Births" },
        attributions: ["UN (2024)"],
        topicTagsLinks: [],
        descriptionKey: "Shared key info.",
        origins: [origin()],
        dateRange: "1950-2023",
        lastUpdated: "2024-07-12",
        source: undefined,
        descriptionShort: "Shared short.",
        unit: "people",
        ...overrides,
    },
    faqEntries,
})

const deaths = (
    overrides: Partial<IndicatorPaneMetadata> = {}
): IndicatorPaneData => pane({ title: { title: "Deaths" }, ...overrides })

describe(stitchIndicatorPanes, () => {
    it("keeps what the indicators share on the pane, and lists nothing", () => {
        const stitched = stitchIndicatorPanes([pane(), deaths()])
        expect(stitched).toMatchObject({
            metadata: {
                descriptionShort: "Shared short.",
                unit: "people",
                descriptionKey: "Shared key info.",
            },
            indicatorList: undefined,
            producerDocs: undefined,
            indicatorReferencesByOriginIndex: {},
        })
    })

    it.each<[string, StitchBlocker, IndicatorPaneData]>([
        [
            "processing description",
            "descriptionProcessing",
            deaths({ descriptionProcessing: "Different processing." }),
        ],
        [
            "short attribution",
            "attributionShort",
            deaths({ attributionShort: "WHO" }),
        ],
        [
            "attributions",
            "attributions",
            deaths({ attributions: ["WHO (2024)"] }),
        ],
        ["legacy source", "source", deaths({ source: { id: 1, name: "WHO" } })],
        [
            "FAQs",
            "faqEntries",
            pane(
                { title: { title: "Deaths" } },
                { faqs: [{ type: "text", value: [], parseErrors: [] }] }
            ),
        ],
        [
            "sources",
            "origins",
            deaths({ origins: [origin({ producer: "WHO" })] }),
        ],
        [
            "set of sources",
            "origins",
            deaths({ origins: [origin(), origin({ producer: "WHO" })] }),
        ],
    ])("does not stitch panes whose %s differ", (_name, blocker, other) => {
        expect(getStitchBlocker([pane(), other])).toBe(blocker)
        expect(stitchIndicatorPanes([pane(), other])).toBeUndefined()
    })

    it("takes a blank text and a missing one for the same", () => {
        expect(
            getStitchBlocker([
                pane({ descriptionProcessing: undefined }),
                deaths({ descriptionProcessing: " " }),
            ])
        ).toBeUndefined()
    })

    it("moves what differs between the indicators off the pane and into a list of them", () => {
        const stitched = stitchIndicatorPanes([
            pane({
                title: { title: "Births", titleVariant: "estimates" },
                titleVariant: "estimates",
                descriptionShort: "Births short.",
                unit: "births",
                descriptionKey: undefined,
            }),
            deaths({
                title: { title: "Deaths", titleVariant: "projections" },
                titleVariant: "projections",
                descriptionShort: "Deaths short.",
                unit: "deaths",
                descriptionKey: "A short note on deaths.",
            }),
        ])
        expect(stitched?.indicatorList).toEqual([
            {
                label: "Births – estimates",
                descriptionShort: "Births short.",
                unit: "births",
            },
            {
                label: "Deaths – projections",
                descriptionShort: "Deaths short.",
                unit: "deaths",
                descriptionKey: "A short note on deaths.",
            },
        ])
        const { metadata } = stitched!
        expect(metadata.titleVariant).toBeUndefined()
        expect(metadata.title.titleVariant).toBeUndefined()
        expect(metadata.descriptionShort).toBeUndefined()
        expect(metadata.unit).toBeUndefined()
        expect(metadata.descriptionKey).toBeUndefined()
    })

    it("names indicators that share a title as the chart does", () => {
        const rate = (unit: string): IndicatorPaneData =>
            pane({ title: { title: "Child mortality rate" }, unit })
        const getLabels = (
            chartDimensionNames: (string | undefined)[] = []
        ): string[] | undefined =>
            stitchIndicatorPanes(
                [rate("girls"), rate("boys"), deaths()].map((pane, i) => ({
                    ...pane,
                    chartDimensionName: chartDimensionNames[i],
                }))
            )?.indicatorList?.map((indicator) => indicator.label)

        expect(getLabels(["Girls", "Boys", "All deaths"])).toEqual([
            "Girls",
            "Boys",
            // A title of its own needs no help from the chart
            "Deaths",
        ])
        // A chart with no names for them leaves the titles as they are
        expect(getLabels()).toEqual([
            "Child mortality rate",
            "Child mortality rate",
            "Deaths",
        ])
    })

    it("marks the projection among indicators that share a title and a chart name", () => {
        const married = (unit: string): IndicatorPaneData =>
            pane({ title: { title: "Share of women who are married" }, unit })
        const stitched = stitchIndicatorPanes([
            { ...married("% (estimate)"), isProjection: false },
            { ...married("% (projection)"), isProjection: true },
        ])
        expect(stitched?.indicatorList?.map(({ label }) => label)).toEqual([
            "Share of women who are married",
            "Share of women who are married (projection)",
        ])
    })

    it("gives each indicator's producer documentation where they differ", () => {
        const stitched = stitchIndicatorPanes([
            pane({ descriptionFromProducer: "Births docs." }),
            deaths({ descriptionFromProducer: undefined }),
            pane({
                title: { title: "Migration" },
                descriptionFromProducer: "Migration docs.",
            }),
        ])
        expect(stitched?.producerDocs).toEqual([
            { label: "Births", text: "Births docs." },
            { label: "Migration", text: "Migration docs." },
        ])
        expect(stitched?.metadata.descriptionFromProducer).toBeUndefined()
        // Producer documentation has its own section, so it makes no list
        expect(stitched?.indicatorList).toBeUndefined()
    })

    it("does not stitch when a differing 'What you should know' is over 250 characters", () => {
        const getBlocker = (length: number): StitchBlocker | undefined =>
            getStitchBlocker([
                pane({ descriptionKey: undefined }),
                deaths({ descriptionKey: "x".repeat(length) }),
            ])
        expect(getBlocker(250)).toBeUndefined()
        expect(getBlocker(251)).toBe("descriptionKey")
        // One they all share can be any length
        expect(
            getStitchBlocker([
                pane({ descriptionKey: "x".repeat(300) }),
                deaths({ descriptionKey: "x".repeat(300) }),
            ])
        ).toBeUndefined()
    })

    it("tells sources apart by the snapshot's title when they have no title of their own", () => {
        const register = (titleSnapshot: string): OwidOrigin =>
            origin({ title: undefined, titleSnapshot })
        expect(
            getStitchBlocker([
                pane({ origins: [register("Birth register")] }),
                deaths({ origins: [register("Mortality register")] }),
            ])
        ).toBe("origins")
    })

    it("keeps apart many attributions in another order, whose short citations name different firsts", () => {
        const attributions = ["A", "B", "C", "D"]
        expect(
            getStitchBlocker([
                pane({ attributions }),
                deaths({ attributions: [...attributions].reverse() }),
            ])
        ).toBe("attributions")
        // A few in another order are all named either way
        expect(
            getStitchBlocker([
                pane({ attributions: ["A", "B"] }),
                deaths({ attributions: ["B", "A"] }),
            ])
        ).toBeUndefined()
    })

    it("ignores the order of the sources and the fields readers don't see", () => {
        const un = origin()
        const energyInstitute = origin({
            producer: "Energy Institute",
            title: "Review",
        })
        const withOtherLicense = {
            ...un,
            license: { name: "CC BY 4.0", url: "https://example.org/other" },
        }
        expect(
            stitchIndicatorPanes([
                pane({ origins: [un, energyInstitute] }),
                deaths({
                    origins: [
                        { ...energyInstitute, id: 999 },
                        { ...un, titleSnapshot: "Old", urlDownload: "x" },
                        // The same source again, from another ETL snapshot
                        withOtherLicense,
                    ],
                }),
            ])
        ).toBeDefined()
    })

    it("combines differing date ranges, and gives each listed indicator its own", () => {
        const stitched = stitchIndicatorPanes([
            pane({ unit: "births" }),
            deaths({ unit: "deaths", dateRange: "2024-2100" }),
        ])
        expect(stitched?.metadata.dateRange).toBe("1950-2100")
        expect(
            stitched?.indicatorList?.map((entry) => entry.dateRange)
        ).toEqual(["1950-2023", "2024-2100"])
    })

    it("makes no list of indicators that differ only in their date ranges", () => {
        const stitched = stitchIndicatorPanes([
            pane(),
            deaths({ dateRange: "2024-2100" }),
        ])
        expect(stitched?.metadata.dateRange).toBe("1950-2100")
        expect(stitched?.indicatorList).toBeUndefined()
    })

    it.each(["since 1950", "", "1-12"])(
        "does not stitch when a differing date range is '%s'",
        (dateRange) => {
            const panes = [pane(), deaths({ dateRange })]
            expect(getStitchBlocker(panes)).toBe("dateRange")
            expect(stitchIndicatorPanes(panes)).toBeUndefined()
        }
    )

    it("gives each indicator's link and citation for a source they share", () => {
        const stitched = stitchIndicatorPanes([
            pane({
                origins: [origin({ urlMain: "https://a", citationFull: "A" })],
            }),
            deaths({
                origins: [origin({ urlMain: "https://b", citationFull: "B" })],
            }),
        ])
        expect(stitched?.indicatorReferencesByOriginIndex).toEqual({
            0: [
                { label: "Births", retrievedFrom: "https://a", citation: "A" },
                { label: "Deaths", retrievedFrom: "https://b", citation: "B" },
            ],
        })
    })

    it("counts a source's two snapshots as one source with two references", () => {
        const snapshots = [
            origin({ citationFull: "Snapshot A." }),
            origin({ citationFull: "Snapshot B." }),
        ]
        const getCitations = (
            originsOfDeaths: OwidOrigin[]
        ): Record<number, (string | undefined)[]> =>
            _.mapValues(
                stitchIndicatorPanes([
                    pane({ origins: snapshots }),
                    deaths({ origins: originsOfDeaths }),
                ])?.indicatorReferencesByOriginIndex,
                (references) =>
                    references.map((reference) => reference.citation)
            )

        // The same two in another order need no references
        expect(getCitations([...snapshots].reverse())).toEqual({})
        // Otherwise the source's first entry lists every indicator's
        expect(getCitations([snapshots[0]])).toEqual({
            0: ["Snapshot A.", "Snapshot B.", "Snapshot A."],
        })
    })

    it("leaves out a later entry of a source whose first entry lists every indicator's references", () => {
        const snapshots = [
            origin({ citationFull: "Snapshot A." }),
            origin({ citationFull: "Snapshot B." }),
        ]
        const unrelated = origin({ producer: "Other producer" })
        const stitched = stitchIndicatorPanes([
            pane({ origins: [...snapshots, unrelated] }),
            deaths({ origins: [snapshots[0], unrelated] }),
        ])
        // Snapshot B's own citation would read as true of both indicators
        expect(stitched?.metadata.origins).toEqual([snapshots[0], unrelated])
        expect(
            Object.keys(stitched?.indicatorReferencesByOriginIndex ?? {})
        ).toEqual(["0"])
    })

    it("shows the highest processing level when the levels differ", () => {
        const stitched = stitchIndicatorPanes([
            pane({ owidProcessingLevel: "minor" }),
            deaths({ owidProcessingLevel: "major" }),
        ])
        expect(stitched?.metadata.owidProcessingLevel).toBe("major")
    })

    it("shows every dataset's owners, the latest update and the soonest next one", () => {
        const stitched = stitchIndicatorPanes([
            pane({
                owners: [{ datasetId: 1, datasetName: "A", owners: ["Alice"] }],
                lastUpdated: "2024-07-12",
                nextUpdate: "2027-07-12",
            }),
            deaths({
                owners: [{ datasetId: 2, datasetName: "B", owners: ["Bob"] }],
                lastUpdated: "2025-01-01",
                nextUpdate: "2026-01-01",
            }),
            pane({ title: { title: "Migration" } }),
        ])
        expect(stitched?.metadata).toMatchObject({
            owners: [{ owners: ["Alice"] }, { owners: ["Bob"] }],
            lastUpdated: "2025-01-01",
            nextUpdate: "2026-01-01",
        })
    })
})

describe(pickDistinctLabels, () => {
    it("tells indicators apart by the earliest candidates no other indicator takes", () => {
        expect(
            pickDistinctLabels([
                ["X", "Y"],
                ["X", "Q"],
                // "Y" is these two's first candidate, but neither keeps it
                ["Y", "R"],
                ["Y", "S"],
            ])
        ).toEqual(["Y", "Q", "R", "S"])
    })
})
