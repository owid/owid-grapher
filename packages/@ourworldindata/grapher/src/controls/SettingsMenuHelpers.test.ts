import { describe, expect, it } from "vitest"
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
    listVisibleSettings,
} from "./SettingsMenuHelpers"
import { buildSettingsContext, readDrawerState } from "./SettingsMenu"
import { GrapherState } from "../core/GrapherState"

const { LineChart, ScatterPlot, StackedDiscreteBar } = GRAPHER_CHART_TYPES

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
