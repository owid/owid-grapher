import { expect, it, describe } from "vitest"
import * as _ from "lodash-es"
import {
    IndicatorPaneData,
    IndicatorPaneMetadata,
    OwidOrigin,
} from "@ourworldindata/types"
import { stitchIndicatorPanes } from "./stitchIndicatorPanes.js"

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
        })
    })

    it.each<[string, IndicatorPaneData]>([
        [
            "processing description",
            deaths({ descriptionProcessing: "Different processing." }),
        ],
        ["short attribution", deaths({ attributionShort: "WHO" })],
        ["attributions", deaths({ attributions: ["WHO (2024)"] })],
        ["legacy source", deaths({ source: { id: 1, name: "WHO" } })],
        [
            "FAQs",
            pane(
                { title: { title: "Deaths" } },
                { faqs: [{ type: "text", value: [], parseErrors: [] }] }
            ),
        ],
        ["sources", deaths({ origins: [origin({ producer: "WHO" })] })],
        [
            "set of sources",
            deaths({ origins: [origin(), origin({ producer: "WHO" })] }),
        ],
    ])("does not stitch panes whose %s differ", (_field, other) => {
        expect(stitchIndicatorPanes([pane(), other])).toBeUndefined()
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

    it("keeps a title variant every indicator shares on the pane", () => {
        const stitched = stitchIndicatorPanes([
            pane({ titleVariant: "period tables", unit: "births" }),
            deaths({ titleVariant: "period tables", unit: "deaths" }),
        ])
        expect(stitched?.indicatorList?.map((entry) => entry.label)).toEqual([
            "Births",
            "Deaths",
        ])
        expect(stitched?.metadata.titleVariant).toBe("period tables")
    })

    it("names indicators that share a title as the chart does", () => {
        const rate = (unit: string): IndicatorPaneData =>
            pane({ title: { title: "Child mortality rate" }, unit })
        const getLabels = (
            chartDimensionNames?: (string | undefined)[]
        ): string[] | undefined =>
            stitchIndicatorPanes(
                [rate("girls"), rate("boys"), deaths()],
                chartDimensionNames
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

    it("does not stitch when a differing 'What you should know' is long", () => {
        expect(
            stitchIndicatorPanes([
                pane({ descriptionKey: undefined }),
                deaths({ descriptionKey: "x".repeat(300) }),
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

    it.each(["2030", "2024–2030", "2024 - 2030"])(
        "reads a date range written as %s",
        (dateRange) => {
            const stitched = stitchIndicatorPanes([
                pane(),
                deaths({ dateRange }),
            ])
            expect(stitched?.metadata.dateRange).toBe("1950-2030")
        }
    )

    it("makes no list of indicators that differ only in their date ranges", () => {
        const stitched = stitchIndicatorPanes([
            pane(),
            deaths({ dateRange: "2024-2100" }),
        ])
        expect(stitched?.metadata.dateRange).toBe("1950-2100")
        expect(stitched?.indicatorList).toBeUndefined()
    })

    it("does not stitch when a differing date range can't be read", () => {
        expect(
            stitchIndicatorPanes([pane(), deaths({ dateRange: "since 1950" })])
        ).toBeUndefined()
    })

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

    it("gives no references when the indicators list a source's two snapshots in a different order", () => {
        const snapshots = [
            origin({ citationFull: "Snapshot A." }),
            origin({ citationFull: "Snapshot B." }),
        ]
        const stitched = stitchIndicatorPanes([
            pane({ origins: snapshots }),
            deaths({ origins: [...snapshots].reverse() }),
        ])
        expect(stitched?.indicatorReferencesByOriginIndex).toEqual({})
    })

    it("gives the references to a source's two snapshots under its first entry", () => {
        const snapshots = [
            origin({ citationFull: "Snapshot A." }),
            origin({ citationFull: "Snapshot B." }),
        ]
        const stitched = stitchIndicatorPanes([
            pane({ origins: snapshots }),
            deaths({ origins: [snapshots[0]] }),
        ])
        expect(
            _.mapValues(
                stitched?.indicatorReferencesByOriginIndex,
                (references) =>
                    references.map((reference) => reference.citation)
            )
        ).toEqual({ 0: ["Snapshot A.", "Snapshot B.", "Snapshot A."] })
    })

    it("gives no references for a source every indicator links the same way", () => {
        const stitched = stitchIndicatorPanes([pane(), deaths()])
        expect(stitched?.indicatorReferencesByOriginIndex).toEqual({})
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
