import { MigratableConfig } from "./helpers"

/** Before/after pairs pinning what each migration step rewrites */
export const MIGRATION_FIXTURES: {
    name: string
    before: MigratableConfig
    after: MigratableConfig
}[] = [
    {
        name: "drops selectedData",
        before: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.001.json",
            selectedData: [{ index: 0, entityId: 1 }],
            title: "Test",
        },
        after: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.002.json",
            title: "Test",
        },
    },
    {
        name: "expands hideTitleAnnotation into hideAnnotationFieldsInTitle",
        before: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.002.json",
            hideTitleAnnotation: true,
        },
        after: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.003.json",
            hideAnnotationFieldsInTitle: {
                entity: true,
                time: true,
                changeInPrefix: true,
            },
        },
    },
    {
        name: "expands a false hideTitleAnnotation",
        before: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.002.json",
            hideTitleAnnotation: false,
        },
        after: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.003.json",
            hideAnnotationFieldsInTitle: {
                entity: false,
                time: false,
                changeInPrefix: false,
            },
        },
    },
    {
        name: "drops data",
        before: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.003.json",
            data: { availableEntities: [] },
        },
        after: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.004.json",
        },
    },
    {
        name: "drops hideLinesOutsideTolerance",
        before: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.004.json",
            hideLinesOutsideTolerance: true,
        },
        after: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.005.json",
        },
    },
    {
        name: "turns a non-line type into chartTypes",
        before: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.005.json",
            type: "ScatterPlot",
            hasChartTab: true,
        },
        after: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.006.json",
            chartTypes: ["ScatterPlot"],
        },
    },
    {
        name: "turns a hidden chart tab into empty chartTypes",
        before: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.005.json",
            type: "ScatterPlot",
            hasChartTab: false,
        },
        after: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.006.json",
            chartTypes: [],
        },
    },
    {
        name: "turns an explicit line type into chartTypes",
        before: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.005.json",
            type: "LineChart",
        },
        after: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.006.json",
            chartTypes: ["LineChart"],
        },
    },
    {
        name: "leaves a config without a type alone",
        before: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.005.json",
            hasChartTab: true,
        },
        after: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.006.json",
        },
    },
    {
        name: "renames map.projection to map.region",
        before: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.006.json",
            hasMapTab: true,
            map: {
                projection: "Europe",
                time: 2000,
            },
        },
        after: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.007.json",
            hasMapTab: true,
            map: {
                region: "Europe",
                time: 2000,
            },
        },
    },
    {
        name: "folds map.colorScale.customNumericMinValue into customNumericValues",
        before: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.007.json",
            hasMapTab: true,
            map: {
                colorScale: {
                    customNumericMinValue: 0,
                    customNumericValues: [1, 2, 3],
                },
            },
        },
        after: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.008.json",
            hasMapTab: true,
            map: {
                colorScale: {
                    customNumericValues: [0, 1, 2, 3],
                },
            },
        },
    },
    {
        name: "folds colorScale.customNumericMinValue into customNumericValues",
        before: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.007.json",
            colorScale: {
                customNumericMinValue: 10,
                customNumericValues: [20, 30],
            },
        },
        after: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.008.json",
            colorScale: {
                customNumericValues: [10, 20, 30],
            },
        },
    },
    {
        name: "resets non-manual binningStrategy to auto and drops the bin count",
        before: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.008.json",
            map: {
                colorScale: {
                    binningStrategy: "ckmeans",
                    binningStrategyBinCount: 5,
                },
            },
            colorScale: {
                binningStrategy: "manual",
                binningStrategyBinCount: 3,
            },
        },
        after: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.009.json",
            map: {
                colorScale: {
                    binningStrategy: "auto",
                },
            },
            colorScale: {
                binningStrategy: "manual",
            },
        },
    },
    {
        name: "renames hideLegend to hideSeriesLabels on a line chart",
        before: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.009.json",
            hideLegend: true,
        },
        after: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.010.json",
            hideSeriesLabels: true,
        },
    },
    {
        name: "carries a false hideLegend across on a line chart",
        before: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.009.json",
            hideLegend: false,
        },
        after: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.010.json",
            hideSeriesLabels: false,
        },
    },
    {
        name: "renames hideLegend even on a chart type without series labels",
        before: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.009.json",
            chartTypes: ["ScatterPlot"],
            hideLegend: true,
        },
        after: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.010.json",
            chartTypes: ["ScatterPlot"],
            hideSeriesLabels: true,
        },
    },
    {
        name: "leaves a config without hideLegend alone",
        before: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.009.json",
            title: "Test",
        },
        after: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.010.json",
            title: "Test",
        },
    },
    {
        name: "replaces yearIsDay with timeInterval",
        before: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.010.json",
            dimensions: [
                {
                    property: "y",
                    variableId: 1,
                    display: { yearIsDay: true },
                },
                {
                    property: "y",
                    variableId: 2,
                    display: { yearIsDay: false },
                },
                { property: "y", variableId: 3, display: { unit: "%" } },
            ],
        },
        after: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.011.json",
            dimensions: [
                {
                    property: "y",
                    variableId: 1,
                    display: { timeInterval: "day" },
                },
                { property: "y", variableId: 2, display: {} },
                { property: "y", variableId: 3, display: { unit: "%" } },
            ],
        },
    },
    {
        name: "replaces the gv+owid logo with the OWID logo",
        before: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.011.json",
            logo: "gv+owid",
        },
        after: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.012.json",
            logo: "owid",
        },
    },
    {
        name: "drops isPublished",
        before: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.012.json",
            isPublished: true,
            title: "A title",
        },
        after: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.013.json",
            title: "A title",
        },
    },
    {
        name: "turns a map.columnSlug on a later y dimension into a map dimension",
        before: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.013.json",
            dimensions: [
                { property: "y", variableId: 1 },
                { property: "y", variableId: 2 },
            ],
            map: { columnSlug: "2", time: 2000 },
        },
        after: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.014.json",
            dimensions: [
                { property: "y", variableId: 1 },
                { property: "y", variableId: 2 },
                { property: "map", variableId: 2 },
            ],
            map: { time: 2000 },
        },
    },
    {
        name: "keeps the target year of the dimension a map.columnSlug names",
        before: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.013.json",
            dimensions: [
                { property: "y", variableId: 1 },
                { property: "x", variableId: 2, targetYear: 2000 },
            ],
            map: { columnSlug: "2-2000" },
        },
        after: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.014.json",
            dimensions: [
                { property: "y", variableId: 1 },
                { property: "x", variableId: 2, targetYear: 2000 },
                { property: "map", variableId: 2, targetYear: 2000 },
            ],
            map: {},
        },
    },
    {
        name: "maps a column slug dimension by its slug",
        before: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.013.json",
            dimensions: [
                { property: "y", slug: "gdp" },
                { property: "y", slug: "population" },
            ],
            map: { columnSlug: "population" },
        },
        after: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.014.json",
            dimensions: [
                { property: "y", slug: "gdp" },
                { property: "y", slug: "population" },
                { property: "map", slug: "population" },
            ],
            map: {},
        },
    },
    {
        name: "drops a map.columnSlug on the first y dimension",
        before: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.013.json",
            dimensions: [
                { property: "y", variableId: 1 },
                { property: "y", variableId: 2 },
            ],
            map: { columnSlug: "1" },
        },
        after: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.014.json",
            dimensions: [
                { property: "y", variableId: 1 },
                { property: "y", variableId: 2 },
            ],
            map: {},
        },
    },
    {
        name: "drops a map.columnSlug that names no dimension",
        before: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.013.json",
            dimensions: [{ property: "y", variableId: 1 }],
            map: { columnSlug: "3" },
        },
        after: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.014.json",
            dimensions: [{ property: "y", variableId: 1 }],
            map: {},
        },
    },
    {
        name: "drops a map.columnSlug in a layer without dimensions",
        before: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.013.json",
            map: { columnSlug: "2" },
        },
        after: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.014.json",
            map: {},
        },
    },
    {
        name: "keeps an existing map dimension over a map.columnSlug",
        before: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.013.json",
            dimensions: [
                { property: "y", variableId: 1 },
                { property: "y", variableId: 2 },
                { property: "map", variableId: 3 },
            ],
            map: { columnSlug: "2" },
        },
        after: {
            $schema:
                "https://files.ourworldindata.org/schemas/grapher-schema.014.json",
            dimensions: [
                { property: "y", variableId: 1 },
                { property: "y", variableId: 2 },
                { property: "map", variableId: 3 },
            ],
            map: {},
        },
    },
]

/**
 * Patch stacks, parent first. Migrating then merging must give the same config
 * as merging then migrating, unless the stack names a `nonCommutingReason`: a
 * step that can't be expressed one layer at a time
 */
export const PATCH_STACK_FIXTURES: {
    name: string
    patches: MigratableConfig[]
    nonCommutingReason?: string
}[] = [
    {
        name: "a child alongside a parent's selectedData",
        patches: [
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.001.json",
                selectedData: [{ index: 0, entityId: 1 }],
            },
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.001.json",
                title: "Child",
            },
        ],
    },
    {
        name: "a child turning an inherited hideTitleAnnotation back off",
        patches: [
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.002.json",
                hideTitleAnnotation: true,
            },
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.002.json",
                hideTitleAnnotation: false,
            },
        ],
    },
    {
        name: "a child alongside a parent's data",
        patches: [
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.003.json",
                data: { availableEntities: [] },
            },
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.003.json",
                title: "Child",
            },
        ],
    },
    {
        name: "a child alongside a parent's hideLinesOutsideTolerance",
        patches: [
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.004.json",
                hideLinesOutsideTolerance: true,
            },
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.004.json",
                title: "Child",
            },
        ],
    },
    {
        name: "a child naming the chart type whose tab its parent hid",
        nonCommutingReason:
            "the step reads type and hasChartTab together, and they sit in different layers",
        patches: [
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.005.json",
                hasChartTab: false,
            },
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.005.json",
                type: "ScatterPlot",
            },
        ],
    },
    {
        name: "a child overriding its parent's chart type",
        patches: [
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.005.json",
                type: "ScatterPlot",
            },
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.005.json",
                type: "LineChart",
            },
        ],
    },
    {
        name: "a child setting a map time under a parent's map projection",
        patches: [
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.006.json",
                map: { projection: "Europe" },
            },
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.006.json",
                map: { time: 2000 },
            },
        ],
    },
    {
        name: "a child setting the min value for its parent's custom bins",
        nonCommutingReason:
            "the step folds customNumericMinValue into customNumericValues, and they sit in different layers",
        patches: [
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.007.json",
                colorScale: { customNumericValues: [20, 30] },
            },
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.007.json",
                colorScale: { customNumericMinValue: 10 },
            },
        ],
    },
    {
        name: "a child choosing a binning strategy for its parent's bin count",
        patches: [
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.008.json",
                colorScale: { binningStrategyBinCount: 7 },
            },
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.008.json",
                colorScale: { binningStrategy: "ckmeans" },
            },
        ],
    },
    {
        name: "a scatter plot child under a parent's hideLegend",
        patches: [
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.009.json",
                hideLegend: true,
            },
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.009.json",
                chartTypes: ["ScatterPlot"],
            },
        ],
    },
    {
        name: "a child turning an inherited hideLegend back off",
        patches: [
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.009.json",
                hideLegend: true,
            },
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.009.json",
                hideLegend: false,
            },
        ],
    },
    {
        name: "a child replacing dimensions that carry yearIsDay",
        patches: [
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.010.json",
                dimensions: [
                    {
                        property: "y",
                        variableId: 1,
                        display: { yearIsDay: true },
                    },
                ],
            },
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.010.json",
                dimensions: [
                    {
                        property: "y",
                        variableId: 1,
                        display: { yearIsDay: false },
                    },
                ],
            },
        ],
    },
    {
        name: "a child overriding a parent's logo with gv+owid",
        patches: [
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.011.json",
                logo: "core+owid",
            },
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.011.json",
                logo: "gv+owid",
            },
        ],
    },
    {
        name: "a child overriding a parent's isPublished",
        patches: [
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.012.json",
                isPublished: true,
            },
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.012.json",
                isPublished: false,
            },
        ],
    },
    {
        name: "a child pointing the map at a later y dimension of its parent",
        nonCommutingReason:
            "the step reads map.columnSlug and dimensions together, and they sit in different layers",
        patches: [
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.013.json",
                dimensions: [
                    { property: "y", variableId: 1 },
                    { property: "y", variableId: 2 },
                ],
            },
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.013.json",
                map: { columnSlug: "2" },
            },
        ],
    },
    {
        name: "a child pointing the map back at its parent's first y dimension",
        nonCommutingReason:
            "the parent's slug becomes a map dimension, which the child's dropped slug no longer overrides",
        patches: [
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.013.json",
                dimensions: [
                    { property: "y", variableId: 1 },
                    { property: "y", variableId: 2 },
                ],
                map: { columnSlug: "2" },
            },
            {
                $schema:
                    "https://files.ourworldindata.org/schemas/grapher-schema.013.json",
                map: { columnSlug: "1" },
            },
        ],
    },
]
