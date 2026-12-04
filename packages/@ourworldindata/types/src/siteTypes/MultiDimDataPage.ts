import { OwidEnrichedGdocBlock } from "../gdocTypes/ArchieMlComponents.js"
import {
    DataPageDataV2,
    DataPageRelatedResearch,
    PrimaryTopic,
} from "../gdocTypes/Datapage.js"
import { ImageMetadata } from "../gdocTypes/Image.js"
import { GrapherInterface } from "../grapherTypes/GrapherTypes.js"
import {
    FaqLink,
    IndicatorTitleWithFragments,
    OwidVariableWithSource,
} from "../OwidVariable.js"
import { ArchiveContext } from "../domainTypes/Archive.js"

export type IndicatorConfig = Pick<OwidVariableWithSource, "id" | "display">
type IndicatorConfigByPath = Pick<IndicatorConfig, "display"> & {
    catalogPath: string
}

type IndicatorConfigBeforePreProcessing =
    | IndicatorConfig
    | IndicatorConfigByPath

// Indicator ID, catalog path or a an object
export type IndicatorEntryBeforePreProcessing =
    | string
    | number
    | IndicatorConfigBeforePreProcessing

// Catalog paths have been resolved to indicator IDs
export type IndicatorEntryAfterPreProcessing = IndicatorConfig

type Metadata = Omit<OwidVariableWithSource, "id">

// Without a presentation, a multi-dim is a plain data page. Further page
// types can be added as a discriminated union on pageType
export interface MultiDimExplorerPresentation {
    pageType: "data-explorer"
    // Shown on the page's /explorers card
    explorerSubtitle: string
}

interface MultiDimDataPageConfigType<
    IndicatorType extends Record<string, any>,
> {
    grapherConfigSchema?: string
    title: IndicatorTitleWithFragments
    presentation?: MultiDimExplorerPresentation
    defaultSelection?: string[]
    topicTags?: string[]
    dimensions: Dimension[]
    views: View<IndicatorType>[]
    metadata?: Metadata
}

export type MultiDimDataPageConfigRaw =
    MultiDimDataPageConfigType<IndicatorsBeforePreProcessing>

export type MultiDimDataPageConfigPreProcessed =
    MultiDimDataPageConfigType<IndicatorsAfterPreProcessing>

export type MultiDimDataPageConfigEnriched = Omit<
    MultiDimDataPageConfigPreProcessed,
    "views"
> & {
    views: ViewEnriched[]
}

export type DimensionPresentationType =
    | "dropdown"
    | "dropdown-with-search"
    | "toggle-buttons"

export interface DimensionPresentation {
    // The preferred control type. It's a recommendation rather than a
    // guarantee: toggle buttons that don't fit the controls row render as a
    // dropdown instead (see MeasuredDimensionToggleButtons).
    //
    // When omitted, resolveDimensionPresentationType picks the control type
    // automatically, based on the number of choices and whether they are
    // grouped.
    type?: DimensionPresentationType
    // Explains why the dimension doesn't apply to the views where it's
    // `null`, e.g. "Only fish and crustaceans are estimated as a range." It's
    // shown as the tooltip of the disabled control. When omitted, a generic
    // explanation is shown.
    notApplicableDescription?: string
}

export interface Dimension {
    slug: string
    name: string
    group?: string
    description?: string
    presentation?: DimensionPresentation
    choices: Choice[]
}

export interface ChoicesEnriched {
    choices: Choice[]
    choicesBySlug: Record<string, Choice>
    choicesByGroup: Record<string, Choice[]>
}

export type DimensionEnriched = Dimension & ChoicesEnriched

export interface Choice {
    slug: string
    name: string
    group?: string
    description?: string
}

export interface IndicatorsBeforePreProcessing {
    y: IndicatorEntryBeforePreProcessing | IndicatorEntryBeforePreProcessing[]
    x?: IndicatorEntryBeforePreProcessing
    size?: IndicatorEntryBeforePreProcessing
    color?: IndicatorEntryBeforePreProcessing
    map?: IndicatorEntryBeforePreProcessing
}

export interface IndicatorsAfterPreProcessing {
    y: IndicatorEntryAfterPreProcessing[]
    x?: IndicatorEntryAfterPreProcessing
    size?: IndicatorEntryAfterPreProcessing
    color?: IndicatorEntryAfterPreProcessing
    map?: IndicatorEntryAfterPreProcessing
}

export interface View<IndicatorsType extends Record<string, any>> {
    dimensions: MultiDimDimensionChoices
    indicators: IndicatorsType
    config?: GrapherInterface
    metadata?: Metadata
}

export interface ViewEnriched extends View<IndicatorsAfterPreProcessing> {
    fullConfigId: string
}

/**
 * Keys: dimension slugs, values: choice slugs. `null` means the dimension
 * doesn't apply to the view: its control is disabled and the dimension is
 * left out of the view's URL. Only the dimensions to the left of a dimension
 * decide whether it applies (see validateMultiDimViewDimensions).
 */
export type MultiDimDimensionChoices = Record<string, string | null>

// The resolved target of an explorer→multi-dim redirect, stored in the leaves of
// the baked explorer redirect decision trees (see baker/redirectsFromDb.ts). A
// `null` value in targetQueryParams means the param should be removed from the
// outgoing URL; a string value means it should be set to that value.
export interface ExplorerRedirectTarget {
    targetSlug: string
    targetQueryParams: Record<string, string | null>
}

export type FaqEntryKeyedByGdocIdAndFragmentId = {
    faqs: Record<string, Record<string, OwidEnrichedGdocBlock[]>>
}

export interface MultiDimDataPageInitialViewData extends DataPageDataV2 {
    faqs: FaqLink[]
}

/** Suffix of the companion file baked alongside every multi-dim data page. */
export const MULTI_DIM_COMPANION_FILE_SUFFIX = ".multi-dim.json"

/**
 * Companion JSON file baked alongside every multi-dim data page at
 * /grapher/{slug}.multi-dim.json. The Cloudflare Function serving /grapher/[slug]
 * reads it to enrich the page with view-specific data — currently the page
 * title served to search engines (see rewriteMetaTags).
 *
 * New functionality goes in as additional fields — per-view fields on
 * MultiDimPageCompanionView, or page-level fields here.
 */
export interface MultiDimPageCompanion {
    /**
     * The page title (see getMultiDimPageTitle), without the site-name
     * suffix, e.g. "Childhood vaccination coverage - by vaccine".
     */
    title: string
    /**
     * Per-view data, keyed by the view's canonical dimensions query string
     * (see multiDimDimensionsToViewQueryStr), e.g.
     * "antigen=hepb_bd&metric=vaccinated".
     */
    views: Record<string, MultiDimPageCompanionView>
}

export interface MultiDimPageCompanionView {
    /** The view's grapher title, e.g. "Share of children vaccinated". */
    title: string
}

export interface MultiDimDataPageProps {
    baseUrl: string
    canonicalUrl: string
    slug: string | null
    configObj: MultiDimDataPageConfigEnriched
    initialViewData?: MultiDimDataPageInitialViewData
    initialViewDimensions?: MultiDimDimensionChoices
    faqEntries?: FaqEntryKeyedByGdocIdAndFragmentId
    primaryTopic?: PrimaryTopic
    topicArea?: string
    relatedResearchCandidates: DataPageRelatedResearch[]
    imageMetadata: Record<string, ImageMetadata>
    isPreviewing?: boolean
    isPublished: boolean
    archiveContext?: ArchiveContext
}
