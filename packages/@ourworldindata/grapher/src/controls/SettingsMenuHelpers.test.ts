import { describe, expect, it } from "vitest"
import * as _ from "lodash-es"
import * as R from "remeda"
import {
    DimensionProperty,
    FacetAxisDomain,
    FacetStrategy,
    GRAPHER_CHART_TYPES,
    ScaleType,
    StackMode,
} from "@ourworldindata/types"
import {
    SampleColumnSlugs,
    SynthesizeGDPTable,
} from "@ourworldindata/core-table"
import {
    DrawerState,
    SettingId,
    SettingsContext,
    findPromotedSetting,
    listVisibleSettings,
    withDrawerFieldToggled,
} from "./SettingsMenuHelpers"
import { buildSettingsContext, readDrawerState } from "./SettingsMenu"
import { GrapherState } from "../core/GrapherState"
import { GrapherProgrammaticInterface } from "../core/Grapher"

const { LineChart, ScatterPlot, StackedArea, StackedDiscreteBar } =
    GRAPHER_CHART_TYPES

function makeContext(overrides: Partial<SettingsContext>): SettingsContext {
    return {
        isOnChartTab: true,
        chartType: LineChart,
        canChangeYScaleType: false,
        canChangeXScaleType: false,
        isFaceted: false,
        availableFacetStrategies: [FacetStrategy.none],
        hideFacetControl: true,
        hasProjection: false,
        hasSelection: false,
        hasXColumn: false,
        isRelativeModeAllowedByChart: false,
        hasTimeline: true,
        hasXOverrideTime: false,
        ...overrides,
    }
}

function makeDrawerState(overrides: Partial<DrawerState> = {}): DrawerState {
    return {
        isRelativeMode: false,
        yScaleType: ScaleType.linear,
        xScaleType: ScaleType.linear,
        zoomToSelection: false,
        showNoDataArea: false,
        yAxisFacetDomain: FacetAxisDomain.shared,
        ...overrides,
    }
}

const scatterWithAllToggles = makeContext({
    chartType: ScatterPlot,
    canChangeYScaleType: true,
    canChangeXScaleType: true,
    isRelativeModeAllowedByChart: true,
})

const lineWithLogAndRelative = makeContext({
    hasSelection: true,
    canChangeYScaleType: true,
    isRelativeModeAllowedByChart: true,
})

describe(listVisibleSettings, () => {
    it.each<{
        name: string
        context: SettingsContext
        drawerState?: Partial<DrawerState>
        expected: SettingId[]
    }>([
        {
            name: "scatter shows relative and both scale toggles",
            context: scatterWithAllToggles,
            expected: ["relative", "yScale", "xScale"],
        },
        {
            name: "relative mode hides both scale toggles",
            context: scatterWithAllToggles,
            drawerState: { isRelativeMode: true },
            expected: ["relative"],
        },
        {
            name: "line chart shows relative and the y scale toggle",
            context: lineWithLogAndRelative,
            expected: ["relative", "yScale"],
        },
        {
            name: "log on a line chart hides relative",
            context: lineWithLogAndRelative,
            drawerState: { yScaleType: ScaleType.log },
            expected: ["yScale"],
        },
        {
            name: "faceted line chart shows the y-domain toggle",
            context: makeContext({ isFaceted: true }),
            expected: ["facetYDomain"],
        },
        {
            name: "faceted stacked discrete bar has no y-domain toggle",
            context: makeContext({
                chartType: StackedDiscreteBar,
                isFaceted: true,
            }),
            expected: [],
        },
        {
            name: "x scale toggle shows on scatters only",
            context: makeContext({ canChangeXScaleType: true }),
            expected: [],
        },
        {
            name: "facet selector shows when unfaceted isn't an option, even if hidden",
            context: makeContext({
                availableFacetStrategies: [
                    FacetStrategy.entity,
                    FacetStrategy.metric,
                ],
            }),
            expected: ["facetStrategy"],
        },
        {
            name: "facet selector shows on a line chart that enables it",
            context: makeContext({
                availableFacetStrategies: [
                    FacetStrategy.none,
                    FacetStrategy.entity,
                ],
                hideFacetControl: false,
            }),
            expected: ["facetStrategy"],
        },
        {
            name: "facet selector is hidden on a chart with projections",
            context: makeContext({
                availableFacetStrategies: [
                    FacetStrategy.none,
                    FacetStrategy.entity,
                ],
                hideFacetControl: false,
                hasProjection: true,
            }),
            expected: [],
        },
        {
            name: "facet selector is hidden when the config hides it",
            context: makeContext({
                availableFacetStrategies: [
                    FacetStrategy.none,
                    FacetStrategy.entity,
                ],
            }),
            expected: [],
        },
        {
            name: "facet selector is hidden when there is only one option",
            context: makeContext({
                availableFacetStrategies: [FacetStrategy.entity],
            }),
            expected: [],
        },
        {
            name: "relative is hidden on a scatter with a fixed x time",
            context: { ...scatterWithAllToggles, hasXOverrideTime: true },
            expected: ["yScale", "xScale"],
        },
        {
            name: "nothing shows off the chart tab",
            context: { ...scatterWithAllToggles, isOnChartTab: false },
            expected: [],
        },
    ])("$name", ({ context, drawerState, expected }) => {
        expect(
            listVisibleSettings(context, makeDrawerState(drawerState))
        ).toEqual(expected)
    })
})

describe(findPromotedSetting, () => {
    const scatterWithRelative = makeContext({
        chartType: ScatterPlot,
        isRelativeModeAllowedByChart: true,
    })
    const stackedAreaWithRelative = makeContext({
        hasSelection: true,
        chartType: StackedArea,
        isRelativeModeAllowedByChart: true,
    })

    it.each<{
        name: string
        context: SettingsContext
        drawerState?: Partial<DrawerState>
        expected: SettingId | undefined
    }>([
        {
            name: "line chart with only the log toggle promotes yScale from linear",
            context: makeContext({
                hasSelection: true,
                canChangeYScaleType: true,
            }),
            expected: "yScale",
        },
        {
            name: "line chart with only the log toggle promotes yScale from log",
            context: makeContext({
                hasSelection: true,
                canChangeYScaleType: true,
            }),
            drawerState: { yScaleType: ScaleType.log },
            expected: "yScale",
        },
        {
            name: "line chart with log and relative promotes nothing from linear",
            context: lineWithLogAndRelative,
            expected: undefined,
        },
        {
            name: "line chart with log and relative promotes nothing from log",
            context: lineWithLogAndRelative,
            drawerState: { yScaleType: ScaleType.log },
            expected: undefined,
        },
        {
            name: "line chart with log and relative promotes nothing from relative mode",
            context: lineWithLogAndRelative,
            drawerState: { isRelativeMode: true },
            expected: undefined,
        },
        {
            name: "stacked area with only relative promotes relative",
            context: stackedAreaWithRelative,
            expected: "relative",
        },
        {
            name: "scatter with only relative promotes nothing",
            context: scatterWithRelative,
            expected: undefined,
        },
        {
            name: "facet selector alone promotes nothing",
            context: makeContext({
                hasSelection: true,
                availableFacetStrategies: [
                    FacetStrategy.entity,
                    FacetStrategy.metric,
                ],
            }),
            expected: undefined,
        },
        {
            name: "facet selector with the y-domain toggle promotes nothing",
            context: makeContext({
                hasSelection: true,
                availableFacetStrategies: [
                    FacetStrategy.entity,
                    FacetStrategy.metric,
                ],
                isFaceted: true,
            }),
            expected: undefined,
        },
        {
            name: "faceted stacked area with only the y-axis toggle promotes facetYDomain",
            context: makeContext({
                hasSelection: true,
                chartType: StackedArea,
                isFaceted: true,
                availableFacetStrategies: [FacetStrategy.entity],
            }),
            expected: "facetYDomain",
        },
        {
            name: "line chart with nothing selected promotes nothing",
            context: makeContext({ canChangeYScaleType: true }),
            expected: undefined,
        },
        {
            name: "scatter with nothing selected promotes its lone xScale",
            context: makeContext({
                chartType: ScatterPlot,
                canChangeXScaleType: true,
            }),
            expected: "xScale",
        },
        {
            name: "nothing promotes off the chart tab",
            context: { ...stackedAreaWithRelative, isOnChartTab: false },
            expected: undefined,
        },
    ])("$name", ({ context, drawerState, expected }) => {
        expect(findPromotedSetting(context, makeDrawerState(drawerState))).toBe(
            expected
        )
    })
})

describe(withDrawerFieldToggled, () => {
    it.each(R.keys(makeDrawerState()))(
        "toggling %s twice restores it",
        (field) => {
            const drawerState = makeDrawerState()
            const toggledOnce = withDrawerFieldToggled(drawerState, field)
            const toggledTwice = withDrawerFieldToggled(toggledOnce, field)

            expect(toggledOnce[field]).not.toEqual(drawerState[field])
            expect(toggledTwice).toEqual(drawerState)
        }
    )
})

describe("settings drawer on a real scatter plot", () => {
    it("lists relative and both scale toggles, then only relative in relative mode", () => {
        const table = SynthesizeGDPTable(
            { entityCount: 2, timeRange: [2000, 2010] },
            1
        )
        const grapher = new GrapherState({
            table,
            chartTypes: [ScatterPlot],
            hideRelativeToggle: false,
            dimensions: [
                { slug: SampleColumnSlugs.GDP, property: DimensionProperty.x },
                {
                    slug: SampleColumnSlugs.LifeExpectancy,
                    property: DimensionProperty.y,
                },
            ],
            xAxis: { canChangeScaleType: true },
            yAxis: { canChangeScaleType: true },
        })
        const listVisible = (): SettingId[] =>
            listVisibleSettings(
                buildSettingsContext(grapher),
                readDrawerState(grapher)
            )

        expect(listVisible()).toEqual(["relative", "yScale", "xScale"])

        grapher.stackMode = StackMode.relative

        expect(listVisible()).toEqual(["relative"])
    })
})

const toggleDrawerField: Record<
    keyof DrawerState,
    (grapher: GrapherState) => void
> = {
    isRelativeMode: (grapher) => {
        grapher.stackMode =
            grapher.stackMode === StackMode.relative
                ? StackMode.absolute
                : StackMode.relative
    },
    yScaleType: (grapher) => {
        grapher.yAxis.scaleType =
            grapher.yAxis.scaleType === ScaleType.log
                ? ScaleType.linear
                : ScaleType.log
    },
    xScaleType: (grapher) => {
        grapher.xAxis.scaleType =
            grapher.xAxis.scaleType === ScaleType.log
                ? ScaleType.linear
                : ScaleType.log
    },
    zoomToSelection: (grapher) => {
        grapher.zoomToSelection = !grapher.zoomToSelection
    },
    showNoDataArea: (grapher) => {
        grapher.showNoDataArea = !grapher.showNoDataArea
    },
    yAxisFacetDomain: (grapher) => {
        grapher.yAxis.facetDomain =
            grapher.yAxis.facetDomain === FacetAxisDomain.independent
                ? FacetAxisDomain.shared
                : FacetAxisDomain.independent
    },
}

function findFieldsThatChangeContext(
    makeGrapher: () => GrapherState,
    buildContext: (grapher: GrapherState) => object
): (keyof DrawerState)[] {
    return R.keys(toggleDrawerField).filter((field) => {
        const grapher = makeGrapher()
        const before = buildContext(grapher)
        toggleDrawerField[field](grapher)
        return !_.isEqual(buildContext(grapher), before)
    })
}

function makeLineChart(
    config: Partial<GrapherProgrammaticInterface> = {}
): GrapherState {
    const table = SynthesizeGDPTable(
        { entityCount: 2, timeRange: [2000, 2010] },
        1
    )
    return new GrapherState({
        table,
        chartTypes: [LineChart],
        hideRelativeToggle: false,
        dimensions: [
            { slug: SampleColumnSlugs.GDP, property: DimensionProperty.y },
        ],
        selectedEntityNames: table.availableEntityNames,
        yAxis: { canChangeScaleType: true },
        ...config,
    })
}

function makeScatter(): GrapherState {
    const table = SynthesizeGDPTable(
        { entityCount: 2, timeRange: [2000, 2010] },
        1
    )
    return new GrapherState({
        table,
        chartTypes: [ScatterPlot],
        hideRelativeToggle: false,
        dimensions: [
            { slug: SampleColumnSlugs.GDP, property: DimensionProperty.x },
            {
                slug: SampleColumnSlugs.LifeExpectancy,
                property: DimensionProperty.y,
            },
        ],
        selectedEntityNames: table.availableEntityNames,
        xAxis: { canChangeScaleType: true },
        yAxis: { canChangeScaleType: true },
    })
}

function makeStackedArea(): GrapherState {
    const table = SynthesizeGDPTable(
        { entityCount: 2, timeRange: [2000, 2010] },
        1
    )
    return new GrapherState({
        table,
        chartTypes: [StackedArea],
        hideRelativeToggle: false,
        dimensions: [
            { slug: SampleColumnSlugs.GDP, property: DimensionProperty.y },
        ],
        selectedEntityNames: table.availableEntityNames,
    })
}

describe("settings context", () => {
    it.each<{
        name: string
        makeGrapher: () => GrapherState
        visibleSettings: SettingId[]
    }>([
        {
            name: "line chart with log and relative toggles",
            makeGrapher: makeLineChart,
            visibleSettings: ["relative", "yScale"],
        },
        {
            name: "scatter with both scale toggles and relative",
            makeGrapher: makeScatter,
            visibleSettings: ["relative", "zoom", "yScale", "xScale"],
        },
        {
            name: "stacked area with relative",
            makeGrapher: makeStackedArea,
            visibleSettings: ["relative"],
        },
        {
            name: "faceted line chart",
            makeGrapher: (): GrapherState =>
                makeLineChart({ selectedFacetStrategy: FacetStrategy.entity }),
            visibleSettings: ["facetYDomain", "relative", "yScale"],
        },
    ])(
        "ignores every drawer setting on a $name",
        ({ makeGrapher, visibleSettings }) => {
            const grapher = makeGrapher()
            expect(
                listVisibleSettings(
                    buildSettingsContext(grapher),
                    readDrawerState(grapher)
                )
            ).toEqual(visibleSettings)

            expect(
                findFieldsThatChangeContext(makeGrapher, buildSettingsContext)
            ).toEqual([])
        }
    )

    it.each(R.keys(toggleDrawerField))(
        "toggling %s changes only that drawer field",
        (field) => {
            const grapher = makeScatter()
            const before = readDrawerState(grapher)
            toggleDrawerField[field](grapher)
            const after = readDrawerState(grapher)

            expect(
                R.keys(after).filter((key) => after[key] !== before[key])
            ).toEqual([field])
        }
    )

    it("catches a context field that reads drawer state", () => {
        const buildContextWithRelativeToggle = (
            grapher: GrapherState
        ): object => ({
            ...buildSettingsContext(grapher),
            canToggleRelativeMode: grapher.canToggleRelativeMode,
        })

        expect(
            findFieldsThatChangeContext(
                makeLineChart,
                buildContextWithRelativeToggle
            )
        ).toEqual(["yScaleType"])
    })
})
