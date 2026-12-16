import {
    FilterType,
    OwidGdocType,
    SearchAutocompleteChartHit,
    SearchAutocompletePageHit,
    SearchAutocompleteResponse,
    SearchChartRecordHit,
    SearchMatchRanges,
    SearchSnippet,
    SearchTitleHighlights,
    PublicTagGraphArea,
} from "@ourworldindata/types"
import * as R from "remeda"
import {
    chartFilters,
    countTurbopuffer,
    getFilterNamesOfType,
    getPrefixedGdocPath,
    normalizePinnedSearch,
    pageFilters,
    prefixedIndex,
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
import {
    cachedJson,
    RESPONSE_CACHE_SECONDS,
    ROWS_CACHE_SECONDS,
} from "./searchCache.js"
import { correctTypos } from "./typoCorrection.js"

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
        poolSize: 50,
        rerankPopularityWeight: 0.005,
    },
    // Without fuzzy matching: on 1,000-character chunks it costs 150–350 ms
    // and the vector half already finds typos
    pages: { rerank: true, poolSize: 20 },
    // The search page's data insights, articles and profiles share one
    // rerank (see SHARED_RERANK_PAGE_TYPES), over a pool half again as deep
    // as one type's, since the types now compete for it
    sharedPages: { rerank: true, poolSize: 30 },
} as const satisfies Record<string, Partial<TurbopufferQuery>>

/**
 * Page types whose searches are ranked together. The search page asks for
 * data insights, articles (with about pages) and profiles in three requests
 * with the same query; each used to pay for its own rerank of the same kind
 * of chunks, two thirds of what a search cost. A search for any of these
 * types now ranks all of them in one rerank, cached as one set of rows, and
 * keeps its own types' rows, so the other two requests find it cached.
 * Whether three separate reranks rank each section better is still to be
 * evaluated.
 */
const SHARED_RERANK_PAGE_TYPES: readonly string[] = [
    OwidGdocType.DataInsight,
    OwidGdocType.Article,
    OwidGdocType.AboutPage,
    OwidGdocType.Profile,
]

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
    /** The region tried first; a failover's answer comes from the next */
    region: string
    ms: number
    serverMs: number
    rerankMs?: number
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
        region: request.regions[0] ?? "",
        ms: Date.now() - start,
        serverMs: performance?.server_total_ms ?? 0,
        rerankMs: performance?.reranking_ms,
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
    params: TurbopufferQuery,
    /** The rows to keep, before the relevance cut, so it's relative to their own best */
    keep: (row: Row) => boolean = () => true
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
        request.cache.waitUntil,
        // The search page asks for what these rows answer next (topic pages
        // after charts, more page types after the first), so they're cached
        // before the answer goes out
        { awaitPut: true }
    )
    return { ...result, rows: relevantRows(result.rows.filter(keep)) }
}

/**
 * The charts index query for a search state, shared by charts, topic
 * recommendations and the suggestions' fallback for a typo
 */
function chartsQuery(
    state: Pick<SearchState, "query" | "filters" | "requireAllCountries">
): TurbopufferQuery {
    const query = state.query.trim() ? state.query : ""
    const names = (type: FilterType): string[] => [
        ...getFilterNamesOfType(state.filters, type),
    ]
    return {
        ...SEARCH_TUNING.charts,
        query,
        filters: chartFilters({
            query,
            countries: names(FilterType.COUNTRY),
            requireAllCountries: state.requireAllCountries,
            topics: names(FilterType.TOPIC),
            datasets: {
                datasetProducts: names(FilterType.DATASET_PRODUCT),
                datasetNamespaces: names(FilterType.DATASET_NAMESPACE),
                datasetVersions: names(FilterType.DATASET_VERSION),
                datasetProducers: names(FilterType.DATASET_PRODUCER),
            },
        }),
        limit: MAX_RANKED_RESULTS,
        // The search page highlights the query's words in a chart's subtitle
        highlight: { subtitle: "none" },
    }
}

/** One page of results from rows ranked by a query, or browsed without one */
async function searchIndex(
    request: TurbopufferRequest,
    index: TurbopufferIndex,
    params: TurbopufferQuery,
    offset: number,
    length: number,
    /** How to count the results when browsing: which rows, and whether by `distinctBy` */
    count: { filters: Filter[]; distinct: boolean },
    /** The ranked rows to keep (see `rankedRows`) */
    keep?: (row: Row) => boolean
): Promise<{ rows: Row[]; nbHits: number }> {
    if (params.query) {
        const result = await rankedRows(request, index, params, keep)
        return {
            rows: result.rows.slice(offset, offset + length),
            // A search with a query has no total beyond the rows it ranks
            nbHits: result.rows.length,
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
    }
}

/**
 * The fragment of an attribute the query asked to highlight (see
 * `TurbopufferQuery.highlight`), with the query's words in it relative to the
 * fragment, when any matched
 */
function highlightedFragment(
    row: Row,
    attribute: string
): SearchSnippet | undefined {
    const [highlight] =
        (row[`${attribute}_highlight`] as TurbopufferHighlight[] | undefined) ??
        []
    if (!highlight || highlight.match_ranges.length === 0) return undefined
    const [start] = highlight.fragment_range
    return {
        text: highlight.text,
        highlights: highlight.match_ranges.map(
            ([from, to]): [number, number] => [from - start, to - start]
        ),
    }
}

/** The words in a page's snippet, as Algolia's `attributesToSnippet: ["content:20"]` */
const SNIPPET_WORDS = 20
const SNIPPET_ELLIPSIS = "…"

/**
 * A page chunk's snippet as Algolia cut it: SNIPPET_WORDS words around the
 * first word the query matched, with the query's words in it and "…" where
 * it cuts the text, or the chunk's first words when no word matched (a row
 * the vector search found). Needs the content highlighted whole (`none`), so
 * every match in the window comes back.
 */
function contentSnippet(row: Row): SearchSnippet | undefined {
    // Only a search with a query asks for the highlight; without one, the
    // page shows its excerpt, as Algolia's did
    const [highlight] =
        (row.content_highlight as TurbopufferHighlight[] | undefined) ?? []
    if (!highlight) return undefined
    const text = String(row.content ?? "")
    const words = Array.from(text.matchAll(/\S+/g), (match) => ({
        start: match.index,
        end: match.index + match[0].length,
    }))
    if (words.length === 0) return undefined
    const matches = highlight.match_ranges
    const firstMatch = Math.min(...matches.map(([from]) => from))
    const firstMatchedWord =
        matches.length > 0
            ? Math.max(
                  0,
                  words.findIndex((word) => word.end > firstMatch)
              )
            : 0
    const first =
        matches.length > 0
            ? Math.max(
                  0,
                  Math.min(
                      firstMatchedWord - Math.floor(SNIPPET_WORDS / 2),
                      words.length - SNIPPET_WORDS
                  )
              )
            : 0
    const last = Math.min(words.length, first + SNIPPET_WORDS) - 1
    const { start } = words[first]
    const { end } = words[last]
    const prefix = first > 0 ? `${SNIPPET_ELLIPSIS} ` : ""
    const suffix = last < words.length - 1 ? ` ${SNIPPET_ELLIPSIS}` : ""
    const shift = prefix.length - start
    return {
        text: prefix + text.slice(start, end) + suffix,
        highlights: matches
            .filter(([from, to]) => from >= start && to <= end)
            .map(([from, to]): [number, number] => [from + shift, to + shift]),
    }
}

/** A chart row as the API returns it, without highlights */
function toChartHit(
    row: Row,
    baseUrl: string
): SearchChartRecordHit & { url: string } {
    const hit = pickAttributes(
        row,
        DATA_CATALOG_ATTRIBUTES
    ) as unknown as SearchChartRecordHit
    return { ...hit, url: chartHitUrl(hit, baseUrl) }
}

/** Chart rows as the API returns them, with the query's words in their subtitles */
const toChartHits = (rows: Row[], baseUrl: string): EnrichedSearchChartHit[] =>
    rows.map((row): EnrichedSearchChartHit => {
        const subtitle: SearchMatchRanges | undefined = highlightedFragment(
            row,
            "subtitle"
        )?.highlights
        return {
            ...toChartHit(row, baseUrl),
            ...(subtitle && { highlights: { subtitle } }),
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
    const { rows, nbHits } = await searchIndex(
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
    }
}

export interface PageSearchParams {
    query: string
    pageTypes: readonly string[]
    countries?: string[]
    requireAllCountries?: boolean
    topic?: string
}

const toPageHits = (rows: Row[], baseUrl: string): EnrichedSearchPageHit[] =>
    rows.map((row): EnrichedSearchPageHit => {
        const hit = pickAttributes(row, PAGE_ATTRIBUTES) as Omit<
            EnrichedSearchPageHit,
            "url"
        >
        const snippet = contentSnippet(row)
        return {
            ...hit,
            url: pageHitUrl(hit, baseUrl),
            ...(snippet && { snippet }),
        }
    })

/**
 * Answers a type=pages search: one hit per page, its best-matching chunk as
 * `content`, and that chunk's snippet as Algolia cut it as `snippet`
 */
export async function searchPagesTurbopuffer(
    request: TurbopufferRequest,
    search: PageSearchParams,
    offset: number,
    length: number,
    baseUrl: string
): Promise<SearchPagesApiResponse> {
    const query = search.query.trim() ? search.query : ""
    const pageFiltersFor = (pageTypes: readonly string[]): Filter[] =>
        pageFilters({
            pageTypes,
            countries: search.countries,
            requireAllCountries: search.requireAllCountries,
            topic: search.topic,
        })
    const filters = pageFiltersFor(search.pageTypes)
    const sharesRerank =
        query !== "" &&
        search.pageTypes.length > 0 &&
        search.pageTypes.every((type) =>
            SHARED_RERANK_PAGE_TYPES.includes(type)
        )
    const params: TurbopufferQuery = sharesRerank
        ? {
              ...SEARCH_TUNING.sharedPages,
              query,
              filters: pageFiltersFor(SHARED_RERANK_PAGE_TYPES),
              limit: MAX_RANKED_RESULTS,
              highlight: { content: "none" },
          }
        : {
              ...SEARCH_TUNING.pages,
              query,
              filters,
              limit: MAX_RANKED_RESULTS,
              highlight: { content: "none" },
          }
    const { rows, nbHits } = await searchIndex(
        request,
        TURBOPUFFER_PAGES_INDEX,
        params,
        offset,
        length,
        // A page is one result however many chunks it has
        { filters, distinct: true },
        sharesRerank
            ? (row) => search.pageTypes.includes(String(row.type))
            : undefined
    )
    return {
        query: search.query,
        results: toPageHits(rows, baseUrl),
        nbHits,
        offset,
        length,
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

/**
 * How the search bar suggests results as the reader types: a text match on
 * titles with the last word as a prefix, without vectors or a rerank, so each
 * keystroke costs a few ~10 ms queries (see baker/turbopuffer/readme.md)
 */
const AUTOCOMPLETE_TUNING = {
    // Synonyms let "co2" find titles that write "CO₂" but add nothing to the
    // all-but-one fallback's BM25, which would otherwise favour titles
    // matching several synonyms
    synonymsMatchOnly: true,
    // A title with only some typed words reads as noise: "tobacco use"
    // suggested "Tobacco production", "gdp per capita" Peru's profile
    requireWords: "all",
    // Every such title scores alike, so "co2" finds the "CO₂ ..." topic page
    // rather than less popular articles that write "CO2" (BM25 scored only
    // the typed spelling)
    textScore: "allWords",
    // Then, as in Algolia, titles with the words or one-word synonyms rank
    // above longer synonyms: "solar energy" finds "solar energy" charts
    // before "concentrating solar power"
    exactWordsWeight: 1,
    // Popularity is at most 1, so it orders equal matches
    popularityWeight: 1,
    // A whole word beats a prefix, as in Algolia: "usa" finds "United
    // States" before "usage"
    wholeLastWordWeight: 1,
    highlight: { title: "none" },
} as const satisfies Omit<TurbopufferQuery, "query">

/**
 * An index as the suggestions query it: by title only, since a match in a
 * subtitle or a page's body reads as noise next to the typed text, and
 * returning only what a suggestion shows and links to
 */
const autocompleteIndex = (
    index: TurbopufferIndex,
    attributes: string[]
): TurbopufferIndex => ({
    ...index,
    textFields: [["title", 1]],
    attributes,
})

const AUTOCOMPLETE_CHARTS_INDEX = autocompleteIndex(TURBOPUFFER_CHARTS_INDEX, [
    "chart_key",
    "type",
    "slug",
    "queryParams",
    "title",
])
const AUTOCOMPLETE_PAGES_INDEX = autocompleteIndex(TURBOPUFFER_PAGES_INDEX, [
    "path",
    "type",
    "slug",
    "title",
])

const AUTOCOMPLETE_CHARTS = 3
const AUTOCOMPLETE_PAGES = 2
// Charts are fetched deeper than shown, since a chart, its explorer view and
// its multi-dim view often share a title, and the suggestions show each title
// once: the 10 most popular "life expectancy" matches hold only 2 titles
const AUTOCOMPLETE_CHARTS_FETCHED = 20

// Profiles and featured viz each have their own suggestion
const AUTOCOMPLETE_EXCLUDED_PAGE_TYPES = [
    OwidGdocType.Profile,
    OwidGdocType.FeaturedViz,
]

/** The query's words in the row's title, relative to the title */
function titleHighlights(row: Row): SearchTitleHighlights {
    const title = highlightedFragment(row, "title")?.highlights
    return title ? { highlights: { title } } : {}
}

const toAutocompleteChartHits = (
    rows: Row[],
    baseUrl: string
): SearchAutocompleteChartHit[] =>
    rows.map((row) => ({
        ...toChartHit(row, baseUrl),
        ...titleHighlights(row),
    }))

const toAutocompletePageHits = (
    rows: Row[],
    baseUrl: string
): SearchAutocompletePageHit[] =>
    toPageHits(rows, baseUrl).map((hit, i) => ({
        ...hit,
        // The pages index holds gdocs only
        type: hit.type as OwidGdocType,
        ...titleHighlights(rows[i]),
    }))

/**
 * The featured viz pinned for a search, within a topic when one is given, or
 * without a search, the topic's; the most popular one when several are
 */
async function featuredVizRows(
    request: TurbopufferRequest,
    index: TurbopufferIndex,
    query: string,
    topic?: string
): Promise<Row[]> {
    const pinnedFor = normalizePinnedSearch(query)
    if (!pinnedFor && !topic) return []
    const { rows } = await queryIndex(request, index, {
        query: "",
        filters: pageFilters({
            pageTypes: [OwidGdocType.FeaturedViz],
            pinnedFor: pinnedFor || undefined,
            topic,
        }),
        limit: 1,
    })
    return rows
}

/** What type=featured-viz answers: the featured viz the search page shows above the charts */
export interface SearchFeaturedVizApiResponse {
    query: string
    featuredViz: EnrichedSearchPageHit | null
}

/** Answers a type=featured-viz search (see featuredVizRows) */
export async function searchFeaturedVizTurbopuffer(
    request: TurbopufferRequest,
    query: string,
    topic: string | undefined,
    baseUrl: string
): Promise<SearchFeaturedVizApiResponse> {
    const rows = await featuredVizRows(
        request,
        TURBOPUFFER_PAGES_INDEX,
        query,
        topic
    )
    return { query, featuredViz: toPageHits(rows, baseUrl)[0] ?? null }
}

type TitleMatches = {
    charts: Row[]
    pages: Row[]
    featuredViz: Row[]
    /** No title has every typed word: the matches have all but one */
    partial: boolean
}

/**
 * The title matches that don't depend on the reader; with `allButOne`
 * false, only titles with every typed word
 */
async function titleMatches(
    request: TurbopufferRequest,
    query: string,
    { allButOne = true }: { allButOne?: boolean } = {}
): Promise<TitleMatches> {
    // Titles with every typed word, else with all but one: no title has
    // every word of "population japan" or "literacy rate" (the topic page is
    // "Literacy")
    const titlesWithWords = async (
        index: TurbopufferIndex,
        params: Omit<TurbopufferQuery, "query">
    ): Promise<TurbopufferResult & { partial?: boolean }> => {
        const all = await queryIndex(request, index, {
            ...AUTOCOMPLETE_TUNING,
            ...params,
            query,
        })
        return all.rows.length > 0 || !allButOne || !query.includes(" ")
            ? all
            : {
                  partial: true,
                  ...(await queryIndex(request, index, {
                      ...AUTOCOMPLETE_TUNING,
                      ...params,
                      query,
                      requireWords: "allButOne",
                      // BM25 puts the rarer word's matches first: "Literacy"
                      // for "literacy rate"
                      textScore: "bm25",
                  })),
              }
    }
    const [charts, pages, featuredViz] = await Promise.all([
        titlesWithWords(AUTOCOMPLETE_CHARTS_INDEX, {
            filters: chartFilters({ query }),
            limit: AUTOCOMPLETE_CHARTS_FETCHED,
        }),
        titlesWithWords(AUTOCOMPLETE_PAGES_INDEX, {
            filters: [["type", "NotIn", AUTOCOMPLETE_EXCLUDED_PAGE_TYPES]],
            limit: AUTOCOMPLETE_PAGES,
        }),
        featuredVizRows(request, AUTOCOMPLETE_PAGES_INDEX, query),
    ])
    return {
        charts: charts.rows,
        pages: pages.rows,
        featuredViz,
        partial:
            !featuredViz.length &&
            [charts, pages].every(
                ({ rows, partial }) => partial || rows.length === 0
            ),
    }
}

/** Whether a profile's title matches, whatever the reader's country */
const matchesProfileTitle = async (
    request: TurbopufferRequest,
    query: string
): Promise<boolean> => {
    const { rows } = await queryIndex(request, AUTOCOMPLETE_PAGES_INDEX, {
        ...AUTOCOMPLETE_TUNING,
        query,
        filters: pageFilters({ pageTypes: [OwidGdocType.Profile] }),
        limit: 1,
    })
    return rows.length > 0
}

/** Whether a word, as a prefix, starts a word of any chart or page title */
async function startsTitleWord(
    request: TurbopufferRequest,
    word: string
): Promise<boolean> {
    const results = await Promise.all([
        queryIndex(request, AUTOCOMPLETE_CHARTS_INDEX, {
            ...AUTOCOMPLETE_TUNING,
            query: word,
            limit: 1,
        }),
        queryIndex(request, AUTOCOMPLETE_PAGES_INDEX, {
            ...AUTOCOMPLETE_TUNING,
            query: word,
            filters: [["type", "NotIn", AUTOCOMPLETE_EXCLUDED_PAGE_TYPES]],
            limit: 1,
        }),
    ])
    return results.some(({ rows }) => rows.length > 0)
}

const hasTitleMatch = (found: TitleMatches): boolean =>
    [found.charts, found.pages, found.featuredViz].some(
        (rows) => rows.length > 0
    )

/**
 * The query with its last word cut by 1 to 4 letters (to no fewer than 4)
 * that matches the most titles. Titles are stored stemmed, so a word typed
 * past its stem starts none: "populat" misses "population" (stored "popul"),
 * as do "electrici", "vaccinat" and "mortalit". The most matches, since a
 * cut can end on a rarer word: "popula" finds only "popular". Among ties
 * the shortest cut, as a shorter prefix starts more unrelated words
 * ("mort" for "mortgage").
 */
async function matchShorterLastWord(
    request: TurbopufferRequest,
    query: string,
    { maxCut = 4, ...options }: { allButOne?: boolean; maxCut?: number } = {}
): Promise<{ query: string; found: TitleMatches } | undefined> {
    const words = query.split(/\s+/)
    const last = words.pop() ?? ""
    const queries = R.range(1, maxCut + 1)
        .filter((cut) => last.length - cut >= 4)
        .map((cut) => [...words, last.slice(0, -cut)].join(" "))
    const matches = await Promise.all(
        queries.map((shorter) => titleMatches(request, shorter, options))
    )
    const count = (found: TitleMatches): number =>
        found.charts.length + found.pages.length + found.featuredViz.length
    const best = R.firstBy(R.range(0, queries.length), [
        (i) => count(matches[i]),
        "desc",
    ])
    return best === undefined || count(matches[best]) === 0
        ? undefined
        : { query: queries[best], found: matches[best] }
}

type AutocompleteSuggestions = Omit<
    SearchAutocompleteResponse,
    "query" | "profiles"
> & {
    /** The query with its typos corrected, when it had any */
    correctedQuery?: string
}

/**
 * The suggestions that don't depend on the reader. When no title matches at
 * all, or only with all but one typed word, a shorter last word is tried
 * first (`matchShorterLastWord`). A typo
 * ("popultion") starts no title word either, so then the chart search,
 * whose fuzzy match and vector half find what was meant, corrects the typed
 * words from its top titles ("population"), and the titles are matched again
 * with the corrected query. Where no word is close enough to correct, its
 * results are the chart suggestions; its relevance cut keeps a query that
 * means nothing ("asdfghjk") without suggestions. A query that matches a
 * page's title but no chart's (an article's) skips it, so its keystrokes don't
 * each pay for a rerank, and so does one that matches only a profile's title
 * (a country name, "peru", which the correction would turn into "per").
 */
async function autocompleteSuggestions(
    request: TurbopufferRequest,
    query: string,
    baseUrl: string
): Promise<AutocompleteSuggestions> {
    let found = await titleMatches(request, query)
    let correctedQuery: string | undefined
    const unmatched =
        !hasTitleMatch(found) && !(await matchesProfileTitle(request, query))
    // Titles with all but one word ("Child Labor" for "child mortalit")
    // give way to a shorter last word that every word matches, unless the
    // last word starts a title word as typed: "gdp india" mustn't become
    // "gdp indi" ("individuals")
    const lastWord = query.split(/\s+/).at(-1) ?? ""
    const shorter = unmatched
        ? await matchShorterLastWord(request, query)
        : found.partial && lastWord.length > 4
          ? await Promise.all([
                matchShorterLastWord(request, query, { allButOne: false }),
                startsTitleWord(request, lastWord),
            ]).then(([cut, startsWord]) => (startsWord ? undefined : cut))
          : // A page alone can match the typed prefix: "popula" finds only
            // "most popular work", while "popul" finds the population
            // charts. Cutting one or two letters keeps "malthus" from
            // becoming "malt".
            found.charts.length === 0 &&
              found.pages.length > 0 &&
              lastWord.length > 4
            ? await matchShorterLastWord(request, query, {
                  allButOne: false,
                  maxCut: 2,
              }).then((cut) => (cut?.found.charts.length ? cut : undefined))
            : undefined
    if (shorter) {
        found = shorter.found
        correctedQuery = shorter.query
    } else if (unmatched) {
        const searched = await rankedRows(
            request,
            TURBOPUFFER_CHARTS_INDEX,
            chartsQuery({ query, filters: [], requireAllCountries: false })
        )
        correctedQuery = correctTypos(
            query,
            searched.rows
                .slice(0, AUTOCOMPLETE_CHARTS)
                .map((row) => String(row.title))
        )
        if (correctedQuery) found = await titleMatches(request, correctedQuery)
        if (found.charts.length === 0)
            found.charts = searched.rows.map(
                // Only what a suggestion shows, as from the title match
                (row) =>
                    pickAttributes(
                        row,
                        AUTOCOMPLETE_CHARTS_INDEX.attributes
                    ) as Row
            )
    }
    return {
        pages: toAutocompletePageHits(found.pages, baseUrl),
        featuredViz:
            toAutocompletePageHits(found.featuredViz, baseUrl)[0] ?? null,
        // The first hit of each title
        charts: R.uniqueBy(
            toAutocompleteChartHits(found.charts, baseUrl),
            (hit) => hit.title
        ).slice(0, AUTOCOMPLETE_CHARTS),
        correctedQuery,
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
): Promise<SearchAutocompleteResponse> {
    // Matching ignores case and surrounding spaces, so the cache can too
    const normalizedQuery = query.trim().toLowerCase()
    // A query without a letter or digit ("%", "!!!") matches no title word
    if (!/[\p{L}\p{N}]/u.test(normalizedQuery))
        return { query, profiles: [], pages: [], featuredViz: null, charts: [] }
    const profile = (profileQuery: string): Promise<TurbopufferResult> =>
        queryIndex(request, AUTOCOMPLETE_PAGES_INDEX, {
            ...AUTOCOMPLETE_TUNING,
            query: profileQuery,
            filters: pageFilters({ pageTypes: [OwidGdocType.Profile] }),
            // Profile titles are all alike ("Energy in <country>"), so a
            // title with every typed word (or a synonym of it) scores 1
            // and the reader's country decides among the rest: "energy"
            // suggests the reader's energy profile,
            // "energy fr" France's and "energy uk" the United Kingdom's
            // or Ukraine's, whichever is the reader's or more popular.
            // Both weights stay below 1, and the boost above popularity.
            exactWordsWeight: 0,
            wholeLastWordWeight: 0,
            popularityWeight: 0.5,
            ...(userCountry && {
                boost: {
                    filter: ["availableEntities", "Contains", userCountry],
                    weight: 0.5,
                },
            }),
            limit: 1,
        })
    const [{ correctedQuery, ...suggestions }, profiles] = await Promise.all([
        cachedJson(
            request.cache.origin,
            JSON.stringify({
                autocomplete: normalizedQuery,
                region: request.regions[0],
                baseUrl,
            }),
            RESPONSE_CACHE_SECONDS,
            () => autocompleteSuggestions(request, normalizedQuery, baseUrl),
            request.cache.waitUntil
        ),
        profile(normalizedQuery),
    ])
    // A typo matched no profile; the corrected query may
    const profileRows = correctedQuery
        ? (await profile(correctedQuery)).rows
        : profiles.rows
    return {
        query,
        profiles: toAutocompletePageHits(profileRows, baseUrl),
        ...suggestions,
    }
}
