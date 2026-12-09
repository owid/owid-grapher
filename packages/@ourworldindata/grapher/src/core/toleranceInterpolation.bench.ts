// Benchmarks for OwidTable tolerance interpolation and chart table transforms,
// including COVID-scale daily chart fixtures.
// Run with `yarn testBenchmarks toleranceInterpolation`; `yarn test` skips them.
//
// Times include Vite's module-runner overhead, which bundled code doesn't have,
// so compare runs against each other (before vs after on the same machine)
// rather than reading them as production timings.

import { test } from "vitest"
import { ErrorValueTypes, OwidTable } from "@ourworldindata/core-table"
import {
    ColumnTypeNames,
    CoreColumnStore,
    CoreValueType,
    GRAPHER_CHART_TYPES,
    OwidColumnDef,
    OwidTableSlugs,
} from "@ourworldindata/types"
import { GrapherState } from "./GrapherState.js"
import { ScatterPlotChartState } from "../scatterCharts/ScatterPlotChartState.js"
import { DiscreteBarChartState } from "../barCharts/DiscreteBarChartState.js"
import { LineChartState } from "../lineCharts/LineChartState.js"
import { StackedDiscreteBarChartState } from "../stackedCharts/StackedDiscreteBarChartState.js"

const seededRandom = (seed: number): (() => number) => {
    let state = seed | 0
    return (): number => {
        state = (state + 0x6d2b79f5) | 0
        let t = Math.imul(state ^ (state >>> 15), 1 | state)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

const CONTINENTS = [
    "Africa",
    "Asia",
    "Europe",
    "North America",
    "Oceania",
    "South America",
]

interface SyntheticColumnSpec {
    slug: string
    density: number
    tolerance?: number
    type?: ColumnTypeNames
    /** If set, only emit values on these specific times (e.g. continent in 1 year/day) */
    onlyTimes?: number[]
}

/**
 * Generates a realistic sparse OwidTable with `numEntities` entities over `times`.
 * Rows are only created where at least one column has a value (matching how
 * buildOwidTableFromIndicators produces sparse joined tables).
 */
function makeSyntheticTable({
    numEntities,
    times,
    timeSlug = OwidTableSlugs.Day,
    columns,
    seed = 42,
}: {
    numEntities: number
    times: number[]
    timeSlug?: OwidTableSlugs.Day | OwidTableSlugs.Year
    columns: SyntheticColumnSpec[]
    seed?: number
}): OwidTable {
    const random = seededRandom(seed)

    const entityNames: string[] = []
    const timeValues: number[] = []
    const colValues: Record<string, CoreValueType[]> = {}
    for (const col of columns) colValues[col.slug] = []

    const onlyTimeSets = columns.map((c) =>
        c.onlyTimes ? new Set(c.onlyTimes) : undefined
    )

    for (let e = 1; e <= numEntities; e++) {
        const entityName = `Entity ${e}`
        const continent = CONTINENTS[e % CONTINENTS.length]
        for (const time of times) {
            let anyValue = false
            const rowVals: CoreValueType[] = new Array(columns.length).fill(
                ErrorValueTypes.MissingValuePlaceholder
            )
            for (let ci = 0; ci < columns.length; ci++) {
                const col = columns[ci]
                const onlySet = onlyTimeSets[ci]
                if (onlySet) {
                    if (onlySet.has(time)) {
                        rowVals[ci] =
                            col.type === ColumnTypeNames.String
                                ? continent
                                : e * 1000 + time
                        anyValue = true
                    }
                } else if (random() < col.density) {
                    rowVals[ci] =
                        col.type === ColumnTypeNames.String
                            ? continent
                            : random() * 1000
                    anyValue = true
                }
            }
            if (anyValue) {
                entityNames.push(entityName)
                timeValues.push(time)
                for (let ci = 0; ci < columns.length; ci++) {
                    colValues[columns[ci].slug].push(rowVals[ci])
                }
            }
        }
    }

    const columnStore: CoreColumnStore = {
        [OwidTableSlugs.EntityName]: entityNames,
        [timeSlug]: timeValues,
        ...colValues,
    }

    const columnDefs: OwidColumnDef[] = [
        { slug: OwidTableSlugs.EntityName, type: ColumnTypeNames.EntityName },
        {
            slug: timeSlug,
            type:
                timeSlug === OwidTableSlugs.Day
                    ? ColumnTypeNames.Day
                    : ColumnTypeNames.Year,
        },
        ...columns.map((col): OwidColumnDef => ({
            slug: col.slug,
            type: col.type ?? ColumnTypeNames.Numeric,
            display:
                col.tolerance !== undefined
                    ? { tolerance: col.tolerance }
                    : undefined,
        })),
    ]

    return new OwidTable(columnStore, columnDefs)
}

const makeRange = (start: number, end: number): number[] => {
    const out: number[] = []
    for (let i = start; i < end; i++) out.push(i)
    return out
}

// --- Fixtures ---

// 1. COVID daily scatter plot: ~180 entities × 800 days (~100k sparse rows)
//    X = vaccinations (sparse, tolerance 7), Y = deaths (sparse, tolerance 7),
//    size = population (yearly -> ~3 points), color = continent (1 point)
const makeCovidScatterTable = (): OwidTable =>
    makeSyntheticTable({
        numEntities: 180,
        times: makeRange(0, 800),
        timeSlug: OwidTableSlugs.Day,
        columns: [
            { slug: "vaccinations", density: 0.45, tolerance: 7 },
            { slug: "deaths", density: 0.55, tolerance: 7 },
            { slug: "population", density: 1, onlyTimes: [0, 365, 730] },
            {
                slug: "continent",
                density: 1,
                type: ColumnTypeNames.String,
                onlyTimes: [0],
            },
        ],
        seed: 101,
    })

// 2. COVID daily multi-metric bar chart: 4 daily indicators (tolerance 7) + continent color
//    ~150 entities × 600 days
const makeCovidMultiBarTable = (): OwidTable =>
    makeSyntheticTable({
        numEntities: 150,
        times: makeRange(0, 600),
        timeSlug: OwidTableSlugs.Day,
        columns: [
            { slug: "cases", density: 0.5, tolerance: 7 },
            { slug: "deaths", density: 0.5, tolerance: 7 },
            { slug: "hospitalizations", density: 0.3, tolerance: 7 },
            { slug: "icu", density: 0.25, tolerance: 7 },
            {
                slug: "continent",
                density: 1,
                type: ColumnTypeNames.String,
                onlyTimes: [0],
                tolerance: Infinity,
            },
        ],
        seed: 202,
    })

// 3. COVID daily line chart with continent color (selected 20 entities × 1000 days)
const makeCovidLineWithColorTable = (): OwidTable =>
    makeSyntheticTable({
        numEntities: 40,
        times: makeRange(0, 1000),
        timeSlug: OwidTableSlugs.Day,
        columns: [
            { slug: "daily_cases", density: 0.6, tolerance: 0 },
            {
                slug: "continent",
                density: 1,
                type: ColumnTypeNames.String,
                onlyTimes: [0],
                tolerance: Infinity,
            },
        ],
        seed: 303,
    })

// 4. Yearly multi-indicator chart (5 Y columns with tolerance 5, 220 entities × 80 years)
const makeYearlyMultiColTable = (): OwidTable =>
    makeSyntheticTable({
        numEntities: 220,
        times: makeRange(1945, 2025),
        timeSlug: OwidTableSlugs.Year,
        columns: [
            { slug: "y1", density: 0.6, tolerance: 5 },
            { slug: "y2", density: 0.5, tolerance: 5 },
            { slug: "y3", density: 0.4, tolerance: 5 },
            { slug: "y4", density: 0.7, tolerance: 5 },
            { slug: "y5", density: 0.5, tolerance: 0 },
        ],
        seed: 404,
    })

// --- Benchmarks ---

test("COVID scatter: tableAfterColorAndSizeToleranceApplication (size + color, ~180x800)", async ({
    bench,
}) => {
    const inputTable = makeCovidScatterTable()
    await bench("covid-scatter-color-size", () => {
        const grapher = new GrapherState({
            table: inputTable,
            chartTypes: [GRAPHER_CHART_TYPES.ScatterPlot],
            xSlug: "vaccinations",
            ySlugs: "deaths",
            sizeSlug: "population",
            colorSlug: "continent",
        })
        const result = grapher.tableAfterColorAndSizeToleranceApplication
        void result.numRows
    }).run()
})

test("COVID scatter: full transformTable (xOverrideTime + size + color)", async ({
    bench,
}) => {
    const inputTable = makeCovidScatterTable()
    const grapher = new GrapherState({
        table: inputTable,
        chartTypes: [GRAPHER_CHART_TYPES.ScatterPlot],
        xSlug: "vaccinations",
        ySlugs: "deaths",
        sizeSlug: "population",
        colorSlug: "continent",
    })
    const baseTable = grapher.tableAfterColorAndSizeToleranceApplication
    await bench("covid-scatter-transformTable", () => {
        const state = new ScatterPlotChartState({
            manager: {
                table: baseTable,
                xColumnSlug: "vaccinations",
                yColumnSlugs: ["deaths"],
                sizeColumnSlug: "population",
                colorColumnSlug: "continent",
                xOverrideTime: 400,
            },
        })
        const result = state.transformTable(baseTable)
        void result.numRows
    }).run()
})

test("COVID daily discrete bar: 4 Y columns (tol 7) + color (tol Inf)", async ({
    bench,
}) => {
    const inputTable = makeCovidMultiBarTable()
    const selectedEntities = inputTable.availableEntityNames.slice(0, 25)
    await bench("covid-bar-4y-plus-color", () => {
        const state = new DiscreteBarChartState({
            manager: {
                table: inputTable,
                yColumnSlugs: ["cases", "deaths", "hospitalizations", "icu"],
                colorColumnSlug: "continent",
                selection: selectedEntities,
            },
        })
        const result = state.transformTable(inputTable)
        void result.numRows
    }).run()
})

test("COVID daily stacked discrete bar: 4 Y columns (tol 7)", async ({
    bench,
}) => {
    const inputTable = makeCovidMultiBarTable()
    const selectedEntities = inputTable.availableEntityNames.slice(0, 25)
    await bench("covid-stacked-bar-4y", () => {
        const state = new StackedDiscreteBarChartState({
            manager: {
                table: inputTable,
                yColumnSlugs: ["cases", "deaths", "hospitalizations", "icu"],
                selection: selectedEntities,
            },
        })
        const result = state.transformTable(inputTable)
        void result.numRows
    }).run()
})

test("COVID daily line chart with continent color (tol 0 Y + tol Inf color)", async ({
    bench,
}) => {
    const inputTable = makeCovidLineWithColorTable()
    const selectedEntities = inputTable.availableEntityNames.slice(0, 20)
    await bench("covid-line-with-color", () => {
        const state = new LineChartState({
            manager: {
                table: inputTable,
                yColumnSlugs: ["daily_cases"],
                colorColumnSlug: "continent",
                selection: selectedEntities,
            },
        })
        const result = state.transformTable(inputTable)
        void result.numRows
    }).run()
})

test("Yearly 5 Y columns (4 tol 5 + 1 tol 0, 220x80)", async ({ bench }) => {
    const inputTable = makeYearlyMultiColTable()
    const selectedEntities = inputTable.availableEntityNames
    await bench("yearly-5-cols-stacked-bar", () => {
        const state = new StackedDiscreteBarChartState({
            manager: {
                table: inputTable,
                yColumnSlugs: ["y1", "y2", "y3", "y4", "y5"],
                selection: selectedEntities,
            },
        })
        const result = state.transformTable(inputTable)
        void result.numRows
    }).run()
})
