import { expect, it, describe } from "vitest"
import {
    DataPageDataV2,
    DimensionProperty,
    GrapherInterface,
} from "@ourworldindata/types"
import {
    ChartIndicatorWithMetadata,
    ChartIndicator,
    arrangeIndicatorPanes,
    getIndicatorSwitcherOptions,
    getUnitAsCharted,
    getChartIndicators,
    putPrimaryIndicatorFirst,
} from "./indicatorPanes.js"

const LIFE_EXPECTANCY = 1
const GDP = 2
const POPULATION = 3
const REGION = 4

const scatterPlot: GrapherInterface = {
    chartTypes: ["ScatterPlot"],
    dimensions: [
        { property: DimensionProperty.color, variableId: REGION },
        { property: DimensionProperty.x, variableId: GDP },
        { property: DimensionProperty.y, variableId: LIFE_EXPECTANCY },
        { property: DimensionProperty.size, variableId: POPULATION },
    ],
}

describe(getChartIndicators, () => {
    it("gives every y-indicator of a chart a pane, in the chart's order", () => {
        const panes = getChartIndicators({
            chartTypes: ["LineChart"],
            dimensions: [
                { property: DimensionProperty.y, variableId: GDP },
                { property: DimensionProperty.y, variableId: POPULATION },
                // The same indicator twice gets one pane
                { property: DimensionProperty.y, variableId: GDP },
            ],
        })
        expect(panes).toEqual([{ variableId: GDP }, { variableId: POPULATION }])
    })

    it("orders a scatter plot's panes y, x, size, colour", () => {
        expect(getChartIndicators(scatterPlot)).toEqual([
            { variableId: LIFE_EXPECTANCY },
            { variableId: GDP },
            { variableId: POPULATION, auxiliaryRole: "size" },
            { variableId: REGION, auxiliaryRole: "color" },
        ])
    })

    it("gives the x-indicator of a chart that isn't a scatter plot no pane", () => {
        const panes = getChartIndicators({
            chartTypes: ["Marimekko"],
            dimensions: [
                { property: DimensionProperty.y, variableId: LIFE_EXPECTANCY },
                { property: DimensionProperty.x, variableId: POPULATION },
            ],
        })
        expect(panes).toEqual([{ variableId: LIFE_EXPECTANCY }])
    })

    it("takes the chart's name and unit for an indicator, unless they are blank", () => {
        const panes = getChartIndicators({
            chartTypes: ["LineChart"],
            dimensions: [
                {
                    property: DimensionProperty.y,
                    variableId: LIFE_EXPECTANCY,
                    display: { name: "  ", unit: "" },
                },
                {
                    property: DimensionProperty.y,
                    variableId: GDP,
                    display: {
                        name: "GDP per capita",
                        unit: "$",
                        conversionFactor: 1000,
                    },
                },
            ],
        })
        expect(panes).toEqual([
            { variableId: LIFE_EXPECTANCY },
            {
                variableId: GDP,
                chartDimensionName: "GDP per capita",
                chartUnit: "$",
                chartConversionFactor: 1000,
            },
        ])
    })
})

describe(getUnitAsCharted, () => {
    const energy = { unit: "kg of oil equivalent" }
    type Indicator = Parameters<typeof getUnitAsCharted>[0]

    it.each<[string, Indicator, Partial<ChartIndicator>, string]>([
        ["the indicator's unit", energy, {}, "kg of oil equivalent"],
        [
            "the chart's unit where it has one",
            energy,
            { chartUnit: "kgoe" },
            "kgoe",
        ],
        [
            "what the chart converts the values to",
            energy,
            { chartUnit: "kWh", chartConversionFactor: 11.63 },
            "kWh (converted from kg of oil equivalent, ×11.63)",
        ],
        [
            "that the chart multiplies the values, under the same unit",
            energy,
            { chartConversionFactor: 1_000_000 },
            "kg of oil equivalent (original data ×1,000,000)",
        ],
        [
            "a unit written in parentheses without them",
            { unit: "(1970 = 1)" },
            { chartConversionFactor: 100 },
            "1970 = 1 (original data ×100)",
        ],
        [
            "no conversion the indicator's own unit already accounts for",
            { unit: "%", unitConversionFactor: 100 },
            { chartConversionFactor: 100 },
            "%",
        ],
    ])("gives %s", (_case, indicator, chart, unit) => {
        expect(getUnitAsCharted(indicator, { variableId: GDP, ...chart })).toBe(
            unit
        )
    })
})

describe(putPrimaryIndicatorFirst, () => {
    it("moves the primary indicator's pane to the front, or gives it one", () => {
        expect(
            putPrimaryIndicatorFirst(getChartIndicators(scatterPlot), GDP)
        ).toEqual([
            { variableId: GDP },
            { variableId: LIFE_EXPECTANCY },
            { variableId: POPULATION, auxiliaryRole: "size" },
            { variableId: REGION, auxiliaryRole: "color" },
        ])
        // A page's primary indicator needn't be one the chart plots
        expect(putPrimaryIndicatorFirst([{ variableId: GDP }], REGION)).toEqual(
            [{ variableId: REGION }, { variableId: GDP }]
        )
    })
})

const loadedPane = (
    datapageData: Partial<DataPageDataV2> = {},
    chartIndicator: Partial<ChartIndicator> = {},
    naming: Pick<
        ChartIndicatorWithMetadata,
        "isProjection" | "variableName"
    > = {
        isProjection: false,
    }
): ChartIndicatorWithMetadata => ({
    ...naming,
    chartIndicator: { variableId: POPULATION, ...chartIndicator },
    datapageData: {
        status: "draft",
        title: { title: "Population" },
        attributions: ["UN (2024)"],
        origins: [{ producer: "UN", title: "World Population Prospects" }],
        dateRange: "1950-2023",
        lastUpdated: "2024-07-12",
        source: undefined,
        relatedCharts: [],
        relatedResearch: [],
        chartConfig: { title: "Population and GDP" },
        ...datapageData,
    },
    faqEntries: { faqs: [] },
})

describe(getIndicatorSwitcherOptions, () => {
    const getLabels = (panes: ChartIndicatorWithMetadata[]): string[] =>
        getIndicatorSwitcherOptions(panes).map((option) => option.label)

    it("leaves out title variants when the names differ", () => {
        const options = getIndicatorSwitcherOptions([
            loadedPane({
                title: { title: "Life expectancy" },
                titleVariant: "Long-run data",
            }),
            loadedPane(
                { titleVariant: "Long-run data" },
                { auxiliaryRole: "size" }
            ),
        ])
        expect(options).toEqual([
            { label: "Life expectancy", isAuxiliary: false },
            { label: "Population (size)", isAuxiliary: true },
        ])
    })

    it("doesn't tell two indicators apart with a third one's name", () => {
        expect(
            getLabels([
                loadedPane(
                    { title: { title: "Births, estimates" } },
                    { chartDimensionName: "Rate" }
                ),
                loadedPane(
                    { title: { title: "Births, projections" } },
                    { chartDimensionName: "Rate", chartIsProjection: true },
                    { isProjection: true }
                ),
                loadedPane(
                    { title: { title: "Deaths" } },
                    { chartDimensionName: "Rate (projection)" }
                ),
            ])
        ).toEqual([
            "Births, estimates",
            "Births, projections",
            "Rate (projection)",
        ])
    })

    it("adds the title variant to names that would otherwise repeat", () => {
        expect(
            getLabels([
                loadedPane(),
                loadedPane({
                    titleVariant: "with medium scenario projections",
                }),
                loadedPane({ title: { title: "Population peak status" } }),
            ])
        ).toEqual([
            "Population",
            "Population – with medium scenario projections",
            "Population peak status",
        ])
    })

    it("prefers the chart's own name for an indicator", () => {
        expect(
            getLabels([
                loadedPane({}, { chartDimensionName: "Women" }),
                loadedPane({}, { chartDimensionName: "Men" }),
            ])
        ).toEqual(["Women", "Men"])
    })

    it("marks the projection where a chart names it as its estimate", () => {
        const degurba = { titleVariant: "DEGURBA" }
        const cities = { chartDimensionName: "Cities" }
        expect(
            getLabels([
                loadedPane(degurba, cities),
                loadedPane(degurba, cities, { isProjection: true }),
                loadedPane(degurba, { chartDimensionName: "Towns" }),
            ])
        ).toEqual(["Cities", "Cities (projection)", "Towns"])
    })

    it("falls back on the indicators' own titles, then on their catalog names", () => {
        const netMigration = { chartDimensionName: "Net migration" }
        expect(
            getLabels([
                loadedPane(
                    { title: { title: "Net migration to England" } },
                    netMigration
                ),
                loadedPane(
                    { title: { title: "Net migration to the UK" } },
                    netMigration
                ),
            ])
        ).toEqual(["Net migration to England", "Net migration to the UK"])

        const mean = { title: { title: "Mean" } }
        expect(
            getLabels([
                loadedPane(
                    mean,
                    {},
                    {
                        isProjection: false,
                        variableName: "Mean (2021 prices)",
                    }
                ),
                loadedPane(
                    mean,
                    {},
                    {
                        isProjection: false,
                        variableName: "Mean (2017 prices)",
                    }
                ),
            ])
        ).toEqual(["Mean (2021 prices)", "Mean (2017 prices)"])
    })

    it("leaves entries alike when nothing tells them apart", () => {
        expect(getLabels([loadedPane(), loadedPane()])).toEqual([
            "Population",
            "Population",
        ])
    })
})

describe(arrangeIndicatorPanes, () => {
    const population = loadedPane()
    const gdp = loadedPane({
        title: { title: "GDP" },
        // Sources that differ keep the panes apart
        origins: [{ producer: "World Bank" }],
    })
    const chartTitle = "Population and GDP"

    it("gives a lone indicator's pane no metadata for several", () => {
        expect(arrangeIndicatorPanes([population], { chartTitle })).toEqual({
            datapageData: population.datapageData,
            faqEntries: population.faqEntries,
        })
    })

    it("stitches panes that agree into the page's own", () => {
        const births = loadedPane({
            title: { title: "Births" },
            unit: "births",
        })
        const { datapageData, multiIndicatorMetadata } = arrangeIndicatorPanes(
            [loadedPane({ unit: "people" }), births],
            { chartTitle }
        )
        expect(multiIndicatorMetadata).toMatchObject({
            type: "stitched",
            indicatorList: [
                { label: "Population", unit: "people" },
                { label: "Births", unit: "births" },
            ],
        })
        expect(datapageData.unit).toBeUndefined()
        // What belongs to the page stays on it
        expect(datapageData.chartConfig).toEqual(
            population.datapageData.chartConfig
        )
    })

    it("keeps a pane for each indicator when they can't be stitched", () => {
        const { datapageData, multiIndicatorMetadata } = arrangeIndicatorPanes(
            [population, gdp],
            { chartTitle }
        )
        expect(datapageData).toBe(population.datapageData)
        expect(multiIndicatorMetadata).toMatchObject({
            type: "switcher",
            options: [{ label: "Population" }, { label: "GDP" }],
            additionalPanes: [{ metadata: { title: { title: "GDP" } } }],
        })
    })

    it("sends the browser only one copy of what belongs to the page", () => {
        const topic = (topicTag: string): DataPageDataV2["primaryTopic"] => ({
            topicTag,
            citation: `Example author (2024) - “${topicTag}”`,
        })
        const { datapageData, multiIndicatorMetadata } = arrangeIndicatorPanes(
            [
                loadedPane({ primaryTopic: topic("Population Growth") }),
                loadedPane({
                    ...gdp.datapageData,
                    primaryTopic: topic("Economic Growth"),
                }),
            ],
            { chartTitle }
        )
        const [additionalPane] =
            multiIndicatorMetadata?.type === "switcher"
                ? multiIndicatorMetadata.additionalPanes
                : []
        expect(additionalPane.metadata).not.toHaveProperty("chartConfig")
        expect(additionalPane.metadata).not.toHaveProperty("relatedCharts")
        // The page is part of one publication, its primary indicator's
        expect(additionalPane.metadata).not.toHaveProperty("primaryTopic")
        expect(datapageData.primaryTopic?.topicTag).toBe("Population Growth")
    })

    it("credits an indicator with no origins by its legacy source", () => {
        const census = loadedPane({
            title: { title: "Births" },
            origins: [],
            source: { id: 1, name: "US Census Bureau" },
        })
        expect(
            arrangeIndicatorPanes([population, census], { chartTitle })
                .multiIndicatorMetadata?.citedPage.producers
        ).toEqual(["UN", "US Census Bureau"])
    })

    it("cites the page by the chart's title and every indicator's producers", () => {
        expect(
            arrangeIndicatorPanes([population, gdp], { chartTitle })
                .multiIndicatorMetadata?.citedPage
        ).toEqual({ title: chartTitle, producers: ["UN", "World Bank"] })
        // A chart without a title is cited by its primary indicator's
        expect(
            arrangeIndicatorPanes([population, gdp], { chartTitle: undefined })
                .multiIndicatorMetadata?.citedPage.title
        ).toBe("Population")
    })
})
