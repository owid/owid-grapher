import * as Sentry from "@sentry/cloudflare"
import { Env } from "../../_common/env.js"
import { getAlgoliaConfig } from "./algoliaClient.js"
import {
    assertTopicsInTagGraph,
    DEFAULT_PAGE_TYPES,
    SearchApiResponse,
    SearchPagesApiResponse,
    SearchState,
    SearchValidationError,
    searchCharts,
    searchPages,
    searchTopicPages,
} from "./searchApi.js"
import {
    FilterType,
    Filter,
    SearchUrlParam,
    ALL_GDOC_TYPES,
    SearchAutocompleteResponse,
    PublicTagGraphArea,
} from "@ourworldindata/types"
import {
    getRegionByNameOrVariantName,
    lazy,
    parseTurbopufferRegions,
    turbopufferRegionsForReader,
} from "@ourworldindata/utils"
import {
    autocompleteTurbopuffer,
    recommendTopicPagesTurbopuffer,
    searchChartsTurbopuffer,
    searchPagesTurbopuffer,
    TurbopufferRequest,
    TurbopufferTiming,
} from "./turbopufferSearch.js"
import { cachedJson, RESPONSE_CACHE_SECONDS } from "./searchCache.js"

// What a search answers, whichever its type
type SearchResponse =
    | SearchApiResponse
    | SearchPagesApiResponse
    | SearchAutocompleteResponse

const DEFAULT_HITS_PER_PAGE = 20
const MAX_HITS_PER_PAGE = 100
const MAX_PAGE = 1000
// Algolia's limit, which the API has always had
const MAX_QUERY_LENGTH = 512
// Every country is a clause of the turbopuffer filter, so an uncapped list
// would let one URL send an arbitrarily large query
const MAX_FILTERS = 50
const MAX_FILTER_NAME_LENGTH = 200

// topics recommends topic pages for a query, like the site's topic cards;
// autocomplete suggests a few results of each kind for a query typed so far,
// for the site's search bar (turbopuffer only)
const SEARCH_TYPES = ["charts", "pages", "topics", "autocomplete"] as const
type SearchType = (typeof SEARCH_TYPES)[number]

// The engine that answers: turbopuffer by default, or Algolia with
// `engine=algolia`, to compare the two on the same request.
const SEARCH_ENGINES = ["turbopuffer", "algolia"] as const
type SearchEngine = (typeof SEARCH_ENGINES)[number]
const DEFAULT_SEARCH_ENGINE: SearchEngine = "turbopuffer"

// gdoc content types the `pageTypes` param (type=pages only) may request, as
// a Set for O(1) membership checks.
const VALID_PAGE_TYPES = new Set<string>(ALL_GDOC_TYPES)

// Every query parameter this endpoint reads. Anything else is ignored, since
// callers routinely append their own (utm_* tags, cache-busters), but it's
// named in a `warnings` field so a misspelled or misplaced parameter is still
// visible (e.g. the search page's `resultType=writing` returns charts, since
// `type` defaults to "charts").
const KNOWN_PARAMS = new Set<string>([
    "type",
    SearchUrlParam.QUERY,
    SearchUrlParam.COUNTRY,
    SearchUrlParam.TOPIC,
    SearchUrlParam.REQUIRE_ALL_COUNTRIES,
    "pageTypes",
    "page",
    "hitsPerPage",
    "engine",
    // The reader's country, whose profile autocomplete suggests first
    "userCountry",
])

// The parameters only some search types read. A request that sends one to a
// type that doesn't read it gets a warning instead of a silently different
// answer (e.g. a type=pages search with `topics`, which only filters charts
// and topic recommendations).
const PARAMS_BY_TYPE = new Map<string, readonly SearchType[]>([
    [SearchUrlParam.COUNTRY, ["charts", "topics"]],
    [SearchUrlParam.TOPIC, ["charts", "topics"]],
    [SearchUrlParam.REQUIRE_ALL_COUNTRIES, ["charts", "topics"]],
    ["pageTypes", ["pages"]],
    // Autocomplete answers a fixed few suggestions of each kind
    ["page", ["charts", "pages", "topics"]],
    ["hitsPerPage", ["charts", "pages", "topics"]],
    ["userCountry", ["autocomplete"]],
])

// type=topics filters by country only when charts match a query, so never
// without one.
const CHART_ONLY_PARAMS = new Set<string>([
    SearchUrlParam.COUNTRY,
    SearchUrlParam.REQUIRE_ALL_COUNTRIES,
])

const isSearchType = (value: string): value is SearchType =>
    (SEARCH_TYPES as readonly string[]).includes(value)

const isSearchEngine = (value: string): value is SearchEngine =>
    (SEARCH_ENGINES as readonly string[]).includes(value)

// Hints for parameters people carry over from the search page's URL.
const PARAM_HINTS = new Map<string, string>([
    [
        SearchUrlParam.RESULT_TYPE,
        'Use "type=pages" to search writing, "type=topics" for topic pages, or "type=charts" for charts.',
    ],
])

/**
 * The topic tag graph the site bakes to /topicTagGraph.json; it maps tag
 * names to topic page slugs for topic page recommendations, and lists the
 * topics a search can filter by. A local functions server usually has no bake
 * to serve it from, so in development production's stands in, as it does for
 * thumbnails.
 */
async function fetchTagGraph(
    env: Env,
    baseUrl: string
): Promise<PublicTagGraphArea[]> {
    const path = "/topicTagGraph.json"
    let response = await env.ASSETS.fetch(new URL(path, baseUrl))
    if (response.status === 404 && env.ENV === "development")
        response = await fetch(new URL(path, "https://ourworldindata.org"))
    if (!response.ok)
        throw new Error(`Failed to fetch ${path}: ${response.status}`)
    return response.json()
}

/**
 * Which kind of search the request is, on its trace, so the Sentry dashboard
 * can chart each type and engine apart (all share the /api/search route)
 */
function recordSearchKind(
    searchType: string,
    engine: string,
    colo: string | undefined
): void {
    const span = Sentry.getActiveSpan()
    const rootSpan = span && Sentry.getRootSpan(span)
    rootSpan?.setAttributes({
        "search.type": searchType,
        "search.engine": engine,
        // The Cloudflare data center running the function, which picks the
        // turbopuffer region and sets the network distance to it
        ...(colo && { "search.colo": colo }),
    })
}

/**
 * Where a turbopuffer search's time went: whether the edge cache answered,
 * and each query's region, wait, turbopuffer's own time and how warm its
 * cache was. It goes on the request's trace, so the Sentry dashboard can tell
 * a slow region or a cold namespace from the network, and into a
 * Server-Timing header for anyone timing the API from outside.
 *
 * The per-query tags describe the slowest query, so they all belong to the
 * one that set the request's time: `tpuf_region` is the region that answered
 * it, `tpuf_first_region` the one asked first, and `tpuf_hedged` whether
 * another region was asked too (see postQuery), so a slow first region isn't
 * charged to the one that rescued it. Fields turbopuffer didn't report are
 * left unset.
 */
function recordSearchTiming(
    computed: boolean,
    timings: TurbopufferTiming[]
): string {
    const span = Sentry.getActiveSpan()
    const rootSpan = span && Sentry.getRootSpan(span)
    const slowest = timings.reduce<TurbopufferTiming | undefined>(
        (max, t) => (max === undefined || t.ms > max.ms ? t : max),
        undefined
    )
    rootSpan?.setAttributes({
        "search.edge_cache": computed ? "miss" : "hit",
        "search.tpuf_queries": timings.length,
        ...(slowest && {
            "search.tpuf_region": slowest.region,
            "search.tpuf_first_region": slowest.firstRegion,
            // A string, so the dashboard can filter and group by it like the
            // other search.* tags (Sentry types a boolean attribute apart)
            "search.tpuf_hedged": String(slowest.regionsAsked > 1),
            "search.tpuf_ms": slowest.ms,
            "search.tpuf_server_ms": Math.max(
                ...timings.map((t) => t.serverMs)
            ),
            "search.tpuf_cache_temperature": timings
                .map((t) => t.cacheTemperature)
                .join(","),
            "search.tpuf_embedding_ms": slowest.embeddingMs,
            "search.tpuf_rerank_ms": slowest.rerankMs,
            "search.tpuf_execution_ms": slowest.executionMs,
            "search.tpuf_exhaustive_search_count":
                slowest.exhaustiveSearchCount,
        }),
    })
    return [
        `edge-cache;desc=${computed ? "miss" : "hit"}`,
        ...timings.map((t, i) => {
            const parts = [
                t.namespace,
                t.region,
                t.cacheTemperature,
                `server=${t.serverMs}ms`,
                t.embeddingMs !== undefined && `embed=${t.embeddingMs}ms`,
                t.rerankMs !== undefined && `rerank=${t.rerankMs}ms`,
                t.regionsAsked > 1 && `first=${t.firstRegion}`,
            ].filter(Boolean)
            return `tpuf-${i};dur=${t.ms};desc="${parts.join(" ")}"`
        }),
    ].join(", ")
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
    const { request, env } = context
    const url = new URL(request.url)

    try {
        const typeParam = url.searchParams.get("type") || "charts"
        if (!isSearchType(typeParam)) {
            return new Response(
                JSON.stringify({
                    error: "Invalid type parameter",
                    details: `Type must be one of: ${SEARCH_TYPES.join(", ")}`,
                }),
                {
                    status: 400,
                    headers: {
                        "Content-Type": "application/json",
                        "Access-Control-Allow-Origin": "*",
                    },
                }
            )
        }
        const searchType = typeParam

        const engine = url.searchParams.get("engine") || DEFAULT_SEARCH_ENGINE
        if (!isSearchEngine(engine))
            throw new SearchValidationError(
                `Invalid engine parameter: "${engine}". Engine must be one of: ${SEARCH_ENGINES.join(", ")}`
            )
        if (searchType === "autocomplete" && engine !== "turbopuffer")
            throw new SearchValidationError(
                "type=autocomplete is answered by turbopuffer only."
            )
        recordSearchKind(searchType, engine, request.cf?.colo)

        // utm_* tags are expected noise, not mistakes worth a warning
        const sentParams = [...new Set(url.searchParams.keys())]
        const unknownParams = sentParams.filter(
            (param) => !KNOWN_PARAMS.has(param) && !param.startsWith("utm_")
        )
        // An empty value is as good as not sending the parameter
        const unusedParams = sentParams.filter(
            (param) =>
                url.searchParams.get(param) &&
                PARAMS_BY_TYPE.get(param)?.includes(searchType) === false
        )
        const queryless = !(
            url.searchParams.get(SearchUrlParam.QUERY) ?? ""
        ).trim()
        const queryOnlyParams =
            searchType === "topics" && queryless
                ? sentParams.filter(
                      (param) =>
                          url.searchParams.get(param) &&
                          CHART_ONLY_PARAMS.has(param)
                  )
                : []
        const warningList = [
            ...(unknownParams.length > 0
                ? [
                      [
                          `Ignored unknown parameter(s): "${unknownParams.join('", "')}". Valid parameters: ${Array.from(KNOWN_PARAMS).join(", ")}.`,
                          ...unknownParams
                              .map((param) => PARAM_HINTS.get(param))
                              .filter(Boolean),
                      ].join(" "),
                  ]
                : []),
            ...unusedParams.map(
                (param) =>
                    `Ignored parameter "${param}": it applies only to ${PARAMS_BY_TYPE.get(
                        param
                    )!
                        .map((type) => `type=${type}`)
                        .join(" and ")}.`
            ),
            ...queryOnlyParams.map(
                (param) =>
                    `Ignored parameter "${param}": type=topics filters by country only when charts match a query.`
            ),
        ]
        const warnings = warningList.length > 0 ? warningList : undefined

        // Parse query parameter
        const query = url.searchParams.get(SearchUrlParam.QUERY) || ""
        if (query.length > MAX_QUERY_LENGTH)
            throw new SearchValidationError(
                `The query is too long: at most ${MAX_QUERY_LENGTH} characters.`
            )

        // Parse filter parameters
        const countriesParam = url.searchParams.get(SearchUrlParam.COUNTRY)
        const topicParam = url.searchParams.get(SearchUrlParam.TOPIC)
        const requireAllCountries =
            url.searchParams.get(SearchUrlParam.REQUIRE_ALL_COUNTRIES) ===
            "true"

        // Which gdoc content types to include (type=pages only, e.g.
        // "data-insight" or "article,about-page"). Omitted -> searchPages()'s
        // own default (article + about-page). Validated upfront against the
        // full gdoc type enum (a static, compile-time list — unlike topics,
        // which are dynamic data and so are validated lazily against a live
        // lookup).
        const pageTypesParam =
            searchType === "pages" ? url.searchParams.get("pageTypes") : null
        let pageTypes: string[] | undefined
        if (pageTypesParam) {
            pageTypes = pageTypesParam
                .split(",")
                .map((t) => t.trim())
                .filter(Boolean)
            const invalidTypes = pageTypes.filter(
                (t) => !VALID_PAGE_TYPES.has(t)
            )
            if (invalidTypes.length > 0) {
                throw new SearchValidationError(
                    `Invalid pageTypes value(s): "${invalidTypes.join('", "')}". Valid types: ${Array.from(VALID_PAGE_TYPES).join(", ")}`
                )
            }
        }

        // Parse pagination parameters
        const page = parseInt(url.searchParams.get("page") || "0")
        const hitsPerPage = parseInt(
            url.searchParams.get("hitsPerPage") ||
                DEFAULT_HITS_PER_PAGE.toString()
        )

        // Validate pagination parameters

        if (!Number.isInteger(page) || page < 0 || page > MAX_PAGE) {
            return new Response(
                JSON.stringify({
                    error: "Invalid page parameter",
                    details: `Page must be between 0 and ${MAX_PAGE}`,
                }),
                {
                    status: 400,
                    headers: {
                        "Content-Type": "application/json",
                        "Access-Control-Allow-Origin": "*",
                    },
                }
            )
        }

        if (
            !Number.isInteger(hitsPerPage) ||
            hitsPerPage < 1 ||
            hitsPerPage > MAX_HITS_PER_PAGE
        ) {
            return new Response(
                JSON.stringify({
                    error: "Invalid hitsPerPage parameter",
                    details: `hitsPerPage must be between 1 and ${MAX_HITS_PER_PAGE}`,
                }),
                {
                    status: 400,
                    headers: {
                        "Content-Type": "application/json",
                        "Access-Control-Allow-Origin": "*",
                    },
                }
            )
        }

        // Build filters array
        const filters: Filter[] = []

        if (countriesParam) {
            // Countries are separated by tilde (~) to match Grapher URL format.
            // turbopuffer matches entity names exactly, while Algolia's facet
            // filters ignore case, so a region's name in any case (or one of
            // its variant names) becomes its canonical name; other entity
            // names pass through as sent.
            const countries = countriesParam
                .split("~")
                .map((c) => c.trim())
                .filter(Boolean)
                .map((c) => getRegionByNameOrVariantName(c)?.name ?? c)
            countries.forEach((country) => {
                filters.push({
                    type: FilterType.COUNTRY,
                    name: country,
                })
            })
        }

        // Only support single topic (UI doesn't support multiple topics)
        if (topicParam) {
            const topic = topicParam.trim()
            if (topic) {
                filters.push({
                    type: FilterType.TOPIC,
                    name: topic,
                })
            }
        }

        if (
            filters.length > MAX_FILTERS ||
            filters.some(
                (filter) => filter.name.length > MAX_FILTER_NAME_LENGTH
            )
        )
            throw new SearchValidationError(
                `Too many or too long filters: at most ${MAX_FILTERS} countries and topics of up to ${MAX_FILTER_NAME_LENGTH} characters each.`
            )

        // Build search state
        const searchState: SearchState = {
            query,
            filters,
            requireAllCountries,
        }

        // Extract base URL from request (for staging/preview deployments)
        const baseUrl = `${url.protocol}//${url.host}`

        const waitUntil = (promise: Promise<unknown>): void =>
            context.waitUntil(promise)
        const loadTagGraph = lazy(() => fetchTagGraph(env, baseUrl))

        // The country whose profile autocomplete suggests first
        const userCountry =
            searchType === "autocomplete"
                ? url.searchParams.get("userCountry")?.trim() || undefined
                : undefined

        // Filled only when the answer isn't cached at the edge
        let computed = false
        const timings: TurbopufferTiming[] = []
        const searchTurbopuffer = async (): Promise<SearchResponse> => {
            computed = true
            if (!env.TURBOPUFFER_API_KEY)
                throw new Error("TURBOPUFFER_API_KEY is not set")
            const tpuf: TurbopufferRequest = {
                apiKey: env.TURBOPUFFER_API_KEY,
                namespacePrefix: env.TURBOPUFFER_NAMESPACE_PREFIX ?? "",
                regions: turbopufferRegionsForReader(
                    request.cf,
                    parseTurbopufferRegions(env.TURBOPUFFER_REGIONS)
                ),
                cache: { origin: url.origin, waitUntil },
                timings,
            }
            switch (searchType) {
                case "charts":
                    return searchChartsTurbopuffer(
                        tpuf,
                        searchState,
                        page,
                        hitsPerPage,
                        baseUrl
                    )
                case "pages":
                    return searchPagesTurbopuffer(
                        tpuf,
                        { query, pageTypes: pageTypes ?? DEFAULT_PAGE_TYPES },
                        page * hitsPerPage, // Convert page to offset
                        hitsPerPage,
                        baseUrl
                    )
                case "topics":
                    return recommendTopicPagesTurbopuffer(
                        tpuf,
                        searchState,
                        loadTagGraph,
                        page * hitsPerPage, // Convert page to offset
                        hitsPerPage,
                        baseUrl
                    )
                case "autocomplete":
                    return autocompleteTurbopuffer(
                        tpuf,
                        query,
                        userCountry,
                        baseUrl
                    )
            }
        }

        // Algolia validates topics itself, against its index's tags
        const searchAlgolia = (): Promise<
            SearchApiResponse | SearchPagesApiResponse
        > => {
            const algoliaConfig = getAlgoliaConfig(env)
            switch (searchType) {
                case "autocomplete":
                    throw new Error(
                        "Unreachable: autocomplete is turbopuffer only"
                    )
                case "charts":
                    return searchCharts(
                        algoliaConfig,
                        searchState,
                        page,
                        hitsPerPage,
                        baseUrl
                    )
                case "pages":
                    return searchPages(
                        algoliaConfig,
                        query,
                        page * hitsPerPage, // Convert page to offset
                        hitsPerPage,
                        pageTypes, // undefined -> searchPages()'s own default
                        baseUrl
                    )
                case "topics":
                    return searchTopicPages(
                        algoliaConfig,
                        searchState,
                        loadTagGraph,
                        page * hitsPerPage, // Convert page to offset
                        hitsPerPage,
                        baseUrl
                    )
            }
        }

        // The same few searches come in all day, so each turbopuffer answer
        // is kept at the edge for a while (see searchCache.ts). The key is
        // the parsed request, so parameters that can't change the answer
        // (utm_* tags, cache-busters, a repeated parameter's ignored values)
        // share it. Algolia answers stay live, as before.
        const cacheKey = JSON.stringify({
            engine,
            searchType,
            searchState,
            pageTypes,
            page,
            hitsPerPage,
            userCountry,
        })
        const results: SearchResponse =
            engine === "algolia"
                ? await searchAlgolia()
                : await cachedJson<SearchResponse>(
                      url.origin,
                      cacheKey,
                      RESPONSE_CACHE_SECONDS,
                      searchTurbopuffer,
                      waitUntil
                  )

        // A misspelled topic matches nothing; say so instead of returning an
        // empty page. Only worth checking then, since it loads the tag graph.
        if (
            engine === "turbopuffer" &&
            "nbHits" in results &&
            results.nbHits === 0 &&
            searchType !== "pages"
        )
            await assertTopicsInTagGraph(filters, loadTagGraph)

        const serverTiming =
            engine === "turbopuffer"
                ? recordSearchTiming(computed, timings)
                : undefined

        return new Response(JSON.stringify({ ...results, warnings }, null, 2), {
            status: 200,
            headers: {
                "Content-Type": "application/json",
                ...(serverTiming && { "Server-Timing": serverTiming }),
                "Cache-Control": "public, max-age=600", // 10 minutes
                "Access-Control-Allow-Origin": "*", // Allow CORS for API usage
            },
        })
    } catch (error) {
        // Client validation errors (e.g. invalid topic name) are returned
        // as 400 without being reported to Sentry.
        if (error instanceof SearchValidationError) {
            return new Response(
                JSON.stringify({
                    error: error.message,
                }),
                {
                    status: 400,
                    headers: {
                        "Content-Type": "application/json",
                        "Access-Control-Allow-Origin": "*",
                    },
                }
            )
        }

        console.error("Search API error:", error)
        Sentry.captureException(error)

        return new Response(
            JSON.stringify({
                error: "An error occurred while processing the search request",
            }),
            {
                status: 500,
                headers: {
                    "Content-Type": "application/json",
                    "Access-Control-Allow-Origin": "*",
                },
            }
        )
    }
}
