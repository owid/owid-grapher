import * as _ from "lodash-es"
import { expect, it, describe } from "vitest"
import {
    ChartLabelMode,
    GRAPHER_CHART_TYPES,
    EntitySelectionMode,
    GRAPHER_TAB_CONFIG_OPTIONS,
    GrapherTabConfigOption,
    ScaleType,
    GrapherInterface,
    GrapherQueryParams,
    LegacyGrapherInterface,
    LegacyGrapherQueryParams,
    GRAPHER_TAB_NAMES,
    OwidChartDimensionInterface,
    GRAPHER_TAB_QUERY_PARAMS,
    TimeInterval,
    StackMode,
    FacetStrategy,
    GrapherChartType,
    GrapherTabName,
    MultipleOwidVariableDataDimensionsMap,
    CoreValueType,
    PeerCountryStrategy,
    OwidVariableDimensions,
} from "@ourworldindata/types"
import {
    TimeBoundValue,
    TimeBound,
    TimeBounds,
    queryParamsToStr,
    ColumnTypeNames,
    Url,
    DimensionProperty,
    Bounds,
} from "@ourworldindata/utils"
import {
    SampleColumnSlugs,
    SynthesizeGDPTable,
    OwidTable,
    ErrorValueTypes,
    numericDefs,
    yearDef,
} from "@ourworldindata/core-table"
import { legacyToCurrentGrapherQueryParams } from "./GrapherUrlMigrations"
import { setSelectedEntityNamesParam } from "./EntityUrlBuilder"
import { MapConfig } from "../mapCharts/MapConfig"
import { TimelineDragTarget } from "../timeline/TimelineController"
import { SelectionArray } from "../selection/SelectionArray"
import { latestGrapherConfigSchema } from "./GrapherConstants.js"
import { buildOwidTableFromIndicators } from "./buildOwidTableFromIndicators.js"
import { GrapherProgrammaticInterface } from "./Grapher.js"
import { GrapherState } from "./GrapherState"

it("regression fix: container options are not serialized", () => {
    const grapher = new GrapherState({ xAxis: { min: 1 } })
    const obj = grapher.toObject().xAxis!
    expect(obj.min).toBe(1)
    expect(obj.scaleType).toBe(undefined)
    expect((obj as any).containerOptions).toBe(undefined) // Regression test: should never be a containerOptions
})

it("can get dimension slots", () => {
    const grapher = new GrapherState({})
    expect(grapher.dimensionSlots.length).toBe(2)

    grapher.chartTypes = [GRAPHER_CHART_TYPES.ScatterPlot]
    expect(grapher.dimensionSlots.length).toBe(4)

    // Charts with a map tab get an additional map slot
    grapher.hasMapTab = true
    expect(grapher.dimensionSlots.map((slot) => slot.property)).toContain(
        DimensionProperty.map
    )
})

describe("toObject", () => {
    it("an empty Grapher serializes to an object that includes only the schema", () => {
        expect(new GrapherState({}).toObject()).toEqual({
            $schema: latestGrapherConfigSchema,
        })
    })

    it("a bad chart type does not crash grapher", () => {
        const input = {
            chartTypes: ["fff" as any],
        }
        expect(new GrapherState(input).toObject()).toEqual({
            ...input,
            $schema: latestGrapherConfigSchema,
        })
    })

    it("does not preserve defaults in the object (except for the schema)", () => {
        expect(
            new GrapherState({
                tab: GRAPHER_TAB_CONFIG_OPTIONS.chart,
            }).toObject()
        ).toEqual({ $schema: latestGrapherConfigSchema })
    })

    it("serialises the currently active chart tab", () => {
        const grapher = new GrapherState({
            chartTypes: ["LineChart", "SlopeChart"],
            tab: "slope",
        })
        expect(grapher.toObject()).toEqual({
            $schema: latestGrapherConfigSchema,
            chartTypes: ["LineChart", "SlopeChart"],
            tab: "slope",
        })
    })

    it("doesn't serialise the default chart tab", () => {
        const grapher = new GrapherState({
            chartTypes: ["LineChart", "SlopeChart"],
            tab: "line",
        })
        expect(grapher.toObject()).toEqual({
            $schema: latestGrapherConfigSchema,
            chartTypes: ["LineChart", "SlopeChart"],
        })
    })
})

describe("hideFullScreenButton", () => {
    it("respects the explicit hideFullscreenButton config", () => {
        const grapher = new GrapherState({ hideFullscreenButton: true })
        expect(grapher.hideFullScreenButton).toBe(true)
    })
})

describe("hideScreenshotButton", () => {
    it("respects the explicit hideScreenshotButton config", () => {
        const grapher = new GrapherState({ hideScreenshotButton: true })
        expect(grapher.hideScreenshotButton).toBe(true)
    })
})

describe("hideDownloadButton", () => {
    it("respects the explicit hideDownloadButton config", () => {
        const grapher = new GrapherState({ hideDownloadButton: true })
        expect(grapher.hideDownloadButton).toBe(true)
    })
})

describe("showLegend under each label mode", () => {
    it.each([ChartLabelMode.Values, ChartLabelMode.Names, ChartLabelMode.None])(
        "is false for %s",
        (labelMode) => {
            const grapher = new GrapherState({})
            grapher.labelMode = labelMode
            expect(grapher.showLegend).toBe(false)
        }
    )

    it("follows hideLegend for All", () => {
        const grapher = new GrapherState({})
        expect(grapher.showLegend).toBe(true)
        grapher.hideLegend = true
        expect(grapher.showLegend).toBe(false)
    })
})

describe("hideControlsRow", () => {
    it("respects the explicit hideControlsRow config", () => {
        const grapher = new GrapherState({ hideControlsRow: true })
        expect(grapher.hideControlsRow).toBe(true)
    })
})

describe("a grapher built from a legacy config", () => {
    const unit = "% of children under 5"
    const displayName = "Some display name"
    const variableData = {
        years: [2000, 2010, 2010],
        entities: [207, 15, 207],
        values: [4, 20, 34],
    }
    const legacyConfig: Omit<LegacyGrapherInterface, "data"> = {
        dimensions: [
            {
                variableId: 3512,
                property: DimensionProperty.y,
                display: {
                    unit,
                },
            },
        ],
        hasMapTab: true,
        selectedEntityNames: ["Iceland", "Afghanistan"],
    }

    const makeVariableDimensions = (
        entities: { name: string; id: number; code?: string }[] = [
            { name: "Afghanistan", id: 15, code: "AFG" },
            { name: "Iceland", id: 207, code: "ISL" },
        ]
    ): OwidVariableDimensions => ({
        entities: { values: entities },
        years: { values: [{ id: 2000 }, { id: 2010 }] },
    })

    const makeOwidDataset = (
        entities?: { name: string; id: number; code?: string }[]
    ): MultipleOwidVariableDataDimensionsMap =>
        new Map([
            [
                3512,
                {
                    data: variableData,
                    metadata: {
                        id: 3512,
                        display: { name: displayName },
                        dimensions: makeVariableDimensions(entities),
                    },
                },
            ],
        ])

    const mapVariable = {
        data: variableData,
        metadata: {
            id: 4001,
            descriptionShort: "Short description of the map variable",
            display: { name: "Map variable" },
            dimensions: makeVariableDimensions(),
        },
    }

    const makeLegacyGrapher = (
        config: GrapherProgrammaticInterface = legacyConfig,
        owidDataset = makeOwidDataset()
    ): GrapherState => {
        const grapher = new GrapherState(config)
        grapher.inputTable = buildOwidTableFromIndicators(
            owidDataset,
            config.dimensions!,
            config.selectedEntityColors
        )
        return grapher
    }

    it("can apply legacy chart dimension settings", () => {
        const grapher = makeLegacyGrapher()
        const col = grapher.yColumnsFromDimensions[0]
        expect(col.unit).toEqual(unit)
        expect(col.displayName).toEqual(displayName)
    })

    it("correctly identifies changes to passed-in selection", () => {
        const selection = new SelectionArray(legacyConfig.selectedEntityNames)
        const grapher = makeLegacyGrapher({
            ...legacyConfig,
            manager: { selection },
        })

        expect(grapher.changedParams).toEqual({})
        expect(selection.selectedEntityNames).toEqual([
            "Iceland",
            "Afghanistan",
        ])

        selection.deselectEntity("Afghanistan")

        expect(grapher.changedParams).toEqual({ country: "~ISL" })
    })

    it("can fallback to a ycolumn if a map variableId does not exist", () => {
        const config = {
            ...legacyConfig,
            hasMapTab: true,
            map: { variableId: 444 },
        } as GrapherInterface
        const grapher = new GrapherState(config)
        expect(grapher.mapColumnSlug).toEqual("3512")
    })

    it("uses the dedicated map dimension as the map column, ignoring map.columnSlug", () => {
        const config = {
            ...legacyConfig,
            map: { columnSlug: "3512" },
            dimensions: [
                ...legacyConfig.dimensions!,
                { variableId: 4001, property: DimensionProperty.map },
            ],
        } as GrapherInterface
        const grapher = new GrapherState(config)
        expect(grapher.mapColumnSlug).toEqual("4001")
    })

    it("does not auto-plot the map column on chart tabs if the chart only has a map dimension", () => {
        const grapher = makeLegacyGrapher(
            {
                ...legacyConfig,
                tab: GRAPHER_TAB_CONFIG_OPTIONS.chart,
                dimensions: [
                    { variableId: 4001, property: DimensionProperty.map },
                ],
            },
            new Map([[4001, mapVariable]])
        )
        expect(grapher.chartState.errorInfo.reason).toEqual(
            "Missing Y axis column"
        )
    })

    describe("default title and subtitle with a dedicated map dimension", () => {
        const configWithMapDimension = {
            ...legacyConfig,
            dimensions: [
                ...legacyConfig.dimensions!,
                { variableId: 4001, property: DimensionProperty.map },
            ],
        } as GrapherInterface

        const makeGrapher = (config: GrapherInterface): GrapherState =>
            makeLegacyGrapher(config, makeOwidDataset().set(4001, mapVariable))

        it("derives the default title and subtitle from the map column on the map tab", () => {
            const grapher = makeGrapher({
                ...configWithMapDimension,
                tab: GRAPHER_TAB_CONFIG_OPTIONS.map,
            })
            expect(grapher.defaultTitle).toEqual("Map variable")
            expect(grapher.effectiveSubtitle).toEqual(
                "Short description of the map variable"
            )
        })

        it("derives the default title and subtitle from the y column on the chart tab", () => {
            const grapher = makeGrapher({
                ...configWithMapDimension,
                tab: GRAPHER_TAB_CONFIG_OPTIONS.chart,
            })
            expect(grapher.defaultTitle).toEqual(displayName)
            expect(grapher.effectiveSubtitle).toEqual("")
        })

        it("derives the default title from the y column on the map tab if no map dimension is given", () => {
            const grapher = makeGrapher({
                ...legacyConfig,
                tab: GRAPHER_TAB_CONFIG_OPTIONS.map,
            })
            expect(grapher.defaultTitle).toEqual(displayName)
        })
    })

    describe("primary columns with a dedicated map dimension", () => {
        const mapVariableWithOrigin = {
            ...mapVariable,
            metadata: {
                ...mapVariable.metadata,
                origins: [{ producer: "Example producer" }],
            },
        }

        const makeGrapher = (tab: GrapherTabConfigOption): GrapherState =>
            makeLegacyGrapher(
                {
                    ...legacyConfig,
                    tab,
                    dimensions: [
                        ...legacyConfig.dimensions!,
                        { variableId: 4001, property: DimensionProperty.map },
                    ],
                },
                makeOwidDataset().set(4001, mapVariableWithOrigin)
            )

        it("renders the map column on the map tab", () => {
            const grapher = makeGrapher(GRAPHER_TAB_CONFIG_OPTIONS.map)
            expect(grapher.primaryColumnSlugs).toEqual(["4001"])
        })

        it("renders the y column on the chart tab", () => {
            const grapher = makeGrapher(GRAPHER_TAB_CONFIG_OPTIONS.chart)
            expect(grapher.primaryColumnSlugs).toEqual(["3512"])
        })

        it("lists the map column among the columns with sources", () => {
            const grapher = makeGrapher(GRAPHER_TAB_CONFIG_OPTIONS.map)
            expect(
                grapher.inputColumnsWithSources.map((column) => column.slug)
            ).toContain("4001")
        })
    })

    it("can generate a url with country selection", () => {
        const grapher = makeLegacyGrapher({
            ...legacyConfig,
            selectedEntityNames: [],
        })
        expect(grapher.queryStr).toBe("")

        grapher.selection.setSelectedEntities(grapher.availableEntityNames)
        expect(grapher.queryStr).toBe("?country=ISL~AFG")
    })

    it("falls back to the entity name in the url when an entity has no code", () => {
        // Codes in the url come from the regions list, so an entity that isn't a
        // known region has none, whatever the data says.
        const grapher = makeLegacyGrapher(
            { ...legacyConfig, selectedEntityNames: [] },
            makeOwidDataset([
                { name: "Bananas", id: 15 },
                { name: "Iceland", id: 207, code: "ISL" },
            ])
        )

        grapher.selection.setSelectedEntities(grapher.availableEntityNames)
        expect(grapher.queryStr).toBe("?country=ISL~Bananas")
    })
})

it("correctly identifies inputColumnSlugs", () => {
    const table = new OwidTable([
        [
            "entityName",
            "entityId",
            "entityColor",
            "year",
            "gdp",
            "child_mortality",
            "population",
            "continent",
            "happiness",
        ],
        ["Belgium", "BEL", "#f6f", 2010, 80000, 1.5, 9000000, "Europe", 81.2],
    ])
    const grapher = new GrapherState({
        table,
        chartTypes: [GRAPHER_CHART_TYPES.ScatterPlot],
        xSlug: "gdp",
        ySlugs: "child_mortality",
        colorSlug: "continent",
        sizeSlug: "population",
    })

    expect(grapher.inputColumnSlugs.length).toEqual(4)
    expect(grapher.inputColumnSlugs.sort()).toEqual([
        "child_mortality",
        "continent",
        "gdp",
        "population",
    ])
})

it("lists a y column once in inputColumnSlugs when it is also the map dimension", () => {
    const table = SynthesizeGDPTable({ entityNames: ["A", "B"] })
    const grapher = new GrapherState({
        table,
        hasMapTab: true,
        dimensions: [
            { slug: SampleColumnSlugs.GDP, property: DimensionProperty.y },
            {
                slug: SampleColumnSlugs.Population,
                property: DimensionProperty.y,
            },
            {
                slug: SampleColumnSlugs.Population,
                property: DimensionProperty.map,
            },
        ] as OwidChartDimensionInterface[],
    })

    expect(grapher.inputColumnSlugs).toEqual([
        SampleColumnSlugs.GDP,
        SampleColumnSlugs.Population,
    ])
})

describe("projectionColumnInfoBySlug", () => {
    const createYDimensionsForSlugs = (
        slugs: string[]
    ): OwidChartDimensionInterface[] =>
        slugs.map((slug) => ({ slug, property: DimensionProperty.y }))

    const createOwidTableForColumns = (
        columns: {
            slug: string
            display: { name?: string; isProjection?: boolean }
        }[]
    ): OwidTable => {
        const headers = ["entityName", "year", ...columns.map((c) => c.slug)]
        const data = ["France", 2000, ...columns.map(() => 100)]
        const columnDefs = columns.map((c) => ({
            slug: c.slug,
            type: ColumnTypeNames.Numeric,
            display: c.display,
        }))
        return new OwidTable([headers, data], columnDefs)
    }

    it("returns an empty map when there are no projection columns", () => {
        const table = SynthesizeGDPTable({ entityCount: 3 })
        const grapherState = new GrapherState({
            table,
            dimensions: createYDimensionsForSlugs([SampleColumnSlugs.GDP]),
        })
        expect(grapherState.projectionColumnInfoBySlug.size).toBe(0)
    })

    it("matches projection columns with the historical column if there is only one", () => {
        const table = createOwidTableForColumns([
            { slug: "population", display: { name: "Population" } },
            {
                slug: "population_projection_1",
                display: { isProjection: true },
            },
            {
                slug: "population_projection_2",
                display: { isProjection: true },
            },
            {
                slug: "population_projection_3",
                display: { isProjection: true },
            },
        ])
        const grapherState = new GrapherState({
            table,
            dimensions: createYDimensionsForSlugs([
                "population",
                "population_projection_1",
                "population_projection_2",
                "population_projection_3",
            ]),
        })

        const result = grapherState.projectionColumnInfoBySlug
        expect(result.size).toBe(3)

        for (const projectedSlug of [
            "population_projection_1",
            "population_projection_2",
            "population_projection_3",
        ]) {
            expect(result.get(projectedSlug)?.historicalSlug).toBe("population")
        }
    })

    it("matches projection columns with historical columns by display name", () => {
        const table = createOwidTableForColumns([
            { slug: "population", display: { name: "Population" } },
            { slug: "gdp", display: { name: "GDP" } },
            {
                slug: "population_projection",
                display: { name: "Population", isProjection: true },
            },
            {
                slug: "gdp_projection",
                display: { name: "GDP", isProjection: true },
            },
        ])

        const grapherState = new GrapherState({
            table,
            dimensions: createYDimensionsForSlugs([
                "population_projection",
                "gdp_projection",
                "population",
                "gdp",
            ]),
        })

        const result = grapherState.projectionColumnInfoBySlug
        expect(result.size).toBe(2)
        expect(result.get("population_projection")?.historicalSlug).toBe(
            "population"
        )
        expect(result.get("gdp_projection")?.historicalSlug).toBe("gdp")
    })

    it("returns an empty map when no matching historical column is found", () => {
        const table = createOwidTableForColumns([
            { slug: "gdp", display: { name: "GDP" } },
            { slug: "life_exp", display: { name: "Life Expectancy" } },
            {
                slug: "population_projection",
                display: { name: "Population", isProjection: true },
            },
        ])

        const grapherState = new GrapherState({
            table,
            dimensions: createYDimensionsForSlugs([
                "population_projection",
                "gdp",
                "life_exp",
            ]),
        })

        expect(grapherState.projectionColumnInfoBySlug.size).toBe(0)
    })

    describe("mapColumnSlugs", () => {
        const table = createOwidTableForColumns([
            { slug: "population", display: { name: "Population" } },
            {
                slug: "population_projection",
                display: { name: "Population", isProjection: true },
            },
        ])

        const createGrapherState = (
            dimensions: OwidChartDimensionInterface[]
        ): GrapherState => new GrapherState({ table, dimensions })

        it("joins the pair as historical then projected when the projection comes first", () => {
            const grapherState = createGrapherState(
                createYDimensionsForSlugs([
                    "population_projection",
                    "population",
                ])
            )
            expect(grapherState.mapColumnSlugs).toEqual([
                "population",
                "population_projection",
            ])
        })

        it.each(["population", "population_projection"])(
            "draws only %s when it is the map dimension",
            (mapSlug) => {
                const grapherState = createGrapherState([
                    ...createYDimensionsForSlugs([
                        "population",
                        "population_projection",
                    ]),
                    { slug: mapSlug, property: DimensionProperty.map },
                ])
                expect(grapherState.mapColumnSlugs).toEqual([mapSlug])
            }
        )
    })
})

describe("tableForSelection", () => {
    it("should include all available entities (LineChart)", () => {
        const table = SynthesizeGDPTable({ entityNames: ["A", "B"] })

        const grapher = new GrapherState({ table })

        expect(grapher.tableForSelection.availableEntityNames).toEqual([
            "A",
            "B",
        ])
    })

    it("should not include entities that cannot be displayed (ScatterPlot)", () => {
        const table = new OwidTable([
            [
                "entityId",
                "entityName",
                "entityCode",
                "year",
                "x",
                "y",
                "color",
                "size",
            ],
            [1, "UK", "", 2000, 1, 1, null, null],
            [1, "UK", "", 2001, null, 1, "Europe", 100],
            [1, "UK", "", 2002, 1, null, null, null],
            [1, "UK", "", 2003, null, null, null, null],
            [2, "Barbados", "", 2000, null, null, null, null], // x, y value missing
            [3, "USA", "", 2001, 2, 1, null, null], // excluded via excludedEntityNames
            [4, "France", "", 2000, 0, null, null, null], // y value missing
        ])

        const grapher = new GrapherState({
            table,
            chartTypes: [GRAPHER_CHART_TYPES.ScatterPlot],
            excludedEntityNames: ["USA"],
            xSlug: "x",
            ySlugs: "y",
        })

        expect(grapher.tableForSelection.availableEntityNames).toEqual(["UK"])
    })

    it("includes all countries on the map tab", () => {
        const table = SynthesizeGDPTable({ entityNames: ["France", "Spain"] })
        const grapher = new GrapherState({ table, hasMapTab: true, tab: "map" })

        // All countries on the map should be selectable, even if they're not
        // included in the data. 'Germany' and 'French Southern Territories'
        // are two examples
        const { availableEntityNames } = grapher.tableForSelection
        expect(availableEntityNames).toContain("Germany")
        expect(availableEntityNames).toContain("French Southern Territories")
    })

    it("excludes non-mappable data", () => {
        const table = SynthesizeGDPTable({
            entityNames: [
                "France",
                "Europe", // OWID continent, with member countries defined in regions.ts
                "Africa (WHO)", // continent defined by the WHO, with member countries defined in regions.ts
                "Americas", // no information about member countries available
                "Bananas",
            ],
        })
        const grapher = new GrapherState({ table, hasMapTab: true, tab: "map" })

        const { availableEntityNames } = grapher.tableForSelection

        // contained since it's a mappable country
        expect(availableEntityNames).toContain("France")

        // contained since they're included in regions.ts and we know their member countries
        expect(availableEntityNames).toContain("Europe")
        expect(availableEntityNames).toContain("Africa (WHO)")

        // not contained since we don't know its member countries
        expect(availableEntityNames).not.toContain("Americas")

        // not contained since it's not a geographic entity
        expect(availableEntityNames).not.toContain("Bananas")
    })

    it("excludes countries that are outside all selected regions", () => {
        const table = SynthesizeGDPTable({
            entityNames: ["Europe", "Asia", "France", "Sudan", "China"],
        })
        const grapher = new GrapherState({
            table,
            hasMapTab: true,
            tab: "map",
            map: { selectedEntityNames: ["Europe"] },
        })

        const { availableEntityNames } = grapher.tableForSelection
        expect(availableEntityNames).toContain("France") // included since Europe is selected
        expect(availableEntityNames).not.toContain("China") // excluded since Asia isn't selected
        expect(availableEntityNames).not.toContain("Sudan") // excluded since it's outside of Europe and Asia
    })
})

describe("tableForDisplay", () => {
    const table = SynthesizeGDPTable({
        entityNames: ["Italy", "Asia", "Europe", "Sudan", "Africa"],
    })

    const manager: GrapherProgrammaticInterface = {
        table,
        tab: "table",
        chartTypes: ["LineChart"],
        selectedEntityNames: ["Europe", "Asia", "Africa"],
        addCountryMode: EntitySelectionMode.Disabled,
    }

    it("contains the selected entities only if entity selection is disabled", () => {
        const grapher = new GrapherState(manager)
        expect(
            grapher.tableForDisplayBeforeEntityFilter.availableEntityNames
                .length
        ).toBe(3)
    })

    it("contains all available entities if there is a map tab, even if entity selection is disabled", () => {
        const grapher = new GrapherState({ ...manager, hasMapTab: true })
        expect(
            grapher.tableForDisplayBeforeEntityFilter.availableEntityNames
                .length
        ).toBe(5)
    })

    it("contains all available entities if there is a scatter plot, even if entity selection is disabled", () => {
        const grapher = new GrapherState({
            ...manager,
            chartTypes: ["ScatterPlot"],
        })
        expect(
            grapher.tableForDisplayBeforeEntityFilter.availableEntityNames
                .length
        ).toBe(5)
    })

    it("contains all available entities if there is a Marimekko chart, even if entity selection is disabled", () => {
        const grapher = new GrapherState({
            ...manager,
            chartTypes: ["Marimekko"],
        })
        expect(
            grapher.tableForDisplayBeforeEntityFilter.availableEntityNames
                .length
        ).toBe(5)
    })

    it("drops the entities a scatter plot never plots", () => {
        const scatterTable = new OwidTable(
            [
                ["entityName", "year", "x", "y"],
                ["France", 2000, 1, 1],
                ["Germany", 2000, null, null],
            ],
            [
                { slug: "x", type: ColumnTypeNames.Numeric },
                { slug: "y", type: ColumnTypeNames.Numeric },
            ]
        )
        const grapher = new GrapherState({
            table: scatterTable,
            tab: "table",
            chartTypes: ["ScatterPlot"],
            xSlug: "x",
            ySlugs: "y",
        })
        expect(
            grapher.tableForDisplayBeforeEntityFilter.availableEntityNames
        ).toEqual(["France"])
    })
})

it("canChangeEntity reflects all available entities before transforms", () => {
    const table = SynthesizeGDPTable()
    const grapher = new GrapherState({
        addCountryMode: EntitySelectionMode.SingleEntity,
        table,
        selectedEntityNames: table.sampleEntityName(1),
    })
    expect(grapher.canChangeEntity).toBe(true)
})

it.each([GRAPHER_CHART_TYPES.Dumbbell, GRAPHER_CHART_TYPES.Swimlane])(
    "%s charts force multi-entity selection when mode is single-entity",
    (chartType) => {
        const table = SynthesizeGDPTable()
        const grapher = new GrapherState({
            chartTypes: [chartType],
            addCountryMode: EntitySelectionMode.SingleEntity,
            table,
            selectedEntityNames: table.sampleEntityName(1),
        })

        expect(grapher.canSelectMultipleEntities).toBe(true)
        expect(grapher.canChangeEntity).toBe(false)
    }
)

describe("syncing entity selection between the chart and map tab", () => {
    const chartSelection = ["Spain", "Italy"]
    const mapSelection = ["France"]

    // The map's entity selection is only enabled on a large enough grapher
    const largeBounds = new Bounds(0, 0, 1200, 800)
    const smallBounds = new Bounds(0, 0, 400, 400)

    const makeGrapher = (
        config: GrapherProgrammaticInterface = {}
    ): GrapherState =>
        new GrapherState({
            bounds: largeBounds,
            selectedEntityNames: chartSelection,
            map: { selectedEntityNames: mapSelection },
            ...config,
        })

    const syncMapToChart = (grapher: GrapherState): void =>
        grapher.syncEntitySelectionBetweenChartAndMap(
            GRAPHER_TAB_NAMES.WorldMap,
            GRAPHER_TAB_NAMES.LineChart
        )

    const syncChartToMap = (grapher: GrapherState): void =>
        grapher.syncEntitySelectionBetweenChartAndMap(
            GRAPHER_TAB_NAMES.LineChart,
            GRAPHER_TAB_NAMES.WorldMap
        )

    it("syncs entities from the map to the chart tab", () => {
        const grapher = makeGrapher()
        expect(grapher.isMapSelectionEnabled).toBe(true)

        syncMapToChart(grapher)
        expect(grapher.selection.selectedEntityNames).toEqual(mapSelection)
    })

    it("syncs entities from the chart to the map tab", () => {
        const grapher = makeGrapher()
        expect(grapher.isMapSelectionEnabled).toBe(true)

        syncChartToMap(grapher)
        expect(grapher.map.selection.selectedEntityNames).toEqual(
            chartSelection
        )
    })

    it("sync entities iff the map selection is not empty", () => {
        const grapher = makeGrapher({ map: { selectedEntityNames: [] } })
        expect(grapher.isMapSelectionEnabled).toBe(true)

        syncMapToChart(grapher)
        expect(grapher.selection.selectedEntityNames).toEqual(chartSelection)

        syncChartToMap(grapher)
        expect(grapher.map.selection.hasSelection).toBe(false)
    })

    it("doesn't sync entities if map entity selection is disabled", () => {
        const grapher = makeGrapher({ bounds: smallBounds })
        expect(grapher.isMapSelectionEnabled).toBe(false)

        syncMapToChart(grapher)
        expect(grapher.selection.selectedEntityNames).toEqual(chartSelection)

        syncChartToMap(grapher)
        expect(grapher.map.selection.selectedEntityNames).toEqual(mapSelection)
    })

    it("doesn't sync entities if chart entity selection is disabled", () => {
        const grapher = makeGrapher({
            bounds: smallBounds,
            addCountryMode: EntitySelectionMode.Disabled,
        })
        expect(grapher.isMapSelectionEnabled).toBe(false)

        syncMapToChart(grapher)
        expect(grapher.selection.selectedEntityNames).toEqual(chartSelection)

        syncChartToMap(grapher)
        expect(grapher.map.selection.selectedEntityNames).toEqual(mapSelection)
    })
})

it("considers map tolerance before using column tolerance", () => {
    const table = new OwidTable(
        [
            ["entityId", "entityCode", "entityName", "year", "gdp"],
            [1, "USA", "United States", 1999, 1],
            [1, "USA", "United States", 2000, 1],
            [1, "USA", "United States", 2001, 1],
            [1, "USA", "United States", 2002, 1],
            [2, "DEU", "Germany", 2000, 2],
        ],
        [
            {
                slug: "gdp",
                type: ColumnTypeNames.Numeric,
                tolerance: 2,
            },
        ]
    )

    const grapher = new GrapherState({
        table,
        ySlugs: "gdp",
        tab: GRAPHER_TAB_CONFIG_OPTIONS.map,
        hasMapTab: true,
        map: new MapConfig({ timeTolerance: 1, columnSlug: "gdp", time: 2002 }),
    })

    expect(grapher.timelineHandleTimeBounds).toEqual([2002, 2002])
    expect(
        grapher.transformedTable.filterByEntityNames(["Germany"]).get("gdp")
            .values
    ).toEqual([])

    grapher.map.time = 2001
    expect(
        grapher.transformedTable.filterByEntityNames(["Germany"]).get("gdp")
            .values
    ).toEqual([2])

    grapher.map.time = 2002
    grapher.map.timeTolerance = undefined
    expect(
        grapher.transformedTable.filterByEntityNames(["Germany"]).get("gdp")
            .values
    ).toEqual([2])
})

it("handles tolerance when there are gaps in ScatterPlot data", () => {
    const table = new OwidTable(
        [
            ["entityName", "year", "x", "y"],
            ["usa", 1998, 1, 1],
            ["uk", 1999, 0, 0],
            ["uk", 2000, 0, 0],
            ["uk", 2001, 0, 0],
            ["usa", 2002, 2, 2],
        ],
        [
            {
                slug: "x",
                type: ColumnTypeNames.Numeric,
                tolerance: 1,
            },
            {
                slug: "y",
                type: ColumnTypeNames.Numeric,
                tolerance: 1,
            },
        ]
    )

    const grapher = new GrapherState({
        table,
        chartTypes: [GRAPHER_CHART_TYPES.ScatterPlot],
        xSlug: "x",
        ySlugs: "y",
        minTime: 1999,
        maxTime: 1999,
    })

    expect(
        grapher.transformedTable.filterByEntityNames(["usa"]).get("x").values
    ).toEqual([1])

    grapher.timelineHandleTimeBounds = [2000, 2000]
    expect(
        grapher.transformedTable.filterByEntityNames(["usa"]).get("x").values
    ).toEqual([])

    grapher.timelineHandleTimeBounds = [2001, 2001]
    expect(
        grapher.transformedTable.filterByEntityNames(["usa"]).get("x").values
    ).toEqual([2])
})

describe("tableAfterColorAndSizeToleranceApplication", () => {
    /** USA has a value in 2000 and 2004 and a gap in between */
    const makeTable = (
        slug: string,
        [firstValue, lastValue]: [CoreValueType, CoreValueType],
        def?: { type: ColumnTypeNames; tolerance: number }
    ): OwidTable =>
        new OwidTable(
            [
                ["entityName", "year", "x", "y", slug],
                ["USA", 2000, 1, 2, firstValue],
                ["USA", 2001, 1.5, 2.5, null],
                ["USA", 2002, 2, 3, null],
                ["USA", 2003, 2.5, 3.5, null],
                ["USA", 2004, 3, 4, lastValue],
            ],
            def
                ? [
                      {
                          slug,
                          type: def.type,
                          display: { tolerance: def.tolerance },
                      },
                  ]
                : []
        )

    const makeGrapher = (
        table: OwidTable,
        config: GrapherProgrammaticInterface
    ): GrapherState =>
        new GrapherState({
            table,
            chartTypes: [GRAPHER_CHART_TYPES.ScatterPlot],
            xSlug: "x",
            ySlugs: "y",
            ...config,
        })

    it("applies the specified tolerance to the size column", () => {
        const table = makeTable("size", [100, 200], {
            type: ColumnTypeNames.Numeric,
            tolerance: 1,
        })
        const grapher = makeGrapher(table, { sizeSlug: "size" })

        const result = grapher.tableAfterColorAndSizeToleranceApplication
        const sizeColumn = result.get("size")

        const owidRowsByTime = sizeColumn.owidRowByEntityNameAndTime.get("USA")
        expect(owidRowsByTime?.get(2001)).toMatchObject({
            value: 100,
            originalTime: 2000,
        })
        expect(owidRowsByTime?.get(2002)).toBeUndefined() // Outside tolerance
        expect(owidRowsByTime?.get(2003)).toMatchObject({
            value: 200,
            originalTime: 2004,
        })
    })

    it("uses infinity as default size tolerance", () => {
        const table = makeTable("size", [100, 200])
        const grapher = makeGrapher(table, { sizeSlug: "size" })

        const result = grapher.tableAfterColorAndSizeToleranceApplication
        const sizeColumn = result.get("size")

        const owidRowsByTime = sizeColumn.owidRowByEntityNameAndTime.get("USA")
        expect(owidRowsByTime?.get(2001)).toMatchObject({
            value: 100,
            originalTime: 2000,
        })
        expect(owidRowsByTime?.get(2002)).toMatchObject({
            value: 200,
            originalTime: 2004,
        })
        expect(owidRowsByTime?.get(2003)).toMatchObject({
            value: 200,
            originalTime: 2004,
        })
    })

    it("applies the specified tolerance to a categorical color column", () => {
        const table = makeTable("color", ["Europe", "Asia"], {
            type: ColumnTypeNames.Categorical,
            tolerance: 1,
        })
        const grapher = makeGrapher(table, { colorSlug: "color" })

        const result = grapher.tableAfterColorAndSizeToleranceApplication
        const colorColumn = result.get("color")

        const owidRowsByTime = colorColumn.owidRowByEntityNameAndTime.get("USA")
        expect(owidRowsByTime?.get(2001)).toMatchObject({
            value: "Europe",
            originalTime: 2000,
        })
        expect(owidRowsByTime?.get(2002)).toBeUndefined() // Outside tolerance
        expect(owidRowsByTime?.get(2003)).toMatchObject({
            value: "Asia",
            originalTime: 2004,
        })
    })

    it("uses infinity as default color tolerance", () => {
        const table = makeTable("color", [100, 200])
        const grapher = makeGrapher(table, { sizeSlug: "color" })

        const result = grapher.tableAfterColorAndSizeToleranceApplication
        const colorColumn = result.get("color")

        const owidRowsByTime = colorColumn.owidRowByEntityNameAndTime.get("USA")
        expect(owidRowsByTime?.get(2001)).toMatchObject({
            value: 100,
            originalTime: 2000,
        })
        expect(owidRowsByTime?.get(2002)).toMatchObject({
            value: 200,
            originalTime: 2004,
        })
        expect(owidRowsByTime?.get(2003)).toMatchObject({
            value: 200,
            originalTime: 2004,
        })
    })
})

describe("tolerance is not applied twice (issue #4891)", () => {
    // Tolerance belongs to interpolation alone. The bug was filterByTargetTimes
    // applying it a second time, which only shows when rows are dropped in
    // between, as showNoDataArea=false does.

    // The United States spans the whole timeline, so interpolation creates a row
    // for every year for every entity. Belarus has 2018 alone, which tolerance=3
    // carries to 2015-2021 and no further.
    const table = new OwidTable(
        [
            ["entityName", "year", "testColumn"],
            ..._.range(2000, 2025).map((year) => [
                "United States",
                year,
                year * 10,
            ]),
            ["Belarus", 2018, 100],
        ],
        [{ slug: "testColumn", type: ColumnTypeNames.Numeric, tolerance: 3 }]
    )

    const makeGrapher = (config: GrapherProgrammaticInterface): GrapherState =>
        new GrapherState({ table, ySlugs: "testColumn", ...config })

    const belarusValuesIn = (transformedTable: OwidTable): CoreValueType[] =>
        transformedTable.filterByEntityNames(["Belarus"]).get("testColumn")
            .values

    it("does not apply tolerance twice for Marimekko chart", () => {
        const grapher = makeGrapher({
            chartTypes: [GRAPHER_CHART_TYPES.Marimekko],
            maxTime: 2014,
            showNoDataArea: false,
        })

        expect(grapher.endTime).toBe(2014)
        expect(belarusValuesIn(grapher.transformedTable)).toEqual([])

        grapher.maxTime = 2015
        expect(grapher.endTime).toBe(2015)
        expect(belarusValuesIn(grapher.transformedTable)).toEqual([100])
    })

    it("does not apply tolerance twice for DiscreteBar chart", () => {
        const grapher = makeGrapher({
            chartTypes: [GRAPHER_CHART_TYPES.DiscreteBar],
            selectedEntityNames: ["Belarus", "United States"],
            maxTime: 2014,
        })

        expect(belarusValuesIn(grapher.transformedTable)).toEqual([])

        grapher.maxTime = 2015
        expect(belarusValuesIn(grapher.transformedTable)).toEqual([100])
    })

    it("does not apply tolerance twice for SlopeChart", () => {
        const grapher = makeGrapher({
            chartTypes: [GRAPHER_CHART_TYPES.SlopeChart],
            selectedEntityNames: ["Belarus", "United States"],
            minTime: 2014,
            maxTime: 2021,
        })

        const belarusTable = grapher.transformedTable.filterByEntityNames([
            "Belarus",
        ])

        // 2014 is outside the tolerance, 2021 within it
        expect(
            belarusTable.get("testColumn").valuesIncludingErrorValues
        ).toEqual([ErrorValueTypes.NoValueWithinTolerance, 100])
        expect(belarusTable.get("testColumn").values).toEqual([100])
    })

    it("does not apply tolerance twice for Map chart", () => {
        const grapher = makeGrapher({
            hasMapTab: true,
            tab: GRAPHER_TAB_CONFIG_OPTIONS.map,
            map: new MapConfig({ timeTolerance: 3, time: 2014 }),
        })

        expect(belarusValuesIn(grapher.transformedTable)).toEqual([])

        grapher.map.time = 2015
        expect(belarusValuesIn(grapher.transformedTable)).toEqual([100])
    })
})

describe("title", () => {
    const table = SynthesizeGDPTable(
        { entityCount: 2, timeRange: [2000, 2010] },
        1
    )
    const [firstEntityName] = table.availableEntityNames

    const makeGrapher = (
        config: GrapherProgrammaticInterface = {}
    ): GrapherState =>
        new GrapherState({
            table,
            ySlugs: SampleColumnSlugs.GDP,
            selectedEntityNames: [...table.availableEntityNames],
            ...config,
        })

    it("shows the year of the selected data in the title", () => {
        const grapher = makeGrapher()

        grapher.timelineHandleTimeBounds = [2001, 2005]
        expect(grapher.fullTitle).toContain("2001")
        expect(grapher.fullTitle).toContain("2005")
        expect(grapher.fullTitle).not.toContain("Infinity")

        grapher.timelineHandleTimeBounds = [1900, 2020]
        expect(grapher.fullTitle).toContain("2000")
        expect(grapher.fullTitle).toContain("2009")

        grapher.timelineHandleTimeBounds = [-Infinity, Infinity]
        expect(grapher.fullTitle).toContain("2000")
        expect(grapher.fullTitle).toContain("2009")

        grapher.timelineHandleTimeBounds = [Infinity, Infinity]
        expect(grapher.fullTitle).not.toContain("2000")
        expect(grapher.fullTitle).toContain("2009")
    })

    it("can generate a title when all you have is a table and ySlug", () => {
        const grapher = new GrapherState({ table, ySlugs: "GDP" })

        expect(grapher.fullTitle).toContain("GDP")
    })

    it("splits the title into a base and a time annotation", () => {
        const grapher = makeGrapher()
        grapher.timelineHandleTimeBounds = [2001, 2005]

        expect(grapher.titleAnnotation).toContain("2001")
        expect(grapher.titleAnnotation).toContain("2005")
        expect(grapher.mainTitle).not.toContain("2001")
        expect(grapher.fullTitle).toEqual(
            `${grapher.mainTitle}, ${grapher.titleAnnotation}`
        )
    })

    it("includes a single selected entity in the annotation", () => {
        const grapher = makeGrapher({
            selectedEntityNames: [firstEntityName],
            ySlugs: `${SampleColumnSlugs.GDP} ${SampleColumnSlugs.Population}`,
        })

        expect(grapher.titleAnnotation).toContain(firstEntityName)
        expect(grapher.mainTitle).not.toContain(firstEntityName)
        expect(grapher.fullTitle).toEqual(
            `${grapher.mainTitle}, ${grapher.titleAnnotation}`
        )
    })

    it("combines entity and time in the annotation, entity first", () => {
        const grapher = makeGrapher({
            selectedEntityNames: [firstEntityName],
            ySlugs: `${SampleColumnSlugs.GDP} ${SampleColumnSlugs.Population}`,
        })
        grapher.timelineHandleTimeBounds = [2001, 2005]

        expect(grapher.titleAnnotation).toEqual(
            `${firstEntityName}, 2001 to 2005`
        )
        expect(grapher.fullTitle).toEqual(
            `${grapher.mainTitle}, ${firstEntityName}, 2001 to 2005`
        )
    })

    it("can hide the entity annotation while keeping the time annotation", () => {
        const grapher = makeGrapher({
            hideAnnotationFieldsInTitle: { entity: true },
            addCountryMode: EntitySelectionMode.Disabled,
            selectedEntityNames: [firstEntityName],
            ySlugs: `${SampleColumnSlugs.GDP} ${SampleColumnSlugs.Population}`,
        })
        grapher.timelineHandleTimeBounds = [2001, 2005]

        expect(grapher.titleAnnotation).not.toContain(firstEntityName)
        expect(grapher.titleAnnotation).toEqual("2001 to 2005")
    })

    it("appends the annotation without a comma if the title ends with a question mark", () => {
        const grapher = makeGrapher({ title: "How rich are people?" })

        expect(grapher.titleAnnotation).toBeDefined()
        expect(grapher.fullTitle).toEqual(
            `How rich are people? ${grapher.titleAnnotation}`
        )
    })

    it("keeps the 'Change in' prefix in the title base", () => {
        const grapher = makeGrapher({ stackMode: StackMode.relative })

        expect(grapher.mainTitle).toContain("Change in")
    })

    it("compares the two times of a faceted map, rather than giving a range", () => {
        const grapher = makeGrapher({
            selectedEntityNames: [],
            tab: GRAPHER_TAB_CONFIG_OPTIONS.map,
            hasMapTab: true,
        })

        // A single time is shown as-is
        grapher.timelineHandleTimeBounds = [2005, 2005]
        expect(grapher.titleAnnotation).toEqual("2005")

        // Two times facet the map into two snapshots
        grapher.timelineHandleTimeBounds = [2001, 2005]
        expect(grapher.isFaceted).toBe(true)
        expect(grapher.titleAnnotation).toEqual("2001 vs. 2005")
    })

    it("compares the two times of a dumbbell chart, rather than giving a range", () => {
        const grapher = makeGrapher({
            chartTypes: [GRAPHER_CHART_TYPES.Dumbbell],
        })
        grapher.timelineHandleTimeBounds = [2001, 2005]

        expect(grapher.titleAnnotation).toEqual("2001 vs. 2005")
    })

    it("compares the two times of a slope chart, rather than giving a range", () => {
        const grapher = makeGrapher({
            chartTypes: [GRAPHER_CHART_TYPES.SlopeChart],
        })
        grapher.timelineHandleTimeBounds = [2001, 2005]

        expect(grapher.titleAnnotation).toEqual("2001 vs. 2005")
    })

    it("gives a range for a relative slope chart, which shows a change over a period", () => {
        const grapher = makeGrapher({
            chartTypes: [GRAPHER_CHART_TYPES.SlopeChart],
            stackMode: StackMode.relative,
        })
        grapher.timelineHandleTimeBounds = [2001, 2005]

        // The two halves of the copy belong together: "Change in …" reads as a
        // period, so the annotation stays a range
        expect(grapher.mainTitle).toContain("Change in")
        expect(grapher.titleAnnotation).toEqual("2001 to 2005")
    })

    it("has no annotation when annotation fields are hidden", () => {
        const grapher = makeGrapher({
            hideAnnotationFieldsInTitle: { entity: true, time: true },
        })

        expect(grapher.titleAnnotation).toBeUndefined()
        expect(grapher.fullTitle).toEqual(grapher.mainTitle)
    })
})

describe("toleranceNotice", () => {
    // Germany lacks data for 2002 and Italy for 2000
    const makeTable = (extraRows: (string | number)[][] = []): OwidTable =>
        new OwidTable(
            [
                ["entityName", "year", "gdp"],
                ["France", 1990, 50],
                ["France", 2000, 100],
                ["France", 2001, 200],
                ["France", 2002, 300],
                ["Germany", 2000, 400],
                ["Germany", 2001, 500],
                ["Italy", 2001, 600],
                ["Italy", 2002, 700],
                ...extraRows,
            ],
            [
                { slug: "gdp", type: ColumnTypeNames.Numeric, tolerance: 1 },
                { slug: "year", type: ColumnTypeNames.Year },
            ]
        )

    const makeGrapherWithTolerance = (
        props?: Partial<GrapherProgrammaticInterface>
    ): GrapherState =>
        new GrapherState({
            table: makeTable(),
            ySlugs: "gdp",
            tab: GRAPHER_TAB_CONFIG_OPTIONS.map,
            hasMapTab: true,
            map: { timeTolerance: 3 },
            ...props,
        })

    it("explains the tolerance on the map tab", () => {
        const grapher = makeGrapherWithTolerance()
        expect(grapher.toleranceNotice).toEqual(
            "Where data for 2002 is unavailable, the value from the closest year between 1999 and 2001 is shown instead."
        )
    })

    it("only explains the tolerance when necessary", () => {
        const grapher = makeGrapherWithTolerance()
        const noteAt = (year: number): string | undefined => {
            grapher.timelineHandleTimeBounds = [year, year]
            return grapher.toleranceNotice
        }
        // Italy has no 2000 value and Germany no 2002 one, but 2001 is the one
        // year every country has data for
        expect(noteAt(2000)).toBeDefined()
        expect(noteAt(2001)).toBeUndefined()
        expect(noteAt(2002)).toBeDefined()
    })

    describe("frozen while the timeline is in motion", () => {
        const drag = (grapher: GrapherState): void => {
            grapher.timelineDragTarget = TimelineDragTarget.End
            grapher.setToleranceNoticeFrozen(true)
        }
        const release = (grapher: GrapherState): void => {
            grapher.timelineDragTarget = undefined
            grapher.setToleranceNoticeFrozen(false)
        }
        const goTo = (grapher: GrapherState, year: number): void => {
            grapher.timelineHandleTimeBounds = [year, year]
        }

        it("keeps a notice that was up when the drag started", () => {
            const grapher = makeGrapherWithTolerance()
            goTo(grapher, 2000) // tolerance applies here
            drag(grapher)
            goTo(grapher, 2001) // but not here
            expect(grapher.toleranceNotice).toBeDefined()
            release(grapher)
            expect(grapher.toleranceNotice).toBeUndefined()
        })

        it("keeps a notice that was down when the drag started", () => {
            const grapher = makeGrapherWithTolerance()
            goTo(grapher, 2001)
            drag(grapher)
            goTo(grapher, 2000)
            expect(grapher.toleranceNotice).toBeUndefined()
            release(grapher)
            expect(grapher.toleranceNotice).toBeDefined()
        })

        it("freezes nothing when the timeline is idle", () => {
            const grapher = makeGrapherWithTolerance()
            goTo(grapher, 2000)
            grapher.setToleranceNoticeFrozen(true)
            goTo(grapher, 2001)
            expect(grapher.toleranceNotice).toBeUndefined()
        })
    })

    it("is only as wide as the columns that were substituted", () => {
        const grapher = new GrapherState({
            table: new OwidTable(
                [
                    ["entityName", "year", "gdp", "pop"],
                    ["France", 1990, 10, 1],
                    ["France", 2001, 200, 20],
                    // Only gdp is missing its 2002 value
                    ["France", 2002, "", 30],
                    ["Germany", 1990, 20, 2],
                    ["Germany", 2001, 300, 30],
                    ["Germany", 2002, 400, 40],
                ],
                [
                    {
                        slug: "gdp",
                        type: ColumnTypeNames.Numeric,
                        tolerance: 3,
                    },
                    {
                        slug: "pop",
                        type: ColumnTypeNames.Numeric,
                        tolerance: 10,
                    },
                    { slug: "year", type: ColumnTypeNames.Year },
                ]
            ),
            ySlugs: "gdp pop",
            chartTypes: [GRAPHER_CHART_TYPES.SlopeChart],
            selectedEntityNames: ["France", "Germany"],
        })

        // gdp's 3 years, not pop's 10, which isn't currently applied
        expect(grapher.toleranceNotice).toEqual(
            "Where data is unavailable, the closest value within 3 years is shown instead."
        )
    })

    it("bounds the window by the applied columns' own years", () => {
        const grapher = new GrapherState({
            table: new OwidTable(
                [
                    ["entityName", "year", "gini", "income", "pop"],
                    ["France", 2020, 30, 40, 60],
                    ["France", 2025, 31, 41, 61],
                    // Germany lacks gini and income for 2025
                    ["Germany", 2020, 32, 42, 80],
                    ["Germany", 2025, null, null, 81],
                    // Population projections run far past the other columns
                    ["France", 2100, null, null, 55],
                    ["Germany", 2100, null, null, 70],
                ],
                [
                    {
                        slug: "gini",
                        type: ColumnTypeNames.Numeric,
                        tolerance: 5,
                    },
                    {
                        slug: "income",
                        type: ColumnTypeNames.Numeric,
                        tolerance: 5,
                    },
                    ...numericDefs("pop"),
                    yearDef(),
                ]
            ),
            ySlugs: "gini",
            xSlug: "income",
            sizeSlug: "pop",
            chartTypes: [GRAPHER_CHART_TYPES.ScatterPlot],
            minTime: 2025,
            maxTime: 2025,
        })

        expect(grapher.toleranceNotice).toEqual(
            "Where data for 2025 is unavailable, the value from the closest year between 2020 and 2024 is shown instead."
        )
    })

    it("names the year when an applied column has data for a single year", () => {
        const grapher = new GrapherState({
            table: new OwidTable(
                [
                    ["entityName", "year", "coal", "gas"],
                    // Gas only has data for 2020
                    ["France", 2020, 30, 40],
                    ["France", 2025, 31, null],
                ],
                [
                    ...numericDefs("coal"),
                    {
                        slug: "gas",
                        type: ColumnTypeNames.Numeric,
                        tolerance: 5,
                    },
                    yearDef(),
                ]
            ),
            ySlugs: "coal gas",
            chartTypes: [GRAPHER_CHART_TYPES.StackedDiscreteBar],
            selectedEntityNames: ["France"],
            minTime: 2025,
            maxTime: 2025,
        })

        expect(grapher.toleranceNotice).toEqual(
            "Where data for 2025 is unavailable, the value from 2020 is shown instead."
        )
    })

    describe("only when tolerance is actually applied", () => {
        // Every country has data for every year
        const completeTable = (): OwidTable =>
            new OwidTable(
                [
                    ["entityName", "year", "gdp"],
                    ["France", 1990, 50],
                    ["France", 2000, 100],
                    ["France", 2002, 300],
                    ["Germany", 1990, 60],
                    ["Germany", 2000, 400],
                    ["Germany", 2002, 600],
                ],
                [
                    {
                        slug: "gdp",
                        type: ColumnTypeNames.Numeric,
                        tolerance: 3,
                    },
                    { slug: "year", type: ColumnTypeNames.Year },
                ]
            )

        it("is absent on a chart tab whose data has no gaps", () => {
            const grapher = new GrapherState({
                table: completeTable(),
                ySlugs: "gdp",
                chartTypes: [GRAPHER_CHART_TYPES.SlopeChart],
                selectedEntityNames: ["France", "Germany"],
            })
            expect(grapher.toleranceNotice).toBeUndefined()
        })

        // A gap only counts if the entity carrying it is on screen
        const gapInSpainTable = (): OwidTable =>
            new OwidTable(
                [
                    ["entityName", "year", "gdp"],
                    ["France", 2000, 100],
                    ["France", 2001, 200],
                    ["France", 2002, 300],
                    ["Germany", 2000, 400],
                    ["Germany", 2001, 500],
                    ["Germany", 2002, 600],
                    ["Spain", 2000, 700],
                    ["Spain", 2001, 800],
                    // Spain has no 2002 value, which is the slope's end point
                ],
                [
                    {
                        slug: "gdp",
                        type: ColumnTypeNames.Numeric,
                        tolerance: 3,
                    },
                    { slug: "year", type: ColumnTypeNames.Year },
                ]
            )

        const makeSlopeGrapher = (
            selectedEntityNames: string[]
        ): GrapherState =>
            new GrapherState({
                table: gapInSpainTable(),
                ySlugs: "gdp",
                chartTypes: [GRAPHER_CHART_TYPES.SlopeChart],
                selectedEntityNames,
            })

        it("ignores a gap in an entity that isn't selected", () => {
            expect(
                makeSlopeGrapher(["France", "Germany"]).toleranceNotice
            ).toBeUndefined()
            expect(
                makeSlopeGrapher(["France", "Germany", "Spain"]).toleranceNotice
            ).toBeDefined()
        })
    })

    describe("appending to the authored note", () => {
        const NOTICE =
            "Where data for 2002 is unavailable, the value from the closest year between 1999 and 2001 is shown instead."

        it("separates the notice from a note ending in a period", () => {
            const grapher = makeGrapherWithTolerance({
                note: "Values are adjusted.",
            })
            expect(grapher.effectiveNote).toEqual(
                `Values are adjusted. ${NOTICE}`
            )
        })

        it("terminates a note that ends without punctuation", () => {
            const grapher = makeGrapherWithTolerance({
                note: "Values are adjusted",
            })
            expect(grapher.effectiveNote).toEqual(
                `Values are adjusted. ${NOTICE}`
            )
        })

        it("keeps a note's own end punctuation", () => {
            const grapher = makeGrapherWithTolerance({
                note: "Is this adjusted?",
            })
            expect(grapher.effectiveNote).toEqual(`Is this adjusted? ${NOTICE}`)
        })

        it("stands alone when there is no authored note", () => {
            expect(makeGrapherWithTolerance().effectiveNote).toEqual(NOTICE)
        })
    })
})

describe("download", () => {
    const makeGrapherWithGdpTable = (): GrapherState => {
        const table = SynthesizeGDPTable(
            { entityCount: 2, timeRange: [2000, 2010] },
            1
        )
        return new GrapherState({
            table,
            selectedEntityNames: [...table.availableEntityNames],
            dimensions: [
                {
                    slug: SampleColumnSlugs.GDP,
                    property: DimensionProperty.y,
                },
            ],
        })
    }

    const makeGrapher = (
        table: OwidTable,
        config: GrapherProgrammaticInterface = {}
    ): GrapherState =>
        new GrapherState({
            table,
            chartTypes: [GRAPHER_CHART_TYPES.LineChart],
            ySlugs: "gdp",
            selectedEntityNames: ["France"],
            ...config,
        })

    it("restricts the download to the selected time range on the table tab", () => {
        const grapher = makeGrapherWithGdpTable()
        grapher.setTab(GRAPHER_TAB_NAMES.Table)
        grapher.timelineHandleTimeBounds = [2003, 2005]

        const times = _.uniq(grapher.filteredTableForDownload.timeColumn.values)
        expect(_.min(times)).toBe(2003)
        expect(_.max(times)).toBe(2005)
    })

    it("does not restrict the full download table by the selected time range", () => {
        const grapher = makeGrapherWithGdpTable()
        grapher.setTab(GRAPHER_TAB_NAMES.Table)
        grapher.timelineHandleTimeBounds = [2003, 2005]

        const times = _.uniq(grapher.tableForDownload.timeColumn.values)
        expect(_.min(times)).toBe(2000)
        expect(_.max(times)).toBe(2009)
    })

    it("includes x, y, entity, code, and time columns for line charts", () => {
        const table = new OwidTable([
            ["entityName", "entityCode", "year", "gdp", "population"],
            ["France", "FRA", 2020, 2500, 67000000],
            ["France", "FRA", 2021, 2600, 67500000],
            ["Germany", "DEU", 2020, 3500, 83000000],
        ])

        const grapher = makeGrapher(table, {
            ySlugs: "gdp population",
            selectedEntityNames: ["France", "Germany"],
        })

        const downloadTable = grapher.filteredTableForDownload

        expect(downloadTable.columnSlugs).toEqual(
            expect.arrayContaining([
                "entityName",
                "entityCode",
                "year",
                "gdp",
                "population",
            ])
        )
        expect(downloadTable.numRows).toBe(3)
    })

    it("includes x, y, color, and size columns for scatter plots", () => {
        const table = new OwidTable([
            [
                "entityName",
                "entityCode",
                "year",
                "gdp",
                "lifeExpectancy",
                "continent",
                "population",
            ],
            ["France", "FRA", 2020, 2500, 82, "Europe", 67000000],
            ["Kenya", "KEN", 2020, 100, 66, "Africa", 53000000],
        ])

        const grapher = new GrapherState({
            table,
            chartTypes: [GRAPHER_CHART_TYPES.ScatterPlot],
            xSlug: "gdp",
            ySlugs: "lifeExpectancy",
            colorSlug: "continent",
            sizeSlug: "population",
        })

        const downloadTable = grapher.filteredTableForDownload

        expect(downloadTable.columnSlugs).toEqual(
            expect.arrayContaining([
                "entityName",
                "entityCode",
                "year",
                "gdp",
                "lifeExpectancy",
                "continent",
                "population",
            ])
        )
    })

    it("drops rows without any x or y values", () => {
        const table = new OwidTable([
            ["entityName", "entityCode", "year", "gdp", "population"],
            ["France", "FRA", 2020, 2500, 67000000],
            ["France", "FRA", 2021, null, null],
            ["France", "FRA", 2022, 2700, null],
        ])

        const grapher = makeGrapher(table, {
            ySlugs: "gdp population",
        })

        const downloadTable = grapher.filteredTableForDownload
        expect(downloadTable.numRows).toBe(2) // Only 2020 and 2022
    })

    it("looks up entity codes by entity name from the regions list", () => {
        // The input table has no code column; codes come from regionsData
        const table = new OwidTable([
            ["entityName", "entityId", "year", "gdp"],
            ["France", 1, 2020, 2500],
            ["Africa (FAO)", 2, 2020, 3500],
            ["Some Custom Entity", 3, 2020, 3600],
        ])

        const grapher = makeGrapher(table, {
            selectedEntityNames: [
                "France",
                "Africa (FAO)",
                "Some Custom Entity",
            ],
        })

        const downloadTable = grapher.filteredTableForDownload

        // The code column comes right after the entity name
        expect(downloadTable.columnSlugs.slice(0, 2)).toEqual([
            "entityName",
            "entityCode",
        ])
        expect(downloadTable.toPrettyCsv()).toEqual(
            [
                "Entity,Code,Year,gdp",
                "Africa (FAO),FAO_AFR,2020,3500",
                "France,FRA,2020,2500",
                "Some Custom Entity,,2020,3600",
            ].join("\n")
        )
    })

    it("omits the entity code column if no entity has a code", () => {
        const table = new OwidTable([
            ["entityName", "entityId", "year", "gdp"],
            ["Fire", 1, 2020, 2500],
            ["Earthquake", 2, 2020, 3500],
        ])

        const grapher = makeGrapher(table, {
            selectedEntityNames: ["Fire", "Earthquake"],
        })

        expect(grapher.filteredTableForDownload.columnSlugs).not.toContain(
            "entityCode"
        )
    })

    it("uses original time as main time column when there's only one y column", () => {
        const table = new OwidTable(
            [
                ["entityName", "entityCode", "year", "gdp"],
                ["France", "FRA", 2019, 2500],
                ["France", "FRA", 2020, null],
                ["France", "FRA", 2021, 2600],
            ],
            [
                {
                    slug: "gdp",
                    type: ColumnTypeNames.Numeric,
                    tolerance: 1,
                },
            ]
        )

        const grapher = makeGrapher(table)

        const downloadTable = grapher.filteredTableForDownload

        // Should not have the separate original time column when there's only one y
        // (it gets renamed to the main time column)
        expect(downloadTable.has("gdp-originalTime")).toBe(false)

        // The year column should exist and contain some years
        expect(downloadTable.has("year")).toBe(true)
        const years = downloadTable.get("year").values
        expect(years.length).toBeGreaterThan(0)
    })

    it("keeps original time columns separate when there are multiple y columns", () => {
        // Create a table with multiple y columns and tolerance applied
        let table = new OwidTable(
            [
                ["entityName", "entityCode", "year", "gdp", "population"],
                ["France", "FRA", 2019, 2500, null],
                ["France", "FRA", 2020, null, 67000000],
                ["France", "FRA", 2021, 2600, null],
            ],
            [
                {
                    slug: "gdp",
                    type: ColumnTypeNames.Numeric,
                    tolerance: 1,
                },
                {
                    slug: "population",
                    type: ColumnTypeNames.Numeric,
                    tolerance: 1,
                },
            ]
        )

        // Manually apply tolerance to both columns
        table = table.interpolateColumnWithTolerance("gdp")
        table = table.interpolateColumnWithTolerance("population")

        const grapher = makeGrapher(table, {
            ySlugs: "gdp population",
        })

        const downloadTable = grapher.filteredTableForDownload

        // With multiple y columns, original time columns should be kept separate
        expect(downloadTable.has("gdp-originalTime")).toBe(true)
        expect(downloadTable.has("population-originalTime")).toBe(true)
        expect(downloadTable.has("year")).toBe(true)
    })

    it("drops original time columns that are completely empty", () => {
        const table = new OwidTable([
            ["entityName", "entityCode", "year", "gdp", "population"],
            ["France", "FRA", 2020, 2500, 67000000],
            ["France", "FRA", 2021, 2600, 67500000],
        ])

        const grapher = makeGrapher(table, {
            ySlugs: "gdp population",
        })

        const downloadTable = grapher.filteredTableForDownload

        // No tolerance applied, so no original time columns should be present
        expect(downloadTable.has("gdp-originalTime")).toBe(false)
        expect(downloadTable.has("population-originalTime")).toBe(false)
    })

    it("replaces duplicate times with missing value placeholders in original time columns", () => {
        const inputTable = new OwidTable(
            [
                ["entityName", "entityCode", "year", "gdp"],
                ["France", "FRA", 2019, 2500],
                ["France", "FRA", 2020, null],
                ["France", "FRA", 2021, 2600],
            ],
            [
                {
                    slug: "gdp",
                    type: ColumnTypeNames.Numeric,
                    tolerance: 1,
                },
            ]
        )

        // Apply tolerance
        const table = inputTable.interpolateColumnWithTolerance("gdp")

        const grapher = makeGrapher(table)

        const downloadTable = grapher.filteredTableForDownload

        const originalTimes =
            downloadTable.get("gdp-originalTime").valuesIncludingErrorValues

        // When the original time and actual time are the same, the original
        // time should be replaced with a missing value placeholder
        expect(originalTimes[0]).toBe(ErrorValueTypes.MissingValuePlaceholder)
        expect(originalTimes[2]).toBe(ErrorValueTypes.MissingValuePlaceholder)

        // But not when they differ
        expect(originalTimes[1]).not.toBe(
            ErrorValueTypes.MissingValuePlaceholder
        )
    })

    it("handles discrete bar charts correctly", () => {
        const table = new OwidTable([
            ["entityName", "entityCode", "year", "gdp"],
            ["France", "FRA", 2020, 2500],
            ["Germany", "DEU", 2020, 3500],
            ["Italy", "ITA", 2020, 2000],
        ])

        const grapher = makeGrapher(table, {
            chartTypes: [GRAPHER_CHART_TYPES.DiscreteBar],
            selectedEntityNames: ["France", "Germany", "Italy"],
            maxTime: 2020,
        })

        const downloadTable = grapher.filteredTableForDownload
        expect(downloadTable.numRows).toBe(3)
        expect(downloadTable.get("year").uniqValues).toEqual([2020])
    })

    it("handles slope charts correctly", () => {
        const table = new OwidTable([
            ["entityName", "entityCode", "year", "gdp"],
            ["France", "FRA", 2010, 2000],
            ["France", "FRA", 2015, 2300],
            ["France", "FRA", 2020, 2500],
            ["Germany", "DEU", 2010, 3000],
            ["Germany", "DEU", 2015, 3300],
            ["Germany", "DEU", 2020, 3500],
        ])

        const grapher = makeGrapher(table, {
            chartTypes: [GRAPHER_CHART_TYPES.SlopeChart],
            selectedEntityNames: ["France", "Germany"],
            minTime: 2010,
            maxTime: 2020,
        })

        const downloadTable = grapher.filteredTableForDownload
        // Slope charts only show start and end times
        expect(downloadTable.numRows).toBe(4) // 2 entities × 2 times
        expect(downloadTable.get("year").uniqValues).toEqual([2010, 2020])
    })

    it("handles table data correctly", () => {
        const table = new OwidTable([
            ["entityName", "entityCode", "year", "gdp", "population"],
            ["France", "FRA", 2020, 2500, 67000000],
            ["Germany", "DEU", 2020, 3500, 83000000],
        ])

        const grapher = new GrapherState({
            table,
            tab: GRAPHER_TAB_CONFIG_OPTIONS.table,
            ySlugs: "gdp population",
        })

        const downloadTable = grapher.tableForDownload
        expect(downloadTable.numRows).toBe(2)
        expect(downloadTable.columnSlugs).toEqual(
            expect.arrayContaining(["gdp", "population"])
        )
    })

    it("handles empty tables gracefully", () => {
        const table = new OwidTable([
            ["entityName", "entityCode", "year", "gdp"],
        ])

        const grapher = makeGrapher(table, {
            selectedEntityNames: [],
        })

        expect(() => grapher.filteredTableForDownload).not.toThrow()
        const downloadTable = grapher.filteredTableForDownload
        expect(downloadTable.numRows).toBe(0)
        // Empty tables have no columns when filtered
        expect(downloadTable.columnSlugs.length).toBe(0)
    })

    it("handles error values in download data", () => {
        const table = new OwidTable(
            [
                ["entityName", "entityCode", "year", "gdp"],
                ["France", "FRA", 2019, 2500],
                ["France", "FRA", 2020, null],
                ["France", "FRA", 2021, 2600],
            ],
            [
                {
                    slug: "gdp",
                    type: ColumnTypeNames.Numeric,
                    tolerance: 1,
                },
            ]
        ).interpolateColumnWithTolerance("gdp")

        const grapher = makeGrapher(table)

        const downloadTable = grapher.filteredTableForDownload

        // Should include rows with valid values
        expect(downloadTable.numRows).toBeGreaterThan(0)

        // Error values should appear as empty cells in the CSV output
        const csv = downloadTable.toCsv()
        const lines = csv.split("\n")
        expect(lines.length).toBeGreaterThan(1)
    })

    it("handles map tab downloads correctly", () => {
        const table = new OwidTable([
            ["entityName", "entityCode", "year", "gdp"],
            ["France", "FRA", 2020, 2500],
            ["Germany", "DEU", 2020, 3500],
            ["France", "FRA", 2021, 2600],
            ["Germany", "DEU", 2021, 3700],
        ])

        const grapher = new GrapherState({
            table,
            hasMapTab: true,
            tab: GRAPHER_TAB_CONFIG_OPTIONS.map,
            ySlugs: "gdp",
            map: { time: 2020 },
        })

        const downloadTable = grapher.filteredTableForDownload

        // Map downloads should include the selected time
        expect(downloadTable.numRows).toBeGreaterThan(0)
        expect(downloadTable.columnSlugs).toEqual(
            expect.arrayContaining(["entityName", "entityCode", "year", "gdp"])
        )

        // Should only include data for the selected year (2020)
        const years = downloadTable.get("year").uniqValues
        expect(years).toEqual([2020])
    })
})

describe("hasTimeline", () => {
    const makeGrapher = (): GrapherState => {
        const table = SynthesizeGDPTable({ timeRange: [2000, 2010] }, 1)
        return new GrapherState({
            table,
            ySlugs: SampleColumnSlugs.GDP,
            selectedEntityNames: table.availableEntityNames,
            hasMapTab: true,
        })
    }

    it("charts with timeline", () => {
        const grapher = makeGrapher()
        grapher.chartTypes = [GRAPHER_CHART_TYPES.LineChart]
        expect(grapher.hasTimeline).toBeTruthy()
        grapher.chartTypes = [GRAPHER_CHART_TYPES.SlopeChart]
        expect(grapher.hasTimeline).toBeTruthy()
        grapher.chartTypes = [GRAPHER_CHART_TYPES.StackedArea]
        expect(grapher.hasTimeline).toBeTruthy()
        grapher.chartTypes = [GRAPHER_CHART_TYPES.StackedBar]
        expect(grapher.hasTimeline).toBeTruthy()
        grapher.chartTypes = [GRAPHER_CHART_TYPES.DiscreteBar]
        expect(grapher.hasTimeline).toBeTruthy()
    })

    it("map tab has timeline even if chart doesn't", () => {
        const grapher = makeGrapher()
        grapher.hideTimeline = true
        grapher.chartTypes = [GRAPHER_CHART_TYPES.LineChart]
        expect(grapher.hasTimeline).toBeFalsy()
        grapher.tab = GRAPHER_TAB_CONFIG_OPTIONS.map
        expect(grapher.hasTimeline).toBeTruthy()
        grapher.map.hideTimeline = true
        expect(grapher.hasTimeline).toBeFalsy()
    })
})

describe("on the table tab", () => {
    it("applies the chart transform, but keeps the timeline over all entities", () => {
        const table = new OwidTable(
            [
                ["entityName", "year", "gdp"],
                ["France", 2000, 100],
                ["France", 2001, 200],
                ["Germany", 2000, 300],
                ["Germany", 2003, 400],
            ],
            [{ slug: "gdp", type: ColumnTypeNames.Numeric }]
        )
        const grapher = new GrapherState({
            table,
            ySlugs: "gdp",
            selectedEntityNames: ["France"],
        })

        grapher.setTab(GRAPHER_TAB_NAMES.Table)

        expect(grapher.transformedTable.availableEntityNames).toEqual([
            "France",
        ])
        expect(grapher.times).toContain(2003)
    })
})

describe("authors can use maxTime", () => {
    it("can can create a discretebar chart with correct maxtime", () => {
        const table = SynthesizeGDPTable({ timeRange: [2000, 2010] })
        const grapher = new GrapherState({
            table,
            chartTypes: [GRAPHER_CHART_TYPES.DiscreteBar],
            selectedEntityNames: [...table.availableEntityNames],
            maxTime: 2005,
            ySlugs: "GDP",
        })
        const chart = grapher.chartState
        expect(chart.errorInfo.reason).toBeFalsy()
    })
})

describe("time domain tests", () => {
    const seed = 1
    const table = SynthesizeGDPTable(
        { entityCount: 2, timeRange: [2000, 2010] },
        seed
    ).replaceRandomCells(17, [SampleColumnSlugs.GDP], seed)
    const grapher = new GrapherState({
        table,
        selectedEntityNames: [...table.availableEntityNames],
        dimensions: [
            {
                slug: SampleColumnSlugs.GDP,
                property: DimensionProperty.y,
                variableId: SampleColumnSlugs.GDP as any,
            },
        ],
    })

    it("get the default time domain from the primary dimensions", () => {
        expect(grapher.times).toEqual(Int32Array.of(2003, 2004, 2008))
        expect(grapher.startHandleTimeBound).toEqual(-Infinity)
        expect(grapher.endHandleTimeBound).toEqual(Infinity)
    })
})

describe("adjustStateForTab", () => {
    // Helper: create a grapher with data and multiple chart types
    const createGrapher = (
        overrides?: Partial<GrapherInterface>
    ): GrapherState => {
        const table = SynthesizeGDPTable({
            entityCount: 3,
            timeRange: [2000, 2010],
        })
        return new GrapherState({
            table,
            selectedEntityNames: table.availableEntityNames.slice(0, 2),
            ySlugs: SampleColumnSlugs.GDP,
            chartTypes: [
                GRAPHER_CHART_TYPES.LineChart,
                GRAPHER_CHART_TYPES.DiscreteBar,
                GRAPHER_CHART_TYPES.StackedArea,
                GRAPHER_CHART_TYPES.SlopeChart,
            ],
            ...overrides,
        })
    }

    const switchTab = (grapher: GrapherState, tab: GrapherTabName): void => {
        const previousTab = grapher.activeTab
        grapher.setTab(tab)
        grapher.onTabChange(previousTab, tab)
    }

    describe("time handle adjustment", () => {
        it("collapses time range to single time when switching to a single-time tab", () => {
            const grapher = createGrapher()

            // Start with a time range
            grapher.timelineHandleTimeBounds = [-Infinity, Infinity]
            expect(grapher.startHandleTimeBound).not.toBe(
                grapher.endHandleTimeBound
            )

            switchTab(grapher, GRAPHER_TAB_NAMES.DiscreteBar)

            // A single time is now selected
            expect(grapher.startHandleTimeBound).toBe(
                grapher.endHandleTimeBound
            )
        })

        it("collapses time range to the end time when switching to the table tab", () => {
            const grapher = createGrapher()
            grapher.timelineHandleTimeBounds = [2000, 2010]

            switchTab(grapher, GRAPHER_TAB_NAMES.Table)

            expect(grapher.startHandleTimeBound).toBe(
                grapher.endHandleTimeBound
            )
            expect(grapher.endHandleTimeBound).toBe(2010)
        })

        it("expands the table's single time to a range when switching back to a range tab", () => {
            const grapher = createGrapher()
            grapher.timelineHandleTimeBounds = [2000, 2010]
            switchTab(grapher, GRAPHER_TAB_NAMES.Table)

            switchTab(grapher, GRAPHER_TAB_NAMES.LineChart)

            expect(grapher.startHandleTimeBound).not.toBe(
                grapher.endHandleTimeBound
            )
        })

        it("does not lock the table tab's timeline to a single time", () => {
            const grapher = createGrapher()
            switchTab(grapher, GRAPHER_TAB_NAMES.Table)

            expect(grapher.onlyTimeRangeSelectionPossible).toBe(false)
            expect(grapher.isSingleTimeSelectionActive).toBe(false)
        })

        it("expands single time to a range when switching to a range tab", () => {
            const grapher = createGrapher()

            // Start with a single time
            grapher.timelineHandleTimeBounds = [2005, 2005]

            switchTab(grapher, GRAPHER_TAB_NAMES.LineChart)

            // A time range is now selected
            expect(grapher.startHandleTimeBound).not.toBe(
                grapher.endHandleTimeBound
            )
        })

        it("preserves selected time when expanding to a range with empty selection", () => {
            const grapher = createGrapher({
                chartTypes: [
                    GRAPHER_CHART_TYPES.LineChart,
                    GRAPHER_CHART_TYPES.Marimekko,
                ],
            })

            // Mimic Marimekko-style state with no explicit selection.
            grapher.selection.clearSelection()
            grapher.timelineHandleTimeBounds = [2005, 2005]

            switchTab(grapher, GRAPHER_TAB_NAMES.LineChart)

            expect(grapher.endHandleTimeBound).toBe(2005)
            expect(grapher.startHandleTimeBound).toBe(-Infinity)
        })

        it("does not modify handles if they already match the target tab's mode", () => {
            const grapher = createGrapher()

            // Already a range — switching to LineChart should be a no-op
            grapher.timelineHandleTimeBounds = [2000, 2010]
            switchTab(grapher, GRAPHER_TAB_NAMES.LineChart)
            expect(grapher.timelineHandleTimeBounds).toEqual([2000, 2010])

            // Already single time — switching to DiscreteBar should be a no-op
            grapher.timelineHandleTimeBounds = [2005, 2005]
            switchTab(grapher, GRAPHER_TAB_NAMES.DiscreteBar)
            expect(grapher.timelineHandleTimeBounds).toEqual([2005, 2005])
        })

        it("expands a single time for StackedArea, which prefers a range", () => {
            const grapher = createGrapher({
                chartTypes: [
                    GRAPHER_CHART_TYPES.StackedArea,
                    GRAPHER_CHART_TYPES.StackedDiscreteBar,
                ],
            })

            // Start with a single time
            grapher.timelineHandleTimeBounds = [2005, 2005]

            switchTab(grapher, GRAPHER_TAB_NAMES.StackedArea)

            expect(grapher.activeTab).toEqual(GRAPHER_TAB_NAMES.StackedArea)
            expect(grapher.startHandleTimeBound).not.toBe(
                grapher.endHandleTimeBound
            )
        })
    })

    describe("entity selection adjustment", () => {
        const createGrapherWithSecondaryScatter = (
            primaryChartType: GrapherChartType
        ): GrapherState =>
            createGrapher({
                xSlug: SampleColumnSlugs.Population,
                chartTypes: [primaryChartType, GRAPHER_CHART_TYPES.ScatterPlot],
            })

        it.each([
            GRAPHER_CHART_TYPES.LineChart,
            GRAPHER_CHART_TYPES.SlopeChart,
            GRAPHER_CHART_TYPES.DiscreteBar,
        ])(
            "clears a secondary scatter's selection after a round trip via %s",
            (primaryChartType) => {
                const grapher =
                    createGrapherWithSecondaryScatter(primaryChartType)
                grapher.populateFromQueryParams({ tab: "scatter", country: "" })
                expect(grapher.selection.hasSelection).toBe(false)

                switchTab(grapher, primaryChartType)
                expect(grapher.selection.hasSelection).toBe(true)

                switchTab(grapher, GRAPHER_TAB_NAMES.ScatterPlot)
                expect(grapher.selection.selectedEntityNames).toEqual([])
                expect(grapher.queryStr).toContain("country=")
            }
        )

        it("clears a secondary scatter's selection in relative mode", () => {
            const grapher = createGrapherWithSecondaryScatter(
                GRAPHER_CHART_TYPES.LineChart
            )
            grapher.populateFromQueryParams({ tab: "scatter", country: "" })
            grapher.stackMode = StackMode.relative
            expect(grapher.isRelativeMode).toBe(true)

            switchTab(grapher, GRAPHER_TAB_NAMES.LineChart)
            switchTab(grapher, GRAPHER_TAB_NAMES.ScatterPlot)

            expect(grapher.selection.selectedEntityNames).toEqual([])
        })

        it("keeps a secondary scatter's selection when the user changed it", () => {
            const grapher = createGrapherWithSecondaryScatter(
                GRAPHER_CHART_TYPES.LineChart
            )
            grapher.selection.deselectEntity(
                grapher.selection.selectedEntityNames[0]
            )
            expect(grapher.areSelectedEntitiesDifferentThanAuthors).toBe(true)
            const userSelection = grapher.selection.selectedEntityNames

            switchTab(grapher, GRAPHER_TAB_NAMES.ScatterPlot)

            expect(grapher.selection.selectedEntityNames).toEqual(userSelection)
        })

        it("keeps the authored selection and time range of a scatter-only chart", () => {
            const grapher = createGrapher({
                xSlug: SampleColumnSlugs.Population,
                chartTypes: [GRAPHER_CHART_TYPES.ScatterPlot],
                minTime: 2000,
                maxTime: 2010,
            })
            const authoredSelection = grapher.selection.selectedEntityNames

            switchTab(grapher, GRAPHER_TAB_NAMES.Table)
            switchTab(grapher, GRAPHER_TAB_NAMES.ScatterPlot)

            expect(grapher.selection.selectedEntityNames).toEqual(
                authoredSelection
            )
            expect(grapher.startHandleTimeBound).not.toBe(
                grapher.endHandleTimeBound
            )
        })

        it("collapses a scatter-only chart with an authored single time after a range is set on the table", () => {
            const grapher = createGrapher({
                xSlug: SampleColumnSlugs.Population,
                chartTypes: [GRAPHER_CHART_TYPES.ScatterPlot],
                minTime: 2010,
                maxTime: 2010,
            })

            switchTab(grapher, GRAPHER_TAB_NAMES.Table)
            grapher.timelineHandleTimeBounds = [2000, 2010]
            switchTab(grapher, GRAPHER_TAB_NAMES.ScatterPlot)

            expect(grapher.startHandleTimeBound).toBe(
                grapher.endHandleTimeBound
            )
        })

        it("expands a scatter-only chart with an authored single time to a range in relative mode", () => {
            const grapher = createGrapher({
                xSlug: SampleColumnSlugs.Population,
                chartTypes: [GRAPHER_CHART_TYPES.ScatterPlot],
                minTime: 2010,
                maxTime: 2010,
            })
            grapher.stackMode = StackMode.relative

            switchTab(grapher, GRAPHER_TAB_NAMES.Table)
            switchTab(grapher, GRAPHER_TAB_NAMES.ScatterPlot)

            expect(grapher.startHandleTimeBound).not.toBe(
                grapher.endHandleTimeBound
            )
        })

        it("keeps the authored selection and single time of a scatter-only chart", () => {
            const grapher = createGrapher({
                xSlug: SampleColumnSlugs.Population,
                chartTypes: [GRAPHER_CHART_TYPES.ScatterPlot],
                minTime: 2010,
                maxTime: 2010,
            })
            const authoredSelection = grapher.selection.selectedEntityNames
            const authoredHandles = [...grapher.timelineHandleTimeBounds]

            switchTab(grapher, GRAPHER_TAB_NAMES.Table)
            switchTab(grapher, GRAPHER_TAB_NAMES.ScatterPlot)

            expect(grapher.selection.selectedEntityNames).toEqual(
                authoredSelection
            )
            expect(grapher.timelineHandleTimeBounds).toEqual(authoredHandles)
        })

        it("keeps a time scatter's selection when it is the only chart type", () => {
            const grapher = createGrapher({
                chartTypes: [GRAPHER_CHART_TYPES.ScatterPlot],
            })
            const authoredSelection = grapher.selection.selectedEntityNames

            switchTab(grapher, GRAPHER_TAB_NAMES.Table)
            switchTab(grapher, GRAPHER_TAB_NAMES.ScatterPlot)

            expect(grapher.selection.selectedEntityNames).toEqual(
                authoredSelection
            )
        })

        it("keeps a secondary time scatter's selection", () => {
            const grapher = createGrapher({
                chartTypes: [
                    GRAPHER_CHART_TYPES.LineChart,
                    GRAPHER_CHART_TYPES.ScatterPlot,
                ],
            })
            const authoredSelection = grapher.selection.selectedEntityNames
            grapher.populateFromQueryParams({ tab: "scatter", country: "" })

            switchTab(grapher, GRAPHER_TAB_NAMES.LineChart)
            switchTab(grapher, GRAPHER_TAB_NAMES.ScatterPlot)

            expect(grapher.selection.selectedEntityNames).toEqual(
                authoredSelection
            )
        })
    })
})

describe("relative mode follows the facet strategy in effect", () => {
    const makeStackedDiscreteBarGrapher = (): GrapherState => {
        const table = SynthesizeGDPTable(
            { entityCount: 4, timeRange: [2000, 2010] },
            1
        )
        return new GrapherState({
            table,
            chartTypes: [GRAPHER_CHART_TYPES.StackedDiscreteBar],
            hideRelativeToggle: false,
            selectedEntityNames: [...table.availableEntityNames],
            dimensions: [
                {
                    slug: SampleColumnSlugs.GDP,
                    property: DimensionProperty.y,
                },
                {
                    slug: SampleColumnSlugs.Population,
                    property: DimensionProperty.y,
                },
            ],
        })
    }

    it("keeps relative mode when facet=entity isn't offered by the chart", () => {
        const grapher = makeStackedDiscreteBarGrapher()
        grapher.selectedFacetStrategy = FacetStrategy.entity
        grapher.stackMode = StackMode.relative

        expect(grapher.availableFacetStrategies).not.toContain(
            FacetStrategy.entity
        )
        expect(grapher.facetStrategy).toEqual(FacetStrategy.none)
        expect(grapher.canToggleRelativeMode).toBe(true)
        expect(grapher.isRelativeMode).toBe(true)
    })

    it("drops relative mode when facet=metric is offered and picked", () => {
        const grapher = makeStackedDiscreteBarGrapher()
        grapher.selectedFacetStrategy = FacetStrategy.metric
        grapher.stackMode = StackMode.relative

        expect(grapher.availableFacetStrategies).toContain(FacetStrategy.metric)
        expect(grapher.facetStrategy).toEqual(FacetStrategy.metric)
        expect(grapher.canToggleRelativeMode).toBe(false)
        expect(grapher.isRelativeMode).toBe(false)
    })

    const makeStackedAreaGrapher = (
        numSelectedEntities: number
    ): GrapherState => {
        const table = SynthesizeGDPTable(
            { entityCount: 4, timeRange: [2000, 2010] },
            1
        )
        return new GrapherState({
            table,
            chartTypes: [GRAPHER_CHART_TYPES.StackedArea],
            hideRelativeToggle: false,
            selectedEntityNames: table.availableEntityNames.slice(
                0,
                numSelectedEntities
            ),
            dimensions: [
                {
                    slug: SampleColumnSlugs.GDP,
                    property: DimensionProperty.y,
                },
            ],
        })
    }

    it("resolves the relative toggle on a stacked area chart without a MobX cycle", () => {
        const grapher = makeStackedAreaGrapher(4)
        grapher.selectedFacetStrategy = FacetStrategy.metric
        grapher.stackMode = StackMode.relative

        expect(grapher.availableFacetStrategies).not.toContain(
            FacetStrategy.metric
        )
        expect(grapher.facetStrategy).toEqual(FacetStrategy.none)
        expect(grapher.canToggleRelativeMode).toBe(true)
        expect(grapher.isRelativeMode).toBe(true)
    })

    it("keeps relative mode for a single selected entity when facet=metric isn't offered", () => {
        const grapher = makeStackedAreaGrapher(1)
        grapher.selectedFacetStrategy = FacetStrategy.metric
        grapher.stackMode = StackMode.relative

        expect(grapher.availableFacetStrategies).not.toContain(
            FacetStrategy.metric
        )
        expect(grapher.facetStrategy).toEqual(FacetStrategy.none)
        expect(grapher.canToggleRelativeMode).toBe(true)
        expect(grapher.isRelativeMode).toBe(true)
    })

    const makeStackedAreaPercentagesGrapher = (): GrapherState => {
        const table = SynthesizeGDPTable(
            { entityCount: 4, timeRange: [2000, 2010] },
            1
        ).updateDefs((def) => {
            // A Currency column reports "$" whatever its def says
            if (
                def.slug === SampleColumnSlugs.GDP ||
                def.slug === SampleColumnSlugs.Population
            )
                def.type = ColumnTypeNames.Percentage
            return def
        })
        return new GrapherState({
            table,
            chartTypes: [GRAPHER_CHART_TYPES.StackedArea],
            hideRelativeToggle: false,
            selectedEntityNames: [...table.availableEntityNames],
            dimensions: [
                {
                    slug: SampleColumnSlugs.GDP,
                    property: DimensionProperty.y,
                },
                {
                    slug: SampleColumnSlugs.Population,
                    property: DimensionProperty.y,
                },
            ],
        })
    }

    it("never offers facet=metric for percentages, so relative mode survives it", () => {
        const grapher = makeStackedAreaPercentagesGrapher()
        grapher.stackMode = StackMode.relative

        expect(grapher.availableFacetStrategies).not.toContain(
            FacetStrategy.metric
        )

        grapher.selectedFacetStrategy = FacetStrategy.metric

        expect(grapher.facetStrategy).toEqual(FacetStrategy.entity)
        expect(grapher.canToggleRelativeMode).toBe(true)
        expect(grapher.isRelativeMode).toBe(true)
    })
})

describe("isStaticLayoutResponsive", () => {
    const phoneBounds = new Bounds(0, 0, 328, 575)
    const createStaticGrapher = (
        options: GrapherProgrammaticInterface,
        bounds: Bounds = phoneBounds
    ): GrapherState => {
        const grapher = new GrapherState({
            bounds,
            staticBounds: bounds,
            ...options,
        })
        grapher.isExportingToSvgOrPng = true
        return grapher
    }

    it.each([
        {
            width: 328,
            isNarrow: true,
            isSemiNarrow: true,
            isSmall: true,
            isMedium: true,
        },
        {
            width: 600,
            isNarrow: false,
            isSemiNarrow: false,
            isSmall: true,
            isMedium: true,
        },
    ])("takes breakpoints from a width of $width when set", (expected) => {
        const grapher = createStaticGrapher(
            { isStaticLayoutResponsive: true },
            new Bounds(0, 0, expected.width, 575)
        )
        expect({
            width: expected.width,
            isNarrow: grapher.isNarrow,
            isSemiNarrow: grapher.isSemiNarrow,
            isSmall: grapher.isSmall,
            isMedium: grapher.isMedium,
        }).toEqual(expected)
    })

    it("sizes fonts and patterns like a live chart when set", () => {
        const grapher = createStaticGrapher({ isStaticLayoutResponsive: true })
        expect(grapher.isStaticAndSmall).toBe(false)
        expect(grapher.baseFontSize).toBe(14)
        expect(grapher.patternScale).toBe(1)
    })

    it("keeps the static layout when unset", () => {
        const grapher = createStaticGrapher({})
        expect(grapher.isNarrow).toBe(false)
        expect(grapher.isSemiNarrow).toBe(false)
        expect(grapher.isSmall).toBe(false)
        expect(grapher.isMedium).toBe(false)
        expect(grapher.isStaticAndSmall).toBe(true)
        expect(grapher.baseFontSize).toBeCloseTo(22.36, 2)
        expect(grapher.patternScale).toBeLessThan(1)
    })

    it("lets an explicit baseFontSize win", () => {
        const grapher = createStaticGrapher({
            isStaticLayoutResponsive: true,
            baseFontSize: 12,
        })
        expect(grapher.baseFontSize).toBe(12)
    })
})

describe("urls", () => {
    it("does not include country param in url if unchanged", () => {
        const grapher = new GrapherState({
            chartPageUrl: "/grapher/foo",
            selectedEntityNames: ["Iceland", "Afghanistan"],
        })
        expect(grapher.canonicalUrl).toBe("/grapher/foo")
    })

    it("includes the tab param in embed url even if it's the default value", () => {
        const grapher = new GrapherState({
            chartPageUrl: "/grapher/foo",
            tab: GRAPHER_TAB_CONFIG_OPTIONS.map,
            hasMapTab: true,
        })
        expect(grapher.embedUrl).toEqual("/grapher/foo?tab=map")
    })

    describe("createNarrativeChartUrl", () => {
        const adminCreateNarrativeChartPath =
            "narrative-charts/create?type=multiDim&chartConfigId=abc"
        const makeGrapherState = (queryStr: string): GrapherState =>
            new GrapherState({
                env: "dev", // so that admin controls are shown
                adminBaseUrl: "https://ourworldindata.org",
                manager: { adminCreateNarrativeChartPath, queryStr },
            })

        it("passes the live grapher state on as a single encoded param", () => {
            const url = makeGrapherState(
                "?tab=line&country=ETH~MDG"
            ).createNarrativeChartUrl!
            expect(url).toEqual(
                "https://ourworldindata.org/admin/narrative-charts/create?type=multiDim&chartConfigId=abc&grapherQueryStr=tab%3Dline%26country%3DETH~MDG"
            )
            // the nested query string round-trips back into query params
            const grapherQueryStr = new URL(url).searchParams.get(
                "grapherQueryStr"
            )!
            expect(Url.fromQueryStr(grapherQueryStr).queryParams).toEqual({
                tab: "line",
                country: "ETH~MDG",
            })
        })

        it("omits the param when the grapher is in its default state", () => {
            expect(makeGrapherState("").createNarrativeChartUrl).toEqual(
                "https://ourworldindata.org/admin/narrative-charts/create?type=multiDim&chartConfigId=abc"
            )
        })
    })

    it("can upgrade legacy urls", () => {
        expect(legacyToCurrentGrapherQueryParams("?year=2000")).toEqual({
            time: "2000",
        })

        // Do not override time if set
        expect(
            legacyToCurrentGrapherQueryParams("?year=2000&time=2001..2002")
        ).toEqual({ time: "2001..2002" })
    })

    it("doesn't apply selection if addCountryMode is 'disabled'", () => {
        const grapher = new GrapherState({
            selectedEntityNames: ["usa", "canada"],
            addCountryMode: EntitySelectionMode.Disabled,
        })
        const url = setSelectedEntityNamesParam(Url.fromQueryParams({}), [
            "usa",
        ])
        grapher.populateFromQueryParams(url.queryParams)
        expect(grapher.selection.selectedEntityNames).toEqual(["usa", "canada"])
    })

    it("respects empty country selection", () => {
        const grapher = new GrapherState({
            selectedEntityNames: ["usa", "canada"],
            queryStr: "country=",
        })
        grapher.inputTable = new OwidTable() // setting the table affects the selection
        expect(grapher.selection.selectedEntityNames).toEqual([])
    })

    it("parses tab=table correctly", () => {
        const grapher = new GrapherState({})
        grapher.populateFromQueryParams({ tab: "table" })
        expect(grapher.activeTab).toEqual(GRAPHER_TAB_NAMES.Table)
    })

    it("parses tab=map correctly", () => {
        const grapher = new GrapherState({ hasMapTab: true })
        grapher.populateFromQueryParams({ tab: "map" })
        expect(grapher.activeTab).toEqual(GRAPHER_TAB_NAMES.WorldMap)
    })

    it("parses tab=chart correctly", () => {
        const grapher = new GrapherState({
            chartTypes: [GRAPHER_CHART_TYPES.ScatterPlot],
        })
        grapher.populateFromQueryParams({ tab: "chart" })
        expect(grapher.activeTab).toEqual(GRAPHER_TAB_NAMES.ScatterPlot)
    })

    it("parses tab=line and tab=slope correctly", () => {
        const grapher = new GrapherState({
            chartTypes: [
                GRAPHER_CHART_TYPES.LineChart,
                GRAPHER_CHART_TYPES.SlopeChart,
            ],
        })
        grapher.populateFromQueryParams({ tab: "line" })
        expect(grapher.activeTab).toEqual(GRAPHER_TAB_NAMES.LineChart)
        grapher.populateFromQueryParams({ tab: "slope" })
        expect(grapher.activeTab).toEqual(GRAPHER_TAB_NAMES.SlopeChart)
    })

    it("switches to the first chart tab if the given chart isn't available", () => {
        const grapher = new GrapherState({
            chartTypes: [
                GRAPHER_CHART_TYPES.LineChart,
                GRAPHER_CHART_TYPES.SlopeChart,
            ],
        })
        grapher.populateFromQueryParams({ tab: "bar" })
        expect(grapher.activeTab).toEqual(GRAPHER_TAB_NAMES.LineChart)
    })

    it("switches to the map tab if no chart is available", () => {
        const grapher = new GrapherState({ chartTypes: [], hasMapTab: true })
        grapher.populateFromQueryParams({ tab: "line" })
        expect(grapher.activeTab).toEqual(GRAPHER_TAB_NAMES.WorldMap)
    })

    it("switches to the table tab if it's the only tab available", () => {
        const grapher = new GrapherState({ chartTypes: [] })
        grapher.populateFromQueryParams({ tab: "line" })
        expect(grapher.activeTab).toEqual(GRAPHER_TAB_NAMES.Table)
    })

    it("adds tab=chart to the URL if there is a single chart tab", () => {
        const grapher = new GrapherState({
            hasMapTab: true,
            tab: GRAPHER_TAB_CONFIG_OPTIONS.map,
            chartTypes: ["Marimekko"],
        })
        grapher.setTab(GRAPHER_TAB_NAMES.Marimekko)
        expect(grapher.changedParams.tab).toEqual("chart")
    })

    it("adds the chart type name as tab query param if there are multiple chart tabs", () => {
        const grapher = new GrapherState({
            chartTypes: [
                GRAPHER_CHART_TYPES.LineChart,
                GRAPHER_CHART_TYPES.SlopeChart,
            ],
            hasMapTab: true,
            tab: GRAPHER_TAB_CONFIG_OPTIONS.map,
        })
        grapher.setTab(GRAPHER_TAB_NAMES.LineChart)
        expect(grapher.changedParams.tab).toEqual("line")
    })

    it("shows a multi-year chart by default", () => {
        const grapher = new GrapherState({})
        expect(grapher.activeTab).toEqual(GRAPHER_TAB_NAMES.LineChart)
        expect(grapher.timelineHandleTimeBounds).toEqual([-Infinity, Infinity])
    })

    it("shows a single-year map by default", () => {
        const grapher = new GrapherState({ hasMapTab: true })
        grapher.populateFromQueryParams({ tab: "map" })
        expect(grapher.activeTab).toEqual(GRAPHER_TAB_NAMES.WorldMap)
        expect(grapher.timelineHandleTimeBounds).toEqual([Infinity, Infinity])
    })

    it("stops animation when switching to a tab where playback is disabled", () => {
        const grapher = new GrapherState({
            chartTypes: [
                GRAPHER_CHART_TYPES.LineChart,
                GRAPHER_CHART_TYPES.SlopeChart,
            ],
        })

        // Animations are enabled for the default line chart tab
        expect(grapher.disablePlay).toBe(false)

        // Play the animation
        void grapher.timelineController.play()

        // Switch to the slope tab (where timeline animation is disabled)
        const previousTab = grapher.activeTab
        grapher.setTab(GRAPHER_TAB_NAMES.SlopeChart)
        grapher.onTabChange(previousTab, GRAPHER_TAB_NAMES.SlopeChart)

        // Animation should be stopped
        expect(grapher.disablePlay).toBe(true)
        expect(grapher.isTimelineAnimationPlaying).toBe(false)
    })

    it("keeps an authored entity selection when switching to Marimekko in the editor", () => {
        // `isEditor` is read from `window.isEditor` at construction time,
        // mirroring how the admin chart editor marks itself. This test file
        // runs in a plain (non-jsdom) environment, so `window` doesn't
        // otherwise exist here.
        ;(globalThis as any).window = { isEditor: true }
        try {
            const table = SynthesizeGDPTable({
                entityCount: 3,
                timeRange: [2000, 2010],
            })
            const selectedEntityNames = table.availableEntityNames.slice(0, 2)
            const grapher = new GrapherState({
                table,
                chartTypes: [
                    GRAPHER_CHART_TYPES.LineChart,
                    GRAPHER_CHART_TYPES.Marimekko,
                ],
                selectedEntityNames,
                dimensions: [
                    {
                        slug: SampleColumnSlugs.GDP,
                        property: DimensionProperty.y,
                        variableId: SampleColumnSlugs.GDP as any,
                    },
                ],
            })

            const previousTab = grapher.activeTab
            grapher.setTab(GRAPHER_TAB_NAMES.Marimekko)
            grapher.onTabChange(previousTab, GRAPHER_TAB_NAMES.Marimekko)

            expect(grapher.selection.selectedEntityNames).toEqual(
                selectedEntityNames
            )

            // The time handles should also be left untouched in the editor
            // (outside the editor, switching to a single-time chart type
            // like Marimekko moves both handles to the same time)
            expect(grapher.timelineHandleTimeBounds).toEqual([
                -Infinity,
                Infinity,
            ])
        } finally {
            delete (globalThis as any).window
        }
    })
})

describe("populateFromQueryParams", () => {
    it("ignores overlay=embed", () => {
        const grapher = new GrapherState({})
        grapher.populateFromQueryParams({ overlay: "embed" })
        expect(grapher.activeModal).toBeUndefined()
    })

    it("ignores invalid query param values", () => {
        const grapher = new GrapherState({})
        grapher.populateFromQueryParams({ overlay: "invalid" })
        expect(grapher.activeModal).toBeUndefined()
    })

    it("sets axis scale type", () => {
        const grapher = new GrapherState({
            xAxis: { scaleType: ScaleType.log },
        })
        grapher.populateFromQueryParams({ xScale: "linear" })
        expect(grapher.xAxis.scaleType).toBe("linear")
    })

    it("stores non-grapher query params in externalQueryParams", () => {
        const grapher = new GrapherState({})
        grapher.populateFromQueryParams({
            tab: "map",
            customParam: "customValue",
        } as any)
        expect(grapher.externalQueryParams).toEqual({
            customParam: "customValue",
        })
    })
})

it("can serialize scaleType if it changes", () => {
    expect(new GrapherState({}).changedParams.xScale).toEqual(undefined)
    const grapher = new GrapherState({
        xAxis: { scaleType: ScaleType.linear },
    })
    expect(grapher.changedParams.xScale).toEqual(undefined)
    grapher.xAxis.scaleType = ScaleType.log
    expect(grapher.changedParams.xScale).toEqual(ScaleType.log)
})

describe("time and year url params", () => {
    type TimeBoundsCase = [name: string, query: string, bounds: TimeBounds]
    type TimeBoundCase = [name: string, query: string, bound: TimeBound]

    // The url spells the unbounded time values as these two keywords
    const latest = TimeBoundValue.positiveInfinity
    const earliest = TimeBoundValue.negativeInfinity

    const makeGrapherWithDailyData = (): GrapherState => {
        const dataset = new Map([
            [
                142609,
                {
                    data: {
                        years: [-1, 0, 1, 2],
                        entities: [1, 2, 1, 2],
                        values: [51, 52, 53, 54],
                    },
                    metadata: {
                        id: 142609,
                        display: {
                            zeroDay: "2020-01-21",
                            timeInterval: TimeInterval.Day,
                        },
                        dimensions: {
                            entities: {
                                values: [
                                    {
                                        name: "United Kingdom",
                                        code: "GBR",
                                        id: 1,
                                    },
                                    { name: "Ireland", code: "IRL", id: 2 },
                                ],
                            },
                            years: {
                                values: [
                                    {
                                        id: -1,
                                    },
                                    {
                                        id: 0,
                                    },
                                    {
                                        id: 1,
                                    },
                                    {
                                        id: 2,
                                    },
                                ],
                            },
                        },
                    },
                },
            ],
        ])
        const state = new GrapherState({
            dimensions: [
                {
                    variableId: 142609,
                    property: DimensionProperty.y,
                },
            ],
            minTime: -5000,
            maxTime: 5000,
            hasMapTab: true,
        })
        state.inputTable = buildOwidTableFromIndicators(
            dataset,
            state.dimensionConfigs,
            {}
        )
        return state
    }

    function fromQueryParams(
        params: LegacyGrapherQueryParams,
        props?: Partial<GrapherInterface>
    ): GrapherState {
        const grapher = new GrapherState(props ?? {})
        grapher.populateFromQueryParams(
            legacyToCurrentGrapherQueryParams(queryParamsToStr(params))
        )
        return grapher
    }

    function toQueryParams(
        props?: Partial<GrapherInterface>
    ): Partial<GrapherQueryParams> {
        const grapher = new GrapherState({
            minTime: -5000,
            maxTime: 5000,
            hasMapTab: true,
            map: { time: 5000 },
        })
        if (props) grapher.updateFromObject(props)
        return grapher.changedParams
    }

    describe("time parameter", () => {
        describe("with years", () => {
            const cases: TimeBoundsCase[] = [
                ["single year", "1500", [1500, 1500]],
                ["single year negative", "-1500", [-1500, -1500]],
                ["single year zero", "0", [0, 0]],
                ["single year latest", "latest", [latest, latest]],
                ["single year earliest", "earliest", [earliest, earliest]],
                ["two years", "2000..2005", [2000, 2005]],
                ["negative years", "-500..-1", [-500, -1]],
                ["right unbounded", "2000..latest", [2000, latest]],
                ["left unbounded", "earliest..2005", [earliest, 2005]],
                ["both unbounded", "earliest..latest", [earliest, latest]],
            ]

            // Still parsed for the sake of existing urls, no longer generated
            const legacyCases: TimeBoundsCase[] = [
                ["right unbounded [legacy]", "2000..", [2000, latest]],
                ["left unbounded [legacy]", "..2005", [earliest, 2005]],
                ["both unbounded [legacy]", "..", [earliest, latest]],
            ]

            it.each([...cases, ...legacyCases])(
                "parses %s",
                (_name, query, bounds) => {
                    const grapher = fromQueryParams({ time: query })
                    expect(grapher.timelineHandleTimeBounds).toEqual(bounds)
                }
            )

            it.each(cases)("encodes %s", (_name, query, bounds) => {
                const params = toQueryParams({
                    minTime: bounds[0],
                    maxTime: bounds[1],
                })
                expect(params.time).toEqual(query)
            })

            it.each([...cases, ...legacyCases])(
                "parses %s on the map tab",
                (_name, query, bounds) => {
                    const grapher = fromQueryParams({
                        tab: GRAPHER_TAB_QUERY_PARAMS.map,
                        time: query,
                    })
                    expect(grapher.timelineHandleTimeBounds).toEqual(bounds)
                }
            )

            it.each(cases)(
                "encodes %s on the map tab",
                (_name, query, bounds) => {
                    const params = toQueryParams({
                        hasMapTab: true,
                        tab: GRAPHER_TAB_CONFIG_OPTIONS.map,
                        map: { startTime: bounds[0], time: bounds[1] },
                    })
                    expect(params.time).toEqual(query)
                }
            )

            it("empty string doesn't change time", () => {
                const grapher = fromQueryParams(
                    { time: "" },
                    { minTime: 0, maxTime: 5 }
                )
                expect(grapher.timelineHandleTimeBounds).toEqual([0, 5])
            })

            it("doesn't include URL param if it's identical to original config", () => {
                const grapher = new GrapherState({
                    minTime: 0,
                    maxTime: 75,
                })
                expect(grapher.hasUserChangedTimeHandles).toBe(false)
                expect(grapher.changedParams.time).toEqual(undefined)
            })

            it("doesn't include URL param if unbounded is encoded as `undefined`", () => {
                const grapher = new GrapherState({
                    minTime: undefined,
                    maxTime: 75,
                })
                expect(grapher.hasUserChangedTimeHandles).toBe(false)
                expect(grapher.changedParams.time).toEqual(undefined)
            })
        })

        describe("with days", () => {
            const cases: TimeBoundsCase[] = [
                ["single day", "2020-01-22", [1, 1]],
                ["single day negative", "2020-01-01", [-20, -20]],
                ["single day zero", "2020-01-21", [0, 0]],
                ["single day latest", "latest", [latest, latest]],
                ["single day earliest", "earliest", [earliest, earliest]],
                ["two days", "2020-01-01..2020-02-01", [-20, 11]],
                ["left unbounded", "earliest..2020-02-01", [earliest, 11]],
                ["right unbounded", "2020-01-01..latest", [-20, latest]],
                ["both unbounded", "earliest..latest", [earliest, latest]],
            ]

            // Still parsed for the sake of existing urls, no longer generated:
            // the unbounded forms above without a keyword, and raw day numbers
            const legacyCases: TimeBoundsCase[] = [
                ["right unbounded [legacy]", "2020-01-01..", [-20, latest]],
                ["left unbounded [legacy]", "..2020-01-01", [earliest, -20]],
                ["both unbounded [legacy]", "..", [earliest, latest]],
                ["single day (number)", "5", [5, 5]],
                ["range (number)", "-5..5", [-5, 5]],
                ["unbounded range (number)", "-500..", [-500, latest]],
            ]

            it.each([...cases, ...legacyCases])(
                "parses %s",
                (_name, query, bounds) => {
                    const grapher = makeGrapherWithDailyData()
                    grapher.populateFromQueryParams({ time: query })
                    expect(grapher.timelineHandleTimeBounds).toEqual(bounds)
                }
            )

            it.each(cases)("encodes %s", (_name, query, bounds) => {
                const grapher = makeGrapherWithDailyData()
                grapher.updateFromObject({
                    minTime: bounds[0],
                    maxTime: bounds[1],
                })
                expect(grapher.changedParams.time).toEqual(query)
            })
        })
    })

    describe("year parameter (applies to map only)", () => {
        describe("with years", () => {
            const cases: TimeBoundCase[] = [
                ["single year", "1500", 1500],
                ["single year negative", "-1500", -1500],
                ["single year zero", "0", 0],
                ["single year latest", "latest", latest],
                ["single year earliest", "earliest", earliest],
            ]

            it.each(cases)("parses %s", (_name, query, bound) => {
                const grapher = fromQueryParams({ year: query })
                expect(grapher.timelineHandleTimeBounds[1]).toEqual(bound)
            })

            it.each(cases)("encodes %s", (_name, query, bound) => {
                const params = toQueryParams({
                    tab: GRAPHER_TAB_CONFIG_OPTIONS.map,
                    map: { time: bound },
                })
                expect(params.time).toEqual(query)
            })

            it("empty string doesn't change time", () => {
                const grapher = fromQueryParams({ year: "", time: "2015" })
                expect(grapher.timelineHandleTimeBounds[1]).toEqual(2015)
            })
        })

        describe("with days", () => {
            const cases: TimeBoundCase[] = [
                ["single day", "2020-01-30", 9],
                ["single day negative", "2020-01-01", -20],
                ["single day zero", "2020-01-21", 0],
                ["single day latest", "latest", latest],
                ["single day earliest", "earliest", earliest],
            ]

            // Still parsed for the sake of existing urls, no longer generated
            const legacyCases: TimeBoundCase[] = [
                ["single day (number)", "0", 0],
            ]

            it("can clear query params", () => {
                const grapher = makeGrapherWithDailyData()
                grapher.populateFromQueryParams(
                    legacyToCurrentGrapherQueryParams("?year=2020-01-30")
                )
                expect(grapher.queryStr).toBeTruthy()

                grapher.clearQueryParams()
                expect(grapher.queryStr).toBeFalsy()
            })

            it.each([...cases, ...legacyCases])(
                "parses %s",
                (_name, query, bound) => {
                    const grapher = makeGrapherWithDailyData()
                    grapher.populateFromQueryParams(
                        legacyToCurrentGrapherQueryParams(`?year=${query}`)
                    )
                    expect(grapher.timelineHandleTimeBounds).toEqual([
                        bound,
                        bound,
                    ])
                }
            )

            it.each(cases)("encodes %s", (_name, query, bound) => {
                const grapher = makeGrapherWithDailyData()
                grapher.updateFromObject({
                    tab: GRAPHER_TAB_CONFIG_OPTIONS.map,
                    map: { time: bound },
                })
                expect(grapher.changedParams.time).toEqual(query)
            })
        })
    })
})

describe("showLegend", () => {
    it("shows the legend by default", () => {
        expect(new GrapherState({}).showLegend).toBe(true)
    })

    it("hides the legend when the chart shows values only", () => {
        expect(
            new GrapherState({ labelMode: ChartLabelMode.Values }).showLegend
        ).toBe(false)
    })
})

describe("removeInvalidFocusedSeriesNames", () => {
    const table = SynthesizeGDPTable({ entityNames: ["France", "Spain"] })

    it("drops a focused entity when the series are indicators", () => {
        const grapher = new GrapherState({
            table,
            ySlugs: `${SampleColumnSlugs.GDP} ${SampleColumnSlugs.Population}`,
            selectedEntityNames: ["France"],
            focusedSeriesNames: ["France"],
        })

        grapher.removeInvalidFocusedSeriesNames()

        expect(grapher.focusArray.seriesNames).toEqual([])
    })

    it("keeps focused series that are plotted and drops the rest", () => {
        const grapher = new GrapherState({
            table,
            ySlugs: SampleColumnSlugs.GDP,
            selectedEntityNames: ["France", "Spain"],
            focusedSeriesNames: ["France", "Canada"],
        })

        grapher.removeInvalidFocusedSeriesNames()

        expect(grapher.focusArray.seriesNames).toEqual(["France"])
    })

    it("leaves focus alone before the data is ready", () => {
        const grapher = new GrapherState({
            table,
            ySlugs: SampleColumnSlugs.GDP,
            selectedEntityNames: ["France"],
            focusedSeriesNames: ["Canada"],
        })
        grapher.isDataReady = false

        grapher.removeInvalidFocusedSeriesNames()

        expect(grapher.focusArray.seriesNames).toEqual(["Canada"])
    })
})

it("clears the peer params along with the other query params", () => {
    const grapher = new GrapherState({})
    grapher.populateFromQueryParams({
        peerCountries: PeerCountryStrategy.DefaultSelection,
        peerCount: "6",
    })

    grapher.clearQueryParams()

    expect(grapher.peerCountryStrategy).toBeUndefined()
    expect(grapher.peerCount).toBeUndefined()
})

describe("selected entities that aren't in the data", () => {
    const makeTable = (entityNames: string[]): OwidTable =>
        SynthesizeGDPTable({ entityNames, timeRange: [2000, 2010] }, 1)

    const makeGrapher = (
        config: GrapherProgrammaticInterface = {}
    ): GrapherState =>
        new GrapherState({
            table: makeTable(["France", "Spain"]),
            title: "GDP",
            chartTypes: [GRAPHER_CHART_TYPES.LineChart],
            selectedEntityNames: ["France"],
            dimensions: [
                { slug: SampleColumnSlugs.GDP, property: DimensionProperty.y },
            ],
            ...config,
        })

    const queryParamsForCountries = (
        entityNames: string[]
    ): GrapherQueryParams =>
        setSelectedEntityNamesParam(Url.fromQueryParams({}), entityNames)
            .queryParams

    it("draws a single-entity chart as if the unknown name weren't there", () => {
        const config = { addCountryMode: EntitySelectionMode.SingleEntity }
        const grapher = makeGrapher(config)
        grapher.populateFromQueryParams(
            queryParamsForCountries(["France", "Narnia"])
        )
        const franceOnly = makeGrapher(config)
        franceOnly.populateFromQueryParams(queryParamsForCountries(["France"]))

        expect(grapher.selection.selectedEntityNames).toEqual(["France"])
        expect(grapher.facetStrategy).toEqual(FacetStrategy.none)
        expect(grapher.fullTitle).toEqual(franceOnly.fullTitle)
    })

    it("keeps unknown names in the saved config and the URL", () => {
        const grapher = makeGrapher()
        grapher.populateFromQueryParams(
            queryParamsForCountries(["France", "Narnia"])
        )

        expect(grapher.toObject().selectedEntityNames).toEqual([
            "France",
            "Narnia",
        ])
        expect(grapher.changedParams.country).toEqual("FRA~Narnia")
    })

    it("shows a name again once a table that has it is loaded", () => {
        const grapher = makeGrapher()
        grapher.populateFromQueryParams(
            queryParamsForCountries(["France", "Narnia"])
        )
        expect(grapher.selection.selectedEntityNames).toEqual(["France"])

        grapher.inputTable = makeTable(["France", "Narnia"])
        expect(grapher.selection.selectedEntityNames).toEqual([
            "France",
            "Narnia",
        ])
    })

    it("carries unknown names from the chart to the map tab", () => {
        const grapher = makeGrapher({
            hasMapTab: true,
            bounds: new Bounds(0, 0, 1200, 800),
            map: { selectedEntityNames: ["Spain"] },
        })
        grapher.populateFromQueryParams(
            queryParamsForCountries(["France", "Narnia"])
        )

        grapher.syncEntitySelectionBetweenChartAndMap(
            GRAPHER_TAB_NAMES.LineChart,
            GRAPHER_TAB_NAMES.WorldMap
        )
        expect(grapher.mapConfig.selection.selectedEntityNames).toEqual([
            "France",
            "Narnia",
        ])
    })

    it("keeps an all-unknown selection empty across tab switches", () => {
        const grapher = makeGrapher({
            chartTypes: [GRAPHER_CHART_TYPES.LineChart],
            hasMapTab: true,
        })
        grapher.populateFromQueryParams(queryParamsForCountries(["Narnia"]))
        expect(grapher.selection.hasSelection).toBe(false)

        grapher.onTabChange(
            GRAPHER_TAB_NAMES.LineChart,
            GRAPHER_TAB_NAMES.Table
        )
        grapher.onTabChange(
            GRAPHER_TAB_NAMES.Table,
            GRAPHER_TAB_NAMES.LineChart
        )

        expect(
            grapher.selection.selectedEntityNamesIncludingUnavailable
        ).toEqual(["Narnia"])
        expect(grapher.selection.hasSelection).toBe(false)
    })

    it("filters a selection loaded through reset, as config loaders do", () => {
        const grapher = makeGrapher()
        grapher.reset()
        grapher.updateFromObject({
            title: "GDP",
            selectedEntityNames: ["France"],
            dimensions: [
                { slug: SampleColumnSlugs.GDP, property: DimensionProperty.y },
            ],
        })
        grapher.populateFromQueryParams(
            queryParamsForCountries(["France", "Narnia"])
        )
        grapher.inputTable = makeTable(["France", "Spain"])

        expect(grapher.selection.selectedEntityNames).toEqual(["France"])
        expect(
            grapher.selection.selectedEntityNamesIncludingUnavailable
        ).toEqual(["France", "Narnia"])
    })

    it("reports no data, not no selection, when every name is unknown", () => {
        const grapher = makeGrapher()
        grapher.populateFromQueryParams(queryParamsForCountries(["Narnia"]))
        const nothingSelected = makeGrapher({ selectedEntityNames: [] })

        expect(grapher.chartState.errorInfo.reason).toEqual(
            "No data for the selected countries and regions"
        )
        expect(nothingSelected.chartState.errorInfo.reason).toEqual(
            "No country or region selected"
        )
    })

    it("offers no selection filter in the data table when every name is unknown", () => {
        const grapher = makeGrapher()
        grapher.populateFromQueryParams(queryParamsForCountries(["Narnia"]))

        expect(
            grapher.dataTableFilterOptions.map((option) => option.value)
        ).not.toContain("selection")
    })
})
