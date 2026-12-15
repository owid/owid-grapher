import { OwidOrigin } from "../OwidOrigin.js"
import { OwidSource } from "../OwidSource.js"
import {
    IndicatorTitleWithFragments,
    OwidLicense,
    OwidProcessingLevel,
} from "../OwidVariable.js"
import {
    GrapherInterface,
    LicenseOption,
    RelatedChart,
} from "../grapherTypes/GrapherTypes.js"
import { OwidEnrichedGdocBlock } from "./ArchieMlComponents.js"
import { ImageMetadata } from "./Image.js"
import { ArchiveContext } from "../domainTypes/Archive.js"
import { LinkedAuthor } from "./Gdoc.js"

export interface FaqLink {
    gdocId: string
    fragmentId: string
}

export interface PrimaryTopic {
    topicTag: string
    citation: string
}

export interface DatasetOwners {
    datasetId: number
    datasetName: string
    /** First entry is the accountable owner / point of contact. */
    owners: string[]
}

export interface DataPageDataV2 {
    status: "published" | "draft"
    title: IndicatorTitleWithFragments
    titleVariant?: string
    attributionShort?: string
    topicTagsLinks?: string[]
    primaryTopic?: PrimaryTopic
    attributions: string[]
    description?: string
    descriptionShort?: string
    descriptionFromProducer?: string
    descriptionKey?: string
    descriptionProcessing?: string
    owidProcessingLevel?: OwidProcessingLevel
    dateRange: string
    lastUpdated: string
    nextUpdate?: string
    relatedResearch: DataPageRelatedResearch[]
    source: OwidSource | undefined
    origins: OwidOrigin[]
    chartConfig: Record<string, unknown>
    license?: LicenseOption
    unit?: string
    unitConversionFactor?: number
    relatedCharts: RelatedChart[] // related-chart cards: coviews, then topic fallbacks
    owners?: DatasetOwners[]
    linkedAuthors?: LinkedAuthor[]
    /** Narrative charts derived from this chart, shown as "Try these chart views" */
    chartViews?: DataPageChartView[]
}

export interface DataPageChartView {
    name: string
    title: string
    subtitle?: string
    chartConfigId: string
    queryParamsForParentChart: Record<string, string>
    config: GrapherInterface
}

export interface DataPageRelatedResearch {
    title: string
    excerpt?: string
    url: string
    authors: string[]
    imageUrl: string
    tags: string[]
}

// TODO: https://github.com/owid/owid-grapher/issues/3426
export type FaqEntryData = {
    faqs: OwidEnrichedGdocBlock[]
}

export type Distribution =
    | { allowed: true }
    | { allowed: false; sourceLinks: string[] }

export interface DataPageV2ContentFields {
    datapageData: DataPageDataV2
    topicArea?: string
    faqEntries: FaqEntryData | undefined
    // TODO: add gdocs for FAQs
    isPreviewing?: boolean
    canonicalUrl: string
    imageMetadata: Record<string, ImageMetadata>
    archiveContext?: ArchiveContext
    distribution: Distribution
}

export interface DisplaySource {
    label: string
    description?: string
    dataPublishedBy?: string
    retrievedOn?: string
    retrievedFrom?: string
    citation?: string
    // Only the data-download readme reads these; the Sources UIs render the
    // fields above. They are here so both start from one shape.
    producer?: string
    datePublished?: string
    urlDownload?: string
    license?: OwidLicense
}
