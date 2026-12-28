import {
    FeaturedMetricIncomeGroup,
    GrapherInterface,
} from "@ourworldindata/types"
import { OwidIncomeGroupCode } from "@ourworldindata/utils"

export interface DatasetChartRecordDimensions {
    datasetNamespaces: string[]
    datasetVersions: string[]
    datasetProducts: string[]
    datasetProducers: string[]
}

/** Charts */
type JsonArrayString = string

export interface RawChartRecordRow {
    id: number
    slug: string
    config: string
    numDimensions: string
    publishedAt: string
    updatedAt: string
    entityNames: JsonArrayString
    tags: JsonArrayString
    keyChartForTags: JsonArrayString
    datasetNamespaces: JsonArrayString
    datasetVersions: JsonArrayString
    datasetProducts: JsonArrayString
    datasetProducers: JsonArrayString
    titleVariant: string | null
}

export type ParsedChartRecordRow = {
    id: number
    slug: string
    config: GrapherInterface
    numDimensions: string
    publishedAt: string
    updatedAt: string
    entityNames: string[]
    tags: string[]
    keyChartForTags: string[]
    titleVariant: string | null
} & DatasetChartRecordDimensions

export type DatasetDimensionsForVariable = {
    datasetNamespace?: string | null
    datasetVersion?: string | null
    datasetProduct?: string | null
    datasetProducers: string[]
}

export const REAL_FM_INCOME_GROUPS: Exclude<
    FeaturedMetricIncomeGroup,
    FeaturedMetricIncomeGroup.Default
>[] = [
    FeaturedMetricIncomeGroup.Low,
    FeaturedMetricIncomeGroup.LowerMiddle,
    FeaturedMetricIncomeGroup.UpperMiddle,
    FeaturedMetricIncomeGroup.High,
]

/**
 * Maps OWID income groups to Featured Metric income groups.
 */
export const incomeGroupMap: Record<
    Exclude<FeaturedMetricIncomeGroup, FeaturedMetricIncomeGroup.Default>,
    OwidIncomeGroupCode
> = {
    [FeaturedMetricIncomeGroup.Low]: "OWID_LIC",
    [FeaturedMetricIncomeGroup.LowerMiddle]: "OWID_LMC",
    [FeaturedMetricIncomeGroup.UpperMiddle]: "OWID_UMC",
    [FeaturedMetricIncomeGroup.High]: "OWID_HIC",
}
