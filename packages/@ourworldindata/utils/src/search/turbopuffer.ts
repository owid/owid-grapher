import type {
    Filter,
    Limit,
    NamespaceMultiQueryParams,
    NamespaceMultiQueryResponse,
    NamespaceQueryParams,
    NamespaceQueryResponse,
    QueryBilling,
    QueryPerformance,
    RankByText,
    Row,
} from "@turbopuffer/turbopuffer"
import { OwidGdocType } from "@ourworldindata/types"
import * as R from "remeda"
import {
    findQuerySynonyms,
    findWordSynonyms,
    getSynonymMap,
} from "./synonyms.js"

/**
 * The turbopuffer search indexes (see baker/turbopuffer/readme.md): where
 * they live, what a query needs to know about their rows, and the query
 * shapes. Shared by the indexer, the queryTurbopuffer CLI and /api/search.
 */

/**
 * Every index is kept in each configured region, so readers query the nearer
 * copy. A region holds its own namespaces; the indexer writes every one.
 * Oregon rather than N. Virginia, which embeds queries ~60 ms slower. No Asian
 * region offers turbopuffer's embedding or rerank models (December 2026).
 */
export const TURBOPUFFER_REGIONS = [
    "aws-eu-central-1",
    "aws-us-west-2",
] as const
export type TurbopufferRegion = (typeof TURBOPUFFER_REGIONS)[number]
export const DEFAULT_TURBOPUFFER_REGION: TurbopufferRegion = "aws-eu-central-1"

export const isTurbopufferRegion = (
    value: string
): value is TurbopufferRegion =>
    (TURBOPUFFER_REGIONS as readonly string[]).includes(value)

/**
 * The regions to write and read, from a comma-separated list
 * (TURBOPUFFER_REGIONS), in order of preference. Unset or empty is
 * Frankfurt alone, so a region is served only once it's listed, after
 * `yarn indexToTurbopuffer --regions <region>` has loaded it.
 */
export function parseTurbopufferRegions(
    value: string | undefined
): TurbopufferRegion[] {
    const names = (value ?? "")
        .split(",")
        .map((name) => name.trim())
        .filter(Boolean)
    if (names.length === 0) return [DEFAULT_TURBOPUFFER_REGION]
    const unknown = names.filter((name) => !isTurbopufferRegion(name))
    if (unknown.length > 0)
        throw new Error(
            `Unknown turbopuffer region ${unknown.join(", ")}; valid regions: ${TURBOPUFFER_REGIONS.join(", ")}`
        )
    return [...new Set(names as TurbopufferRegion[])]
}

/** Cloudflare's guess at where a reader is (`request.cf`) */
export interface ReaderLocation {
    /** ISO 3166-1 alpha-2 code */
    country?: string
    /** NA, SA, EU, AF, AS, OC or AN */
    continent?: string
}

const CONTINENTS_NEARER_OREGON = new Set(["NA", "SA", "OC"])
/** East Asia and the Philippines, ~100–130 ms from Oregon and ~200+ from Frankfurt */
const COUNTRIES_NEARER_OREGON = new Set([
    "CN",
    "HK",
    "JP",
    "KP",
    "KR",
    "MN",
    "MO",
    "PH",
    "TW",
])

/**
 * The configured regions in the order a reader there should try them: Oregon
 * first for the Americas, Oceania and East Asia, Frankfurt first for everyone
 * else, then the others as fallbacks
 */
export function turbopufferRegionsForReader(
    location: ReaderLocation | undefined,
    regions: readonly TurbopufferRegion[]
): TurbopufferRegion[] {
    const nearOregon =
        CONTINENTS_NEARER_OREGON.has(location?.continent ?? "") ||
        COUNTRIES_NEARER_OREGON.has(location?.country ?? "")
    const nearer: TurbopufferRegion = nearOregon
        ? "aws-us-west-2"
        : DEFAULT_TURBOPUFFER_REGION
    return regions.includes(nearer)
        ? [nearer, ...regions.filter((region) => region !== nearer)]
        : [...regions]
}

/** What a query needs to know about one namespace's rows */
export interface TurbopufferIndex {
    /** Bump its suffix for a schema change instead of patching the schema in place */
    namespace: string
    /** Attributes returned with each row */
    attributes: readonly string[]
    /** Full-text attributes and their BM25 weights */
    textFields: readonly (readonly [string, number])[]
    /** Rows sharing this attribute are one result, like Algolia's `distinct` */
    distinctBy: string
    /**
     * The order of rows without a query. It ends in `id`: turbopuffer orders
     * ties differently from one query to the next, and every page is cut from
     * its own query, so pages would otherwise repeat or skip rows.
     */
    browseRankBy: NamespaceQueryParams["rank_by"]
}

export const TURBOPUFFER_CHARTS_INDEX: TurbopufferIndex = {
    namespace: "owid-charts-v1",
    attributes: [
        "chart_key",
        "type",
        "slug",
        "queryParams",
        "title",
        "subtitle",
        "source",
        "variantName",
        "containerTitle",
        "availableEntities",
        "availableTabs",
        "titleVariant",
        "chartConfigId",
        "explorerType",
        "publishedAt",
        "updatedAt",
        "tags",
        "popularity",
    ],
    textFields: [
        ["title", 3],
        ["subtitle", 1],
        ["tags", 1],
        ["variantName", 1],
        ["containerTitle", 1],
    ],
    distinctBy: "chart_key",
    // A topic's picks come first, but from a query of their own (see
    // `topicPicks.ts`), so the browse order is popularity alone
    browseRankBy: [
        ["popularity", "desc"],
        ["id", "asc"],
    ],
}

/**
 * Articles, data insights, topic, about and profile pages: one row per content
 * chunk, as in Algolia's pages index
 */
export const TURBOPUFFER_PAGES_INDEX: TurbopufferIndex = {
    namespace: "owid-pages-v1",
    attributes: [
        "path",
        "type",
        "slug",
        "title",
        "excerpt",
        "excerptLong",
        "content",
        "authors",
        "date",
        "modifiedDate",
        "thumbnailUrl",
        "availableEntities",
        "popularity",
    ],
    textFields: [
        ["title", 3],
        ["excerpt", 1],
        ["tags", 1],
        ["authors", 1],
        ["content", 1],
    ],
    // A data insight and an article can share a slug (see #6591)
    distinctBy: "path",
    browseRankBy: [
        ["popularity", "desc"],
        ["id", "asc"],
    ],
}

/** The indexes by the name the CLIs and indexer take */
export const TURBOPUFFER_INDEXES = {
    charts: TURBOPUFFER_CHARTS_INDEX,
    pages: TURBOPUFFER_PAGES_INDEX,
} as const
export type TurbopufferIndexName = keyof typeof TURBOPUFFER_INDEXES

/**
 * The index under a namespace prefix (TURBOPUFFER_NAMESPACE_PREFIX): a
 * staging server with the `staging-turbopuffer` label writes and searches its
 * own copy of each namespace instead of production's. No prefix is
 * production's namespace.
 */
export const prefixedIndex = (
    index: TurbopufferIndex,
    prefix: string
): TurbopufferIndex =>
    prefix ? { ...index, namespace: `${prefix}-${index.namespace}` } : index

/** The model that scores a reranked search's candidates */
const RERANK_MODEL = "zeroentropy/zerank-2"

/**
 * A search of one index. With a query it's a text match: BM25 on the index's
 * text fields plus weighted popularity, over rows that contain a query word
 * or a synonym. `rerank` adds a vector search on `search_text` and has the
 * rerank model score both searches' candidates. Without a query, rows come in
 * the index's browse order.
 */
export interface TurbopufferQuery {
    query: string
    /** Filters every row must pass, e.g. from `chartFilters` */
    filters?: Filter[]
    /** What a row's popularity (0 to 1) adds to its text match score */
    popularityWeight?: number
    limit?: number
    /**
     * The query's synonyms from `synonyms.ts` only widen which rows match,
     * without adding to their score, so a row matching the query's own words
     * ranks above one matching a synonym
     */
    synonymsMatchOnly?: boolean
    /** Rows passing `filter` score `weight` more, e.g. the reader's country's profiles */
    boost?: { filter: Filter; weight: number }
    /**
     * How the text match scores a row: BM25 (the default), or 1 when the row
     * contains every query word (the last as a prefix) or a synonym of it, and
     * 0 otherwise. Rows
     * with identical titles can get different BM25 scores, since turbopuffer
     * keeps BM25 statistics per segment of a namespace, so where the titles
     * are all alike ("Energy in <country>") only the all-words score lets a
     * small boost decide between them.
     */
    textScore?: "bm25" | "allWords"
    /** Also match the whole query within one typo */
    fuzzy?: boolean
    /** Score the text match's and a vector search's candidates with the rerank model */
    rerank?: boolean
    /** Rows the text match and the vector search each give the rerank (default: `limit`) */
    poolSize?: number
    /**
     * Adds this weight times the row's popularity to the rerank model's
     * score, so popularity breaks near-ties between relevant results
     */
    rerankPopularityWeight?: number
    /**
     * Text attributes to locate the query's words in, matched as the text
     * match matches them (the last word as a prefix), each as a whole
     * (`none`) or as its best-matching sentence (`sentence`). Each row gets
     * an `<attribute>_highlight` with that text and the matched ranges.
     */
    highlight?: Readonly<Record<string, "none" | "sentence">>
    /** Attributes to return besides the index's, e.g. `pickOrder` for topic picks */
    extraAttributes?: readonly string[]
}

/** One highlighted text attribute, as turbopuffer returns it */
export interface TurbopufferHighlight {
    text: string
    /** Where `text` sits in the attribute, in UTF-16 code units */
    fragment_range: [number, number]
    /** The matched words, in UTF-16 code units of the attribute */
    match_ranges: [number, number][]
}

/** Results a search returns unless it asks for another number */
const DEFAULT_LIMIT = 30

/** What a row's popularity (0 to 1) adds to its text match score */
const POPULARITY_WEIGHT = 2

const querySynonyms = (query: string): string[] =>
    findQuerySynonyms(query, getSynonymMap())

/**
 * Rows containing any one synonym, each as a whole phrase: "one year old"
 * (an "infant" synonym) mustn't match every row with "year" in it. A token
 * sequence also isn't hit by a turbopuffer bug where a token filter next to
 * a `last_as_prefix` one on the same field can match as a prefix ("ai"
 * finding "air pollution").
 */
const synonymFilters = (
    index: TurbopufferIndex,
    synonyms: string[]
): Filter[] =>
    index.textFields.flatMap(([field]) =>
        synonyms.map((synonym): Filter => [
            field,
            "ContainsTokenSequence",
            synonym,
        ])
    )

/**
 * The query as the rerank model reads it, with what its abbreviations stand
 * for. The model scores rows against the query alone, so without the
 * expansion it reads "tfr" as total factor productivity and "dtm" as
 * democracy; an abbreviation here is a word of 2 to 5 characters with a
 * synonym of several words, and the longest such synonym is added.
 */
export function rerankQuery(query: string): string {
    const expansions = query
        .toLowerCase()
        .split(/\s+/)
        .filter((word) => word.length >= 2 && word.length <= 5)
        .flatMap((word): string | never[] => {
            const phrases = (getSynonymMap().get(word) ?? []).filter(
                (synonym) => synonym.includes(" ")
            )
            return (
                R.firstBy(phrases, [
                    (phrase): number => phrase.length,
                    "desc",
                ]) ?? []
            )
        })
    return expansions.length > 0
        ? `${query} (${R.unique(expansions).join(", ")})`
        : query
}

// turbopuffer treats a float attribute as signed and takes it in rank_by only
// clamped at 0, which the SDK's types can't express
const POPULARITY = [
    "Max",
    [0, ["Attribute", "popularity"]],
] as unknown as RankByText

/** One row per result, like Algolia's `distinct` */
const distinctLimit = (index: TurbopufferIndex, total: number): Limit => ({
    total,
    per: { attributes: [index.distinctBy], limit: 1 },
})

/**
 * The query's last word, which may still be being typed, and the words
 * before it. The last word gets a clause of its own: with `last_as_prefix`
 * on a multi-word query, turbopuffer leaves out many rows that match the
 * other words (in the pages namespace, "energy use" scores 20 of the 229
 * "Energy in <country>" pages), while the two clauses together match them all.
 */
function splitLastWord(query: string): { before: string; last: string } {
    const words = query.trim().split(/\s+/)
    return { before: words.slice(0, -1).join(" "), last: words.at(-1) ?? "" }
}

/**
 * Each text field's BM25 scores and "contains a word" filters for the query,
 * built together so a match and its score treat the words alike. With
 * `lastAsPrefix`, the last word also matches as the start of a longer one.
 */
function textClauses(
    index: TurbopufferIndex,
    query: string,
    { lastAsPrefix }: { lastAsPrefix: boolean }
): { terms: RankByText[]; filters: Filter[] } {
    const { before, last } = splitLastWord(query)
    const phrases: [string, { last_as_prefix: true }?][] = lastAsPrefix
        ? [
              ...(before ? [[before] as [string]] : []),
              [last, { last_as_prefix: true }],
          ]
        : [[query]]
    const terms: RankByText[] = []
    const filters: Filter[] = []
    for (const [field, weight] of index.textFields) {
        for (const [text, options] of phrases) {
            const clause: RankByText = options
                ? [field, "BM25", text, options]
                : [field, "BM25", text]
            terms.push(weight === 1 ? clause : ["Product", weight, clause])
            filters.push(
                options
                    ? [field, "ContainsAnyToken", text, options]
                    : [field, "ContainsAnyToken", text]
            )
        }
    }
    return { terms, filters }
}

/**
 * Rows with a text field that contains every query word (the last as a
 * prefix) or a synonym of a phrase the word is part of, so "energy uk" finds
 * "Energy in the United Kingdom". Each word is a clause of its own, as in
 * `splitLastWord`.
 */
const allWordsFilter = (index: TurbopufferIndex, query: string): Filter => {
    const words = findWordSynonyms(query, getSynonymMap())
    return [
        "Or",
        index.textFields.map(([field]): Filter => [
            "And",
            words.map(({ word, synonyms }, i): Filter => [
                "Or",
                [
                    i === words.length - 1
                        ? [
                              field,
                              "ContainsAnyToken",
                              word,
                              { last_as_prefix: true },
                          ]
                        : [field, "ContainsAnyToken", word],
                    ...synonyms.map((synonym): Filter => [
                        field,
                        "ContainsTokenSequence",
                        synonym,
                    ]),
                ],
            ]),
        ]),
    ]
}

/** Matches `search_text` within one edit for queries of 6+ characters; the whole query is one string */
const fuzzyMatch = (query: string): Filter => [
    "search_text",
    "Fuzzy",
    query,
    {
        max_edit_distance: [{ min_query_chars: 6, distance: 1 }],
        case_sensitive: false,
    },
]

/** Rows with data for any (or every) one of the countries */
const entityFilter = (
    countries: string[],
    requireAllCountries: boolean
): Filter =>
    requireAllCountries
        ? [
              "And",
              countries.map((country): Filter => [
                  "availableEntities",
                  "Contains",
                  country,
              ]),
          ]
        : ["availableEntities", "ContainsAny", countries]

/** The dataset facets a chart search can narrow by, each a list of values to match any of */
export interface ChartDatasetFilters {
    datasetProducts?: string[]
    datasetNamespaces?: string[]
    datasetVersions?: string[]
    datasetProducers?: string[]
}

/**
 * The charts index's filters, as the Algolia index's facet filters: country,
 * topic and dataset filters. A topic's picks are fetched by their own query
 * (`topicPicksFilter`), so nothing here concerns them.
 */
export function chartFilters({
    countries = [],
    requireAllCountries = false,
    topics = [],
    datasets = {},
}: {
    countries?: string[]
    requireAllCountries?: boolean
    /** Charts tagged with any of these topics */
    topics?: string[]
    datasets?: ChartDatasetFilters
}): Filter[] {
    const filters: Filter[] = []
    if (countries.length > 0)
        filters.push(entityFilter(countries, requireAllCountries))
    if (topics.length > 0) filters.push(["tags", "ContainsAny", topics])
    for (const [attribute, values] of Object.entries(datasets))
        if (values && values.length > 0)
            filters.push([attribute, "ContainsAny", values])
    return filters
}

/**
 * The pages index's filters: any of the gdoc types, countries, a topic tag,
 * and for featured viz, the search a page is pinned for. Profiles list the
 * countries they cover; other pages aren't tagged with countries, so a
 * country filter keeps those whose title or topic tags name every selected
 * country, i.e. pages about the country rather than ones mentioning it in
 * passing ("Unlike Germany, …"), as the Algolia search did by matching
 * countries in titles, tags and authors only.
 */
export function pageFilters({
    pageTypes = [],
    countries = [],
    requireAllCountries = false,
    topic,
    pinnedFor,
}: {
    pageTypes?: readonly string[]
    countries?: string[]
    /** Profiles only: cover every country rather than any */
    requireAllCountries?: boolean
    topic?: string
    /** A search normalized by `normalizePinnedSearch` */
    pinnedFor?: string
}): Filter[] {
    const filters: Filter[] = []
    if (pageTypes.length > 0) filters.push(["type", "In", [...pageTypes]])
    if (countries.length > 0) {
        const namesCountry = (country: string): Filter => [
            "Or",
            [
                ["title", "ContainsTokenSequence", country],
                ["tags", "ContainsTokenSequence", country],
            ],
        ]
        filters.push([
            "Or",
            [
                [
                    "And",
                    [
                        ["type", "Eq", OwidGdocType.Profile],
                        entityFilter(countries, requireAllCountries),
                    ],
                ],
                [
                    "And",
                    [
                        ["type", "NotEq", OwidGdocType.Profile],
                        ...countries.map(namesCountry),
                    ],
                ],
            ],
        ])
    }
    if (topic) filters.push(["tags", "Contains", topic])
    if (pinnedFor) filters.push(["pinnedForSearches", "Contains", pinnedFor])
    return filters
}

/** The `<attribute>_highlight` attributes a query asks for */
function highlightAttributes(
    params: TurbopufferQuery
): NamespaceQueryParams["compute_attributes"] {
    const attributes = Object.entries(params.highlight ?? {})
    if (attributes.length === 0 || !params.query.trim()) return undefined
    return Object.fromEntries(
        attributes.map(([attribute, fragmentBy]) => [
            `${attribute}_highlight`,
            [
                "Highlight",
                attribute,
                {
                    fragment_by: fragmentBy,
                    fragment_limit: 1,
                    include_offsets: "utf-16",
                    // The prefix match leaves a whole last word unstemmed, so
                    // "energy" wouldn't find "energy" (stored as "energi");
                    // the plain match finds it
                    rank_fragments_by: [
                        "Sum",
                        [
                            [
                                "$fragment",
                                "BM25",
                                params.query,
                                { last_as_prefix: true },
                            ],
                            ["$fragment", "BM25", params.query],
                        ],
                    ],
                },
            ],
        ])
    )
}

const combine = (filters: Filter[]): Filter | undefined =>
    filters.length === 0
        ? undefined
        : filters.length === 1
          ? filters[0]
          : ["And", filters]

/** The text match, or without a query the browse order; also a reranked search's text half */
function buildTextQuery(
    index: TurbopufferIndex,
    params: TurbopufferQuery
): NamespaceQueryParams {
    const {
        query,
        popularityWeight = POPULARITY_WEIGHT,
        limit = DEFAULT_LIMIT,
    } = params
    const facetFilters = params.filters ?? []
    // Without text to match, list rows in the index's browse order (the most
    // popular first, as Algolia does)
    if (!query.trim())
        return {
            rank_by: index.browseRankBy,
            filters: combine(facetFilters),
            limit: distinctLimit(index, limit),
            include_attributes: [
                ...index.attributes,
                ...(params.extraAttributes ?? []),
            ],
        }

    const text = textClauses(index, query, { lastAsPrefix: true })
    const terms: RankByText[] =
        params.textScore === "allWords"
            ? [["Product", 1, allWordsFilter(index, query)]]
            : text.terms
    const matchFilters = text.filters
    // Synonyms match like the query's own words, without the prefix match
    const synonyms = querySynonyms(query)
    if (synonyms.length > 0) {
        const synonymClauses = textClauses(index, synonyms.join(" "), {
            lastAsPrefix: false,
        })
        if (!params.synonymsMatchOnly && params.textScore !== "allWords")
            terms.push(...synonymClauses.terms)
        matchFilters.push(...synonymFilters(index, synonyms))
    }
    if (params.boost)
        terms.push(["Product", params.boost.weight, params.boost.filter])
    terms.push(["Product", popularityWeight, POPULARITY])
    if (params.fuzzy) {
        terms.push(fuzzyMatch(query))
        matchFilters.push(fuzzyMatch(query))
    }

    return {
        rank_by: ["Sum", terms],
        // The popularity term gives every row a score, so rows that match
        // neither a query word nor the fuzzy query are filtered out
        filters: combine([...facetFilters, ["Or", matchFilters]]),
        limit: distinctLimit(index, limit),
        include_attributes: [
            ...index.attributes,
            ...(params.extraAttributes ?? []),
        ],
        compute_attributes: highlightAttributes(params),
    }
}

/**
 * The text match and a vector search on `search_text`, with their candidates
 * scored by the rerank model on `search_text`. Every candidate comes back,
 * since the two can return different rows of one result (two chunks of one
 * article), which only collapse into one after the rerank.
 */
function buildRerankedQuery(
    index: TurbopufferIndex,
    params: TurbopufferQuery
): NamespaceMultiQueryParams {
    const poolSize = params.poolSize ?? params.limit ?? DEFAULT_LIMIT
    // The rerank model reads `search_text`, which must come back from every query
    const include_attributes = [...index.attributes, "search_text"]
    return {
        queries: [
            {
                ...buildTextQuery(index, { ...params, limit: poolSize }),
                include_attributes,
            },
            {
                rank_by: ["search_text", "ANN", ["Embed", params.query]],
                filters: combine(params.filters ?? []),
                limit: distinctLimit(index, poolSize),
                include_attributes,
                // Its rows can survive the rerank, so they're highlighted too
                compute_attributes: highlightAttributes(params),
            },
        ],
        rerank_by: {
            model: RERANK_MODEL,
            attribute: "search_text",
            query: rerankQuery(params.query),
        },
        limit: 2 * poolSize,
    }
}

/** Reranked rows re-sorted by model score plus weighted popularity */
function blendPopularity(rows: Row[], weight: number): Row[] {
    if (weight <= 0) return rows
    const score = (row: Row): number =>
        Number(row.$dist ?? 0) + weight * Number(row.popularity ?? 0)
    return rows
        .map((row) => ({ row, score: score(row) }))
        .sort((a, b) => b.score - a.score)
        .map(({ row }) => row)
}

/** The first row of each result, in order */
function distinctRows(rows: Row[], index: TurbopufferIndex): Row[] {
    const seen = new Set<unknown>()
    return rows.filter((row) => {
        const key = row[index.distinctBy]
        if (seen.has(key)) return false
        seen.add(key)
        return true
    })
}

export interface TurbopufferResult {
    rows: Row[]
    performance: QueryPerformance
    billing: QueryBilling
}

/**
 * How long a query waits for a region before trying the next one. In-region
 * searches take 100–250 ms on turbopuffer's side, so this only cuts off a
 * region that's down or stuck; the last region gets no limit.
 */
export const TURBOPUFFER_REGION_TIMEOUT_MS = 2000

/**
 * Failures another region could answer: no response, a timeout, a missing
 * namespace (a region not loaded yet), rate limiting and server errors. A
 * rejected query (400) or key (401, 403) would fail there too.
 */
const isRegionFailure = (status: number): boolean =>
    status === 404 || status === 408 || status === 429 || status >= 500

class TurbopufferQueryError extends Error {
    constructor(
        readonly region: TurbopufferRegion,
        readonly status: number,
        body: string
    ) {
        super(`turbopuffer query failed in ${region}: ${status} ${body}`)
    }
}

/** One query or multi-query against a namespace in one region, over plain `fetch` */
async function postQueryInRegion<TResponse>(
    apiKey: string,
    namespace: string,
    body: NamespaceQueryParams | NamespaceMultiQueryParams,
    region: TurbopufferRegion,
    signal: AbortSignal | undefined
): Promise<TResponse> {
    const response = await fetch(
        `https://${region}.turbopuffer.com/v2/namespaces/${encodeURIComponent(namespace)}/query`,
        {
            method: "POST",
            headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify(body),
            signal,
        }
    )
    if (!response.ok)
        throw new TurbopufferQueryError(
            region,
            response.status,
            await response.text()
        )
    return (await response.json()) as TResponse
}

/**
 * One query or multi-query against a namespace, in the first of the regions
 * that answers. turbopuffer doesn't replicate between regions, so each holds
 * its own copy of the namespace (the indexer writes every region), and a
 * region that fails or times out is skipped for the next one.
 */
async function postQuery<TResponse>(
    apiKey: string,
    namespace: string,
    body: NamespaceQueryParams | NamespaceMultiQueryParams,
    regions: readonly TurbopufferRegion[]
): Promise<TResponse> {
    if (regions.length === 0) throw new Error("No turbopuffer region to query")
    for (const [i, region] of regions.entries()) {
        const isLast = i === regions.length - 1
        try {
            return await postQueryInRegion<TResponse>(
                apiKey,
                namespace,
                body,
                region,
                isLast
                    ? undefined
                    : AbortSignal.timeout(TURBOPUFFER_REGION_TIMEOUT_MS)
            )
        } catch (error) {
            const retryable =
                !(error instanceof TurbopufferQueryError) ||
                isRegionFailure(error.status)
            if (isLast || !retryable) throw error
            console.warn(
                `turbopuffer: ${region} failed, trying ${regions[i + 1]}: ${error instanceof Error ? error.message : String(error)}`
            )
        }
    }
    throw new Error("unreachable")
}

/**
 * Runs one search over plain `fetch`, so it works in Cloudflare Functions as
 * well as in Node (the SDK depends on undici).
 */
export async function queryTurbopuffer(
    apiKey: string,
    index: TurbopufferIndex,
    params: TurbopufferQuery,
    /** In order of preference (see postQuery) */
    regions: readonly TurbopufferRegion[]
): Promise<TurbopufferResult> {
    const reranked = !!params.rerank && params.query.trim() !== ""
    const body = reranked
        ? buildRerankedQuery(index, params)
        : buildTextQuery(index, params)
    const json = await postQuery<
        NamespaceQueryResponse | NamespaceMultiQueryResponse
    >(apiKey, index.namespace, body, regions)
    const rows = ("results" in json ? json.results[0]?.rows : json.rows) ?? []
    return {
        rows: reranked
            ? distinctRows(
                  blendPopularity(rows, params.rerankPopularityWeight ?? 0),
                  index
              ).slice(0, params.limit ?? DEFAULT_LIMIT)
            : rows,
        performance: json.performance,
        billing: json.billing,
    }
}

/**
 * Several unranked searches of one namespace (each a text match, or without a
 * query the browse order) in one request, e.g. a topic's picks next to its
 * browse; the rows of each, in order
 */
export async function multiQueryTurbopuffer(
    apiKey: string,
    index: TurbopufferIndex,
    queries: TurbopufferQuery[],
    /** In order of preference (see postQuery) */
    regions: readonly TurbopufferRegion[]
): Promise<Omit<TurbopufferResult, "rows"> & { results: Row[][] }> {
    const json = await postQuery<NamespaceMultiQueryResponse>(
        apiKey,
        index.namespace,
        { queries: queries.map((params) => buildTextQuery(index, params)) },
        regions
    )
    return {
        results: json.results.map((result) => result.rows ?? []),
        performance: json.performance,
        billing: json.billing,
    }
}

/**
 * turbopuffer's most groups per query: above the ~2,000 pages a grouped count
 * sees, but below the number of charts, so a distinct count of every chart
 * stops here
 */
const MAX_COUNTED_GROUPS = 10_000

/**
 * How many results pass the filters, as Algolia's `nbHits` counts them for an
 * empty query: every row, or with `distinct`, every value of the index's
 * `distinctBy` (a page, not its chunks)
 */
export async function countTurbopuffer(
    apiKey: string,
    index: TurbopufferIndex,
    filters: Filter[],
    /** In order of preference (see postQuery) */
    regions: readonly TurbopufferRegion[],
    { distinct }: { distinct: boolean }
): Promise<number> {
    const json = await postQuery<NamespaceQueryResponse>(
        apiKey,
        index.namespace,
        {
            aggregate_by: { count: ["Count"] },
            filters: combine(filters),
            ...(distinct && {
                group_by: [index.distinctBy],
                top_k: MAX_COUNTED_GROUPS,
            }),
        },
        regions
    )
    return distinct
        ? (json.aggregation_groups?.length ?? 0)
        : Number(json.aggregations?.count ?? 0)
}
