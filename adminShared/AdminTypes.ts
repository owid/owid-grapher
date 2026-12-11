import { DbPlainDataset, DbRawImage } from "@ourworldindata/types"

export type ApiDatasetOverview = Pick<
    DbPlainDataset,
    | "id"
    | "name"
    | "namespace"
    | "catalogPath"
    | "isPrivate"
    | "nonRedistributable"
> & {
    numIndicators: number
    /** Published charts and multi-dim views are counted separately from drafts. */
    numCharts: number
    numDraftCharts: number
    numMultiDimViews: number
    numDraftMultiDimViews: number
    viewsPerDay: number
    lastEditedAt: string
    lastEditedBy: string
    createdAt: string
    createdBy: string
}

export type ApiDatasetsResponse = { datasets: ApiDatasetOverview[] }

/** What a dataset's page gets besides its indicators, charts and sources */
export type ApiDatasetDetails = Pick<
    DbPlainDataset,
    | "id"
    | "name"
    | "namespace"
    | "shortName"
    | "version"
    | "isArchived"
    | "isPrivate"
    | "nonRedistributable"
    | "updatePeriodDays"
> & {
    dataEditedAt: string
    dataEditedByUserName: string
    /** Who looks after it, as its ETL metadata says */
    owners: string[]
    /** The latest active version of the same ETL dataset, if this isn't it */
    newerVersion: { id: number; version: string } | null
    multiDims: { id: number }[]
}

export interface ApiNarrativeChartOverview {
    id: number
    name: string
    parent: {
        type: "chart" | "multiDim"
        title: string
        url: string | null
    }
    updatedAt: string | null
    lastEditedByUser: string | null
    chartConfigId: string
    title: string
}

export interface ApiSlideshowOverview {
    id: number
    slug: string
    title: string
    isPublished: number
    updatedAt: string | null
    authorName: string
}

export interface DataInsightMinimalInformation {
    gdocId: string
    title: string
    published: boolean
    narrativeChart?: string
    figmaUrl?: string
    image?: {
        id: NonNullable<DbRawImage["id"]>
        filename: NonNullable<DbRawImage["filename"]>
        cloudflareId: NonNullable<DbRawImage["cloudflareId"]>
        originalWidth: NonNullable<DbRawImage["originalWidth"]>
    }
}
