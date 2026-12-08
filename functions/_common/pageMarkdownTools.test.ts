import { expect, it, describe, vi } from "vitest"

import {
    OwidTable,
    SynthesizeNonCountryTable,
} from "@ourworldindata/core-table"
import {
    GrapherState,
    constructGrapherValuesJsonFromTable,
    prepareCalloutTable,
} from "@ourworldindata/grapher"
import {
    ColumnTypeNames,
    DimensionProperty,
    OwidTableSlugs,
    OwidVariableRoundingMode,
    type CoreColumnDef,
    type OwidColumnDef,
    type GrapherValuesJson,
} from "@ourworldindata/types"
import { getRandomNumberGenerator } from "@ourworldindata/utils"
import { extensions } from "./env.js"
import {
    constructPageMarkdown,
    formatValueForQuoting,
    prefersMarkdown,
} from "./pageMarkdownTools.js"

// The image renderer imports font binaries that Vite can't load in tests
vi.mock(import("./grapherRenderer.js"), () => ({}))

function makeGrapherState(overrides: Record<string, unknown> = {}) {
    const table = SynthesizeNonCountryTable({
        columnDefs: [
            {
                slug: "population",
                type: ColumnTypeNames.Population,
                name: "Population",
                sourceName: "Test source",
                descriptionShort:
                    "Measured in [terawatt-hours](#dod:watt-hours).",
                generator: getRandomNumberGenerator(1e7, 1e9),
                growthRateGenerator: getRandomNumberGenerator(-5, 5),
            },
        ],
    })
    return new GrapherState({
        table,
        ySlugs: "population",
        title: "Population",
        subtitle: "Measured in [terawatt-hours](#dod:watt-hours).",
        ...overrides,
    })
}

function makeValues(
    entityName: string,
    startValue: string,
    endValue: string,
    times: { startTime?: number; endTime?: number } = {}
): GrapherValuesJson {
    return {
        entityName,
        startTime: times.startTime ?? 1950,
        endTime: times.endTime ?? 2023,
        columns: {
            population: { name: "Population", unit: "people" },
        },
        startValues: {
            y: [{ columnSlug: "population", formattedValue: startValue }],
        },
        endValues: {
            y: [{ columnSlug: "population", formattedValue: endValue }],
        },
        source: "Test source",
    }
}

describe(constructPageMarkdown, () => {
    it("renders one table row per entity, with the values under their years", () => {
        const grapherState = makeGrapherState()
        const columns = grapherState.tableForDownload.getColumns(["population"])

        const markdown = constructPageMarkdown(
            grapherState,
            columns,
            [makeValues("World", "2.5 billion", "8 billion")],
            ""
        )

        expect(markdown).toContain("## Values shown in this view")
        expect(markdown).toContain("| Entity | 1950 | 2023 |")
        expect(markdown).toContain("| World | 2.5 billion | 8 billion |")
        expect(markdown).toContain("**Population**, in people.")
    })

    it("brackets the year when an entity's series starts or ends off the chart's years", () => {
        const grapherState = makeGrapherState()
        const columns = grapherState.tableForDownload.getColumns(["population"])

        const markdown = constructPageMarkdown(
            grapherState,
            columns,
            [
                makeValues("World", "2.5 billion", "8 billion"),
                makeValues("Oceania", "12 million", "45 million", {
                    startTime: 1970,
                    endTime: 2021,
                }),
            ],
            ""
        )

        // Headings are the chart's years; an entity whose values are from other
        // years says so, so a reader never attributes 1950 to it.
        expect(markdown).toContain("| Entity | 1950 | 2023 |")
        expect(markdown).toContain("| World | 2.5 billion | 8 billion |")
        expect(markdown).toContain(
            "| Oceania | 12 million (1970) | 45 million (2021) |"
        )
        expect(markdown).toContain("A year in brackets")
    })

    it("keeps both columns when the first entity's start and end are one observation", () => {
        const grapherState = makeGrapherState()
        const columns = grapherState.tableForDownload.getColumns(["population"])
        const point = (formattedValue: string, time: number) => ({
            columnSlug: "population",
            formattedValue,
            time,
            formattedTime: String(time),
        })
        const sparse: GrapherValuesJson = {
            ...makeValues("Tuvalu", "", ""),
            startTime: 2000,
            endTime: 2020,
            startValues: { y: [point("9.6 thousand", 2010)] },
            endValues: { y: [point("9.6 thousand", 2010)] },
        }
        const complete: GrapherValuesJson = {
            ...makeValues("World", "", ""),
            startTime: 2000,
            endTime: 2020,
            startValues: { y: [point("6.1 billion", 2000)] },
            endValues: { y: [point("7.8 billion", 2020)] },
        }

        const markdown = constructPageMarkdown(
            grapherState,
            columns,
            [sparse, complete],
            ""
        )

        // The headings are the chart's bounds, not the first entity's
        // observation, so World's 2020 value isn't dropped with a merged column.
        expect(markdown).toContain("| Entity | 2000 | 2020 |")
        expect(markdown).toContain(
            "| Tuvalu | 9.6 thousand (2010) | 9.6 thousand (2010) |"
        )
        expect(markdown).toContain("| World | 6.1 billion | 7.8 billion |")
    })

    it("prints relative-mode values as the chart formats them, with their sign and %", () => {
        const grapherState = makeGrapherState({ stackMode: "relative" })
        expect(grapherState.isRelativeMode).toBe(true)
        const columns = grapherState.tableForDownload.getColumns(["population"])
        const values: GrapherValuesJson = {
            ...makeValues("World", "", ""),
            startValues: {
                y: [
                    {
                        columnSlug: "population",
                        value: 0,
                        formattedValue: "0%",
                    },
                ],
            },
            endValues: {
                y: [
                    {
                        columnSlug: "population",
                        value: 25.3,
                        formattedValue: "+25.3%",
                    },
                ],
            },
        }

        const markdown = constructPageMarkdown(
            grapherState,
            columns,
            [values],
            ""
        )

        // Formatted with the input column, a 25.3% change would read as 25.3
        // people.
        expect(markdown).toContain("| World | 0% | +25.3% |")
    })

    it("puts the extension before the query, exactly once", () => {
        // initGrapher sets manager.baseUrl and queryStr, which is what makes
        // canonicalUrl carry the query in production.
        const grapherState = makeGrapherState({
            manager: {
                baseUrl: "https://ourworldindata.org/grapher/population",
            },
            queryStr: "?country=~USA&time=2000..2023",
        })
        const columns = grapherState.tableForDownload.getColumns(["population"])

        const markdown = constructPageMarkdown(
            grapherState,
            columns,
            [makeValues("World", "2.5 billion", "8 billion")],
            "?country=~USA&time=2000..2023"
        )

        // `canonicalUrl` is baseUrl + queryStr, so naively appending the extension
        // to it produced `/slug?country=~USA.csv?country=~USA`: a URL pointing at
        // the HTML page with a mangled country value. Assert on whole lines, since
        // a substring check passes on that corrupted form too.
        expect(markdown).toContain(
            "- Data URL (CSV format), displayed data: https://ourworldindata.org/grapher/population.csv?country=~USA&time=2000..2023&v=1&csvType=filtered&useColumnShortNames=false"
        )
        expect(markdown).toContain(
            "- Data URL (CSV format), full data: https://ourworldindata.org/grapher/population.csv?v=1&csvType=full&useColumnShortNames=false"
        )
        expect(markdown).not.toMatch(/\?country=~USA[^\s]*\.csv/)
    })

    it("keeps the page's download section, FAQ and update dates, and documents the query grammar", () => {
        const grapherState = makeGrapherState({
            manager: {
                baseUrl: "https://ourworldindata.org/grapher/population",
            },
        })
        const columns = grapherState.tableForDownload.getColumns(["population"])

        const markdown = constructPageMarkdown(
            grapherState,
            columns,
            [makeValues("World", "2.5 billion", "8 billion")],
            ""
        )

        expect(markdown).toContain("## Download")
        expect(markdown).toContain("#### Data API")
        expect(markdown).toContain("#### Query parameters")
        expect(markdown).toContain("ISO 3166-1 alpha-3")
        // The CSV endpoint's rule: without csvType, country= and time= filter
        // the full data, and latest/earliest resolve per entity.
        expect(markdown).toContain(
            "Without `csvType`, `country=` and `time=` restrict the full data"
        )
        expect(markdown).toContain(
            "Without `csvType`, `latest` and `earliest` apply per entity"
        )
        expect(markdown).toContain("#### Code examples")
        expect(markdown).toContain("##### Python with Pandas")
        expect(markdown).toContain(
            'pd.read_csv("https://ourworldindata.org/grapher/population.csv?v=1&csvType=full&useColumnShortNames=false"'
        )
        expect(markdown).toContain("## Frequently asked questions")
        expect(markdown).toContain(
            "#### How did Our World in Data process this data?"
        )
        // The Download section sits between the value tables and the About section,
        // where the page puts it relative to the metadata.
        expect(markdown.indexOf("## Download")).toBeGreaterThan(
            markdown.indexOf("## Latest value for every entity")
        )
        expect(markdown.indexOf("## Download")).toBeLessThan(
            markdown.indexOf("## About this data")
        )
    })

    it("strips detail-on-demand links but keeps their visible label", () => {
        const grapherState = makeGrapherState()
        const columns = grapherState.tableForDownload.getColumns(["population"])

        const markdown = constructPageMarkdown(
            grapherState,
            columns,
            [makeValues("World", "2.5 billion", "8 billion")],
            ""
        )

        expect(markdown).not.toContain("#dod:")
        expect(markdown).toContain("Measured in terawatt-hours.")
    })

    it("lists every entity, not just the ones the chart selects", () => {
        const grapherState = makeGrapherState()
        const columns = grapherState.tableForDownload.getColumns(["population"])

        const markdown = constructPageMarkdown(
            grapherState,
            columns,
            [makeValues("World", "2.5 billion", "8 billion")],
            ""
        )

        expect(markdown).toContain("## Latest value for every entity")
        // SynthesizeNonCountryTable generates entities the chart never selects;
        // the point of this section is that they show up anyway.
        for (const entityName of grapherState.tableForDownload.get("population")
            .uniqEntityNames) {
            expect(markdown).toContain(`| ${entityName} |`)
        }
    })

    it("names the shared year in prose when every entity reports the same one", () => {
        const grapherState = makeGrapherState()
        const columns = grapherState.tableForDownload.getColumns(["population"])

        const markdown = constructPageMarkdown(
            grapherState,
            columns,
            [makeValues("World", "2.5 billion", "8 billion")],
            ""
        )

        // The synthesized table is complete, so every entity shares the end year
        // and a per-row Year column would repeat it for nothing.
        expect(markdown).toMatch(/All entities in \d{4}\./)
        expect(markdown).not.toContain("| Entity | Population | Year |")
    })

    it("headings the About section with the indicator title as text", () => {
        const grapherState = makeGrapherState()
        const columns = grapherState.tableForDownload.getColumns(["population"])

        const markdown = constructPageMarkdown(
            grapherState,
            columns,
            [makeValues("World", "2.5 billion", "8 billion")],
            ""
        )

        // `titlePublicOrDisplayName` is IndicatorTitleWithFragments, so
        // interpolating it directly renders "[object Object]".
        expect(markdown).not.toContain("[object Object]")
        expect(markdown).toContain("### Population")
    })

    it("reads a scatter plot's x indicator from the x datapoint", () => {
        const grapherState = makeGrapherState()
        const columns = grapherState.tableForDownload.getColumns(["population"])

        // constructGrapherValuesJson puts the y series in `points.y` and the x-axis
        // indicator in `points.x`; searching only `y` left every x cell blank.
        const values: GrapherValuesJson = {
            entityName: "World",
            startTime: 1950,
            endTime: 2023,
            columns: {
                population: { name: "Population", unit: "people" },
                gdp: { name: "GDP", unit: "int-$" },
            },
            startValues: {
                y: [
                    { columnSlug: "population", formattedValue: "2.5 billion" },
                ],
                x: { columnSlug: "gdp", formattedValue: "$10 trillion" },
            },
            endValues: {
                y: [{ columnSlug: "population", formattedValue: "8 billion" }],
                x: { columnSlug: "gdp", formattedValue: "$100 trillion" },
            },
            source: "Test source",
        }

        const markdown = constructPageMarkdown(
            grapherState,
            columns,
            [values],
            ""
        )

        expect(markdown).toContain("| World | $10 trillion | $100 trillion |")
    })

    it("formats the time headings of subannual charts as dates", () => {
        const table = new OwidTable(
            [
                ["entityName", "entityCode", "entityId", "day", "population"],
                ["World", "OWID_WRL", 1, 1000, 1],
                ["World", "OWID_WRL", 1, 1007, 2],
            ],
            [
                { slug: "day", type: ColumnTypeNames.Day },
                {
                    slug: "population",
                    type: ColumnTypeNames.Numeric,
                    sourceName: "Test source",
                },
            ]
        )
        const grapherState = new GrapherState({
            table,
            ySlugs: "population",
            title: "Population",
        })
        const columns = grapherState.tableForDownload.getColumns(["population"])

        // On a daily chart Time is a day offset from the epoch, so joining the raw
        // numbers produced headings like "1000" instead of a date.
        const values: GrapherValuesJson = {
            entityName: "World",
            startTime: 1000,
            endTime: 1007,
            columns: { population: { name: "Population", unit: "people" } },
            startValues: {
                y: [
                    {
                        columnSlug: "population",
                        formattedValue: "1",
                        formattedTime: "Oct 17, 2022",
                    },
                ],
            },
            endValues: {
                y: [
                    {
                        columnSlug: "population",
                        formattedValue: "2",
                        formattedTime: "Oct 24, 2022",
                    },
                ],
            },
            source: "Test source",
        }

        const markdown = constructPageMarkdown(
            grapherState,
            columns,
            [values],
            ""
        )

        expect(markdown).toContain("| Entity | Oct 17, 2022 | Oct 24, 2022 |")
        expect(markdown).not.toContain("| 1000 |")
    })

    it("omits the values section rather than emitting an empty table", () => {
        const grapherState = makeGrapherState()
        const columns = grapherState.tableForDownload.getColumns(["population"])

        const markdown = constructPageMarkdown(
            grapherState,
            columns,
            [{ source: "Test source" }],
            ""
        )

        expect(markdown).not.toContain("## Values shown in this view")
        expect(markdown).toContain("## Download")
    })
})

describe(formatValueForQuoting, () => {
    // The chart's own formatting rounds to what reads well next to the line; an
    // agent quoting a value has no line, so it needs enough digits to be right
    // and never a "<1"-style bound instead of a number.
    const columnWith = (def: Partial<CoreColumnDef>) =>
        new OwidTable(
            [
                [OwidTableSlugs.EntityName, OwidTableSlugs.Year, "value"],
                ["World", 2000, 1],
            ],
            [{ slug: "value", type: ColumnTypeNames.Numeric, ...def }]
        ).get("value")

    const noDecimals = columnWith({ display: { numDecimalPlaces: 0 } })
    const twoDecimals = columnWith({ display: { numDecimalPlaces: 2 } })
    const fourSigFigs = columnWith({
        display: {
            roundingMode: OwidVariableRoundingMode.significantFigures,
            numSignificantFigures: 4,
        },
    })
    const threeSigFigs = columnWith({
        display: {
            roundingMode: OwidVariableRoundingMode.significantFigures,
            numSignificantFigures: 3,
            numDecimalPlaces: 2,
        },
    })
    const percent = columnWith({ type: ColumnTypeNames.Percentage })
    const percentShortUnit = columnWith({ shortUnit: "%" })
    const dollarShortUnit = columnWith({
        shortUnit: "$",
        display: { numDecimalPlaces: 0 },
    })
    const tonnesShortUnit = columnWith({ shortUnit: "t" })

    it.each([
        // A chart configured with no decimals still yields three significant figures.
        ["no decimals, UK consumption emissions", noDecimals, 7.1483, "7.15"],
        [
            "no decimals, below 1 (the chart says <1)",
            noDecimals,
            0.6812,
            "0.681",
        ],
        ["no decimals, far below 1", noDecimals, 0.004, "0.004"],
        ["no decimals, zero", noDecimals, 0, "0"],
        ["no decimals, negative", noDecimals, -3.4567, "-3.46"],
        ["no decimals, thousands", noDecimals, 1234.567, "1,235"],
        // Written out, not "8.09 billion".
        ["no decimals, billions", noDecimals, 8091734930, "8,091,734,930"],
        // The chart's own decimals are a floor, not replaced by 3 sig figs.
        ["two decimals, kept", twoDecimals, 12.3456, "12.35"],
        ["two decimals, trailing zero trimmed", twoDecimals, 4.6012, "4.6"],
        // A sig-fig column keeps its own count when that's more than three.
        ["four sig figs", fourSigFigs, 7.14839, "7.148"],
        ["four sig figs, small", fourSigFigs, 0.00123456, "0.001235"],
        ["four sig figs, large", fourSigFigs, 123456.7, "123,457"],
        // formatValue caps sig-fig values below 1 at numDecimalPlaces and then
        // prints "<0.01"; quoting must not.
        ["sig figs capped at two decimals", threeSigFigs, 0.004, "0.004"],
        // The column's own formatter still adds its symbol.
        ["percent", percent, 45.678, "45.68%"],
        // Indicators are numeric columns with a short unit; one short enough to
        // be part of the number stays on it, a longer one is left to the label.
        ["percent short unit", percentShortUnit, 45.2, "45.2%"],
        ["dollar short unit", dollarShortUnit, 15234.4, "$15,234"],
        ["other short unit", tonnesShortUnit, 7.1483, "7.15"],
    ])("%s: %s", (_name, column, value, expected) => {
        expect(formatValueForQuoting(column, value)).toBe(expected)
    })

    it("leaves non-numeric values to the column", () => {
        expect(formatValueForQuoting(noDecimals, "High")).toBe(
            noDecimals.formatValue("High")
        )
    })
})

/**
 * A two-indicator chart modelled on prod-cons-co2-per-capita. Its slugs are
 * variable ids that sort the other way round from the chart's order, its second
 * indicator is configured with no decimals, and the first one's legend name
 * ("Territorial emissions") differs from its title.
 */
function makeEmissionsChart(overrides: Partial<OwidColumnDef> = {}) {
    const common = {
        type: ColumnTypeNames.Numeric,
        unit: "tonnes per person",
        shortUnit: "t",
        sourceName: "Global Carbon Project",
        ...overrides,
    }
    const table = new OwidTable(
        [
            [
                OwidTableSlugs.EntityName,
                OwidTableSlugs.EntityCode,
                OwidTableSlugs.Year,
                "1356786",
                "1356730",
            ],
            ["United Kingdom", "GBR", 1990, 10.4912, 12.2381],
            ["United Kingdom", "GBR", 2024, 4.6012, 7.1483],
            ["India", "IND", 1990, 0.6812, 0.5794],
            ["India", "IND", 2024, 2.1934, 1.8722],
        ],
        [
            {
                ...common,
                slug: "1356786",
                name: "Annual CO₂ emissions (per capita)",
                display: { name: "Territorial emissions", numDecimalPlaces: 2 },
                presentation: { titlePublic: "CO₂ emissions per capita" },
            },
            {
                ...common,
                slug: "1356730",
                name: "Per capita consumption-based CO₂ emissions",
                display: {
                    name: "Consumption-based emissions",
                    numDecimalPlaces: 0,
                },
            },
        ]
    )
    return new GrapherState({
        table,
        // Dimensions rather than ySlugs: prepareCalloutTable rebuilds the chart
        // from its config, which is where the handler reads the y columns from.
        dimensions: [
            { property: DimensionProperty.y, variableId: 1356786 },
            { property: DimensionProperty.y, variableId: 1356730 },
        ],
        selectedEntityNames: ["United Kingdom", "India"],
        title: "Territorial vs. consumption-based CO₂ emissions per capita",
        manager: {
            baseUrl:
                "https://ourworldindata.org/grapher/prod-cons-co2-per-capita",
        },
    })
}

/** The selected-entity values, built the way fetchMarkdownForGrapher builds them. */
function valuesFor(grapherState: GrapherState): GrapherValuesJson[] {
    const prepared = prepareCalloutTable(grapherState.inputTable, {
        ...grapherState.object,
        minTime: grapherState.startTime,
        maxTime: grapherState.endTime,
    })
    return grapherState.selection.selectedEntityNames.map((entityName) =>
        constructGrapherValuesJsonFromTable(prepared, entityName)
    )
}

function sectionOf(markdown: string, heading: string): string {
    const start = markdown.indexOf(heading)
    const end = markdown.indexOf("\n## ", start + heading.length)
    return markdown.slice(start, end === -1 ? undefined : end).trim()
}

describe("a chart with several indicators", () => {
    const grapherState = makeEmissionsChart()
    const markdown = constructPageMarkdown(
        grapherState,
        grapherState.inputTable.getColumns(["1356786", "1356730"]),
        valuesFor(grapherState),
        ""
    )

    it("labels each selected-values table with its indicator, in the chart's order, at quotable precision", () => {
        expect(sectionOf(markdown, "## Values shown in this view")).toBe(
            [
                "## Values shown in this view",
                "",
                "Values at the years the chart starts and ends on. A year in brackets means that entity's data begins or ends there instead, and the value is from that year.",
                "",
                "**Territorial emissions** (CO₂ emissions per capita), in tonnes per person.",
                "",
                "| Entity | 1990 | 2024 |",
                "| --- | ---: | ---: |",
                "| United Kingdom | 10.49 | 4.6 |",
                "| India | 0.681 | 2.19 |",
                "",
                "**Consumption-based emissions**, in tonnes per person.",
                "",
                "| Entity | 1990 | 2024 |",
                "| --- | ---: | ---: |",
                // The chart shows these as 12, 7, <1 and 2.
                "| United Kingdom | 12.2 | 7.15 |",
                "| India | 0.579 | 1.87 |",
            ].join("\n")
        )
    })

    it("labels the latest-value table with the same name", () => {
        const section = sectionOf(markdown, "## Latest value for every entity")
        expect(section).toContain(
            "only **Territorial emissions** is tabulated here"
        )
        expect(section).toContain(
            [
                "**Territorial emissions** (CO₂ emissions per capita), in tonnes per person.",
                "",
                "| Entity | Territorial emissions |",
                "| --- | ---: |",
                "| India | 2.19 |",
                "| United Kingdom | 4.6 |",
            ].join("\n")
        )
    })
})

describe("an entity whose series starts after the chart does", () => {
    it("brackets the year its value is really from, on the batch values path", () => {
        // prepareCalloutTable reports the chart's resolved bounds as every
        // entity's start and end time, so only the datapoint's own time says that
        // Oceania's first value is from 2000, not the 1990 in the heading.
        const table = new OwidTable(
            [
                [OwidTableSlugs.EntityName, OwidTableSlugs.Year, "123"],
                ["World", 1990, 64.03],
                ["World", 2024, 73.31],
                ["Oceania", 2000, 74.42],
                ["Oceania", 2024, 79.14],
            ],
            [
                {
                    slug: "123",
                    type: ColumnTypeNames.Numeric,
                    name: "Life expectancy",
                    unit: "years",
                    display: { numDecimalPlaces: 1 },
                },
            ]
        )
        const grapherState = new GrapherState({
            table,
            dimensions: [{ property: DimensionProperty.y, variableId: 123 }],
            selectedEntityNames: ["World", "Oceania"],
        })

        const markdown = constructPageMarkdown(
            grapherState,
            [],
            valuesFor(grapherState),
            ""
        )

        expect(markdown).toContain(
            [
                "| Entity | 1990 | 2024 |",
                "| --- | ---: | ---: |",
                "| World | 64 | 73.3 |",
                "| Oceania | 74.4 (2000) | 79.1 |",
            ].join("\n")
        )
    })
})

describe("the data-access lines", () => {
    it("sit above the value tables and give a CSV template with exactly one country= and time=", () => {
        const grapherState = makeEmissionsChart()
        const markdown = constructPageMarkdown(
            grapherState,
            grapherState.inputTable.getColumns(["1356786"]),
            valuesFor(grapherState),
            // A view that already selects countries must not leak into the
            // template, or the URL would carry two country= parameters.
            "?country=~GBR~IND"
        )

        const template =
            "- Chosen entities and years: https://ourworldindata.org/grapher/prod-cons-co2-per-capita.csv?v=1&useColumnShortNames=false&country=~USA~FRA&time=1990..2023 — `country=` takes tilde-separated ISO 3166-1 alpha-3 codes (OWID_WRL for World) and `time=` a year, a range or `latest`. Leave one out to keep every entity or every year; `time=latest` gives each entity its own most recent year."
        expect(markdown).toContain(template)
        expect(markdown).toContain(
            "- Every entity and year: https://ourworldindata.org/grapher/prod-cons-co2-per-capita.csv?v=1&csvType=full&useColumnShortNames=false"
        )
        expect(markdown.indexOf(template)).toBeLessThan(
            markdown.indexOf("## Values shown in this view")
        )
    })

    it("keep a multi-dimensional view's choices, which pick the data", () => {
        const grapherState = makeEmissionsChart()
        const markdown = constructPageMarkdown(
            grapherState,
            grapherState.inputTable.getColumns(["1356786"]),
            valuesFor(grapherState),
            "?sex=girls&country=~GBR~IND"
        )

        const base =
            "https://ourworldindata.org/grapher/prod-cons-co2-per-capita"
        // Without sex=girls these fetch the default view's data.
        expect(markdown).toContain(
            `- Chosen entities and years: ${base}.csv?sex=girls&v=1&useColumnShortNames=false&country=~USA~FRA&time=1990..2023`
        )
        expect(markdown).toContain(
            `- Every entity and year: ${base}.csv?sex=girls&v=1&csvType=full&useColumnShortNames=false`
        )
        expect(markdown).toContain(
            `- Full data, every entity and year: ${base}.zip?sex=girls&v=1&csvType=full`
        )
        expect(markdown).toContain(
            `- Metadata URL (JSON format): ${base}.metadata.json?sex=girls&v=1`
        )
        expect(markdown).not.toContain(
            "csvType=full&useColumnShortNames=false&country"
        )
    })
})

describe("a chart whose data can't be redistributed", () => {
    const grapherState = makeEmissionsChart({
        nonRedistributable: true,
        sourceLink: "https://vizhub.healthdata.org/gbd-results/",
    })
    const markdown = constructPageMarkdown(
        grapherState,
        grapherState.inputTable.getColumns(["1356786", "1356730"]),
        // Even if handed values, the document must not print them.
        valuesFor(grapherState),
        "?country=~GBR"
    )

    it("says so before any section, and points at the interactive chart", () => {
        const notice = markdown.indexOf(
            "**This chart's values can't be shown as text or downloaded.**"
        )
        expect(notice).toBeGreaterThan(-1)
        expect(notice).toBeLessThan(markdown.indexOf("\n## "))
        expect(markdown).toContain(
            "The interactive chart is the only way to see the values: https://ourworldindata.org/grapher/prod-cons-co2-per-capita?country=~GBR"
        )
        expect(markdown).toContain(
            "For the data itself, see the data publisher's website: https://vizhub.healthdata.org/gbd-results/"
        )
    })

    it("carries no values and no data links", () => {
        expect(markdown).not.toMatch(/^\|/m)
        for (const value of ["10.49", "4.6", "7.15", "2.19"])
            expect(markdown).not.toContain(value)
        for (const endpoint of [
            ".csv",
            ".zip",
            ".values.json",
            ".metadata.json",
        ])
            expect(markdown).not.toContain(endpoint)
        expect(markdown).not.toContain("## Download")
    })

    it("keeps the chart's text and sources", () => {
        expect(markdown).toMatch(
            /^# Territorial vs\. consumption-based CO₂ emissions per capita\n/
        )
        expect(markdown).toContain("## About this data")
        expect(markdown).toContain("Global Carbon Project")
    })
})

describe("the .md extension alongside .readme.md", () => {
    // redirectTools builds this regex from `Object.values(extensions)`, so the
    // order of that object decides whether `.readme.md` keeps its own suffix.
    it("still splits .readme.md as the readme extension", () => {
        const allExtensions = Object.values(extensions)
            .map((ext) => ext.replace(".", "\\."))
            .join("|")
        const regex = new RegExp(
            `^(?<slug>.*?)(?<extension>${allExtensions})?$`
        )

        const match = "life-expectancy.readme.md".match(regex)
        expect(match?.groups?.slug).toBe("life-expectancy")
        expect(match?.groups?.extension).toBe(extensions.readme)
    })

    it("splits a plain .md URL as the markdown extension", () => {
        const allExtensions = Object.values(extensions)
            .map((ext) => ext.replace(".", "\\."))
            .join("|")
        const regex = new RegExp(
            `^(?<slug>.*?)(?<extension>${allExtensions})?$`
        )

        const match = "life-expectancy.md".match(regex)
        expect(match?.groups?.slug).toBe("life-expectancy")
        expect(match?.groups?.extension).toBe(extensions.markdown)
    })
})

describe(prefersMarkdown, () => {
    it("is false for a browser, which asks for HTML and never markdown", () => {
        expect(
            prefersMarkdown(
                "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8"
            )
        ).toBe(false)
    })

    it("is true for an agent fetcher that lists markdown first", () => {
        expect(prefersMarkdown("text/markdown, text/html, */*")).toBe(true)
    })

    it("is true when markdown is the only type asked for", () => {
        expect(prefersMarkdown("text/markdown")).toBe(true)
    })

    it("respects q-values over list order", () => {
        expect(prefersMarkdown("text/html;q=0.8, text/markdown")).toBe(true)
        expect(prefersMarkdown("text/markdown;q=0.5, text/html")).toBe(false)
    })

    it("lets HTML win when it is listed before markdown at equal weight", () => {
        expect(prefersMarkdown("text/html, text/markdown")).toBe(false)
    })

    it("is false for wildcards, an empty header or no header", () => {
        expect(prefersMarkdown("*/*")).toBe(false)
        expect(prefersMarkdown("")).toBe(false)
        expect(prefersMarkdown(null)).toBe(false)
        expect(prefersMarkdown(undefined)).toBe(false)
    })
})
