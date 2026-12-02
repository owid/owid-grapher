import {
    SearchIndexName,
    FilterType,
    Filter,
    ChartRecordType,
    SearchChartHit,
    SearchMatchRanges,
    SearchSnippet,
    OwidGdocType,
    PublicTagGraphArea,
} from "@ourworldindata/types"
import { getCanonicalUrl } from "@ourworldindata/components"
import {
    getFilterNamesOfType,
    buildChartsFacetFilters,
    searchSingleForHitsWithClosestMatches,
    recommendTopicPages,
    MAX_FACET_VALUES,
} from "@ourworldindata/utils"
import {
    getIndexName,
    createSearchClient,
    AlgoliaConfig,
} from "./algoliaClient.js"

/**
 * Error thrown when the client provides invalid search parameters (e.g. a
 * non-existent topic name).  The API handler uses this to distinguish
 * user-facing validation errors (→ 400, no Sentry) from unexpected failures
 * (→ 500, report to Sentry).
 */
export class SearchValidationError extends Error {
    constructor(message: string) {
        super(message)
        this.name = "SearchValidationError"
    }
}

/** A chart hit as the API returns it, with its URL */
export type EnrichedSearchChartHit = Omit<
    SearchChartHit,
    "objectID" | "_highlightResult" | "_snippetResult" | "__position"
> & {
    url: string
    /** The search's words in the subtitle */
    highlights?: { subtitle?: SearchMatchRanges }
    publishedAt?: string
    updatedAt?: string
}

/**
 * Page search hit from Algolia
 */
export interface SearchPageHit {
    title: string
    slug: string
    type: string
    thumbnailUrl?: string
    date?: string
    content?: string
    authors?: string[]
    objectID: string
}

/** A page hit as the API returns it, with its URL */
export interface EnrichedSearchPageHit {
    title: string
    slug: string
    type: string
    thumbnailUrl?: string
    date?: string
    content?: string
    excerpt?: string
    /** Topic pages: the longer excerpt's paragraphs */
    excerptLong?: string[]
    authors?: string[]
    modifiedDate?: string
    /** Profiles: the countries they cover */
    availableEntities?: string[]
    /** With a query (turbopuffer only), the sentence that matches it best */
    snippet?: SearchSnippet
    url: string
}

export interface SearchState {
    query: string
    filters: Filter[]
    requireAllCountries: boolean
}

export interface SearchApiResponse {
    query: string
    results: EnrichedSearchChartHit[]
    nbHits: number
    page: number
    nbPages: number
    hitsPerPage: number
    // engine=algolia only: true when the exact query returned nothing and
    // these are relaxed "closest matches" instead (see
    // searchSingleForHitsWithClosestMatches).
    closestMatches?: boolean
}

/** A type=topics response: page results that are never closest matches. */
export type SearchTopicsApiResponse = Omit<
    SearchPagesApiResponse,
    "closestMatches"
> & { closestMatches?: never }

export interface SearchPagesApiResponse {
    query: string
    results: EnrichedSearchPageHit[]
    nbHits: number
    offset: number
    length: number
    // engine=algolia only: true when the exact query returned nothing and
    // these are relaxed "closest matches" instead (see
    // searchSingleForHitsWithClosestMatches).
    closestMatches?: boolean
}

/** What type=pages searches without a `pageTypes` param: the site's writing section */
export const DEFAULT_PAGE_TYPES = ["article", "about-page"]

export function chartHitUrl(
    hit: { type: string; slug: string; queryParams?: string },
    baseUrl: string
): string {
    const queryParams = hit.queryParams || ""
    switch (hit.type) {
        case ChartRecordType.ExplorerView:
            return `${baseUrl}/explorers/${hit.slug}${queryParams}`
        case ChartRecordType.MultiDimView:
            return `${baseUrl}/grapher/${hit.slug}${queryParams}`
        default:
            // Regular charts carry no query params
            return `${baseUrl}/grapher/${hit.slug}`
    }
}

/**
 * A page hit's URL from its slug and type: gdoc types bake to different path
 * prefixes (data insights to /data-insights/, profiles to /profile/), and
 * getCanonicalUrl is what the baker itself uses.
 */
export function pageHitUrl(
    hit: { slug: string; type: string },
    baseUrl: string
): string {
    return getCanonicalUrl(baseUrl, {
        slug: hit.slug,
        content: { type: hit.type as OwidGdocType },
    })
}

/** Every area and topic name in the tag graph */
const tagNames = (tagGraph: PublicTagGraphArea[]): string[] =>
    tagGraph.flatMap((area) => [
        area.name,
        ...area.topics.map((topic) => topic.name),
    ])

/**
 * Throws a SearchValidationError when the filters name a topic that isn't in
 * the tag graph, listing the topics that are. The turbopuffer engine's check;
 * the Algolia engine asks its index instead (assertTopicsExist).
 */
export async function assertTopicsInTagGraph(
    filters: Filter[],
    loadTagGraph: () => Promise<PublicTagGraphArea[]>
): Promise<void> {
    const requestedTopics = getFilterNamesOfType(filters, FilterType.TOPIC)
    if (requestedTopics.size === 0) return
    const availableTopics = new Set(tagNames(await loadTagGraph()))
    const invalidTopics = [...requestedTopics].filter(
        (topic) => !availableTopics.has(topic)
    )
    if (invalidTopics.length > 0)
        throw new SearchValidationError(
            `No results found. The topic "${invalidTopics.join('", "')}" does not exist. Available topics: ${[...availableTopics].sort().join(", ")}`
        )
}

// Minimal set of attributes needed by the MCP server and other API consumers
export const DATA_CATALOG_ATTRIBUTES = [
    "title",
    "containerTitle",
    "slug",
    "subtitle",
    "variantName",
    "source",
    "type",
    "queryParams",
    "availableEntities",
    "originalAvailableEntities",
    "availableTabs",
    "titleVariant",
    "chartConfigId",
    "explorerType",
    "publishedAt",
    "updatedAt",
]

/**
 * Fetches available topics from Algolia
 */
async function getAvailableTopics(config: AlgoliaConfig): Promise<string[]> {
    const indexName = getIndexName(
        SearchIndexName.ExplorerViewsMdimViewsAndCharts,
        config.indexPrefix
    )
    const client = createSearchClient(config)

    const response = await client.searchForHits<SearchChartHit>({
        requests: [
            {
                indexName,
                query: "",
                hitsPerPage: 0,
                facets: ["tags"],
                // Algolia returns at most 100 values per facet unless asked for
                // more, and the index carries appreciably more topic tags than
                // that. Left at the default, this listed the 100 commonest and
                // silently dropped the rest, so a perfectly valid but less-used
                // topic — Books, Gender Ratio, Nuclear Energy, Tetanus — was
                // reported to callers as a topic that does not exist (see
                // searchCharts, which only consults this list when a search
                // comes back empty). The cap is Algolia's documented maximum.
                maxValuesPerFacet: MAX_FACET_VALUES,
            },
        ],
    })

    return Object.keys(response.results[0].facets?.tags ?? {}).sort()
}

/**
 * Throws a SearchValidationError when the filters name a topic that doesn't
 * exist. Only worth calling after an empty result, since it costs a request.
 */
async function assertTopicsExist(
    config: AlgoliaConfig,
    filters: Filter[]
): Promise<void> {
    const requestedTopics = getFilterNamesOfType(filters, FilterType.TOPIC)
    if (requestedTopics.size === 0) return
    const availableTopics = await getAvailableTopics(config)
    const invalidTopics = Array.from(requestedTopics).filter(
        (topic) => !availableTopics.includes(topic)
    )
    if (invalidTopics.length > 0) {
        throw new SearchValidationError(
            `No results found. The topic "${invalidTopics.join('", "')}" does not exist. Available topics: ${availableTopics.join(", ")}`
        )
    }
}

export async function searchCharts(
    config: AlgoliaConfig,
    state: SearchState,
    page: number = 0,
    hitsPerPage: number = 20,
    baseUrl: string = "https://ourworldindata.org"
): Promise<SearchApiResponse> {
    const facetFilters = buildChartsFacetFilters({
        query: state.query,
        filters: state.filters,
        requireAllCountries: state.requireAllCountries,
    })

    const indexName = getIndexName(
        SearchIndexName.ExplorerViewsMdimViewsAndCharts,
        config.indexPrefix
    )

    const client = createSearchClient(config)

    const result = await searchSingleForHitsWithClosestMatches<SearchChartHit>(
        client,
        {
            indexName,
            query: state.query,
            attributesToRetrieve: DATA_CATALOG_ATTRIBUTES,
            highlightPreTag: "<mark>",
            highlightPostTag: "</mark>",
            hitsPerPage,
            page,
            ...(facetFilters.length > 0 && { facetFilters }),
        }
    )

    // If we got zero results and user is filtering by topic, check if the topic exists
    if (result.nbHits === 0) await assertTopicsExist(config, state.filters)

    // Clean up the hits and add URL
    const cleanedHits = result.hits.map((hit): EnrichedSearchChartHit => {
        // Pick only the attributes we want to return to avoid spurious properties
        const cleanHit: any = {}
        for (const attr of DATA_CATALOG_ATTRIBUTES) {
            if (attr in hit) {
                cleanHit[attr] = (hit as any)[attr]
            }
        }

        return {
            ...(cleanHit as SearchChartHit),
            url: chartHitUrl(cleanHit, baseUrl),
        }
    })

    return {
        query: state.query,
        results: cleanedHits,
        nbHits: result.nbHits ?? 0,
        page: result.page ?? page,
        nbPages: result.nbPages ?? 0,
        hitsPerPage: result.hitsPerPage ?? hitsPerPage,
        ...(result.closestMatches && { closestMatches: true as const }),
    }
}

// Minimal set of attributes needed for page search
export const PAGE_ATTRIBUTES = [
    "title",
    "thumbnailUrl",
    "date",
    "slug",
    "type",
    "content",
    "excerpt",
    "excerptLong",
    "authors",
    "modifiedDate",
    "availableEntities",
]

export async function searchPages(
    config: AlgoliaConfig,
    query: string,
    offset: number = 0,
    length: number = 10,
    pageTypes: string[] = DEFAULT_PAGE_TYPES,
    baseUrl: string = "https://ourworldindata.org"
): Promise<SearchPagesApiResponse> {
    const indexName = getIndexName(SearchIndexName.Pages, config.indexPrefix)

    // Build filters string for page types
    const filters = pageTypes.map((type) => `type:${type}`).join(" OR ")

    const client = createSearchClient(config)

    const result = await searchSingleForHitsWithClosestMatches<SearchPageHit>(
        client,
        {
            indexName,
            query,
            filters,
            attributesToRetrieve: PAGE_ATTRIBUTES,
            highlightPreTag: "<mark>",
            highlightPostTag: "</mark>",
            offset,
            length,
        }
    )

    return {
        query,
        results: enrichPageHits(result.hits, baseUrl),
        nbHits: result.nbHits ?? 0,
        offset,
        length,
        ...(result.closestMatches && { closestMatches: true as const }),
    }
}

/** Topic pages to recommend for a query, as on the site (see recommendTopicPages). */
export async function searchTopicPages(
    config: AlgoliaConfig,
    state: SearchState,
    loadTagGraph: () => Promise<PublicTagGraphArea[]>,
    offset: number = 0,
    length: number = 10,
    baseUrl: string = "https://ourworldindata.org"
): Promise<SearchTopicsApiResponse> {
    const client = createSearchClient(config)

    const result = await recommendTopicPages<SearchPageHit>(client, {
        chartsIndexName: getIndexName(
            SearchIndexName.ExplorerViewsMdimViewsAndCharts,
            config.indexPrefix
        ),
        pagesIndexName: getIndexName(SearchIndexName.Pages, config.indexPrefix),
        state,
        loadTagGraph,
        attributesToRetrieve: PAGE_ATTRIBUTES,
        offset,
        length,
    })
    if (!result.nbHits) await assertTopicsExist(config, state.filters)

    return {
        query: state.query,
        results: enrichPageHits(result.hits, baseUrl),
        nbHits: result.nbHits ?? 0,
        offset,
        length,
    }
}

/** Strips Algolia's internal attributes from page hits and adds the page URL. */
function enrichPageHits(
    hits: SearchPageHit[],
    baseUrl: string
): EnrichedSearchPageHit[] {
    return hits.map((hit): EnrichedSearchPageHit => {
        const {
            _highlightResult,
            _snippetResult,
            objectID: _objectID,
            ...cleanHit
        } = hit as any

        return {
            ...cleanHit,
            url: pageHitUrl(cleanHit, baseUrl),
        }
    })
}
