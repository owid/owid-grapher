import {
    ChartSettingTrackNote,
    FacetAxisDomain,
    FacetStrategy,
    GRAPHER_CHART_TYPES,
    GrapherChartType,
    ScaleType,
} from "@ourworldindata/types"
import { CHART_TYPES_THAT_SHOW_ALL_ENTITIES } from "../core/GrapherConstants"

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

export type PromotableSettingId = Exclude<SettingId, "facetStrategy">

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

export interface ToggleSetting {
    label: string
    description: string
    tracking: ChartSettingTrackNote
    isOn: boolean
    toggle: () => void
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

export function findPromotedSetting(
    context: SettingsContext,
    drawerState: DrawerState
): PromotableSettingId | undefined {
    const plotsNoEntities =
        !context.hasSelection &&
        !CHART_TYPES_THAT_SHOW_ALL_ENTITIES.includes(context.chartType)
    if (plotsNoEntities) return undefined

    const setting = findLoneSetting(context, drawerState)
    // The facet control is never promoted. The three-way control has no row
    // rendering, and a two-way control is almost never alone, because faceting
    // shows the y-axis alignment toggle
    if (!setting || setting === "facetStrategy") return undefined

    // Average annual change is never promoted on scatters. It's a niche
    // feature that most readers find hard to understand
    if (setting === "relative" && context.chartType === ScatterPlot)
        return undefined

    const { writes } = SETTING_RULES[setting]
    if (!writes) return undefined

    const stateAfterClick = withDrawerFieldToggled(drawerState, writes)
    if (findLoneSetting(context, stateAfterClick) !== setting) return undefined

    return setting
}

export function withDrawerFieldToggled<K extends keyof DrawerState>(
    drawerState: DrawerState,
    field: K
): DrawerState {
    return {
        ...drawerState,
        [field]: DRAWER_FIELD_TOGGLES[field](drawerState[field]),
    }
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

const DRAWER_FIELD_TOGGLES: {
    [K in keyof DrawerState]: (value: DrawerState[K]) => DrawerState[K]
} = {
    isRelativeMode: (value) => !value,
    yScaleType: toggleScaleType,
    xScaleType: toggleScaleType,
    zoomToSelection: (value) => !value,
    showNoDataArea: (value) => !value,
    yAxisFacetDomain: toggleFacetAxisDomain,
}

function toggleScaleType(scaleType: ScaleType): ScaleType {
    if (scaleType === ScaleType.log) return ScaleType.linear
    return ScaleType.log
}

function toggleFacetAxisDomain(domain: FacetAxisDomain): FacetAxisDomain {
    if (domain === FacetAxisDomain.independent) return FacetAxisDomain.shared
    return FacetAxisDomain.independent
}

function findLoneSetting(
    context: SettingsContext,
    drawerState: DrawerState
): SettingId | undefined {
    const visibleSettings = listVisibleSettings(context, drawerState)
    if (visibleSettings.length !== 1) return undefined
    return visibleSettings[0]
}
