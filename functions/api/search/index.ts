import * as Sentry from "@sentry/cloudflare"
import { Env } from "../../_common/env.js"
import { getAlgoliaConfig } from "./algoliaClient.js"
import {
    DEFAULT_PAGE_TYPES,
    EnrichedSearchPageHit,
    searchCharts,
    searchPages,
    searchTopicPages,
    SearchApiResponse,
    SearchPagesApiResponse,
    SearchState,
    SearchTopicsApiResponse,
    SearchValidationError,
} from "./searchApi.js"
import {
    FilterType,
    Filter,
    SearchUrlParam,
    ALL_GDOC_TYPES,
    TagGraphRoot,
} from "@ourworldindata/types"
import {
    isTurbopufferArm,
    isTurbopufferRegion,
    isTurbopufferRerankModel,
    TURBOPUFFER_ARMS,
    TURBOPUFFER_REGIONS,
    TURBOPUFFER_RERANK_MODELS,
    turbopufferRegionForContinent,
    type TurbopufferTuning,
} from "@ourworldindata/utils"
import {
    autocompleteTurbopuffer,
    recommendTopicPagesTurbopuffer,
    searchAllChartsBlockTurbopuffer,
    searchChartsTurbopuffer,
    searchFeaturedVizTurbopuffer,
    searchPagesTurbopuffer,
    SearchAutocompleteApiResponse,
    TurbopufferPagesApiResponse,
    TurbopufferRequest,
    TurbopufferSearchApiResponse,
} from "./turbopufferSearch.js"
import {
    cachedJson,
    normalizedSearchUrl,
    RESPONSE_CACHE_SECONDS,
} from "./searchCache.js"

// Searches go to turbopuffer when the deployment has its key, and to Algolia
// otherwise. Outside production, these parameters experiment with it:
// `engine=algolia` asks Algolia instead, `region` names the turbopuffer region
// to query instead of the one nearer the reader, and the others override the
// site's tuning (SEARCH_TUNING in turbopufferSearch.ts): `arm` the query shape,
// `midpoint` the popularity midpoint, `synonyms`, `fuzzy` (each 0 or 1) and
// `pool` the query tuning, `model` T4's rerank model, and `rsyn=1` (synonyms
// in the rerank query) and `popw` (popularity blended into the rerank score)
// T4's rerank. In production they are unknown parameters, so a stray one
// can't change what readers get.
const EXPERIMENT_PARAMS = [
    "engine",
    "arm",
    "midpoint",
    "synonyms",
    "fuzzy",
    "pool",
    "model",
    "rsyn",
    "popw",
    "region",
]

/** The most rows a T3/T4 sub-query may contribute to the fusion or rerank */
const MAX_TURBOPUFFER_POOL = 200

const DEFAULT_HITS_PER_PAGE = 20
const MAX_HITS_PER_PAGE = 100
const MAX_PAGE = 1000

// topics recommends topic pages for a query, like the site's topic cards;
// featured-viz finds the featured viz pinned for a query or topic;
// autocomplete suggests a few results of each kind for a query typed so far,
// like the site's search bar; all-charts lists the charts and multi-dim views
// of any of several topics with data for every country, like the all-charts
// block on topic pages
const SEARCH_TYPES = [
    "charts",
    "pages",
    "topics",
    "featured-viz",
    "autocomplete",
    "all-charts",
] as const
type SearchType = (typeof SEARCH_TYPES)[number]

// gdoc content types the `pageTypes` param (type=pages only) may request, as
// a Set for O(1) membership checks.
const VALID_PAGE_TYPES = new Set<string>(ALL_GDOC_TYPES)

const DATASET_PARAMS = [
    [SearchUrlParam.DATASET_PRODUCT, FilterType.DATASET_PRODUCT],
    [SearchUrlParam.DATASET_NAMESPACE, FilterType.DATASET_NAMESPACE],
    [SearchUrlParam.DATASET_VERSION, FilterType.DATASET_VERSION],
    [SearchUrlParam.DATASET_PRODUCER, FilterType.DATASET_PRODUCER],
] as const

// Every query parameter this endpoint reads. Anything else is ignored, since
// callers routinely append their own (utm_* tags, cache-busters), but it's
// named in a `warnings` field so a misspelled or misplaced parameter is still
// visible (e.g. the search page's `resultType=writing` returns charts, since
// `type` defaults to "charts").
const PUBLIC_PARAMS = [
    "type",
    SearchUrlParam.QUERY,
    SearchUrlParam.COUNTRY,
    SearchUrlParam.TOPIC,
    SearchUrlParam.REQUIRE_ALL_COUNTRIES,
    ...DATASET_PARAMS.map(([param]) => param),
    "pageTypes",
    "page",
    "offset",
    "hitsPerPage",
    // The reader's country, whose profile autocomplete suggests first
    "userCountry",
]

const knownParams = (env: Env): Set<string> =>
    new Set([
        ...PUBLIC_PARAMS,
        ...(env.ENV === "production" ? [] : EXPERIMENT_PARAMS),
    ])

// The parameters only some search types read. A request that sends one to a
// type that doesn't read it gets a warning instead of a silently different
// answer (e.g. `pageTypes` sent to a type=charts search).
const PARAMS_BY_TYPE = new Map<string, readonly SearchType[]>([
    [SearchUrlParam.COUNTRY, ["charts", "pages", "topics", "all-charts"]],
    [
        SearchUrlParam.TOPIC,
        ["charts", "pages", "topics", "featured-viz", "all-charts"],
    ],
    [SearchUrlParam.REQUIRE_ALL_COUNTRIES, ["charts", "pages", "topics"]],
    ...DATASET_PARAMS.map(
        ([param]) =>
            [param, ["charts", "topics"]] as [string, readonly SearchType[]]
    ),
    ["pageTypes", ["pages"]],
    ["page", ["charts", "pages", "topics", "all-charts"]],
    ["offset", ["pages", "topics"]],
    ["hitsPerPage", ["charts", "pages", "topics", "all-charts"]],
    ["userCountry", ["autocomplete"]],
    ...EXPERIMENT_PARAMS.map(
        (param) =>
            [param, ["charts", "pages", "topics", "all-charts"]] as [
                string,
                readonly SearchType[],
            ]
    ),
])

// type=topics filters by country only when charts match a query, so never
// without one.
const CHART_ONLY_PARAMS = new Set<string>([
    SearchUrlParam.COUNTRY,
    SearchUrlParam.REQUIRE_ALL_COUNTRIES,
])

const isSearchType = (value: string): value is SearchType =>
    (SEARCH_TYPES as readonly string[]).includes(value)

// Hints for parameters people carry over from the search page's URL.
const PARAM_HINTS = new Map<string, string>([
    [
        SearchUrlParam.RESULT_TYPE,
        'Use "type=pages" to search writing, "type=topics" for topic pages, or "type=charts" for charts.',
    ],
])

/**
 * The topic tag graph the site bakes to /topicTagGraph.json; it maps tag
 * names to topic page slugs for topic page recommendations. A local functions
 * server usually has no bake to serve it from, so in development production's
 * stands in, as it does for thumbnails.
 */
async function fetchTagGraph(env: Env, baseUrl: string): Promise<TagGraphRoot> {
    const path = "/topicTagGraph.json"
    let response = await env.ASSETS.fetch(new URL(path, baseUrl))
    if (response.status === 404 && env.ENV === "development")
        response = await fetch(new URL(path, "https://ourworldindata.org"))
    if (!response.ok)
        throw new Error(`Failed to fetch ${path}: ${response.status}`)
    return response.json()
}

const optionalNumber = (params: URLSearchParams, name: string) => {
    const value = params.get(name)
    return value ? Number(value) : undefined
}

const optionalSwitch = (params: URLSearchParams, name: string) => {
    const value = params.get(name)
    return value ? value === "1" : undefined
}

/** Overrides of the site's tuning, from the experiment parameters */
function parseTuningOverrides(
    params: URLSearchParams
): Partial<TurbopufferTuning> {
    const arm = params.get("arm") || undefined
    if (arm !== undefined && !isTurbopufferArm(arm))
        throw new SearchValidationError(
            `Invalid arm "${arm}". Valid arms: ${TURBOPUFFER_ARMS.join(", ")}`
        )
    const midpoint = optionalNumber(params, "midpoint")
    if (midpoint !== undefined && !(Number.isFinite(midpoint) && midpoint > 0))
        throw new SearchValidationError("midpoint must be a positive number")
    const poolSize = optionalNumber(params, "pool")
    if (
        poolSize !== undefined &&
        !(
            Number.isInteger(poolSize) &&
            poolSize > 0 &&
            poolSize <= MAX_TURBOPUFFER_POOL
        )
    )
        throw new SearchValidationError(
            `pool must be an integer from 1 to ${MAX_TURBOPUFFER_POOL}`
        )
    const rerankModel = params.get("model") || undefined
    if (rerankModel !== undefined && !isTurbopufferRerankModel(rerankModel))
        throw new SearchValidationError(
            `Invalid model "${rerankModel}". Valid models: ${TURBOPUFFER_RERANK_MODELS.join(", ")}`
        )
    const rerankPopularityWeight = optionalNumber(params, "popw")
    if (
        rerankPopularityWeight !== undefined &&
        !(rerankPopularityWeight >= 0 && rerankPopularityWeight <= 1)
    )
        throw new SearchValidationError("popw must be a number from 0 to 1")
    const overrides: Partial<TurbopufferTuning> = {
        arm,
        popularityMidpoint: midpoint,
        expandSynonyms: optionalSwitch(params, "synonyms"),
        fuzzy: optionalSwitch(params, "fuzzy"),
        poolSize,
        rerankModel,
        rerankSynonyms: optionalSwitch(params, "rsyn"),
        rerankPopularityWeight,
    }
    // Only what the request sets, so the rest keeps the site's tuning
    return Object.fromEntries(
        Object.entries(overrides).filter(([, value]) => value !== undefined)
    )
}

/** Where and how to query turbopuffer, or undefined to ask Algolia */
function parseTurbopufferRequest(
    env: Env,
    params: URLSearchParams,
    continent: string | undefined,
    cache: TurbopufferRequest["cache"]
): TurbopufferRequest | undefined {
    const experimenting = env.ENV !== "production"
    const engine = experimenting ? params.get("engine") : null
    if (engine === "algolia") return undefined
    if (!env.TURBOPUFFER_API_KEY) {
        // A client error, so requests to a deployment without the key don't reach Sentry
        if (engine === "tpuf")
            throw new SearchValidationError("engine=tpuf isn't available here")
        return undefined
    }
    const region =
        (experimenting && params.get("region")) ||
        turbopufferRegionForContinent(continent)
    if (!isTurbopufferRegion(region))
        throw new SearchValidationError(
            `Invalid region "${region}". Valid regions: ${TURBOPUFFER_REGIONS.join(", ")}`
        )
    return {
        apiKey: env.TURBOPUFFER_API_KEY,
        region,
        overrides: experimenting ? parseTuningOverrides(params) : {},
        cache,
    }
}

const hasAlgoliaEnvVars = (env: Env): boolean => {
    return !!env.ALGOLIA_ID && !!env.ALGOLIA_SEARCH_KEY
}

const splitList = (value: string | null, separator: string): string[] =>
    (value ?? "")
        .split(separator)
        .map((item) => item.trim())
        .filter(Boolean)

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

        // utm_* tags are expected noise, not mistakes worth a warning
        const KNOWN_PARAMS = knownParams(env)
        const sentParams = [...new Set(url.searchParams.keys())]
        const unknownParams = sentParams.filter(
            (param) => !KNOWN_PARAMS.has(param) && !param.startsWith("utm_")
        )
        // An empty value is as good as not sending the parameter
        const unusedParams = sentParams.filter(
            (param) =>
                KNOWN_PARAMS.has(param) &&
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

        // Parse filter parameters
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
            pageTypes = splitList(pageTypesParam, ",")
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

        if (page < 0 || page > MAX_PAGE) {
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

        if (hitsPerPage < 1 || hitsPerPage > MAX_HITS_PER_PAGE) {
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

        // Pages and topics can start at any result instead of a page, so a
        // first page can be shorter than the later ones
        const offsetParam = url.searchParams.get("offset")
        const offset = offsetParam ? parseInt(offsetParam) : page * hitsPerPage
        if (!(offset >= 0 && offset <= MAX_PAGE * MAX_HITS_PER_PAGE))
            throw new SearchValidationError(
                `offset must be between 0 and ${MAX_PAGE * MAX_HITS_PER_PAGE}`
            )

        // Countries and dataset values are separated by tilde (~), as in the
        // search page's and Grapher's URLs
        const countries = splitList(
            url.searchParams.get(SearchUrlParam.COUNTRY),
            "~"
        )
        // A single topic (the search page doesn't support several), except
        // for type=all-charts
        const topic = topicParam?.trim() || undefined
        const filters: Filter[] = [
            ...countries.map((name) => ({ type: FilterType.COUNTRY, name })),
            ...(topic ? [{ type: FilterType.TOPIC, name: topic }] : []),
            ...DATASET_PARAMS.flatMap(([param, type]) =>
                splitList(url.searchParams.get(param), "~").map((name) => ({
                    type,
                    name,
                }))
            ),
        ]

        // Build search state
        const searchState: SearchState = {
            query,
            filters,
            requireAllCountries,
        }

        // Extract base URL from request (for staging/preview deployments)
        const baseUrl = `${url.protocol}//${url.host}`

        const tpuf = parseTurbopufferRequest(
            env,
            url.searchParams,
            request.cf?.continent,
            {
                origin: url.origin,
                waitUntil: (promise) => context.waitUntil(promise),
            }
        )
        if (!tpuf && !hasAlgoliaEnvVars(env)) {
            throw new Error(
                "Missing environment variables. Please check that TURBOPUFFER_API_KEY, or both ALGOLIA_ID and ALGOLIA_SEARCH_KEY, are set."
            )
        }

        const searchTurbopuffer = (
            tpuf: TurbopufferRequest
        ): Promise<
            | TurbopufferSearchApiResponse
            | TurbopufferPagesApiResponse
            | SearchAutocompleteApiResponse
            | { result: EnrichedSearchPageHit | null }
        > => {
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
                        {
                            query,
                            pageTypes: pageTypes ?? DEFAULT_PAGE_TYPES,
                            countries,
                            requireAllCountries,
                            topic,
                        },
                        offset,
                        hitsPerPage,
                        baseUrl
                    )
                case "topics":
                    return recommendTopicPagesTurbopuffer(
                        tpuf,
                        searchState,
                        () => fetchTagGraph(env, baseUrl),
                        offset,
                        hitsPerPage,
                        baseUrl
                    )
                case "featured-viz":
                    return searchFeaturedVizTurbopuffer(
                        tpuf,
                        query,
                        topic,
                        baseUrl
                    ).then((result) => ({ result }))
                case "autocomplete":
                    return autocompleteTurbopuffer(
                        tpuf,
                        query,
                        url.searchParams.get("userCountry")?.trim() ||
                            undefined,
                        baseUrl
                    )
                case "all-charts":
                    return searchAllChartsBlockTurbopuffer(
                        tpuf,
                        {
                            query,
                            // Separated by tilde (~), like countries
                            topics: splitList(topicParam, "~"),
                            countries,
                        },
                        page,
                        hitsPerPage,
                        baseUrl
                    )
            }
        }

        const searchAlgolia = (): Promise<
            SearchApiResponse | SearchPagesApiResponse | SearchTopicsApiResponse
        > => {
            const algoliaConfig = getAlgoliaConfig(env)
            switch (searchType) {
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
                        offset,
                        hitsPerPage,
                        pageTypes, // undefined -> searchPages()'s own default
                        baseUrl
                    )
                case "topics":
                    return searchTopicPages(
                        algoliaConfig,
                        searchState,
                        () => fetchTagGraph(env, baseUrl),
                        offset,
                        hitsPerPage,
                        baseUrl
                    )
                case "featured-viz":
                case "autocomplete":
                case "all-charts":
                    throw new SearchValidationError(
                        `type=${searchType} needs turbopuffer`
                    )
            }
        }

        // The same few searches come in all day, so each answer is kept at
        // the edge for a while (see searchCache.ts)
        const results = tpuf
            ? await cachedJson(
                  url.origin,
                  normalizedSearchUrl(url),
                  RESPONSE_CACHE_SECONDS,
                  () => searchTurbopuffer(tpuf),
                  tpuf.cache.waitUntil
              )
            : await searchAlgolia()

        return new Response(JSON.stringify({ ...results, warnings }, null, 2), {
            status: 200,
            headers: {
                "Content-Type": "application/json",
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
