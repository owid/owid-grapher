import { DimensionProperty } from "@ourworldindata/utils"
import { GrapherState } from "../core/GrapherState"
import {
    GRAPHER_CHART_TYPES,
    GRAPHER_TAB_CONFIG_OPTIONS,
    GrapherInterface,
} from "@ourworldindata/types"
import {
    TestMetadata,
    createOwidTestDataset,
    fakeEntities,
} from "../testData/OwidTestData"
import { legacyToOwidTableAndDimensions } from "../core/LegacyToOwidTable.js"

export const childMortalityGrapher = (
    props: Partial<GrapherInterface> = {}
): GrapherState => {
    const childMortalityId = 104402
    const childMortalityMetadata: TestMetadata = {
        id: childMortalityId,
        display: {
            name: "Child mortality",
            unit: "%",
            shortUnit: "%",
            conversionFactor: 0.1,
        },
    }
    const childMortalityData = [
        { year: 1950, entity: fakeEntities.Afghanistan, value: 224.45 },
        { year: 1950, entity: fakeEntities.Iceland, value: 333.68 },

        { year: 2005, entity: fakeEntities.Afghanistan, value: 295.59 },
        { year: 2005, entity: fakeEntities.Iceland, value: 246.12 },

        { year: 2019, entity: fakeEntities.Afghanistan, value: 215.59 },
        { year: 2019, entity: fakeEntities.Iceland, value: 226.12 },
    ]
    const dimensions = [
        {
            variableId: childMortalityId,
            property: DimensionProperty.y,
        },
    ]
    const owidDataset = createOwidTestDataset([
        {
            metadata: childMortalityMetadata,
            data: childMortalityData,
        },
    ])
    const state = new GrapherState({
        hasMapTab: true,
        tab: GRAPHER_TAB_CONFIG_OPTIONS.map,
        dimensions,
        ...props,
    })
    state.inputTable = legacyToOwidTableAndDimensions(
        owidDataset,
        dimensions,
        {}
    )
    return state
}

export const GrapherStartingAtZero = (): GrapherState => {
    const indicatorId = 3513
    const metadata = { id: indicatorId, shortUnit: "%" }
    const data = [
        { year: 2000, entity: fakeEntities.Iceland, value: 0 },
        { year: 2010, entity: fakeEntities.Iceland, value: 5 },
    ]
    const dimensions = [
        { variableId: indicatorId, property: DimensionProperty.y },
    ]
    return new GrapherState({
        tab: GRAPHER_TAB_CONFIG_OPTIONS.table,
        selectedEntityNames: ["Iceland"],
        dimensions,
        table: legacyToOwidTableAndDimensions(
            createOwidTestDataset([{ metadata, data }]),
            dimensions,
            {}
        ),
    })
}

export const GrapherWithIncompleteData = (
    props: Partial<GrapherInterface> = {},
    { tolerance = 1 }: { tolerance?: number } = {}
): GrapherState => {
    const indicatorId = 3512
    const metadata = { id: indicatorId, shortUnit: "%" }
    const data = [
        { year: 2000, entity: fakeEntities.Iceland, value: 4 },
        { year: 2001, entity: fakeEntities.France, value: 22 },
        { year: 2010, entity: fakeEntities.Afghanistan, value: 20 },
        { year: 2009, entity: fakeEntities.Iceland, value: 34 },
    ]
    const dimensions = [
        {
            variableId: indicatorId,
            property: DimensionProperty.y,
            display: {
                name: "",
                unit: "% of children under 5",
                tolerance,
                isProjection: false,
            },
        },
        {
            variableId: indicatorId,
            property: DimensionProperty.x,
            targetYear: 2010,
            display: {
                name: "Children in 2010",
                unit: "% of children under 5",
                tolerance,
                isProjection: false,
            },
        },
    ]
    const inputTable = legacyToOwidTableAndDimensions(
        createOwidTestDataset([{ metadata, data }]),
        dimensions,
        {}
    )
    return new GrapherState({
        tab: GRAPHER_TAB_CONFIG_OPTIONS.table,
        selectedEntityNames: ["Iceland", "France", "Afghanistan"],
        dimensions,
        ...props,
        table: inputTable,
    })
}

export const GrapherWithAggregates = (
    props: Partial<GrapherInterface> = {}
): GrapherState => {
    const childMortalityId = 104402
    const childMortalityMetadata: TestMetadata = {
        id: childMortalityId,
        display: {
            name: "Child mortality",
            unit: "%",
            shortUnit: "%",
            conversionFactor: 0.1,
        },
    }
    const childMortalityData = [
        { year: 1950, entity: fakeEntities.Afghanistan, value: 224.45 },
        { year: 1950, entity: fakeEntities.Iceland, value: 333.68 },
        { year: 1950, entity: fakeEntities.World, value: 456.33 },

        { year: 2005, entity: fakeEntities.Afghanistan, value: 295.59 },
        { year: 2005, entity: fakeEntities.Iceland, value: 246.12 },
        { year: 2005, entity: fakeEntities.World, value: 298.87 },

        { year: 2019, entity: fakeEntities.Afghanistan, value: 215.59 },
        { year: 2019, entity: fakeEntities.Iceland, value: 226.12 },
        { year: 2019, entity: fakeEntities.World, value: 450.87 },
    ]
    const dimensions = [
        {
            variableId: childMortalityId,
            property: DimensionProperty.y,
        },
    ]
    const inputTable = legacyToOwidTableAndDimensions(
        createOwidTestDataset([
            { metadata: childMortalityMetadata, data: childMortalityData },
        ]),
        dimensions,
        {}
    )
    return new GrapherState({
        tab: GRAPHER_TAB_CONFIG_OPTIONS.table,
        dimensions,
        selectedEntityNames: ["Afghanistan", "Iceland", "World"],
        ...props,
        table: inputTable,
    })
}

export const GrapherWithMultipleVariablesAndMultipleYears = (
    props: Partial<GrapherInterface> = {}
): GrapherState => {
    const abovePovertyLineId = 514050
    const belowPovertyLineId = 472265

    const dimensions = [
        {
            variableId: abovePovertyLineId,
            property: DimensionProperty.y,
        },
        {
            variableId: belowPovertyLineId,
            property: DimensionProperty.y,
        },
    ]

    const abovePovertyLineDataset = {
        metadata: { id: abovePovertyLineId },
        data: [
            { year: 1950, entity: fakeEntities.World, value: 10 },
            { year: 2005, entity: fakeEntities.World, value: 20 },
            { year: 2019, entity: fakeEntities.World, value: 30 },
        ],
    }
    const belowPovertyLineDataset = {
        metadata: { id: belowPovertyLineId },
        data: [
            { year: 1950, entity: fakeEntities.World, value: 5 },
            { year: 2005, entity: fakeEntities.World, value: 15 },
            { year: 2019, entity: fakeEntities.World, value: 10 },
        ],
    }
    const inputTable = legacyToOwidTableAndDimensions(
        createOwidTestDataset([
            abovePovertyLineDataset,
            belowPovertyLineDataset,
        ]),
        dimensions,
        {}
    )
    return new GrapherState({
        tab: GRAPHER_TAB_CONFIG_OPTIONS.table,
        dimensions,
        ...props,
        table: inputTable,
    })
}

export const GrapherWithStaggeredSeries = (
    props: Partial<GrapherInterface> = {}
): GrapherState => {
    const indicatorId = 104403
    const data = [
        { year: 1950, entity: fakeEntities.Afghanistan, value: 224 },
        { year: 1980, entity: fakeEntities.Afghanistan, value: 295 },
        { year: 2019, entity: fakeEntities.Afghanistan, value: 215 },
        { year: 1990, entity: fakeEntities.Iceland, value: 333 },
        { year: 2000, entity: fakeEntities.Iceland, value: 246 },
        { year: 2010, entity: fakeEntities.Iceland, value: 226 },
    ]
    const dimensions = [
        { variableId: indicatorId, property: DimensionProperty.y },
    ]
    const state = new GrapherState({
        tab: GRAPHER_TAB_CONFIG_OPTIONS.table,
        chartTypes: [GRAPHER_CHART_TYPES.LineChart],
        dimensions,
        ...props,
    })
    state.inputTable = legacyToOwidTableAndDimensions(
        createOwidTestDataset([{ metadata: { id: indicatorId }, data }]),
        dimensions,
        {}
    )
    return state
}
