import { JsonString } from "../domainTypes/Various.js"
import {
    GrapherInterface,
    MapConfigInterface,
} from "../grapherTypes/GrapherTypes.js"

export const NarrativeChartsTableName = "narrative_charts"
export interface DbInsertNarrativeChart {
    id?: number
    name: string
    chartConfigId: string
    patchConfigId: string
    parentChartId?: number | null
    parentMultiDimXChartConfigId?: number | null
    queryParamsForParentChart: JsonString
    createdAt?: Date
    updatedAt?: Date
    lastEditedByUserId: number
}
export type DbPlainNarrativeChart = Required<DbInsertNarrativeChart> & {
    queryParamsForParentChartMd5: string
}

// These props of the config object are _always_ explicitly persisted
// in the narrative chart's config, and thus cannot be accidentally overridden by
// an update to the parent chart's config.
export const NARRATIVE_CHART_PROPS_TO_PERSIST: (keyof GrapherInterface)[] = [
    // Chart type
    "chartTypes",
    "tab",

    // Entity selection
    "selectedEntityNames",
    "selectedEntityColors",

    // Time selection
    "minTime",
    "maxTime",

    // Focus state
    "focusedSeriesNames",
]

// Map props persisted the same way, for narrative charts with a map tab
export const NARRATIVE_CHART_MAP_PROPS_TO_PERSIST: (keyof MapConfigInterface)[] =
    ["time", "startTime"]

export const NARRATIVE_CHART_PROPS_TO_OMIT: (keyof GrapherInterface)[] = [
    "id",
    "isPublished",
    "slug",
    "version",
]
