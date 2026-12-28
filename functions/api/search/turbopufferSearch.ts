import {
    FilterType,
    OwidGdocType,
    PublicTagGraphArea,
} from "@ourworldindata/types"
import {
    chartFilters,
    countTurbopuffer,
    getFilterNamesOfType,
    getPrefixedGdocPath,
    pageFilters,
    prefixedIndex,
    queryTurbopuffer,
    rankTopicsOfChartHits,
    TOPIC_PAGE_TYPES,
    TOPIC_VOTING_CHART_HITS,
    TURBOPUFFER_CHARTS_INDEX,
    TURBOPUFFER_PAGES_INDEX,
    type TurbopufferIndex,
    type TurbopufferQuery,
    type TurbopufferRegion,
    type TurbopufferResult,
} from "@ourworldindata/utils"
import type { Filter, Row } from "@turbopuffer/turbopuffer"
import {
    chartHitUrl,
    DATA_CATALOG_ATTRIBUTES,
    EnrichedSearchChartHit,
    EnrichedSearchPageHit,
    PAGE_ATTRIBUTES,
    pageHitUrl,
    SearchApiResponse,
    SearchPagesApiResponse,
    SearchState,
} from "./searchApi.js"
import { cachedJson, ROWS_CACHE_SECONDS } from "./searchCache.js"

/**
 * How a search with a query runs on each index: a text match and a vector
 * search, reranked by zerank-2 (evaluated in baker/turbopuffer/readme.md)
 */
const SEARCH_TUNING = {
    // The rerank scores most candidates of a broad query within 0.00001 of 1
    // ("co2 emissions": 72 of 72), so its order there is noise. Popularity
    // breaks those near-ties: it brings the order close to Algolia's (its
    // first result in the top 3 for 25 of the 40 most frequent searches
    // instead of 17), and from 0.01 up it lifts popular COVID vaccination
    // views into "population". It also outweighs smaller real gaps: for
    // "gni", Gini (1 − score 3e-4) passes the GNI charts (4e-7). At 0.001
    // "gni per capita" and "infant mortality" come right, but the
    // search-demand eval scores it the same (charts served 84%, NDCG@5 0.90
    // against 0.91), so the weight stays.
    charts: {
        rerank: true,
        fuzzy: true,
        // The rerank bills per candidate. Over 139 real searches, a pool of 25
        // costs about half as much as 50 and keeps the first result in 90%
        // of those that find anything (35: 94%, for 29% less); most other
        // changes swap near-ties
        poolSize: 25,
        rerankPopularityWeight: 0.005,
    },
    // Without fuzzy matching: on 1,000-character chunks it costs 150–350 ms
    // and the vector half already finds typos
    pages: { rerank: true, poolSize: 20 },
} as const satisfies Record<string, Partial<TurbopufferQuery>>

/**
 * How many results a search with a query ranks at most; the rerank's pool (a
 * text match and a vector search of `poolSize` each) can make it fewer. The
 * rerank scores a fixed pool whatever the page, so every page is cut from the
 * same ranked rows.
 */
const MAX_RANKED_RESULTS = 100

/** How deep browsing without a query can page */
const MAX_BROWSED_RESULTS = 1000

/**
 * What one turbopuffer query of a request took, for its Server-Timing header
 * and trace: the time the function waited, and turbopuffer's own share of it
 */
export interface TurbopufferTiming {
    namespace: string
    /** The region that answered (see postQuery) */
    region: string
    /** The region asked first, the nearest to the data center */
    firstRegion: string
    /** More than 1 when the first region failed or was slow and another was asked too */
    regionsAsked: number
    ms: number
    serverMs: number
    /** Parts of serverMs: embedding the query, reranking, and the whole query execution */
    embeddingMs?: number
    rerankMs?: number
    executionMs?: number
    /** How many unindexed segments turbopuffer had to scan exhaustively */
    exhaustiveSearchCount?: number
    /** hot, warm or cold: how much of the namespace was in turbopuffer's cache */
    cacheTemperature: string
}

/** Where to query: the key, the namespaces, the request's regions, and the cache */
export interface TurbopufferRequest {
    apiKey: string
    /** Searches each namespace under this prefix (TURBOPUFFER_NAMESPACE_PREFIX) */
    namespacePrefix: string
    /** Nearest first; a query moves on to the next when one fails (see postQuery) */
    regions: readonly TurbopufferRegion[]
    /** Where the rows of reranked searches are cached (see searchCache.ts) */
    cache: {
        origin: string
        waitUntil: (promise: Promise<unknown>) => void
    }
    /** Collects the timing of each query the request sends */
    timings?: TurbopufferTiming[]
}

/** One query of an index's namespace, under the request's prefix and in its regions */
async function queryIndex(
    request: TurbopufferRequest,
    index: TurbopufferIndex,
    params: TurbopufferQuery
): Promise<TurbopufferResult> {
    const prefixed = prefixedIndex(index, request.namespacePrefix)
    const start = Date.now()
    const result = await queryTurbopuffer(
        request.apiKey,
        prefixed,
        params,
        request.regions
    )
    // The rerank's time isn't in the SDK's QueryPerformance type
    const performance = result.performance as typeof result.performance & {
        reranking_ms?: number
    }
    request.timings?.push({
        namespace: prefixed.namespace,
        region: result.region,
        firstRegion: request.regions[0],
        regionsAsked: result.regionsAsked,
        ms: Date.now() - start,
        serverMs: performance?.server_total_ms ?? 0,
        embeddingMs: performance?.embedding_ms,
        rerankMs: performance?.reranking_ms,
        executionMs: performance?.query_execution_ms,
        exhaustiveSearchCount: performance?.exhaustive_search_count,
        cacheTemperature: performance?.cache_temperature ?? "unknown",
    })
    return result
}

/** How many rows of an index's namespace pass the filters (countTurbopuffer) */
const countIndex = (
    request: TurbopufferRequest,
    index: TurbopufferIndex,
    filters: Filter[],
    options: { distinct: boolean }
): Promise<number> =>
    countTurbopuffer(
        request.apiKey,
        prefixedIndex(index, request.namespacePrefix),
        filters,
        request.regions,
        options
    )

/**
 * The row's public attributes. The namespaces store a missing string as "",
 * which is dropped, as Algolia leaves the attribute out; an empty list stays,
 * as Algolia returns it as [] (the spec requires availableEntities and
 * availableTabs).
 */
function pickAttributes(
    row: Row,
    attributes: readonly string[]
): Record<string, unknown> {
    const hit: Record<string, unknown> = {}
    for (const attr of attributes) {
        const value = row[attr]
        if (value !== "" && value !== undefined) hit[attr] = value
    }
    return hit
}

/**
 * When a reranked row counts as a match. The vector half always returns its
 * whole pool, however unrelated, so without a cutoff no search would come
 * back empty. The rerank model scores most rows near 1 (relevant) or near 0,
 * but a query whose words the results can't fully answer scores everything
 * low (an API call with q="gdp france": 0.01–0.03, since charts cover every
 * country; the site sends "gdp" and a France filter instead), so rows
 * are cut relative to the best one, and a search matches nothing only when
 * even its best row scores near zero ("asdfghjk": 0.000).
 */
const MIN_TOP_RERANK_SCORE = 0.01
const MIN_RERANK_SCORE_OF_TOP = 0.1

function relevantRows(rows: Row[]): Row[] {
    // The best score, not the first row's, since a popularity blend re-sorts the rows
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
            namespace: prefixedIndex(index, request.namespacePrefix).namespace,
            // Every region holds the same rows, so a failover's answer is
            // cached under the preferred region like any other
            region: request.regions[0],
            params,
        }),
        ROWS_CACHE_SECONDS,
        () => queryIndex(request, index, params),
        request.cache.waitUntil
    )
    return { ...result, rows: relevantRows(result.rows) }
}

/** The charts index query for a search state, shared by charts and topic recommendations */
function chartsQuery(state: SearchState): TurbopufferQuery {
    const query = state.query.trim() ? state.query : ""
    return {
        ...SEARCH_TUNING.charts,
        query,
        filters: chartFilters({
            query,
            countries: [
                ...getFilterNamesOfType(state.filters, FilterType.COUNTRY),
            ],
            requireAllCountries: state.requireAllCountries,
            topics: [...getFilterNamesOfType(state.filters, FilterType.TOPIC)],
        }),
        limit: MAX_RANKED_RESULTS,
    }
}

/**
 * Whether a reranked search's count is all there is. The rerank merges the
 * text and vector pools, so which one filled up can't be seen; but once more
 * rows pass the cutoff than one pool holds, the pools likely ended the list,
 * not relevance ("population": 49 of 1,000+ text matches; "cement production": 11)
 */
const isRankedCountExhaustive = (
    relevantCount: number,
    params: TurbopufferQuery
): boolean => relevantCount < (params.poolSize ?? MAX_RANKED_RESULTS)

/** One page of results from rows ranked by a query, or browsed without one */
async function searchIndex(
    request: TurbopufferRequest,
    index: TurbopufferIndex,
    params: TurbopufferQuery,
    offset: number,
    length: number,
    /** How to count the results when browsing: which rows, and whether by `distinctBy` */
    count: { filters: Filter[]; distinct: boolean }
): Promise<{ rows: Row[]; nbHits: number; exhaustive: boolean }> {
    if (params.query) {
        const result = await rankedRows(request, index, params)
        return {
            rows: result.rows.slice(offset, offset + length),
            // A search with a query has no total beyond the rows it ranks
            nbHits: result.rows.length,
            exhaustive: isRankedCountExhaustive(result.rows.length, params),
        }
    }
    const limit = Math.min(offset + length, MAX_BROWSED_RESULTS)
    const [result, total] = await Promise.all([
        queryIndex(request, index, { ...params, limit }),
        countIndex(request, index, count.filters, { distinct: count.distinct }),
    ])
    return {
        rows: result.rows.slice(offset, offset + length),
        nbHits: total,
        exhaustive: true,
    }
}

/** Algolia's flag for a count that is only a lower bound, set only then */
const exhaustiveNbHits = (exhaustive: boolean): { exhaustiveNbHits?: false } =>
    exhaustive ? {} : { exhaustiveNbHits: false }

const toChartHits = (rows: Row[], baseUrl: string): EnrichedSearchChartHit[] =>
    rows.map((row): EnrichedSearchChartHit => {
        const hit = pickAttributes(row, DATA_CATALOG_ATTRIBUTES) as Omit<
            EnrichedSearchChartHit,
            "url"
        >
        return {
            ...hit,
            url: chartHitUrl(hit, baseUrl),
        }
    })

/**
 * Answers a type=charts search: reranked with a query, by popularity without
 * one, when featured-metric copies of the topic's charts come first
 */
export async function searchChartsTurbopuffer(
    request: TurbopufferRequest,
    state: SearchState,
    page: number,
    hitsPerPage: number,
    baseUrl: string
): Promise<SearchApiResponse> {
    const params = chartsQuery(state)
    const filters = params.filters ?? []
    const hasTopics =
        getFilterNamesOfType(state.filters, FilterType.TOPIC).size > 0
    const { rows, nbHits, exhaustive } = await searchIndex(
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
            ? { filters, distinct: true }
            : { filters: [...filters, ["isFM", "Eq", false]], distinct: false }
    )
    return {
        query: state.query,
        results: toChartHits(rows, baseUrl),
        nbHits,
        page,
        // Browsing pages no further than the 1000th result
        nbPages: Math.ceil(Math.min(nbHits, MAX_BROWSED_RESULTS) / hitsPerPage),
        hitsPerPage,
        ...exhaustiveNbHits(exhaustive),
    }
}

interface PageSearchParams {
    query: string
    pageTypes: readonly string[]
    topic?: string
}

const toPageHits = (rows: Row[], baseUrl: string): EnrichedSearchPageHit[] =>
    rows.map((row): EnrichedSearchPageHit => {
        const hit = pickAttributes(row, PAGE_ATTRIBUTES) as Omit<
            EnrichedSearchPageHit,
            "url"
        >
        return {
            ...hit,
            url: pageHitUrl(hit, baseUrl),
        }
    })

/** Answers a type=pages search: one hit per page, its best-matching chunk as `content` */
export async function searchPagesTurbopuffer(
    request: TurbopufferRequest,
    search: PageSearchParams,
    offset: number,
    length: number,
    baseUrl: string
): Promise<SearchPagesApiResponse> {
    const query = search.query.trim() ? search.query : ""
    const filters = pageFilters({
        pageTypes: search.pageTypes,
        topic: search.topic,
    })
    const params: TurbopufferQuery = {
        ...SEARCH_TUNING.pages,
        query,
        filters,
        limit: MAX_RANKED_RESULTS,
    }
    const { rows, nbHits, exhaustive } = await searchIndex(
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
        ...exhaustiveNbHits(exhaustive),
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
    loadTagGraph: () => Promise<PublicTagGraphArea[]>,
    offset: number,
    length: number,
    baseUrl: string
): Promise<SearchPagesApiResponse> {
    const [topic] = getFilterNamesOfType(state.filters, FilterType.TOPIC)
    const searchTopicPages = (): Promise<SearchPagesApiResponse> =>
        searchPagesTurbopuffer(
            request,
            { query: state.query, pageTypes: TOPIC_PAGE_TYPES, topic },
            offset,
            length,
            baseUrl
        )
    if (!state.query.trim()) return searchTopicPages()

    const params = chartsQuery(state)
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
    const pages = await queryIndex(request, TURBOPUFFER_PAGES_INDEX, {
        query: "",
        filters: [
            ...pageFilters({ pageTypes: TOPIC_PAGE_TYPES }),
            ["path", "In", paths],
        ],
        limit: rankedTopics.length,
    })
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
    }
}
