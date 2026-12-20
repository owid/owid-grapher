import * as R from "remeda"
import {
    EntityName,
    LATEST_FEED_TYPE_VALUES,
    OwidGdocType,
    PublicTagGraphArea,
    SearchState,
    SearchChartHit,
    type AllChartsBlockHit,
    type AllChartsBlockResultsPage,
    ChartRecordType,
    StackedArticleHit,
    TopicPageHit,
    FilterType,
    LatestType,
    ProfileHit,
    PageChronologicalRecord,
    DataInsightHit,
    FlatArticleHit,
    FeaturedVizHit,
    SearchAutocompleteResponse,
    SearchUrlParam,
} from "@ourworldindata/types"
import { type SearchResponse } from "algoliasearch"
import { type LiteClient } from "algoliasearch/lite"
import {
    getFilterNamesOfType,
    getSelectableTopics,
    CHARTS_INDEX,
    PAGES_INDEX,
    PAGES_CHRONOLOGICAL_INDEX,
    formatDisjunctiveFacetFilters,
    createCountryFilter,
    createTopicFilter,
    serializeSet,
} from "./searchUtils.js"
import {
    buildChartsFacetFilters,
    normalizePinnedSearch,
    searchSingleForHits,
    TOPIC_PAGE_TYPES,
    MAX_FACET_VALUES,
} from "@ourworldindata/utils"
import { RichDataComponentVariant } from "./SearchChartHitRichDataTypes.js"
import { type AllChartsBlockQuery } from "./searchState.js"
import { SEARCH_API_URL } from "../../settings/clientSettings.mjs"

function makeStateForKey(state: SearchState) {
    return R.pick(state, ["query", "filters", "requireAllCountries"])
}

/**
 * Query Key factory for search
 * Provides hierarchical query keys for better cache management and invalidation
 */
export const searchQueryKeys = {
    topicTagGraph: ["topicTagGraph"] as const,
    charts: (state: SearchState) =>
        [CHARTS_INDEX, "charts", makeStateForKey(state)] as const,
    dataTopics: (state: SearchState) =>
        [CHARTS_INDEX, "topics", makeStateForKey(state)] as const,
    dataInsights: (state: SearchState) =>
        [PAGES_INDEX, "data-insights", makeStateForKey(state)] as const,
    articles: (state: SearchState) =>
        [PAGES_INDEX, "articles", makeStateForKey(state)] as const,
    topicPages: (state: SearchState) =>
        [PAGES_INDEX, "topic-pages", makeStateForKey(state)] as const,
    writingTopics: (state: SearchState) =>
        [PAGES_INDEX, "topics", makeStateForKey(state)] as const,
    profiles: (state: SearchState) =>
        [PAGES_INDEX, "profiles", makeStateForKey(state)] as const,
    featuredViz: (state: SearchState) =>
        [PAGES_INDEX, "featured-viz", getFeaturedVizKey(state)] as const,
} as const

export const allChartsBlockQueryKeys = {
    charts: (topics: string[], query: AllChartsBlockQuery) =>
        [CHARTS_INDEX, "all-charts-block", { topics, ...query }] as const,
    topicVocabulary: () => ["topic-vocabulary"] as const,
    userCountry: () => ["user-country"] as const,
} as const

export const latestPagesQueryKey = {
    latestPages: (topics: string[], latestType: LatestType | null) =>
        [
            PAGES_CHRONOLOGICAL_INDEX,
            "latest",
            topics.length > 0 ? topics.sort().join("~") : "all",
            latestType ?? "all",
        ] as const,
} as const

export const chartHitQueryKeys = {
    chartInfo: (slug: string, entities: string[], queryParams?: string) =>
        ["chart-info", slug, entities, queryParams] as const,
    searchResultData: (
        slug: string,
        queryParams: string | undefined,
        version: number,
        variant: RichDataComponentVariant,
        entities: EntityName[] | undefined,
        numDataTableRowsPerColumn: number
    ) =>
        [
            "chart-hit-data",
            slug,
            queryParams,
            version,
            variant,
            entities,
            numDataTableRowsPerColumn,
        ] as const,
} as const

/** One page of results, as the search page's sections use them */
export interface SearchResults<THit> {
    hits: THit[]
    nbHits: number
    /** More results likely exist than `nbHits` (the API's exhaustiveNbHits: false) */
    isLowerBound?: boolean
    page?: number
    nbPages?: number
}

type SearchApiParams = Record<string, string | number | undefined>

/** A GET to /api/search; empty parameters are left out, so equal searches share a cached URL */
async function fetchSearchApi<TResponse>(
    params: SearchApiParams
): Promise<TResponse> {
    const url = new URL(SEARCH_API_URL)
    for (const [name, value] of Object.entries(params))
        if (value !== undefined && value !== "")
            url.searchParams.set(name, String(value))
    const response = await fetch(url)
    if (!response.ok)
        throw new Error(`Search failed: ${response.status} ${url.search}`)
    return response.json()
}

async function searchApi<THit>(
    params: SearchApiParams
): Promise<SearchResults<THit>> {
    const { results, nbHits, exhaustiveNbHits, page, nbPages } =
        await fetchSearchApi<{
            results: THit[]
            nbHits: number
            exhaustiveNbHits?: boolean
            page?: number
            nbPages?: number
        }>(params)
    return {
        hits: results,
        nbHits,
        isLowerBound: exhaustiveNbHits === false,
        page,
        nbPages,
    }
}

/**
 * Requests that ask /api/search for the same rerank, keyed by what it ranks:
 * the first to start is in flight here until it answers
 */
const rerankLeaders = new Map<string, Promise<unknown>>()

/**
 * Sends `request` so that the search page's sections that need one rerank
 * share it. The charts and topic pages sections both rank the same charts,
 * and the data insights, articles and profiles sections one set of pages,
 * and /api/search caches the ranked rows (see turbopufferSearch.ts). But the
 * sections mount together, and requests sent at the same moment all miss the
 * cache and all pay for the rerank. So the first request for a rerank goes
 * out alone and the others wait for its answer, then find the rows cached.
 * Only searches with a query rerank.
 */
async function sharingRerank<T>(
    state: SearchState,
    rerank: string,
    request: () => Promise<T>
): Promise<T> {
    if (!state.query.trim()) return request()
    const key = JSON.stringify([rerank, makeStateForKey(state)])
    // Let the other sections rendered with this one send theirs first
    await new Promise((resolve) => setTimeout(resolve, 0))
    const leader = rerankLeaders.get(key)
    if (leader) {
        // Its failure is reported by its own section; this one tries anyway
        await leader.catch(() => undefined)
        return request()
    }
    const response = request()
    rerankLeaders.set(key, response)
    void response
        .catch(() => undefined)
        .finally(() => {
            if (rerankLeaders.get(key) === response) rerankLeaders.delete(key)
        })
    return response
}

const joinNames = (state: SearchState, type: FilterType): string | undefined =>
    serializeSet(getFilterNamesOfType(state.filters, type))

/** The search state as /api/search parameters, which are named as in the search page's URL */
function stateParams(state: SearchState): SearchApiParams {
    return {
        [SearchUrlParam.QUERY]: state.query.trim(),
        [SearchUrlParam.COUNTRY]: joinNames(state, FilterType.COUNTRY),
        [SearchUrlParam.TOPIC]: joinNames(state, FilterType.TOPIC),
        [SearchUrlParam.REQUIRE_ALL_COUNTRIES]: state.requireAllCountries
            ? "true"
            : undefined,
    }
}

/** The dataset filters, which only chart searches take */
function datasetParams(state: SearchState): SearchApiParams {
    return {
        [SearchUrlParam.DATASET_PRODUCT]: joinNames(
            state,
            FilterType.DATASET_PRODUCT
        ),
        [SearchUrlParam.DATASET_NAMESPACE]: joinNames(
            state,
            FilterType.DATASET_NAMESPACE
        ),
        [SearchUrlParam.DATASET_VERSION]: joinNames(
            state,
            FilterType.DATASET_VERSION
        ),
        [SearchUrlParam.DATASET_PRODUCER]: joinNames(
            state,
            FilterType.DATASET_PRODUCER
        ),
    }
}

/** A few of each topic's charts, for browsing without a query */
export async function queryDataTopics(
    state: SearchState,
    tagGraph: PublicTagGraphArea[],
    selectedTopic: string | undefined
): Promise<{ title: string; charts: SearchResults<SearchChartHit> }[]> {
    const dataTopics = [...getSelectableTopics(tagGraph, selectedTopic)]
    return Promise.all(
        dataTopics.map(async (topic) => ({
            title: topic,
            charts: await searchApi<SearchChartHit>({
                type: "charts",
                ...stateParams(state),
                [SearchUrlParam.TOPIC]: topic,
                hitsPerPage: 4,
            }),
        }))
    )
}

export async function queryCharts(
    state: SearchState,
    page: number = 0
): Promise<SearchResults<SearchChartHit>> {
    const request = (): Promise<SearchResults<SearchChartHit>> =>
        searchApi<SearchChartHit>({
            type: "charts",
            ...stateParams(state),
            ...datasetParams(state),
            page,
            hitsPerPage: 9,
        })
    // Later pages reuse the first page's ranked rows
    return page === 0 ? sharingRerank(state, "charts", request) : request()
}

/**
 * Pages of some types. A country filter keeps profiles of that country and
 * other pages naming it in their title or topics, not ones that mention it in
 * passing ("Unlike Germany, …").
 */
function queryPages<THit>(
    state: SearchState,
    pageTypes: OwidGdocType[],
    offset: number,
    length: number
): Promise<SearchResults<THit>> {
    const request = (): Promise<SearchResults<THit>> =>
        searchApi<THit>({
            type: "pages",
            ...stateParams(state),
            pageTypes: pageTypes.join(","),
            offset,
            hitsPerPage: length,
        })
    // Data insights, articles and profiles share one rerank
    // (SHARED_RERANK_PAGE_TYPES in turbopufferSearch.ts); later pages reuse it
    return offset === 0 ? sharingRerank(state, "pages", request) : request()
}

export async function queryDataInsights(
    state: SearchState,
    page: number = 0,
    hitsPerPage: number = 4
): Promise<SearchResults<DataInsightHit>> {
    const results = await queryPages<DataInsightHit>(
        state,
        [OwidGdocType.DataInsight],
        page * hitsPerPage,
        hitsPerPage
    )
    return {
        ...results,
        page,
        nbPages: Math.ceil(results.nbHits / hitsPerPage),
    }
}

export async function queryArticles(
    state: SearchState,
    offset: number,
    length: number
): Promise<SearchResults<FlatArticleHit>> {
    return queryPages<FlatArticleHit>(
        state,
        [OwidGdocType.Article, OwidGdocType.AboutPage],
        offset,
        length
    )
}

/**
 * Topic pages to recommend for the current search: those of the topics
 * behind the best-ranked charts (see site/search/README.md)
 */
export async function queryTopicPages(
    state: SearchState,
    offset: number,
    length: number
): Promise<SearchResults<TopicPageHit>> {
    const request = (): Promise<SearchResults<TopicPageHit>> =>
        searchApi<TopicPageHit>({
            type: "topics",
            ...stateParams(state),
            // As the charts section sends them, so the topics are voted by
            // the same ranked charts, and find them cached
            ...datasetParams(state),
            offset,
            hitsPerPage: length,
        })
    return offset === 0 ? sharingRerank(state, "charts", request) : request()
}

export async function queryProfiles(
    state: SearchState,
    offset: number,
    length: number
): Promise<SearchResults<ProfileHit>> {
    return queryPages<ProfileHit>(state, [OwidGdocType.Profile], offset, length)
}

/**
 * What the featured viz depends on: the search's words, normalized, and its
 * topic. Country filters and case changes don't change it, so they shouldn't
 * send a new request. Null when there's neither.
 */
export function getFeaturedVizKey(
    state: SearchState
): { query: string; topic?: string } | null {
    const query = normalizePinnedSearch(state.query)
    const [topic] = getFilterNamesOfType(state.filters, FilterType.TOPIC)
    return query || topic ? { query, topic } : null
}

/**
 * The featured viz at the top of the Data results, or null: the one pinned
 * for the search, within the selected topic, or without a search the topic's.
 * When several match, the most viewed one wins, as in the autocomplete.
 */
export async function queryFeaturedViz(
    state: SearchState
): Promise<FeaturedVizHit | null> {
    const key = getFeaturedVizKey(state)
    if (!key) return null
    const { featuredViz } = await fetchSearchApi<{
        featuredViz: FeaturedVizHit | null
    }>({
        type: "featured-viz",
        [SearchUrlParam.QUERY]: key.query,
        [SearchUrlParam.TOPIC]: key.topic,
    })
    return featuredViz
}

/** The search bar's suggestions from /api/search?type=autocomplete */
export async function queryAutocomplete(
    query: string,
    userCountry: string | undefined
): Promise<SearchAutocompleteResponse> {
    return fetchSearchApi<SearchAutocompleteResponse>({
        type: "autocomplete",
        // Matching ignores case, so equal queries share a cached URL
        [SearchUrlParam.QUERY]: query.trim().toLowerCase(),
        userCountry,
    })
}

export interface LatestPagesResult {
    response: SearchResponse<PageChronologicalRecord>
    /** The type filter this page was fetched with. The UI judges displayed
     *  results by the filters that produced them (not the URL's, which run
     *  ahead of the data during a filter change). */
    latestType: LatestType | null
    /** Tag facet counts filtered by the active type, disjunctive on topics.
     *  Used to determine which topic pills to disable. */
    tagFacetCounts: Record<string, number>
    /** latestType facet counts filtered by topics only (no type filter).
     *  Used to determine which type options in the "Filter by type"
     *  dropdown to disable. */
    latestTypeFacetCounts: Record<string, number>
}

// The gdoc-type guard that excludes topic pages and linear topic pages
// (indexed for the atom feed but hidden from /latest).
const LATEST_BASE_FILTER = LATEST_FEED_TYPE_VALUES.map((t) => `type:${t}`).join(
    " OR "
)

// Issues three searches in a single batched `liteSearchClient.searchForHits([...])`
// call (one network round-trip): the paginated card list plus per-axis facet
// counts used to disable filter options that would yield zero results. Each
// facet-count query drops its own axis so the returned counts reflect "what
// would happen if the user picked a different value here?" rather than being
// self-narrowed to the current selection.
//
// `facetFilters` uses Algolia's array-of-arrays form: outer array is AND,
// inner array is OR (cf. `formatDisjunctiveFacetFilters` in searchUtils.tsx).
export async function queryLatestPages(
    liteSearchClient: LiteClient,
    topics: string[],
    offset: number,
    length: number,
    latestType: LatestType | null = null
) {
    // Each axis lives in its own `facetFilters` group so queries can include
    // or omit it independently. Multiple topics are OR'd within their group.
    const topicFacetFilters =
        topics.length > 0
            ? formatDisjunctiveFacetFilters(new Set(topics), "tags")
            : []
    const latestTypeFacetFilter = latestType
        ? formatDisjunctiveFacetFilters(new Set([latestType]), "latestType")
        : []

    const searchParams = [
        // Query 1: paginated cards (apply both user filters)
        {
            indexName: PAGES_CHRONOLOGICAL_INDEX,
            query: "",
            filters: LATEST_BASE_FILTER,
            facetFilters: [...topicFacetFilters, ...latestTypeFacetFilter],
            offset,
            length,
        },
        // Query 2: latestType counts under topic selection (drop type
        // filter) — drives disabling of type options in the "Filter by
        // type" dropdown.
        {
            indexName: PAGES_CHRONOLOGICAL_INDEX,
            query: "",
            filters: LATEST_BASE_FILTER,
            facetFilters: topicFacetFilters,
            offset: 0,
            length: 0,
            facets: ["latestType"],
        },
        // Query 3: tag counts under type selection (drop topic filter) —
        // drives disabling of topic pills.
        {
            indexName: PAGES_CHRONOLOGICAL_INDEX,
            query: "",
            filters: LATEST_BASE_FILTER,
            facetFilters: latestTypeFacetFilter,
            offset: 0,
            length: 0,
            facets: ["tags"],
            // Algolia returns at most 100 values per facet unless asked for
            // more, and this index carries appreciably more topic tags than
            // that. Today the caller only looks up the tag graph's ~10
            // top-level areas, all of which are common enough to survive the
            // truncation, so nothing is visibly wrong — but a tag absent from
            // these counts reads as "0 results" and disables its pill (see
            // LatestSearch), and the same hook already exposes the full
            // searchable-topic list next to the areas. Ask for the lot rather
            // than leave that waiting to happen.
            maxValuesPerFacet: MAX_FACET_VALUES,
        },
    ]

    const response =
        await liteSearchClient.searchForHits<PageChronologicalRecord>(
            searchParams
        )
    const [mainResult, typeResult, topicResult] = response.results
    return {
        response: mainResult,
        latestType,
        tagFacetCounts: topicResult.facets?.tags ?? {},
        latestTypeFacetCounts: typeResult.facets?.latestType ?? {},
    }
}

/** A few of each topic's articles and its topic pages, for browsing without a query */
export async function queryWritingTopics(
    tagGraph: PublicTagGraphArea[],
    selectedTopic: string | undefined
): Promise<
    {
        title: string
        articles: SearchResults<StackedArticleHit>
        topicPages: SearchResults<TopicPageHit>
        totalCount: number
    }[]
> {
    const writingTopics = [...getSelectableTopics(tagGraph, selectedTopic)]
    const browse = <THit>(
        topic: string,
        pageTypes: OwidGdocType[],
        hitsPerPage: number
    ): Promise<SearchResults<THit>> =>
        searchApi<THit>({
            type: "pages",
            [SearchUrlParam.TOPIC]: topic,
            pageTypes: pageTypes.join(","),
            hitsPerPage,
        })

    return Promise.all(
        writingTopics.map(async (topic) => {
            const [articles, topicPages] = await Promise.all([
                browse<StackedArticleHit>(
                    topic,
                    [OwidGdocType.Article, OwidGdocType.AboutPage],
                    3
                ),
                browse<TopicPageHit>(topic, [...TOPIC_PAGE_TYPES], 8),
            ])
            return {
                title: topic,
                articles,
                topicPages,
                totalCount: articles.nbHits + topicPages.nbHits,
            }
        })
    )
}

export async function queryAllChartsBlock(
    liteSearchClient: LiteClient,
    topics: string[],
    { textQuery, countries }: AllChartsBlockQuery,
    page: number
): Promise<AllChartsBlockResultsPage> {
    const facetFilters = [
        ...buildChartsFacetFilters({
            query: textQuery,
            filters: [
                ...topics.map(createTopicFilter),
                ...countries.map(createCountryFilter),
            ],
            requireAllCountries: true,
        }),
        [
            `type:${ChartRecordType.Chart}`,
            `type:${ChartRecordType.MultiDimView}`,
        ],
    ]

    const searchParams = {
        indexName: CHARTS_INDEX,
        query: textQuery,
        facetFilters,
        attributesToRetrieve: [
            "title",
            "slug",
            "variantName",
            "type",
            "queryParams",
            "availableTabs",
            "source",
            "isDataExplorer",
        ],
        attributesToHighlight: [],
        attributesToSnippet: [],
        hitsPerPage: 20,
        page,
    }

    const response = await searchSingleForHits<AllChartsBlockHit>(
        liteSearchClient,
        searchParams
    )
    const searchedQuery = [textQuery, ...countries]
        .filter((term) => term !== "")
        .join(" ")
    return {
        hits: response.hits,
        nbHits: response.nbHits ?? response.hits.length,
        page: response.page ?? page,
        nbPages: response.nbPages ?? 1,
        query: searchedQuery,
        countries,
    }
}
