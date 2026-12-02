import { OwidGdocType } from "../gdocTypes/Gdoc.js"
import { GrapherTabName } from "../grapherTypes/GrapherTypes.js"
import { OwidVariableWithSourceAndDimension } from "../OwidVariable.js"
import * as z from "zod/mini"

/** [start, end) offsets of the search's words in a text, in UTF-16 code units */
export type SearchMatchRanges = [number, number][]

/** The search's words in a hit's title, as /api/search?type=autocomplete returns them */
export interface SearchTitleHighlights {
    highlights?: { title?: SearchMatchRanges }
}

/** A chart the search bar suggests, as /api/search?type=autocomplete returns it */
export interface SearchAutocompleteChartHit extends SearchTitleHighlights {
    type: ChartRecordType
    title: string
    slug: string
    /** The view's query string, for explorer and multi-dim views */
    queryParams?: string
    url: string
}

/** A page the search bar suggests, as /api/search?type=autocomplete returns it */
export interface SearchAutocompletePageHit extends SearchTitleHighlights {
    type: OwidGdocType
    title: string
    slug: string
    url: string
}

/** What /api/search?type=autocomplete suggests for a query typed so far */
export interface SearchAutocompleteResponse {
    query: string
    /** The best-matching country profile, the reader's own country first */
    profiles: SearchAutocompletePageHit[]
    /** Pages other than profiles and featured viz */
    pages: SearchAutocompletePageHit[]
    /** The featured viz pinned for the query, if any */
    featuredViz: SearchAutocompletePageHit | null
    charts: SearchAutocompleteChartHit[]
}

/** A page's best-matching sentence with the search's words in it, as /api/search returns it */
export interface SearchSnippet {
    text: string
    highlights: SearchMatchRanges
}

// Structural copies of algoliasearch's HighlightResultOption and
// SnippetResultOption. This package doesn't declare algoliasearch as a
// dependency (and downstream packages that bundle these types shouldn't have
// to either), so the two small interfaces are inlined instead of imported.
type AlgoliaMatchLevel = "none" | "partial" | "full"

type HighlightResultOption = {
    /** Highlighted attribute value, including HTML tags. */
    value: string
    matchLevel: AlgoliaMatchLevel
    /** List of matched words from the search query. */
    matchedWords: Array<string>
    /** Whether the entire attribute value is highlighted. */
    fullyHighlighted?: boolean | undefined
}

type SnippetResultOption = {
    /** Highlighted attribute value, including HTML tags. */
    value: string
    matchLevel: AlgoliaMatchLevel
}

export const PagesIndexRecordSchema = z.object({
    objectID: z.string(),
    importance: z.number(),
    type: z.enum(OwidGdocType),
    slug: z.string(),
    // Full path to the record's page (e.g. `/data-insights/foo` vs `/foo`).
    // Used for `attributeForDistinct` instead of `slug`, since a data
    // insight and an article (or other gdoc) can share the same bare slug
    // while still resolving to different pages.
    path: z.string(),
    title: z.string(),
    content: z.string(),
    views_7d: z.number(),
    score: z.number(),
    excerpt: z.optional(z.string()),
    excerptLong: z.optional(z.array(z.string())),
    authors: z.optional(z.array(z.string())),
    date: z.optional(z.string()),
    modifiedDate: z.optional(z.string()),
    tags: z.optional(z.array(z.string())),
    thumbnailUrl: z.string(),
    availableEntities: z.optional(z.array(z.string())),
    // Featured-viz pages only: the normalized searches this page is pinned for.
    pinnedForSearches: z.optional(z.array(z.string())),
})

export type PageRecord = z.infer<typeof PagesIndexRecordSchema>

export const PagesIndexRecordsResponseSchema = z.object({
    records: z.array(PagesIndexRecordSchema),
    count: z.number(),
    message: z.optional(z.string()),
})

export type PagesIndexRecordsResponse = z.infer<
    typeof PagesIndexRecordsResponseSchema
>

export enum ChartRecordType {
    Chart = "chart",
    ExplorerView = "explorerView",
    MultiDimView = "multiDimView",
}

export enum ExplorerType {
    Grapher = "grapher",
    Indicator = "indicator",
    Csv = "csv",
}

export interface ChartRecord {
    type: ChartRecordType
    objectID: string
    chartId: number
    chartConfigId?: string
    slug: string
    queryParams?: string
    isDataExplorer?: boolean
    title: string
    containerTitle?: string
    subtitle: string | undefined
    variantName: string
    titleVariant?: string
    source?: string
    availableTabs: GrapherTabName[]
    keyChartForTags: string[]
    tags: string[]
    availableEntities: string[]
    /** ETL namespace/provider of the variables used in this chart (e.g., "who", "faostat") */
    datasetNamespaces: string[]
    /** ETL version dates of the variables used in this chart (e.g., "2024-08-06") */
    datasetVersions: string[]
    /** ETL dataset product names of the variables used in this chart (e.g., "ghe", "faostat_tcl") */
    datasetProducts: string[]
    /** Data producers of the variables used in this chart (e.g., "World Bank") */
    datasetProducers: string[]
    /**
     * Only present for income group-specific FMs: availableEntities before it gets filtered down.
     * Without this, searching for charts with data for "Uganda" OR "United States" would return
     * the FM version of the chart that only has Uganda in its available entities, and thus we
     * wouldn't plot the data for the US, even though the chart has data for the US.
     */
    originalAvailableEntities?: string[]
    /**
     * Also only set for FMs: used so that we can filter out income group-specific FMs on a plain data catalog view.
     */
    isIncomeGroupSpecificFM: boolean
    isFM: boolean
    publishedAt: string
    updatedAt: string
    numDimensions: number
    titleLength: number
    numRelatedArticles: number
    views_7d: number
    score: number
    // we set attributeForDistinct on this, so we can use it to deduplicate
    // when we have multiple records for the same chart (e.g. with featured metrics)
    id: string
}

export enum SearchIndexName {
    Pages = "pages",
    PagesChronological = "pages-chronological",
    ExplorerViewsMdimViewsAndCharts = "explorer-views-and-charts",
}

interface BaseSearchChartHit {
    title: string
    containerTitle?: string
    slug: string
    availableEntities: string[]
    originalAvailableEntities?: string[]
    objectID: string
    variantName?: string
    titleVariant?: string
    subtitle?: string
    source?: string
    availableTabs: GrapherTabName[]
    /**
     * Required by react-instantsearch's `<Highlight>`/`<Snippet>` components:
     * their `hit` prop must satisfy instantsearch.js's `Hit<BaseHit>` type,
     * which mandates `__position` (a hit's 1-based rank within an InstantSearch
     * result set). We query Algolia with the algoliasearch lite client instead
     * of letting InstantSearch do the fetching, so this is never populated at
     * runtime — it exists purely to satisfy those components' types. Kept only
     * on the hit types we actually pass to them.
     */
    __position: number
    _highlightResult?: Record<string, HighlightResultOption>
    _snippetResult?: Record<string, SnippetResultOption>
}

export type SearchChartViewHit = BaseSearchChartHit & {
    type: ChartRecordType.Chart
}

type SearchExplorerViewHit = BaseSearchChartHit & {
    type: ChartRecordType.ExplorerView
    explorerType: ExplorerType
    queryParams: string
}

export type SearchMultiDimViewHit = BaseSearchChartHit & {
    type: ChartRecordType.MultiDimView
    queryParams: string
    chartConfigId: string
    isDataExplorer?: boolean
}

export type AllChartsBlockHit = SearchChartViewHit | SearchMultiDimViewHit

export interface AllChartsBlockResultsPage {
    hits: AllChartsBlockHit[]
    nbHits: number
    page: number
    nbPages: number
    query: string
    countries: string[]
}

/** First page of the all-charts block's default results, fetched at bake time */
export interface BakedAllChartsBlockResults {
    page: AllChartsBlockResultsPage
    fetchedAtMs: number
}

/**
 * This is the type for the hits that we get back from algolia when we search
 * response.results[0].hits is an array of these
 */
export type SearchChartHit =
    | SearchChartViewHit
    | SearchExplorerViewHit
    | SearchMultiDimViewHit

export interface SearchChartHitComponentProps {
    hit: SearchChartHit
    selectedRegionNames?: string[] | undefined
    // Search uses a global onClick handler to track analytics
    // But the data catalog passes a function to this component explicitly
    onClick: (vizType: string | null) => void
}

export type SearchChartHitComponentVariant = "large" | "medium" | "small"

export type ScoredFilter = Filter & {
    name: string
    score: number
}

export type ScoredFilterPositioned = ScoredFilter & {
    positions: number[]
}

export type DataInsightHit = {
    title: string
    thumbnailUrl: string
    date: string
    slug: string
    type: OwidGdocType.DataInsight
    objectID: string
}

export type FlatArticleHit = {
    title: string
    thumbnailUrl: string
    date: string
    slug: string
    type: OwidGdocType.Article | OwidGdocType.AboutPage
    content?: string
    excerpt?: string
    authors: string[]
    objectID: string
    // Required by react-instantsearch's `<Snippet>`; see the note on
    // `BaseSearchChartHit.__position`.
    __position: number
}

export type StackedArticleHit = {
    title: string
    thumbnailUrl: string
    slug: string
    type: OwidGdocType.Article | OwidGdocType.AboutPage
    excerpt: string
    objectID: string
}

export type TopicPageHit = {
    title: string
    type: OwidGdocType.TopicPage | OwidGdocType.LinearTopicPage
    slug: string
    excerpt: string
    excerptLong?: string[]
    objectID: string
}

export type ProfileHit = {
    title: string
    thumbnailUrl: string
    slug: string
    excerpt: string
    type: OwidGdocType.Profile
    availableEntities: string[]
    objectID: string
}

/** The single featured-viz page shown at the top of the Data results. */
export type FeaturedVizHit = {
    objectID: string
    type: OwidGdocType.FeaturedViz
    title: string
    slug: string
    thumbnailUrl: string
    authors?: string[]
    excerpt?: string
}

export enum FilterType {
    COUNTRY = "country",
    TOPIC = "topic",
    QUERY = "query",
    DATASET_PRODUCT = "datasetProduct",
    DATASET_NAMESPACE = "datasetNamespace",
    DATASET_VERSION = "datasetVersion",
    DATASET_PRODUCER = "datasetProducer",
}

export enum SearchResultType {
    ALL = "all",
    DATA = "data",
    WRITING = "writing",
}

export type Filter = {
    type: FilterType
    name: string
}

export enum SearchUrlParam {
    COUNTRY = "countries",
    TOPIC = "topics",
    QUERY = "q",
    REQUIRE_ALL_COUNTRIES = "requireAllCountries",
    RESULT_TYPE = "resultType",
    DATASET_PRODUCT = "datasetProducts",
    DATASET_NAMESPACE = "datasetNamespaces",
    DATASET_VERSION = "datasetVersions",
    DATASET_PRODUCER = "datasetProducers",
}

export type SearchState = Readonly<{
    query: string
    filters: Filter[]
    requireAllCountries: boolean
    resultType: SearchResultType
}>

export interface SearchActions {
    setQuery: (query: string) => void
    addCountry: (country: string) => void
    addCountryAndSetQuery: (country: string, query: string) => void
    removeCountry: (country: string) => void
    setTopic: (topic: string) => void
    setTopicAndClearQuery: (topic: string) => void
    removeTopic: (topic: string) => void
    addFilter: (filter: Filter) => void
    removeFilter: (filter: Filter) => void
    toggleRequireAllCountries: () => void
    setResultType: (resultType: SearchResultType) => void
    reset: () => void
}

export enum SearchTopicType {
    Topic = "topic",
    Area = "area",
}

export interface TemplateConfig {
    resultType: SearchResultType
    topicType: SearchTopicType | null
    hasCountry: boolean
    hasQuery: boolean
    hasDatasetFilters: boolean
}

export type SearchFacetFilters = (string | string[])[]

export type SynonymMap = Map<string, string[]>

export interface WordPositioned {
    word: string
    position: number
}

export type Ngram = WordPositioned[]

export type ChartViewsMap = {
    byConfigId: Map<string, number>
    byGrapherSlug: Map<string, number>
}

export type IndicatorMetadataLoader = (
    indicatorId: number
) => Promise<OwidVariableWithSourceAndDimension>

/**
 * Context object containing shared enrichment data needed for Algolia indexing of chart, explorer and multi-dim views.
 */
export interface IndexingContext {
    /**
     * Topic tag hierarchies for computing parent topic tags.
     * Maps tag name -> array of parent tag paths (each path is an array of tags with id, name, slug).
     */
    topicHierarchies: Record<
        string,
        Array<Array<{ id: number; name: string; slug: string | null }>>
    >
    chartViewsMap: ChartViewsMap
    loadIndicatorMetadata: IndicatorMetadataLoader
}

export type ChartsIndexingContext = IndexingContext & {
    redirectsByChartId: Map<number, string[]>
}

export type ExplorerIndexingContext = IndexingContext
