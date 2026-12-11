import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { OwidTable } from "@ourworldindata/core-table"
import {
    ColumnTypeNames,
    DimensionProperty,
    type GrapherInterface,
    type OwidColumnDef,
} from "@ourworldindata/types"
import { GrapherLoader } from "./grapherApi.js"

const csv = `entityName,year,vacancy_rate
Berlin,2020,1.2
Vienna,2020,3.8`

const columnDefs: OwidColumnDef[] = [
    {
        slug: "vacancy_rate",
        type: ColumnTypeNames.Numeric,
        name: "Vacancy rate",
        unit: "%",
    },
]

const config: GrapherInterface = {
    dimensions: [
        {
            property: DimensionProperty.y,
            slug: "vacancy_rate",
            display: { name: "Empty homes", conversionFactor: 10 },
        },
    ],
}

describe("GrapherLoader with a slot naming a host column", () => {
    afterEach(() => {
        vi.restoreAllMocks()
    })

    it("applies the slot's display to an inline CSV", () => {
        const { grapherState } = GrapherLoader.fromCsv({
            config,
            csv,
            columnDefs,
        })

        const [yColumn] = grapherState.yColumnsFromDimensionsOrSlugsOrAuto
        expect(yColumn.slug).toBe("vacancy_rate")
        expect(yColumn.displayName).toBe("Empty homes")
        expect(yColumn.unit).toBe("%")
        expect(yColumn.values).toEqual([12, 38])
    })

    it("applies the slot's display to a CSV fetched from a URL", async () => {
        vi.spyOn(OwidTable, "fromUrl").mockResolvedValue(
            new OwidTable(csv, columnDefs)
        )
        const loader = GrapherLoader.fromCsv({
            config,
            csvUrl: "https://example.com/data.csv",
            columnDefs,
        })
        await loader.ready

        const [yColumn] =
            loader.grapherState.yColumnsFromDimensionsOrSlugsOrAuto
        expect(yColumn.displayName).toBe("Empty homes")
        expect(yColumn.values).toEqual([12, 38])
    })
})

describe("GrapherLoader chartPageUrl", () => {
    beforeEach(() => {
        vi.stubGlobal("window", {})
    })

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it("appends the current query string to the chart page URL", () => {
        const { grapherState } = GrapherLoader.fromCsv({
            config: {
                ...config,
                chartPageUrl: "https://example.org/vacancies",
                queryStr: "?tab=table",
            },
            csv,
            columnDefs,
        })
        expect(grapherState.canonicalUrl).toBe(
            "https://example.org/vacancies?tab=table"
        )
    })

    it("has no chart page without a chartPageUrl", () => {
        const { grapherState } = GrapherLoader.fromCsv({
            config,
            csv,
            columnDefs,
        })
        expect(grapherState.canonicalUrl).toBeUndefined()
        expect(grapherState.embedUrl).toBeUndefined()
        expect(grapherState.isServerSideDownloadAvailable).toBe(false)
    })

    it("prefers the archive URL on an archived chart page", () => {
        const { grapherState } = GrapherLoader.fromCsv({
            config: {
                ...config,
                chartPageUrl: "https://example.org/vacancies",
                queryStr: "?tab=table",
                archiveContext: {
                    type: "archive-page",
                    archivalDate: "20250101-000000",
                    archiveUrl: "https://archive.example.org/vacancies",
                    archiveNavigation: { contentType: "data" },
                    assets: { runtime: {} },
                },
            },
            csv,
            columnDefs,
        })
        expect(grapherState.canonicalUrl).toBe(
            "https://archive.example.org/vacancies?tab=table"
        )
        expect(grapherState.isServerSideDownloadAvailable).toBe(false)
    })

    it("links a narrative chart to its parent chart", () => {
        const { grapherState } = GrapherLoader.fromCsv({
            config: {
                ...config,
                narrativeChartContext: {
                    name: "vacancies-in-2020",
                    parentChartSlug: "vacancy-rates",
                    parentChartPageUrl:
                        "https://example.org/grapher/vacancy-rates",
                    parentChartQueryParams: { tab: "table" },
                },
            },
            csv,
            columnDefs,
        })
        expect(grapherState.canonicalUrl).toBe(
            "https://example.org/grapher/vacancy-rates?tab=table"
        )
        expect(grapherState.embedUrl).toBe(
            "https://example.org/grapher/vacancy-rates?tab=table"
        )
    })

    it("lets the reader's changes override the parent chart's params", () => {
        const { grapherState } = GrapherLoader.fromCsv({
            config: {
                ...config,
                queryStr: "?tab=table",
                narrativeChartContext: {
                    name: "vacancies-in-2020",
                    parentChartSlug: "vacancy-rates",
                    parentChartPageUrl:
                        "https://example.org/grapher/vacancy-rates",
                    parentChartQueryParams: { tab: "map", time: "2020" },
                },
            },
            csv,
            columnDefs,
        })
        expect(grapherState.canonicalUrl).toBe(
            "https://example.org/grapher/vacancy-rates?tab=table&time=2020"
        )
    })

    it("gives a narrative chart no page of its own, even if the host passes one", () => {
        const { grapherState } = GrapherLoader.fromCsv({
            config: {
                ...config,
                chartPageUrl: "https://example.org/grapher/vacancies-in-2020",
                narrativeChartContext: {
                    name: "vacancies-in-2020",
                    parentChartSlug: "vacancy-rates",
                    parentChartPageUrl:
                        "https://example.org/grapher/vacancy-rates",
                    parentChartQueryParams: { tab: "table" },
                },
            },
            csv,
            columnDefs,
        })
        expect(grapherState.chartPageUrl).toBeUndefined()
        expect(grapherState.isServerSideDownloadAvailable).toBe(false)
    })

    it("takes a chartPageUrl set after construction", () => {
        const { grapherState } = GrapherLoader.fromCsv({
            config,
            csv,
            columnDefs,
        })

        grapherState.chartPageUrl = "https://example.org/vacancies"
        expect(grapherState.canonicalUrl).toBe("https://example.org/vacancies")

        grapherState.chartPageUrl = undefined
        expect(grapherState.canonicalUrl).toBeUndefined()
    })

    it("keeps chartPageUrl through config updates", () => {
        const { grapherState } = GrapherLoader.fromCsv({
            config: {
                ...config,
                chartPageUrl: "https://example.org/vacancies",
            },
            csv,
            columnDefs,
        })

        grapherState.updateFromObject({ ...config, title: "Vacancies" })
        expect(grapherState.canonicalUrl).toBe("https://example.org/vacancies")
    })

    it("applies a chartPageUrl passed to a config update", () => {
        const { grapherState } = GrapherLoader.fromCsv({
            config,
            csv,
            columnDefs,
        })

        grapherState.updateFromObject({
            ...config,
            chartPageUrl: "https://example.org/vacancies",
        })
        expect(grapherState.canonicalUrl).toBe("https://example.org/vacancies")

        grapherState.updateFromObject({ ...config, chartPageUrl: undefined })
        expect(grapherState.canonicalUrl).toBeUndefined()
    })
})

describe("GrapherLoader with selectedEntityColors", () => {
    const colorConfig: GrapherInterface = {
        ...config,
        selectedEntityNames: ["Berlin", "Vienna"],
        selectedEntityColors: { Berlin: "#3360a9", Vienna: "#ed6c2d" },
    }

    const seriesColors = (
        loader: GrapherLoader
    ): Record<string, string | undefined> =>
        Object.fromEntries(
            loader.grapherState.chartState.series.map((series) => [
                series.seriesName,
                series.color,
            ])
        )

    it("colors entities from an inline CSV", () => {
        const loader = GrapherLoader.fromCsv({
            config: colorConfig,
            csv,
            columnDefs,
        })
        expect(seriesColors(loader)).toEqual({
            Berlin: "#3360a9",
            Vienna: "#ed6c2d",
        })
    })

    it("keeps an entity color column the table already has", () => {
        const loader = GrapherLoader.fromTable({
            config: colorConfig,
            data: new OwidTable(
                `entityName,year,vacancy_rate,entityColor
Berlin,2020,1.2,#111111
Vienna,2020,3.8,#222222`,
                [
                    ...columnDefs,
                    { slug: "entityColor", type: ColumnTypeNames.Color },
                ]
            ),
        })
        expect(seriesColors(loader)).toEqual({
            Berlin: "#111111",
            Vienna: "#222222",
        })
    })
})

describe("GrapherLoader with a versioned config", () => {
    it("migrates an outdated config to the latest schema version", () => {
        const { grapherState } = GrapherLoader.fromCsv({
            config: {
                ...config,
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.005.json",
                // v6 replaced `type` with `chartTypes`
                type: "SlopeChart",
            } as GrapherInterface,
            csv,
            columnDefs,
        })

        expect(grapherState.chartTypes).toEqual(["SlopeChart"])
    })
})
