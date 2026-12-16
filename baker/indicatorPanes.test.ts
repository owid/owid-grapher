import { expect, it, describe } from "vitest"
import {
    DataPageDataV2,
    DimensionProperty,
    GrapherInterface,
} from "@ourworldindata/types"
import {
    LoadedIndicatorPane,
    PlannedIndicatorPane,
    arrangeIndicatorPanes,
    getIndicatorSwitcherOptions,
    hasMultipleIndicators,
    planIndicatorPanes,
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

describe(planIndicatorPanes, () => {
    it("gives every y-indicator of a chart a pane, in the chart's order", () => {
        const panes = planIndicatorPanes({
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
        expect(planIndicatorPanes(scatterPlot)).toEqual([
            { variableId: LIFE_EXPECTANCY },
            { variableId: GDP },
            { variableId: POPULATION, auxiliaryRole: "size" },
            { variableId: REGION, auxiliaryRole: "color" },
        ])
    })

    it("documents a size indicator that is also on an axis by its axis pane", () => {
        const panes = planIndicatorPanes({
            chartTypes: ["ScatterPlot"],
            dimensions: [
                { property: DimensionProperty.y, variableId: LIFE_EXPECTANCY },
                { property: DimensionProperty.x, variableId: GDP },
                { property: DimensionProperty.size, variableId: GDP },
            ],
        })
        expect(panes).toEqual([
            { variableId: LIFE_EXPECTANCY },
            { variableId: GDP },
        ])
    })

    it("gives the x-indicator of a chart that isn't a scatter plot no pane", () => {
        const panes = planIndicatorPanes({
            chartTypes: ["Marimekko"],
            dimensions: [
                { property: DimensionProperty.y, variableId: LIFE_EXPECTANCY },
                { property: DimensionProperty.x, variableId: POPULATION },
            ],
        })
        expect(panes).toEqual([{ variableId: LIFE_EXPECTANCY }])
    })

    it("takes the chart's name for an indicator, unless it is blank", () => {
        const panes = planIndicatorPanes({
            chartTypes: ["LineChart"],
            dimensions: [
                {
                    property: DimensionProperty.y,
                    variableId: LIFE_EXPECTANCY,
                    display: { name: "  " },
                },
                {
                    property: DimensionProperty.y,
                    variableId: GDP,
                    display: { name: "GDP per capita" },
                },
            ],
        })
        expect(panes).toEqual([
            { variableId: LIFE_EXPECTANCY },
            { variableId: GDP, chartDimensionName: "GDP per capita" },
        ])
    })
})

describe(hasMultipleIndicators, () => {
    it("is false of a chart whose only other indicator has no pane", () => {
        expect(hasMultipleIndicators(scatterPlot)).toBe(true)
        expect(
            hasMultipleIndicators({ ...scatterPlot, chartTypes: ["Marimekko"] })
        ).toBe(false)
    })
})

describe(putPrimaryIndicatorFirst, () => {
    it("moves the primary indicator's pane to the front, and keeps the rest in order", () => {
        const panes = putPrimaryIndicatorFirst(
            planIndicatorPanes(scatterPlot),
            POPULATION
        )
        expect(panes).toEqual([
            { variableId: POPULATION, auxiliaryRole: "size" },
            { variableId: LIFE_EXPECTANCY },
            { variableId: GDP },
            { variableId: REGION, auxiliaryRole: "color" },
        ])
    })

    it("gives a primary indicator the chart doesn't plan a pane for one of its own", () => {
        expect(putPrimaryIndicatorFirst([{ variableId: GDP }], REGION)).toEqual(
            [{ variableId: REGION }, { variableId: GDP }]
        )
    })
})

const loadedPane = (
    datapageData: Partial<DataPageDataV2> = {},
    plan: Partial<PlannedIndicatorPane> = {}
): LoadedIndicatorPane => ({
    plan: { variableId: POPULATION, ...plan },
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
    const getLabels = (panes: LoadedIndicatorPane[]): string[] =>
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

    it("doesn't count a name as repeated when the roles tell it apart", () => {
        expect(
            getLabels([
                loadedPane({ titleVariant: "historical" }),
                loadedPane(
                    { titleVariant: "projected" },
                    { auxiliaryRole: "size" }
                ),
            ])
        ).toEqual(["Population", "Population (size)"])
    })

    it("prefers the chart's own name for an indicator", () => {
        expect(
            getLabels([
                loadedPane({}, { chartDimensionName: "Women" }),
                loadedPane({}, { chartDimensionName: "Men" }),
            ])
        ).toEqual(["Women", "Men"])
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
        const { multiIndicatorMetadata } = arrangeIndicatorPanes(
            [population, gdp],
            { chartTitle }
        )
        const [additionalPane] =
            multiIndicatorMetadata?.type === "switcher"
                ? multiIndicatorMetadata.additionalPanes
                : []
        expect(additionalPane.metadata).not.toHaveProperty("chartConfig")
        expect(additionalPane.metadata).not.toHaveProperty("relatedCharts")
    })

    it("leaves the publication the page is part of to the page", () => {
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
        expect(datapageData.primaryTopic?.topicTag).toBe("Population Growth")
        const [additionalPane] =
            multiIndicatorMetadata?.type === "switcher"
                ? multiIndicatorMetadata.additionalPanes
                : []
        expect(additionalPane.metadata).not.toHaveProperty("primaryTopic")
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
