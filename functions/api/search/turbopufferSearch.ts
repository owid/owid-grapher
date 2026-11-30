import {
    ChartRecordType,
    FilterType,
    OwidGdocType,
    SearchChartHit,
    TagGraphRoot,
} from "@ourworldindata/types"
import {
    chartFilters,
    countTurbopuffer,
    getFilterNamesOfType,
    getPrefixedGdocPath,
    normalizePinnedSearch,
    pageFilters,
    pageTypeFilters,
    queryTurbopuffer,
    rankTopicsOfChartHits,
    TOPIC_PAGE_TYPES,
    TOPIC_VOTING_CHART_HITS,
    TURBOPUFFER_CHARTS_INDEX,
    TURBOPUFFER_PAGES_INDEX,
    type TurbopufferHighlight,
    type TurbopufferIndex,
    type TurbopufferQuery,
    type TurbopufferRegion,
    type TurbopufferResult,
    type TurbopufferTuning,
} from "@ourworldindata/utils"
import type { Filter, Row } from "@turbopuffer/turbopuffer"
import {
    chartHitUrl,
    EnrichedSearchChartHit,
    EnrichedSearchPageHit,
    PAGE_ATTRIBUTES,
    pageHitUrl,
    SearchApiResponse,
    SearchPagesApiResponse,
    SearchState,
} from "./searchApi.js"
import {
    cachedJson,
    RESPONSE_CACHE_SECONDS,
    ROWS_CACHE_SECONDS,
} from "./searchCache.js"

const CHARTS_TUNING = {
    arm: "T4",
    expandSynonyms: true,
    fuzzy: true,
    poolSize: 50,
    rerankModel: "zeroentropy/zerank-2",
} as const satisfies TurbopufferTuning

/**
 * How the site searches each index: T4 with zerank-2 (the arm and tuning
 * evaluated in baker/turbopuffer/readme.md). Outside production, a request can
 * override them (see parseTurbopufferRequest in index.ts) for the evaluator.
 */
export const SEARCH_TUNING = {
    charts: CHARTS_TUNING,
    // The all-charts block searches one topic's charts, where the rerank
    // scores many of them alike and readers expect the topic's flagship
    // charts first. A little popularity puts them there: Algolia's first
    // chart was in the top 5 for 128 of 172 typed searches of the blocks
    // without it and 162–163 with any weight from 0.05 to 0.3.
    allChartsBlock: { ...CHARTS_TUNING, rerankPopularityWeight: 0.2 },
    // Without fuzzy matching: on 1,000-character chunks it costs 150–350 ms
    // and the vector half already finds typos
    pages: {
        arm: "T4",
        expandSynonyms: true,
        poolSize: 20,
        rerankModel: "zeroentropy/zerank-2",
    },
} as const satisfies Record<string, TurbopufferTuning>

/**
 * How many results a search with a query ranks. The rerank scores a fixed
 * pool whatever the page, so every page is cut from the same ranked rows.
 */
const MAX_RANKED_RESULTS = 100

/** How deep browsing without a query can page */
const MAX_BROWSED_RESULTS = 1000

interface TurbopufferEngine {
    engine: {
        name: "turbopuffer"
        arm: TurbopufferTuning["arm"]
        region: TurbopufferRegion
        /** turbopuffer's own server time, including any query embedding and rerank */
        serverMs: number
        embeddingMs?: number
        cacheTemperature: string
    }
}

export type TurbopufferSearchApiResponse = SearchApiResponse & TurbopufferEngine
export type TurbopufferPagesApiResponse = SearchPagesApiResponse &
    TurbopufferEngine

/** Where and how to query: the request's region, tuning overrides and cache */
export interface TurbopufferRequest {
    apiKey: string
    region: TurbopufferRegion
    /** Overrides of SEARCH_TUNING; always empty in production */
    overrides: Partial<TurbopufferTuning>
    /** Where the rows of reranked searches are cached (see searchCache.ts) */
    cache: {
        origin: string
        waitUntil: (promise: Promise<unknown>) => void
    }
}

const CHART_ATTRIBUTES = [
    "title",
    "containerTitle",
    "slug",
    "subtitle",
    "source",
    "variantName",
    "titleVariant",
    "type",
    "queryParams",
    "availableEntities",
    "originalAvailableEntities",
    "availableTabs",
    "chartConfigId",
    "explorerType",
] as const

/** The row's public attributes; the namespaces store missing values as "" or [] */
function pickAttributes(
    row: Row,
    attributes: readonly string[]
): Record<string, unknown> {
    const hit: Record<string, unknown> = {}
    for (const attr of attributes) {
        const value = row[attr]
        const isEmpty =
            value === "" ||
            value === undefined ||
            (Array.isArray(value) && value.length === 0)
        if (!isEmpty) hit[attr] = value
    }
    return hit
}

/** A highlighted fragment's matched words, relative to the fragment */
function matchRanges(
    highlight: TurbopufferHighlight[] | undefined
): { text: string; highlights: [number, number][] } | undefined {
    const fragment = highlight?.[0]
    if (!fragment || fragment.match_ranges.length === 0) return undefined
    const [start] = fragment.fragment_range
    return {
        text: fragment.text,
        highlights: fragment.match_ranges.map(
            ([from, to]): [number, number] => [from - start, to - start]
        ),
    }
}

/**
 * The query's words in a chart's subtitle (what the search page highlights)
 * or a hit's title (the search bar's suggestions), and a page's best sentence
 */
function highlightsOf(
    row: Row
): Pick<EnrichedSearchPageHit, "highlights" | "snippet"> {
    const ranges = (attribute: string) =>
        matchRanges(
            row[`${attribute}_highlight`] as TurbopufferHighlight[] | undefined
        )?.highlights
    const subtitle = ranges("subtitle")
    const title = ranges("title")
    const snippet = matchRanges(
        row.content_highlight as TurbopufferHighlight[] | undefined
    )
    return {
        ...((subtitle || title) && {
            highlights: {
                ...(subtitle && { subtitle }),
                ...(title && { title }),
            },
        }),
        ...(snippet && { snippet }),
    }
}

const engineInfo = (
    request: TurbopufferRequest,
    tuning: TurbopufferTuning,
    { performance }: TurbopufferResult
): TurbopufferEngine["engine"] => ({
    name: "turbopuffer",
    arm: tuning.arm,
    region: request.region,
    serverMs: performance.server_total_ms,
    embeddingMs: performance.embedding_ms,
    cacheTemperature: performance.cache_temperature,
})

/**
 * When a reranked row counts as a match. The vector half always returns its
 * whole pool, however unrelated, so without a cutoff no search would come
 * back empty. The rerank model scores most rows near 1 (relevant) or near 0,
 * but a query whose words the results can't fully answer scores everything
 * low ("gdp france": 0.01–0.03, since charts cover every country), so rows
 * are cut relative to the best one, and a search matches nothing only when
 * even its best row scores near zero ("asdfghjk": 0.000).
 */
const MIN_TOP_RERANK_SCORE = 0.01
const MIN_RERANK_SCORE_OF_TOP = 0.1

function relevantRows(rows: Row[]): Row[] {
    // The best score, not the first row's, since `popw` re-sorts the rows
    const top = Math.max(0, ...rows.map((row) => Number(row.$dist ?? 0)))
    if (top < MIN_TOP_RERANK_SCORE) return []
    return rows.filter(
        (row) => Number(row.$dist ?? 0) >= top * MIN_RERANK_SCORE_OF_TOP
    )
}

/**
 * The ranked rows of a search with a query, cached for a while: its later
 * pages, and the topic recommendations voted by the same chart search, reuse
 * them instead of paying for the rerank again
 */
async function rankedRows(
    request: TurbopufferRequest,
    index: TurbopufferIndex,
    params: TurbopufferQuery
): Promise<TurbopufferResult> {
    const result = await cachedJson(
        request.cache.origin,
        JSON.stringify({
            namespace: index.namespace,
            region: request.region,
            params,
        }),
        ROWS_CACHE_SECONDS,
        () => queryTurbopuffer(request.apiKey, index, params, request.region),
        request.cache.waitUntil
    )
    // Only T4 scores rows by relevance; the other arms' scores aren't comparable
    return params.arm === "T4"
        ? { ...result, rows: relevantRows(result.rows) }
        : result
}

type ChartFilterOptions = Parameters<typeof chartFilters>[0]

/** A charts index query: the request's overrides on `tuning`, and `filters` for `query` */
function chartsIndexQuery(
    request: TurbopufferRequest,
    tuning: TurbopufferTuning,
    query: string,
    filters: Omit<ChartFilterOptions, "query">
): TurbopufferQuery {
    const trimmed = query.trim() ? query : ""
    return {
        ...tuning,
        ...request.overrides,
        query: trimmed,
        filters: chartFilters({ ...filters, query: trimmed }),
        limit: MAX_RANKED_RESULTS,
        highlight: { subtitle: "none" },
    }
}

/** The charts index query for a search state, shared by charts and topic recommendations */
function chartsQuery(
    request: TurbopufferRequest,
    state: SearchState
): TurbopufferQuery {
    const names = (type: FilterType): string[] => [
        ...getFilterNamesOfType(state.filters, type),
    ]
    return chartsIndexQuery(request, SEARCH_TUNING.charts, state.query, {
        countries: names(FilterType.COUNTRY),
        requireAllCountries: state.requireAllCountries,
        topics: names(FilterType.TOPIC),
        datasets: {
            datasetProducts: names(FilterType.DATASET_PRODUCT),
            datasetNamespaces: names(FilterType.DATASET_NAMESPACE),
            datasetVersions: names(FilterType.DATASET_VERSION),
            datasetProducers: names(FilterType.DATASET_PRODUCER),
        },
    })
}

/** One page of results from rows ranked by a query, or browsed without one */
async function searchIndex(
    request: TurbopufferRequest,
    index: TurbopufferIndex,
    params: TurbopufferQuery,
    offset: number,
    length: number,
    /** How to count the results when browsing: which rows, and whether by `distinctBy` */
    count: { filters: Filter[]; distinct: boolean }
): Promise<{ result: TurbopufferResult; rows: Row[]; nbHits: number }> {
    if (params.query) {
        const result = await rankedRows(request, index, params)
        return {
            result,
            rows: result.rows.slice(offset, offset + length),
            // A search with a query has no total beyond the rows it ranks
            nbHits: result.rows.length,
        }
    }
    const limit = Math.min(offset + length, MAX_BROWSED_RESULTS)
    const [result, total] = await Promise.all([
        queryTurbopuffer(
            request.apiKey,
            index,
            { ...params, limit },
            request.region
        ),
        countTurbopuffer(request.apiKey, index, count.filters, request.region, {
            distinct: count.distinct,
        }),
    ])
    return {
        result,
        rows: result.rows.slice(offset, offset + length),
        nbHits: total,
    }
}

const toChartHits = (rows: Row[], baseUrl: string): EnrichedSearchChartHit[] =>
    rows.map((row): EnrichedSearchChartHit => {
        const hit = pickAttributes(
            row,
            CHART_ATTRIBUTES
        ) as unknown as SearchChartHit
        return {
            ...hit,
            // Only multi-dim views can be data explorers
            ...(row.isDataExplorer === true && { isDataExplorer: true }),
            url: chartHitUrl(hit, baseUrl),
            ...highlightsOf(row),
        }
    })

/**
 * One page of a charts index search: ranked by T4 with a query, by
 * popularity without one, when featured-metric copies of the topic's charts
 * come first
 */
async function searchChartRows(
    request: TurbopufferRequest,
    params: TurbopufferQuery,
    hasTopics: boolean,
    query: string,
    page: number,
    hitsPerPage: number,
    baseUrl: string
): Promise<TurbopufferSearchApiResponse> {
    const { result, rows, nbHits } = await searchIndex(
        request,
        TURBOPUFFER_CHARTS_INDEX,
        params,
        page * hitsPerPage,
        hitsPerPage,
        // Browsing counts what it lists, one row per chart. An FM copy shares
        // its chart's `chart_key`, so the two are one result; but under a topic
        // the copy can be listed without its chart (FMs are picked per topic,
        // and the chart needn't carry the tag), so only counting charts would
        // miss it. Without a topic every chart is listed and a distinct count
        // would pass turbopuffer's 10,000 groups, so FM copies are left out.
        hasTopics
            ? { filters: params.filters ?? [], distinct: true }
            : {
                  filters: [...(params.filters ?? []), ["isFM", "Eq", false]],
                  distinct: false,
              }
    )
    return {
        query,
        results: toChartHits(rows, baseUrl),
        nbHits,
        page,
        // Browsing pages no further than the 1000th result
        nbPages: Math.ceil(Math.min(nbHits, MAX_BROWSED_RESULTS) / hitsPerPage),
        hitsPerPage,
        engine: engineInfo(request, params, result),
    }
}

/** Answers a type=charts search */
export async function searchChartsTurbopuffer(
    request: TurbopufferRequest,
    state: SearchState,
    page: number,
    hitsPerPage: number,
    baseUrl: string
): Promise<TurbopufferSearchApiResponse> {
    return searchChartRows(
        request,
        chartsQuery(request, state),
        getFilterNamesOfType(state.filters, FilterType.TOPIC).size > 0,
        state.query,
        page,
        hitsPerPage,
        baseUrl
    )
}

export interface AllChartsBlockSearch {
    query: string
    /** The gdoc's topics; a chart tagged with any of them belongs to the block */
    topics: string[]
    /** Countries a chart must have data for, all of them */
    countries: string[]
}

/**
 * Answers a type=all-charts search: the charts and multi-dim views of the
 * all-charts block, which lists every chart of a gdoc's topics
 */
export async function searchAllChartsBlockTurbopuffer(
    request: TurbopufferRequest,
    { query, topics, countries }: AllChartsBlockSearch,
    page: number,
    hitsPerPage: number,
    baseUrl: string
): Promise<TurbopufferSearchApiResponse> {
    return searchChartRows(
        request,
        chartsIndexQuery(request, SEARCH_TUNING.allChartsBlock, query, {
            countries,
            requireAllCountries: true,
            topics,
            types: [ChartRecordType.Chart, ChartRecordType.MultiDimView],
        }),
        topics.length > 0,
        query,
        page,
        hitsPerPage,
        baseUrl
    )
}

export interface PageSearchParams {
    query: string
    pageTypes: readonly string[]
    countries?: string[]
    requireAllCountries?: boolean
    topic?: string
}

// The site's article and featured viz cards also show the excerpts
const PAGE_HIT_ATTRIBUTES = [
    ...PAGE_ATTRIBUTES,
    "excerpt",
    "excerptLong",
    "availableEntities",
]

const toPageHits = (rows: Row[], baseUrl: string): EnrichedSearchPageHit[] =>
    rows.map((row): EnrichedSearchPageHit => {
        const hit = pickAttributes(row, PAGE_HIT_ATTRIBUTES) as Omit<
            EnrichedSearchPageHit,
            "url"
        >
        return {
            ...hit,
            url: pageHitUrl(hit, baseUrl),
            ...highlightsOf(row),
        }
    })

/**
 * Answers a type=pages search: one hit per page, with its best-matching
 * sentence as `snippet` when there's a query
 */
export async function searchPagesTurbopuffer(
    request: TurbopufferRequest,
    search: PageSearchParams,
    offset: number,
    length: number,
    baseUrl: string
): Promise<TurbopufferPagesApiResponse> {
    const query = search.query.trim() ? search.query : ""
    const filters = pageFilters({
        pageTypes: [...search.pageTypes],
        countries: search.countries,
        requireAllCountries: search.requireAllCountries,
        topic: search.topic,
    })
    const params: TurbopufferQuery = {
        ...SEARCH_TUNING.pages,
        ...request.overrides,
        query,
        filters,
        limit: MAX_RANKED_RESULTS,
        highlight: { content: "sentence" },
    }
    const { result, rows, nbHits } = await searchIndex(
        request,
        TURBOPUFFER_PAGES_INDEX,
        params,
        offset,
        length,
        // A page is one result however many chunks it has
        { filters, distinct: true }
    )
    return {
        query: search.query,
        results: toPageHits(rows, baseUrl),
        nbHits,
        offset,
        length,
        engine: engineInfo(request, params, result),
    }
}

/**
 * The topic pages to recommend for a search. With a query, the best-ranked
 * charts vote for their topics (see rankTopicsOfChartHits), reusing the chart
 * search's own ranked rows. Without a query, or when no chart has a topic
 * with a page, topic pages are searched by their own text.
 */
export async function recommendTopicPagesTurbopuffer(
    request: TurbopufferRequest,
    state: SearchState,
    loadTagGraph: () => Promise<TagGraphRoot>,
    offset: number,
    length: number,
    baseUrl: string
): Promise<TurbopufferPagesApiResponse> {
    const [topic] = getFilterNamesOfType(state.filters, FilterType.TOPIC)
    const searchTopicPages = (): Promise<TurbopufferPagesApiResponse> =>
        searchPagesTurbopuffer(
            request,
            { query: state.query, pageTypes: TOPIC_PAGE_TYPES, topic },
            offset,
            length,
            baseUrl
        )
    if (!state.query.trim()) return searchTopicPages()

    const params = chartsQuery(request, state)
    const charts = await rankedRows(request, TURBOPUFFER_CHARTS_INDEX, params)
    if (charts.rows.length === 0) return searchTopicPages()
    const rankedTopics = rankTopicsOfChartHits(
        charts.rows
            .slice(0, TOPIC_VOTING_CHART_HITS)
            .map((row) => ({ tags: row.tags as string[] | undefined })),
        await loadTagGraph()
    )
    if (rankedTopics.length === 0) return searchTopicPages()

    // Both layouts of topic page bake to the same path
    const paths = rankedTopics.map((topic) =>
        getPrefixedGdocPath("", {
            slug: topic.slug,
            content: { type: OwidGdocType.TopicPage },
        })
    )
    const pages = await queryTurbopuffer(
        request.apiKey,
        TURBOPUFFER_PAGES_INDEX,
        {
            arm: "T1",
            query: "",
            filters: [
                ...pageFilters({ pageTypes: [...TOPIC_PAGE_TYPES] }),
                ["path", "In", paths],
            ],
            limit: rankedTopics.length,
        },
        request.region
    )
    const rowBySlug = new Map(pages.rows.map((row) => [row.slug, row]))
    const orderedRows = rankedTopics.flatMap(
        (topic) => rowBySlug.get(topic.slug) ?? []
    )
    return {
        query: state.query,
        results: toPageHits(
            orderedRows.slice(offset, offset + length),
            baseUrl
        ),
        nbHits: orderedRows.length,
        offset,
        length,
        engine: engineInfo(request, params, charts),
    }
}

/**
 * The featured viz to show above the data results: the page pinned for this
 * search, or without a search, the topic's. The most popular one wins when
 * several match.
 */
export async function searchFeaturedVizTurbopuffer(
    request: TurbopufferRequest,
    query: string,
    topic: string | undefined,
    baseUrl: string
): Promise<EnrichedSearchPageHit | null> {
    const pinnedFor = normalizePinnedSearch(query)
    if (!pinnedFor && !topic) return null
    const { rows } = await queryTurbopuffer(
        request.apiKey,
        TURBOPUFFER_PAGES_INDEX,
        {
            arm: "T1",
            query: "",
            filters: pageFilters({
                pageTypes: [OwidGdocType.FeaturedViz],
                pinnedFor: pinnedFor || undefined,
                topic,
            }),
            limit: 1,
        },
        request.region
    )
    return toPageHits(rows, baseUrl)[0] ?? null
}

/**
 * How the search bar suggests results as the reader types: a text match on
 * titles with the last word as a prefix, without vectors or a rerank, so each
 * keystroke costs a few ~10 ms queries (see baker/turbopuffer/readme.md)
 */
const AUTOCOMPLETE_TUNING = {
    arm: "T1",
    // Synonyms let "co2" find titles that write "CO₂"; scoring them too put
    // "Gross domestic product (GDP)" above "GDP per capita" for "gdp"
    expandSynonyms: true,
    synonymsMatchOnly: true,
    // Saturate(popularity) stays below 1, the score of one prefix match, so
    // the title match decides and popularity orders equal matches
    popularityWeight: 1,
    highlight: { title: "none" },
    highlightPrefix: true,
} as const satisfies Omit<TurbopufferQuery, "query">

/**
 * An index as the suggestions query it: by title only, since a match in a
 * subtitle or a page's body reads as noise next to the typed text, and
 * returning only what a suggestion shows and links to
 */
const autocompleteIndex = (
    index: TurbopufferIndex,
    attributes: string[],
    popularityMidpoint: number
): TurbopufferIndex => ({
    ...index,
    textFields: [["title", 1]],
    attributes,
    popularityMidpoint,
})

// Popularity's 99th percentile as the midpoint, so popularity still separates
// the charts and pages people open most instead of scoring every popular one
// near 1. For charts that's 7-day views (2026-11-30, rows other than FM
// copies); 300 or 3,000 change the suggestions for two to four of the top 40 queries.
const AUTOCOMPLETE_CHARTS_INDEX = autocompleteIndex(
    TURBOPUFFER_CHARTS_INDEX,
    ["chart_key", "type", "slug", "queryParams", "title"],
    1069
)
const AUTOCOMPLETE_PAGES_INDEX = autocompleteIndex(
    TURBOPUFFER_PAGES_INDEX,
    ["path", "type", "slug", "title"],
    1170
)

const AUTOCOMPLETE_CHARTS = 3
const AUTOCOMPLETE_PAGES = 2
// Charts are fetched deeper than shown, since a chart, its explorer view and
// its multi-dim view often share a title, and the suggestions show each title
// once
const AUTOCOMPLETE_CHARTS_FETCHED = 10

// Profiles and featured viz each have their own suggestion
const AUTOCOMPLETE_EXCLUDED_PAGE_TYPES = [
    OwidGdocType.Profile,
    OwidGdocType.FeaturedViz,
]

export interface SearchAutocompleteApiResponse {
    query: string
    /** The best-matching country profile, the reader's own country first */
    profiles: EnrichedSearchPageHit[]
    /** Pages other than profiles and featured viz */
    pages: EnrichedSearchPageHit[]
    /** The featured viz pinned for the query, if any */
    featuredViz: EnrichedSearchPageHit | null
    charts: EnrichedSearchChartHit[]
}

/** The first hit of each title, in order */
function distinctTitles<T extends { title: string }>(hits: T[]): T[] {
    const seen = new Set<string>()
    return hits.filter((hit) => {
        if (seen.has(hit.title)) return false
        seen.add(hit.title)
        return true
    })
}

/** The suggestions that don't depend on the reader */
async function autocompleteSuggestions(
    request: TurbopufferRequest,
    query: string,
    baseUrl: string
): Promise<Omit<SearchAutocompleteApiResponse, "query" | "profiles">> {
    const [charts, pages, featuredViz] = await Promise.all([
        queryTurbopuffer(
            request.apiKey,
            AUTOCOMPLETE_CHARTS_INDEX,
            {
                ...AUTOCOMPLETE_TUNING,
                query,
                filters: chartFilters({ query }),
                limit: AUTOCOMPLETE_CHARTS_FETCHED,
            },
            request.region
        ),
        queryTurbopuffer(
            request.apiKey,
            AUTOCOMPLETE_PAGES_INDEX,
            {
                ...AUTOCOMPLETE_TUNING,
                query,
                filters: [["type", "NotIn", AUTOCOMPLETE_EXCLUDED_PAGE_TYPES]],
                limit: AUTOCOMPLETE_PAGES,
            },
            request.region
        ),
        searchFeaturedVizTurbopuffer(request, query, undefined, baseUrl),
    ])
    return {
        pages: toPageHits(pages.rows, baseUrl),
        featuredViz,
        charts: distinctTitles(toChartHits(charts.rows, baseUrl)).slice(
            0,
            AUTOCOMPLETE_CHARTS
        ),
    }
}

/**
 * Answers a type=autocomplete search: a few hits per kind of suggestion the
 * search bar shows, for a query that may end mid-word. What doesn't depend on
 * the reader is cached by query alone, so readers in every country share it.
 */
export async function autocompleteTurbopuffer(
    request: TurbopufferRequest,
    query: string,
    userCountry: string | undefined,
    baseUrl: string
): Promise<SearchAutocompleteApiResponse> {
    // Matching ignores case and surrounding spaces, so the cache can too
    const normalizedQuery = query.trim().toLowerCase()
    if (!normalizedQuery)
        return { query, profiles: [], pages: [], featuredViz: null, charts: [] }
    const [suggestions, profiles] = await Promise.all([
        cachedJson(
            request.cache.origin,
            JSON.stringify({
                autocomplete: normalizedQuery,
                region: request.region,
                baseUrl,
            }),
            RESPONSE_CACHE_SECONDS,
            () => autocompleteSuggestions(request, normalizedQuery, baseUrl),
            request.cache.waitUntil
        ),
        queryTurbopuffer(
            request.apiKey,
            AUTOCOMPLETE_PAGES_INDEX,
            {
                ...AUTOCOMPLETE_TUNING,
                query: normalizedQuery,
                filters: pageTypeFilters([OwidGdocType.Profile]),
                // The reader's country comes before popularity but after the
                // title match: "energy" suggests the reader's energy profile,
                // "energy france" France's. Both weights stay below 1, the
                // score of one prefix match, and the boost above popularity.
                popularityWeight: 0.5,
                ...(userCountry && {
                    boost: {
                        filter: ["availableEntities", "Contains", userCountry],
                        weight: 0.5,
                    },
                }),
                limit: 1,
            },
            request.region
        ),
    ])
    return {
        query,
        profiles: toPageHits(profiles.rows, baseUrl),
        ...suggestions,
    }
}
