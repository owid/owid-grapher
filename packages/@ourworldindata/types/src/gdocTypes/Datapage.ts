import { OwidOrigin } from "../OwidOrigin.js"
import { OwidSource } from "../OwidSource.js"
import {
    IndicatorTitleWithFragments,
    OwidLicense,
    OwidProcessingLevel,
} from "../OwidVariable.js"
import { LicenseOption, RelatedChart } from "../grapherTypes/GrapherTypes.js"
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

/** What a data page's data says of the page as a whole, not of an indicator */
export const DATAPAGE_PAGE_LEVEL_FIELDS = [
    "status",
    "chartConfig",
    "relatedCharts",
    "relatedResearch",
    "linkedAuthors",
    "primaryTopic",
] as const satisfies (keyof DataPageDataV2)[]

/**
 * An indicator's metadata as a pane of the metadata box shows it: a data
 * page's, without what belongs to the page as a whole.
 */
export type IndicatorPaneMetadata = Omit<
    DataPageDataV2,
    (typeof DATAPAGE_PAGE_LEVEL_FIELDS)[number]
>

/** One indicator's pane in the metadata box. */
export interface IndicatorPaneData {
    metadata: IndicatorPaneMetadata
    faqEntries: FaqEntryData | undefined
}

/** An indicator's entry in the menu of the indicator switcher. */
export interface IndicatorSwitcherOption {
    label: string
    /**
     * A scatter plot's bubble-size or colour indicator, which the menu lists
     * apart from the indicators on its axes
     */
    isAuxiliary: boolean
}

/**
 * An indicator's entry in the list of a stitched pane, with what differs
 * between the pane's indicators.
 */
export interface IndicatorListEntry {
    /** The indicator's title, with its variant where the variants differ */
    label: string
    descriptionShort?: string
    /** A short "What you should know", which runs on from the description */
    descriptionKey?: string
    unit?: string
    dateRange?: string
}

/** One indicator's producer documentation. */
export interface IndicatorProducerDocs {
    label: string
    text: string
}

/**
 * One indicator's own link and citation for a data source that several
 * indicators share.
 */
export interface IndicatorSourceReference {
    label: string
    retrievedFrom?: string
    citation?: string
}

/**
 * How a page with several indicators is cited: by the chart's title, as no
 * one indicator's title describes the page, and with the producers of all of
 * its indicators' data.
 */
export interface CitedPage {
    title: string
    producers: string[]
}

interface MultiIndicatorMetadataBase {
    citedPage: CitedPage
}

/** Each indicator has a pane, and the box a menu to switch between them. */
export interface SwitcherIndicatorMetadata extends MultiIndicatorMetadataBase {
    type: "switcher"
    /** An option for each pane in display order, the primary indicator's first */
    options: IndicatorSwitcherOption[]
    /**
     * The panes after the primary indicator's, which shows the page's own
     * datapageData and faqEntries
     */
    additionalPanes: IndicatorPaneData[]
}

/**
 * One pane for all of the indicators, showing what they share: the page's
 * datapageData and faqEntries.
 */
export interface StitchedIndicatorMetadata extends MultiIndicatorMetadataBase {
    type: "stitched"
    /** Absent when the list would only repeat the chart's legend */
    indicatorList?: IndicatorListEntry[]
    /**
     * Each indicator's, when they differ. The pane's datapageData has what
     * they share.
     */
    producerDocs?: IndicatorProducerDocs[]
    /**
     * For the sources that the indicators link or cite differently, each
     * indicator's own references, by the source's index in the pane's origins
     */
    indicatorReferencesByOriginIndex: Record<number, IndicatorSourceReference[]>
}

/**
 * How the metadata box documents a chart with several indicators. The baker
 * stitches them into one pane where their metadata agrees (see
 * stitchIndicatorPanes) and otherwise gives each a pane of its own.
 */
export type MultiIndicatorMetadata =
    | SwitcherIndicatorMetadata
    | StitchedIndicatorMetadata

export interface DataPageV2ContentFields {
    datapageData: DataPageDataV2
    /** Set when the chart has more than one indicator to document */
    multiIndicatorMetadata?: MultiIndicatorMetadata
    topicArea?: string
    faqEntries: FaqEntryData | undefined
    // TODO: add gdocs for FAQs
    isPreviewing?: boolean
    isPublished: boolean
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
    /**
     * Each indicator's own link and citation, where a stitched pane's
     * indicators link or cite the source differently. The source then has no
     * retrievedFrom and citation of its own.
     */
    indicatorReferences?: IndicatorSourceReference[]
    // Only the data-download readme reads these; the Sources UIs render the
    // fields above. They are here so both start from one shape.
    producer?: string
    datePublished?: string
    urlDownload?: string
    license?: OwidLicense
}
