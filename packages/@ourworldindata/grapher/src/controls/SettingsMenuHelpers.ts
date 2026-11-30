import {
    FacetAxisDomain,
    FacetStrategy,
    GRAPHER_CHART_TYPES,
    GrapherChartType,
    ScaleType,
} from "@ourworldindata/types"

const {
    LineChart,
    ScatterPlot,
    StackedArea,
    StackedDiscreteBar,
    StackedBar,
    Marimekko,
    SlopeChart,
} = GRAPHER_CHART_TYPES

const SETTING_IDS = [
    "facetStrategy",
    "facetYDomain",
    "relative",
    "noDataArea",
    "zoom",
    "yScale",
    "xScale",
] as const

export type SettingId = (typeof SETTING_IDS)[number]

export interface DrawerState {
    isRelativeMode: boolean
    yScaleType: ScaleType
    xScaleType: ScaleType
    zoomToSelection: boolean
    showNoDataArea: boolean
    yAxisFacetDomain: FacetAxisDomain
}

export interface SettingsContext {
    isOnChartTab: boolean
    chartType: GrapherChartType
    canChangeYScaleType: boolean
    canChangeXScaleType: boolean
    isFaceted: boolean
    availableFacetStrategies: FacetStrategy[]
    hideFacetControl: boolean
    hasProjection: boolean
    hasSelection: boolean
    hasXColumn: boolean
    isRelativeModeAllowedByChart: boolean
    hasTimeline: boolean
    hasXOverrideTime: boolean
}

export type SettingsGroupId = "chartView" | "axisScale"

interface SettingRule {
    group: SettingsGroupId
    isVisible(context: SettingsContext, drawerState: DrawerState): boolean
    writes: keyof DrawerState | undefined
}

const CHART_TYPES_WITH_LOG_SCALE: GrapherChartType[] = [
    LineChart,
    ScatterPlot,
    SlopeChart,
]

const CHART_TYPES_WITH_RELATIVE_MODE: GrapherChartType[] = [
    StackedArea,
    StackedBar,
    StackedDiscreteBar,
    ScatterPlot,
    LineChart,
    Marimekko,
    SlopeChart,
]

const CHART_TYPES_WITH_FACET_CONTROL: GrapherChartType[] = [
    StackedArea,
    StackedBar,
    StackedDiscreteBar,
    LineChart,
    SlopeChart,
]

const SETTING_RULES: Record<SettingId, SettingRule> = {
    facetStrategy: {
        group: "chartView",
        writes: undefined,
        isVisible: (context) => {
            const { availableFacetStrategies } = context

            if (availableFacetStrategies.length <= 1) return false

            const isUnfacetedUnavailable = !availableFacetStrategies.includes(
                FacetStrategy.none
            )
            if (isUnfacetedUnavailable) return true

            return (
                CHART_TYPES_WITH_FACET_CONTROL.includes(context.chartType) &&
                !context.hideFacetControl &&
                !context.hasProjection
            )
        },
    },
    facetYDomain: {
        group: "chartView",
        writes: "yAxisFacetDomain",
        isVisible: (context) => {
            const hasDiscreteYRange = context.chartType === StackedDiscreteBar
            return context.isFaceted && !hasDiscreteYRange
        },
    },
    relative: {
        group: "chartView",
        writes: "isRelativeMode",
        isVisible: (context, drawerState) => {
            if (
                !context.isRelativeModeAllowedByChart ||
                isRelativeModeBlockedByScale(
                    context.chartType,
                    drawerState.yScaleType
                )
            )
                return false
            if (context.chartType === ScatterPlot)
                return !context.hasXOverrideTime && context.hasTimeline
            return CHART_TYPES_WITH_RELATIVE_MODE.includes(context.chartType)
        },
    },
    noDataArea: {
        group: "chartView",
        writes: "showNoDataArea",
        isVisible: (context) =>
            context.chartType === Marimekko && context.hasXColumn,
    },
    zoom: {
        group: "chartView",
        writes: "zoomToSelection",
        isVisible: (context) =>
            context.chartType === ScatterPlot && context.hasSelection,
    },
    yScale: {
        group: "axisScale",
        writes: "yScaleType",
        isVisible: (context, drawerState) =>
            !drawerState.isRelativeMode &&
            CHART_TYPES_WITH_LOG_SCALE.includes(context.chartType) &&
            context.canChangeYScaleType,
    },
    xScale: {
        group: "axisScale",
        writes: "xScaleType",
        isVisible: (context, drawerState) =>
            !drawerState.isRelativeMode &&
            context.chartType === ScatterPlot &&
            context.canChangeXScaleType,
    },
}

export function listVisibleSettings(
    context: SettingsContext,
    drawerState: DrawerState
): SettingId[] {
    if (!context.isOnChartTab) return []
    return SETTING_IDS.filter((id) =>
        SETTING_RULES[id].isVisible(context, drawerState)
    )
}

export function isSettingInGroup(
    id: SettingId,
    group: SettingsGroupId
): boolean {
    return SETTING_RULES[id].group === group
}

export function isRelativeModeBlockedByScale(
    chartType: GrapherChartType | undefined,
    yScaleType: ScaleType | undefined
): boolean {
    const isLineOrSlopeChart =
        chartType === LineChart || chartType === SlopeChart
    return isLineOrSlopeChart && yScaleType === ScaleType.log
}
