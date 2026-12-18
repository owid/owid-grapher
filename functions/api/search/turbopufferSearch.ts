import {
    FilterType,
    OwidGdocType,
    SearchAutocompleteChartHit,
    SearchAutocompletePageHit,
    SearchAutocompleteResponse,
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

/**
 * The charts index query for a search state, shared by charts, topic
 * recommendations and the suggestions' fallback for a typo
 */
function chartsQuery(
    state: Pick<SearchState, "query" | "filters" | "requireAllCountries">
): TurbopufferQuery {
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

/** One page of results from rows ranked by a query, or browsed without one */
async function searchIndex(
    request: TurbopufferRequest,
    index: TurbopufferIndex,
    params: TurbopufferQuery,
    offset: number,
    length: number,
    /** How to count the results when browsing: which rows, and whether by `distinctBy` */
    count: { filters: Filter[]; distinct: boolean }
): Promise<{ rows: Row[]; nbHits: number }> {
    if (params.query) {
        const result = await rankedRows(request, index, params)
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
    const { rows, nbHits } = await searchIndex(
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
    // the typed spelling). A longer synonym counts as much as the typed
    // words, as in Algolia's "exact" criterion: "ai" finds the "Artificial
    // Intelligence" topic page, "climate change" the "Global warming" chart
    textScore: "allWords",
    // Popularity is at most 1, so it orders equal matches
    popularityWeight: 1,
    // A whole word beats a prefix, as in Algolia: "usa" finds "United
    // States" before "usage"
    wholeLastWordWeight: 1,
    // The unstemmed copy finds a last word typed past its stem ("populat")
    highlight: ["title", "title_raw"],
} as const satisfies Omit<TurbopufferQuery, "query">

/**
 * An index as the suggestions query it: by title only, since a match in a
 * subtitle or a page's body reads as noise next to the typed text, the last
 * word also as a prefix of the unstemmed title, and returning only what a
 * suggestion shows and links to
 */
const autocompleteIndex = (
    index: TurbopufferIndex,
    attributes: string[]
): TurbopufferIndex => ({
    ...index,
    textFields: [["title", 1]],
    unstemmedFields: { title: "title_raw" },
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
// The most popular chart titles a typo is corrected against
const AUTOCOMPLETE_TYPO_CANDIDATES = 200

// Profiles and featured viz each have their own suggestion
const AUTOCOMPLETE_EXCLUDED_PAGE_TYPES = [
    OwidGdocType.Profile,
    OwidGdocType.FeaturedViz,
]

/**
 * The query's words in the row's title, relative to the title: those the
 * stemmed title matches ("births" for "birth") and those the unstemmed copy
 * does ("population" for "populat")
 */
function titleHighlights(row: Row): SearchTitleHighlights {
    const ranges = [row.title_highlight, row.title_raw_highlight].flatMap(
        (value) => {
            const [highlight] = (value as TurbopufferHighlight[]) ?? []
            if (!highlight) return []
            const [start] = highlight.fragment_range
            return highlight.match_ranges.map(
                ([from, to]): [number, number] => [from - start, to - start]
            )
        }
    )
    if (ranges.length === 0) return {}
    // Both copies usually highlight the same words: merge overlapping ranges
    const merged: [number, number][] = []
    for (const [from, to] of R.sortBy(ranges, ([from]) => from)) {
        const last = merged.at(-1)
        if (last && from <= last[1]) last[1] = Math.max(last[1], to)
        else merged.push([from, to])
    }
    return { highlights: { title: merged } }
}

const toAutocompleteChartHits = (
    rows: Row[],
    baseUrl: string
): SearchAutocompleteChartHit[] =>
    toChartHits(rows, baseUrl).map((hit, i) => ({
        ...hit,
        ...titleHighlights(rows[i]),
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

type TitleMatches = {
    charts: Row[]
    pages: Row[]
    featuredViz: Row[]
    /** No chart title had every typed word, so the charts have all but one */
    chartsMissWord: boolean
}

/** The title matches that don't depend on the reader */
async function titleMatches(
    request: TurbopufferRequest,
    query: string
): Promise<TitleMatches> {
    const pinnedFor = normalizePinnedSearch(query)
    // Titles with every typed word, else with all but one: no title has
    // every word of "population japan" or "literacy rate" (the topic page is
    // "Literacy")
    const titlesWithWords = async (
        index: TurbopufferIndex,
        params: Omit<TurbopufferQuery, "query">
    ): Promise<TurbopufferResult & { missWord: boolean }> => {
        const all = await queryIndex(request, index, {
            ...AUTOCOMPLETE_TUNING,
            ...params,
            query,
        })
        if (all.rows.length > 0 || !query.includes(" "))
            return { ...all, missWord: false }
        const allButOne = await queryIndex(request, index, {
            ...AUTOCOMPLETE_TUNING,
            ...params,
            query,
            requireWords: "allButOne",
            // BM25 puts the rarer word's matches first: "Literacy"
            // for "literacy rate"
            textScore: "bm25",
        })
        return { ...allButOne, missWord: true }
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
        // The featured viz pinned for this search; the most popular one when
        // several are
        pinnedFor
            ? queryIndex(request, AUTOCOMPLETE_PAGES_INDEX, {
                  query: "",
                  filters: pageFilters({
                      pageTypes: [OwidGdocType.FeaturedViz],
                      pinnedFor,
                  }),
                  limit: 1,
              })
            : undefined,
    ])
    return {
        charts: charts.rows,
        pages: pages.rows,
        featuredViz: featuredViz?.rows ?? [],
        chartsMissWord: charts.missWord,
    }
}

/** A title's words, lowercased */
const titleWords = (rows: Row[]): string[] =>
    rows.flatMap((row) =>
        String(row.title)
            .toLowerCase()
            .split(/[^\p{L}\p{N}]+/u)
            .filter(Boolean)
    )

/**
 * The query with a typo in a word no title has corrected ("enrgy
 * consumption" → "energy consumption"), or undefined. The other words found
 * the all-but-one matches, so a word none of their titles has is the likely
 * typo; it's corrected against the titles with a word starting with its
 * first two letters, a text query as cheap as a suggestion's, so a typo in
 * those two letters stays uncorrected.
 */
async function correctMissingWord(
    request: TurbopufferRequest,
    query: string,
    found: TitleMatches
): Promise<string | undefined> {
    const foundWords = titleWords([...found.charts, ...found.pages])
    const missing = query
        .split(/\s+/)
        .filter(
            (word) =>
                word.length >= 4 &&
                !foundWords.some((titleWord) => titleWord.startsWith(word))
        )
    if (missing.length === 0) return undefined
    const candidates = await Promise.all(
        R.unique(missing.map((word) => word.slice(0, 2))).map((start) =>
            queryIndex(request, AUTOCOMPLETE_CHARTS_INDEX, {
                ...AUTOCOMPLETE_TUNING,
                query: start,
                filters: chartFilters({ query: start }),
                limit: AUTOCOMPLETE_TYPO_CANDIDATES,
            })
        )
    )
    return correctTypos(query, [
        ...[...found.charts, ...found.pages].map((row) => String(row.title)),
        ...candidates.flatMap((result) =>
            result.rows.map((row) => String(row.title))
        ),
    ])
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

const hasTitleMatch = (found: TitleMatches): boolean =>
    [found.charts, found.pages, found.featuredViz].some(
        (rows) => rows.length > 0
    )

type AutocompleteSuggestions = Omit<
    SearchAutocompleteResponse,
    "query" | "profiles"
> & {
    /** The query with its typos corrected, when it had any */
    correctedQuery?: string
}

/**
 * The suggestions that don't depend on the reader. When no title matches at
 * all, as for a typo ("popultion") that starts no title word, the chart
 * search, whose fuzzy match and vector half find what was meant, corrects
 * the typed words from its top titles ("population"), and the titles are
 * matched again with the corrected query. Where no word is close enough to
 * correct, its results are the chart suggestions; its relevance cut keeps a
 * query that means nothing ("asdfghjk") without suggestions. A query that
 * matches a page's title but no chart's (an article's) skips it, so its
 * keystrokes don't each pay for a rerank, and so does one that matches only
 * a profile's title (a country name, "peru", which the correction would turn
 * into "per"). A profile's title also stops the correction of one word of a
 * longer query ("energy peru").
 */
async function autocompleteSuggestions(
    request: TurbopufferRequest,
    query: string,
    baseUrl: string
): Promise<AutocompleteSuggestions> {
    let found = await titleMatches(request, query)
    let correctedQuery: string | undefined
    let profileMatch: Promise<boolean> | undefined
    const matchesProfile = (): Promise<boolean> =>
        (profileMatch ??= matchesProfileTitle(request, query))
    if (found.chartsMissWord) {
        const [corrected, profile] = await Promise.all([
            correctMissingWord(request, query, found),
            matchesProfile(),
        ])
        // A profile's title explains the missing word ("energy peru")
        if (corrected && !profile) {
            const refound = await titleMatches(request, corrected)
            if (!refound.chartsMissWord && refound.charts.length > 0) {
                found = refound
                correctedQuery = corrected
            }
        }
    }
    if (!hasTitleMatch(found) && !(await matchesProfile())) {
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
 * Topics that country profiles cover under a broader title word: "solar"
 * finds "Energy in <country>" through "energy". Each key is a word of the
 * profiles' titles, each value the phrases that stand for it.
 */
const PROFILE_TOPIC_KEYWORDS: Record<string, string[]> = {
    energy: [
        "electricity",
        "solar",
        "wind",
        "nuclear",
        "renewable",
        "renewables",
        "fossil fuel",
        "fossil fuels",
        "coal",
        "oil",
        "natural gas",
        "hydropower",
    ],
    co2: [
        "climate",
        "climate change",
        "global warming",
        "carbon",
        "methane",
        "ghg",
    ],
    health: [
        "life expectancy",
        "mortality",
        "child mortality",
        "infant mortality",
        "maternal mortality",
        "death",
        "deaths",
        "causes of death",
        "death rate",
        "disease",
        "diseases",
        "cancer",
        "malaria",
        "hiv",
        "tuberculosis",
        "vaccination",
        "vaccinations",
        "vaccine",
        "vaccines",
        "obesity",
        "smoking",
        "healthcare",
        "suicide",
    ],
    population: [
        "fertility",
        "fertility rate",
        "birth rate",
        "births",
        "migration",
        "immigration",
        "emigration",
        "demographics",
        "age structure",
        "median age",
        "ageing",
        "aging",
    ],
}

/**
 * Words that narrow a topic down to a measure of it ("co2 emissions per
 * capita", "oil consumption", "electricity mix"). A profile covers these, so
 * they don't stop a query from finding one.
 */
const PROFILE_MEASURE_WORDS = new Set([
    "per",
    "capita",
    "share",
    "consumption",
    "production",
    "generation",
    "mix",
    "by",
    "fuel",
    "source",
    "sector",
    "rate",
    "rates",
    "total",
    "annual",
    // Filler that other profiles' titles have ("Isle of Man", "Micronesia
    // (country)"), which would otherwise pick their profile
    "of",
    "the",
    "country",
    "countries",
])

/** Words of the profiles' titles that a query can name a topic with */
const PROFILE_TITLE_WORDS = new Set([
    ...Object.keys(PROFILE_TOPIC_KEYWORDS),
    "co₂",
    "emissions",
    "greenhouse",
    "demography",
])

/**
 * The query to find a profile with when the typed words aren't all in a
 * profile's title, or undefined when there is none. Its longest topic phrase
 * becomes the profiles' title word ("solar uk" → "energy uk"), and measure
 * words go ("co2 emissions per capita" → "co2 emissions") as long as a title
 * word is left. A phrase word also matches its plural ("birth rates"), and
 * the last word the start of a phrase's last word, from 4 letters ("sola"
 * finds "solar", "dea" nothing). The profile query still needs every other
 * word in the title, so a phrase within a longer query ("palm oil") finds no
 * profile.
 */
export function profileTopicQuery(query: string): string | undefined {
    const words = query.split(/\s+/).filter(Boolean)
    let best: { start: number; length: number; titleWord: string } | undefined
    for (const [titleWord, phrases] of Object.entries(PROFILE_TOPIC_KEYWORDS))
        for (const phrase of phrases) {
            const phraseWords = phrase.split(" ")
            for (
                let start = 0;
                start + phraseWords.length <= words.length;
                start++
            ) {
                const matches = phraseWords.every((word, i) => {
                    const typed = words[start + i]
                    const isLastTyped = start + i === words.length - 1
                    if (typed === word || typed === `${word}s`) return true
                    return isLastTyped && typed.length >= 4
                        ? word.startsWith(typed)
                        : false
                })
                if (matches && phraseWords.length > (best?.length ?? 0))
                    best = { start, length: phraseWords.length, titleWord }
            }
        }
    const topicWords = best
        ? [
              ...words.slice(0, best.start),
              best.titleWord,
              ...words.slice(best.start + best.length),
          ]
        : words
    const withoutMeasures = [
        ...new Set(
            topicWords.filter((word) => !PROFILE_MEASURE_WORDS.has(word))
        ),
    ]
    const result =
        withoutMeasures.length < topicWords.length &&
        withoutMeasures.some((word) => PROFILE_TITLE_WORDS.has(word))
            ? withoutMeasures
            : topicWords
    return best || result !== topicWords ? result.join(" ") : undefined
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
    // A profile whose title has the typed words, else one whose topic the
    // query names ("solar" → "Energy in <country>")
    const profileFor = async (profileQuery: string): Promise<Row[]> => {
        const topicQuery = profileTopicQuery(profileQuery)
        const [byTitle, byTopic] = await Promise.all([
            profile(profileQuery),
            topicQuery ? profile(topicQuery) : undefined,
        ])
        return byTitle.rows.length > 0 ? byTitle.rows : (byTopic?.rows ?? [])
    }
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
        profileFor(normalizedQuery),
    ])
    // A typo matched no profile; the corrected query may
    const profileRows = correctedQuery
        ? await profileFor(correctedQuery)
        : profiles
    return {
        query,
        profiles: toAutocompletePageHits(profileRows, baseUrl),
        ...suggestions,
    }
}
