import * as R from "remeda"
import {
    EntityName,
    OwidGdocType,
    TagGraphRoot,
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
    type LatestFeedPage,
    LatestUrlParam,
    DataInsightHit,
    FlatArticleHit,
    FeaturedVizHit,
} from "@ourworldindata/types"
import { type SearchResponse } from "algoliasearch"
import { type LiteClient } from "algoliasearch/lite"
import {
    getFilterNamesOfType,
    formatCountryFacetFilters,
    formatTopicFacetFilters,
    getSelectableTopics,
    CHARTS_INDEX,
    PAGES_INDEX,
    DATA_CATALOG_ATTRIBUTES,
    formatDisjunctiveFacetFilters,
    getFeaturedVizFilters,
    createCountryFilter,
    createTopicFilter,
} from "./searchUtils.js"
import {
    buildChartsFacetFilters,
    searchSingleForHits,
    searchSingleForHitsWithClosestMatches,
    recommendTopicPages,
    TOPIC_PAGE_TYPE_FILTER,
} from "@ourworldindata/utils"
import { LATEST_API_URL } from "../../settings/clientSettings.mjs"
import { RichDataComponentVariant } from "./SearchChartHitRichDataTypes.js"
import { type AllChartsBlockQuery } from "./searchState.js"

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
    // Only what queryFeaturedViz depends on. Country filters and case changes
    // don't change the result, so they shouldn't send a new uncached request.
    featuredViz: (state: SearchState) =>
        [
            PAGES_INDEX,
            "featured-viz",
            getFeaturedVizFiltersForState(state),
        ] as const,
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

export async function queryDataTopics(
    liteSearchClient: LiteClient,
    state: SearchState,
    tagGraph: TagGraphRoot,
    selectedTopic: string | undefined
) {
    const dataTopics = [...getSelectableTopics(tagGraph, selectedTopic)]

    const countryFacetFilters = formatCountryFacetFilters(
        getFilterNamesOfType(state.filters, FilterType.COUNTRY),
        state.requireAllCountries
    )
    const searchParams = dataTopics.map((topic) => {
        const topicFacetFilters = formatTopicFacetFilters(new Set([topic]))
        const facetFilters = [...countryFacetFilters, ...topicFacetFilters]
        return {
            indexName: CHARTS_INDEX,
            attributesToRetrieve: DATA_CATALOG_ATTRIBUTES,
            query: state.query,
            facetFilters: facetFilters,
            highlightPreTag: "<mark>",
            highlightPostTag: "</mark>",
            hitsPerPage: 4,
        }
    })

    const response =
        await liteSearchClient.searchForHits<SearchChartHit>(searchParams)
    return response.results.map((res, i) => ({
        title: dataTopics[i],
        charts: res,
    }))
}

export async function queryCharts(
    liteSearchClient: LiteClient,
    state: SearchState,
    page: number = 0
) {
    const datasetFacetFilters = [
        ...formatDisjunctiveFacetFilters(
            getFilterNamesOfType(state.filters, FilterType.DATASET_PRODUCT),
            "datasetProducts"
        ),
        ...formatDisjunctiveFacetFilters(
            getFilterNamesOfType(state.filters, FilterType.DATASET_NAMESPACE),
            "datasetNamespaces"
        ),
        ...formatDisjunctiveFacetFilters(
            getFilterNamesOfType(state.filters, FilterType.DATASET_VERSION),
            "datasetVersions"
        ),
        ...formatDisjunctiveFacetFilters(
            getFilterNamesOfType(state.filters, FilterType.DATASET_PRODUCER),
            "datasetProducers"
        ),
    ]
    const facetFilters = buildChartsFacetFilters({
        query: state.query,
        filters: state.filters,
        requireAllCountries: state.requireAllCountries,
        datasetFacetFilters,
    })

    const searchParams = {
        indexName: CHARTS_INDEX,
        attributesToRetrieve: DATA_CATALOG_ATTRIBUTES,
        query: state.query,
        facetFilters,
        highlightPreTag: "<mark>",
        highlightPostTag: "</mark>",
        hitsPerPage: 9,
        page,
    }

    return searchSingleForHitsWithClosestMatches<SearchChartHit>(
        liteSearchClient,
        searchParams
    )
}

export async function queryDataInsights(
    liteSearchClient: LiteClient,
    state: SearchState,
    page: number = 0,
    hitsPerPage: number = 4
) {
    const selectedCountryNames = getFilterNamesOfType(
        state.filters,
        FilterType.COUNTRY
    )
    const hasCountry = selectedCountryNames.size > 0
    const selectedTopics = getFilterNamesOfType(state.filters, FilterType.TOPIC)
    // Using the selected countries as query search terms until data insights
    // are tagged with countries.
    const query = [
        state.query,
        // Use advanced syntax to search for countries as exact phrases
        ...selectedCountryNames.keys().map((c) => `"${c}"`),
    ]
        .filter(Boolean)
        .join(" ")

    const searchParams = {
        indexName: PAGES_INDEX,
        query,
        filters: `type:${OwidGdocType.DataInsight}`,
        facetFilters: formatTopicFacetFilters(selectedTopics),
        // Do not search through the content of data insights in case there
        // is a country filter present. This is to avoid returning data
        // insights that might mention a country, but are not *about* that
        // country (e.g. "Unlike Germany...").
        ...(hasCountry && {
            // a subset of searchableAttributes on the Pages index
            restrictSearchableAttributes: ["title", "tags", "authors"],
        }),
        attributesToRetrieve: ["title", "thumbnailUrl", "date", "slug", "type"],
        highlightPreTag: "<mark>",
        highlightPostTag: "</mark>",
        hitsPerPage,
        page,
    }

    // Selected countries are part of the query, so the closest-matches
    // fallback would drop them as optional words and show results that
    // ignore the country filter. An empty section is the honest answer.
    const search = hasCountry
        ? searchSingleForHits
        : searchSingleForHitsWithClosestMatches

    return search<DataInsightHit>(liteSearchClient, searchParams)
}

export async function queryArticles(
    liteSearchClient: LiteClient,
    state: SearchState,
    offset: number = 0,
    length: number
) {
    const selectedCountryNames = getFilterNamesOfType(
        state.filters,
        FilterType.COUNTRY
    )
    const hasCountry = selectedCountryNames.size > 0
    const selectedTopics = getFilterNamesOfType(state.filters, FilterType.TOPIC)
    const isFilterOnly = state.query.trim() === ""
    // Using the selected countries as query search terms until articles
    // are tagged with countries.
    const query = [
        state.query,
        // Use advanced syntax to search for countries as exact phrases
        ...selectedCountryNames.keys().map((c) => `"${c}"`),
    ]
        .filter(Boolean)
        .join(" ")

    const searchParams = {
        indexName: PAGES_INDEX,
        query,
        filters: `type:${OwidGdocType.Article} OR type:${OwidGdocType.AboutPage}`,
        facetFilters: formatTopicFacetFilters(selectedTopics),
        // Do not search through the content of articles in case there is a
        // country filter present. This is to avoid returning articles that
        // might mention a country, but are not *about* that country (e.g.
        // "Unlike Germany...").
        ...(hasCountry && {
            // a subset of searchableAttributes on the Pages index
            restrictSearchableAttributes: ["title", "tags", "authors"],
        }),
        attributesToRetrieve: [
            "title",
            "thumbnailUrl",
            "date",
            "slug",
            "type",
            isFilterOnly ? "excerpt" : "content",
            "authors",
        ],
        highlightPreTag: "<mark>",
        highlightPostTag: "</mark>",
        offset,
        length,
    }

    // No closest-matches fallback with a country filter (see queryDataInsights)
    const search = hasCountry
        ? searchSingleForHits
        : searchSingleForHitsWithClosestMatches

    return search<FlatArticleHit>(liteSearchClient, searchParams)
}

const TOPIC_PAGE_ATTRIBUTES = [
    "title",
    "type",
    "slug",
    "excerpt",
    "excerptLong",
]

/**
 * Topic pages to recommend for the current search (see recommendTopicPages
 * in @ourworldindata/utils, which /api/search?type=topics shares).
 */
export async function queryTopicPages(
    liteSearchClient: LiteClient,
    state: SearchState,
    tagGraph: TagGraphRoot,
    offset: number = 0,
    length: number
): Promise<SearchResponse<TopicPageHit>> {
    return recommendTopicPages<TopicPageHit>(liteSearchClient, {
        chartsIndexName: CHARTS_INDEX,
        pagesIndexName: PAGES_INDEX,
        state,
        loadTagGraph: () => Promise.resolve(tagGraph),
        attributesToRetrieve: TOPIC_PAGE_ATTRIBUTES,
        offset,
        length,
    })
}

export async function queryProfiles(
    liteSearchClient: LiteClient,
    state: SearchState,
    offset: number = 0,
    length: number
) {
    const selectedCountryNames = getFilterNamesOfType(
        state.filters,
        FilterType.COUNTRY
    )
    const selectedTopics = getFilterNamesOfType(state.filters, FilterType.TOPIC)

    const facetFilters = [
        ...formatCountryFacetFilters(
            selectedCountryNames,
            state.requireAllCountries
        ),
        ...formatTopicFacetFilters(selectedTopics),
    ]

    const searchParams = {
        indexName: PAGES_INDEX,
        query: state.query,
        filters: `type:${OwidGdocType.Profile}`,
        facetFilters,
        attributesToRetrieve: [
            "title",
            "thumbnailUrl",
            "slug",
            "excerpt",
            "type",
            "availableEntities",
        ],
        highlightPreTag: "<mark>",
        highlightPostTag: "</mark>",
        offset,
        length,
    }

    return searchSingleForHits<ProfileHit>(liteSearchClient, searchParams)
}

export function getFeaturedVizFiltersForState(
    state: SearchState
): ReturnType<typeof getFeaturedVizFilters> {
    const [topic] = getFilterNamesOfType(state.filters, FilterType.TOPIC)
    return getFeaturedVizFilters(state.query, topic)
}

/**
 * The featured viz at the top of the Data results, or null. Country filters
 * don't narrow it. When several pages match, as when two featured viz share
 * a topic, the pages index's ranking picks the most viewed one, as in the
 * autocomplete.
 */
export async function queryFeaturedViz(
    liteSearchClient: LiteClient,
    state: SearchState
): Promise<FeaturedVizHit | null> {
    const filters = getFeaturedVizFiltersForState(state)
    if (!filters) return null

    const searchParams = {
        indexName: PAGES_INDEX,
        query: "",
        ...filters,
        distinct: true,
        hitsPerPage: 1,
        attributesToRetrieve: [
            "title",
            "slug",
            "type",
            "thumbnailUrl",
            "authors",
            "excerpt",
        ],
    }

    const response = await searchSingleForHits<FeaturedVizHit>(
        liteSearchClient,
        searchParams
    )
    return response.hits[0] ?? null
}

export interface LatestPagesResult extends LatestFeedPage {
    /** The type filter this page was fetched with. The UI judges displayed
     *  results by the filters that produced them (not the URL's, which run
     *  ahead of the data during a filter change). */
    latestType: LatestType | null
}

/** A page of the /latest feed from /api/latest, with the counts that disable
 * filter options that would show nothing */
export async function queryLatestPages(
    topics: string[],
    offset: number,
    length: number,
    latestType: LatestType | null = null
): Promise<LatestPagesResult> {
    const params = new URLSearchParams({
        offset: String(offset),
        length: String(length),
    })
    if (topics.length)
        params.set(LatestUrlParam.TOPICS, [...topics].sort().join("~"))
    if (latestType) params.set(LatestUrlParam.TYPE, latestType)
    const response = await fetch(`${LATEST_API_URL}?${params}`)
    if (!response.ok) throw new Error(`/api/latest failed: ${response.status}`)
    const page: LatestFeedPage = await response.json()
    return { ...page, latestType }
}

export async function queryWritingTopics(
    liteSearchClient: LiteClient,
    tagGraph: TagGraphRoot,
    selectedTopic: string | undefined
) {
    const writingTopics = [...getSelectableTopics(tagGraph, selectedTopic)]

    // Create search parameters for both articles and topic pages for each topic
    const searchParams = writingTopics.flatMap((topic) => {
        const topicFacetFilters = formatTopicFacetFilters(new Set([topic]))

        return [
            {
                indexName: PAGES_INDEX,
                attributesToRetrieve: [
                    "title",
                    "slug",
                    "thumbnailUrl",
                    "excerpt",
                    "type",
                ],
                filters: `type:${OwidGdocType.Article} OR type:${OwidGdocType.AboutPage}`,
                facetFilters: topicFacetFilters,
                highlightPreTag: "<mark>",
                highlightPostTag: "</mark>",
                hitsPerPage: 3,
            },
            {
                indexName: PAGES_INDEX,
                attributesToRetrieve: ["title", "slug", "type"],
                filters: TOPIC_PAGE_TYPE_FILTER,
                facetFilters: topicFacetFilters,
                highlightPreTag: "<mark>",
                highlightPostTag: "</mark>",
                hitsPerPage: 8,
            },
        ]
    })

    const response = await liteSearchClient.searchForHits<
        StackedArticleHit | TopicPageHit
    >(searchParams)
    // Process results in pairs (articles, then topic pages for each topic).
    return writingTopics.map((topic, i) => {
        const articles = response.results[
            i * 2
        ] as SearchResponse<StackedArticleHit>
        const topicPages = response.results[
            i * 2 + 1
        ] as SearchResponse<TopicPageHit>

        return {
            title: topic,
            articles,
            topicPages,
            totalCount: (articles.nbHits ?? 0) + (topicPages.nbHits ?? 0),
        }
    })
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
