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
import type { SynonymMap } from "@ourworldindata/types"
import { buildSynonymMap, findQuerySynonyms } from "./synonyms.js"

/**
 * Query shapes for the experimental turbopuffer search indexes (see
 * baker/turbopuffer/readme.md), shared by the CLIs and the `engine=tpuf`
 * backend of /api/search.
 */

/**
 * Every index is kept in each region, so readers query the nearer copy. A
 * region holds its own namespaces; the indexer writes every region.
 */
export const TURBOPUFFER_REGIONS = [
    "aws-eu-central-1",
    "aws-us-east-1",
] as const
export type TurbopufferRegion = (typeof TURBOPUFFER_REGIONS)[number]
export const DEFAULT_TURBOPUFFER_REGION: TurbopufferRegion = "aws-eu-central-1"

export const isTurbopufferRegion = (
    value: string
): value is TurbopufferRegion =>
    (TURBOPUFFER_REGIONS as readonly string[]).includes(value)

/**
 * Regions whose namespaces hold the current versions. Load the US with
 * `yarn indexToTurbopuffer --regions aws-us-east-1` and add it here before
 * launch.
 */
const LOADED_REGIONS: readonly TurbopufferRegion[] = ["aws-eu-central-1"]

/**
 * The region nearer a reader on this continent (Cloudflare's
 * `request.cf.continent`): the Americas query N. Virginia, everyone else
 * Frankfurt, as long as that region is loaded
 */
export const turbopufferRegionForContinent = (
    continent: string | undefined
): TurbopufferRegion => {
    const nearer: TurbopufferRegion =
        continent === "NA" || continent === "SA"
            ? "aws-us-east-1"
            : DEFAULT_TURBOPUFFER_REGION
    return LOADED_REGIONS.includes(nearer) ? nearer : DEFAULT_TURBOPUFFER_REGION
}

/** What a query needs to know about one namespace's rows */
export interface TurbopufferIndex {
    /** A spike: bump its suffix for a schema change instead of patching the schema in place */
    namespace: string
    /** Attributes returned with each row */
    attributes: readonly string[]
    /** Full-text attributes and their BM25 weights */
    textFields: readonly (readonly [string, number])[]
    /** Rows sharing this attribute are one result, like Algolia's `distinct` */
    distinctBy: string
    /** `Saturate` midpoint for `popularity` */
    popularityMidpoint: number
    /**
     * The order of rows without a query. It ends in `id`: turbopuffer orders
     * ties differently from one query to the next, and every page is cut from
     * its own query, so pages would otherwise repeat or skip rows.
     */
    browseRankBy: NamespaceQueryParams["rank_by"]
}

export const TURBOPUFFER_CHARTS_INDEX: TurbopufferIndex = {
    namespace: "owid-charts-spike-v5",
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
        "originalAvailableEntities",
        "titleVariant",
        "availableTabs",
        "chartConfigId",
        "explorerType",
        "isDataExplorer",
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
    // Featured-metric copies first, by their rank in the topic, as Algolia's
    // `11000 − ranking` score did
    browseRankBy: [
        ["isFM", "desc"],
        ["fmRank", "asc"],
        ["popularity", "desc"],
        ["id", "asc"],
    ],
    // The 82nd percentile of 7-day views on rows other than FM copies
    // (2026-11-30), the percentile the old score-based midpoint sat at. Most
    // charts get almost no views (median 1), so a median midpoint would
    // saturate nearly every chart. Results barely move between 18 and 37.
    popularityMidpoint: 37,
}

/**
 * Articles, data insights, topic, about and profile pages: one row per content
 * chunk, as in Algolia's pages index
 */
export const TURBOPUFFER_PAGES_INDEX: TurbopufferIndex = {
    namespace: "owid-pages-spike-v2",
    attributes: [
        "path",
        "type",
        "slug",
        "title",
        "excerpt",
        "excerptLong",
        "content",
        "authors",
        "tags",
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
    popularityMidpoint: 126,
}

/** The indexes by the name the CLIs and indexer take */
export const TURBOPUFFER_INDEXES = {
    charts: TURBOPUFFER_CHARTS_INDEX,
    pages: TURBOPUFFER_PAGES_INDEX,
} as const
export type TurbopufferIndexName = keyof typeof TURBOPUFFER_INDEXES

export const TURBOPUFFER_ARMS = ["T0", "T1", "T2", "T3", "T4"] as const
export type TurbopufferArm = (typeof TURBOPUFFER_ARMS)[number]

export const isTurbopufferArm = (value: string): value is TurbopufferArm =>
    (TURBOPUFFER_ARMS as readonly string[]).includes(value)

/** turbopuffer's rerank models that serve both our regions */
export const TURBOPUFFER_RERANK_MODELS = [
    "zeroentropy/zerank-2",
    "voyage/rerank-3",
    "voyage/rerank-3-lite",
] as const
export type TurbopufferRerankModel = (typeof TURBOPUFFER_RERANK_MODELS)[number]

export const isTurbopufferRerankModel = (
    value: string
): value is TurbopufferRerankModel =>
    (TURBOPUFFER_RERANK_MODELS as readonly string[]).includes(value)

export interface TurbopufferQuery {
    query: string
    arm: TurbopufferArm
    /** Filters every row must pass, e.g. from `chartFilters` */
    filters?: Filter[]
    /** Overrides the index's popularity midpoint */
    popularityMidpoint?: number
    popularityWeight?: number
    limit?: number
    /** Also match the query's synonyms from `synonyms.ts`, as Algolia does */
    expandSynonyms?: boolean
    /**
     * Synonyms only widen which rows match, without adding to their score, so
     * a row matching the query's own words ranks above one matching a synonym
     */
    synonymsMatchOnly?: boolean
    /** Rows passing `filter` score `weight` more, e.g. the reader's country's profiles */
    boost?: { filter: Filter; weight: number }
    /** Add T2's whole-query fuzzy match to T1 and to T3's text half */
    fuzzy?: boolean
    /** Rows each T3/T4 sub-query contributes to the fusion or rerank (default: `limit`) */
    poolSize?: number
    /** T4's rerank model */
    rerankModel?: TurbopufferRerankModel
    /** T4 asks the rerank model about the query with its synonyms in parentheses */
    rerankSynonyms?: boolean
    /**
     * T4 adds this weight times the row's saturated popularity to the rerank
     * model's score, so popularity breaks near-ties between relevant results
     */
    rerankPopularityWeight?: number
    /**
     * Text attributes to highlight the query's words in, each as a whole
     * (`none`) or as its best-matching sentence (`sentence`). Each row gets a
     * `<attribute>_highlight` with the text and the matched ranges.
     */
    highlight?: Partial<Record<string, "none" | "sentence">>
    /** Also highlight the words the query's last word starts with, as the text match matches them */
    highlightPrefix?: boolean
}

/** One highlighted fragment of a text attribute, as turbopuffer returns it */
export interface TurbopufferHighlight {
    text: string
    /** Where `text` sits in the attribute, in UTF-16 code units */
    fragment_range: [number, number]
    /** The matched words, in UTF-16 code units of the attribute */
    match_ranges: [number, number][]
}

/** The query shape and tuning switches, without the query and its filters */
export type TurbopufferTuning = Pick<
    TurbopufferQuery,
    | "arm"
    | "popularityMidpoint"
    | "expandSynonyms"
    | "fuzzy"
    | "poolSize"
    | "rerankModel"
    | "rerankSynonyms"
    | "rerankPopularityWeight"
>

let synonymMap: SynonymMap | undefined
const findSynonyms = (query: string): string[] => {
    synonymMap ??= buildSynonymMap()
    return findQuerySynonyms(query, synonymMap)
}
const querySynonyms = (query: string): string => findSynonyms(query).join(" ")

/** The query as T4's rerank model reads it */
function rerankQuery(params: TurbopufferQuery): string {
    const synonyms = params.rerankSynonyms ? findSynonyms(params.query) : []
    return synonyms.length > 0
        ? `${params.query} (${synonyms.join(", ")})`
        : params.query
}

/** Saturating 0–1 popularity, as the text half's `Saturate` term computes it */
const saturatedPopularity = (popularity: number, midpoint: number): number =>
    popularity / (popularity + midpoint)

/** One row per result, like Algolia's `distinct` */
const distinctLimit = (index: TurbopufferIndex, total: number): Limit => ({
    total,
    per: { attributes: [index.distinctBy], limit: 1 },
})

const bm25Terms = (
    index: TurbopufferIndex,
    query: string,
    lastAsPrefix = true
): RankByText[] =>
    index.textFields.map(([field, weight]): RankByText => {
        const clause: RankByText = [
            field,
            "BM25",
            query,
            { last_as_prefix: lastAsPrefix },
        ]
        return weight === 1 ? clause : ["Product", weight, clause]
    })

const tokenFilters = (index: TurbopufferIndex, query: string): Filter[] =>
    index.textFields.map(([field]): Filter => [
        field,
        "ContainsAnyToken",
        query,
        { last_as_prefix: true },
    ])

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
 * topic, record type and dataset filters, and which featured-metric (FM)
 * copies take part. FM copies are editorial picks for browsing a topic, so a
 * typed search leaves them out; the income-group-specific ones (an FM
 * restricted to, say, low-income countries) only show once a country is
 * selected.
 */
export function chartFilters({
    query = "",
    countries = [],
    requireAllCountries = false,
    topics = [],
    types = [],
    datasets = {},
}: {
    query?: string
    countries?: string[]
    requireAllCountries?: boolean
    /** Charts tagged with any of these topics */
    topics?: string[]
    /** Records of any of these types (chart, explorerView, multiDimView) */
    types?: string[]
    datasets?: ChartDatasetFilters
}): Filter[] {
    const filters: Filter[] = []
    if (countries.length > 0)
        filters.push(entityFilter(countries, requireAllCountries))
    else filters.push(["isIncomeGroupSpecificFM", "Eq", false])
    if (topics.length > 0) filters.push(["tags", "ContainsAny", topics])
    if (types.length > 0) filters.push(["type", "In", types])
    for (const [attribute, values] of Object.entries(datasets))
        if (values && values.length > 0)
            filters.push([attribute, "ContainsAny", values])
    if (query.trim()) filters.push(["isFM", "Eq", false])
    return filters
}

/** The pages index's filter on gdoc types */
export const pageTypeFilters = (pageTypes: string[]): Filter[] =>
    pageTypes.length > 0 ? [["type", "In", pageTypes]] : []

/**
 * The pages index's filters. Profiles list the countries they exist for;
 * other pages aren't tagged with countries, so a country filter keeps those
 * whose title or topic tags name every selected country, i.e. pages about the
 * country rather than ones mentioning it in passing ("Unlike Germany, …").
 */
export function pageFilters({
    pageTypes = [],
    countries = [],
    requireAllCountries = false,
    topic,
    pinnedFor,
}: {
    pageTypes?: string[]
    countries?: string[]
    requireAllCountries?: boolean
    topic?: string
    /** Featured viz: a normalized search the page must be pinned for */
    pinnedFor?: string
}): Filter[] {
    const filters = pageTypeFilters(pageTypes)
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
                        ["type", "Eq", "profile"],
                        entityFilter(countries, requireAllCountries),
                    ],
                ],
                [
                    "And",
                    [
                        ["type", "NotEq", "profile"],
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

/**
 * The `<attribute>_highlight` computed attributes a query asks for: the
 * attribute's best fragment by BM25 on the query, with the matched words'
 * ranges
 */
function highlightAttributes(
    params: TurbopufferQuery
): NamespaceQueryParams["compute_attributes"] {
    const entries = Object.entries(params.highlight ?? {})
    if (entries.length === 0 || !params.query.trim()) return undefined
    return Object.fromEntries(
        entries.map(([attribute, fragmentBy]) => [
            `${attribute}_highlight`,
            [
                "Highlight",
                attribute,
                {
                    fragment_by: fragmentBy,
                    fragment_limit: 1,
                    include_offsets: "utf-16",
                    rank_fragments_by: params.highlightPrefix
                        ? [
                              "$fragment",
                              "BM25",
                              params.query,
                              { last_as_prefix: true },
                          ]
                        : ["$fragment", "BM25", params.query],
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

/**
 * T0 BM25 only; T1 adds popularity; T2 adds a whole-query Fuzzy match on
 * `search_text`. Also builds T3's text half, like T1.
 */
function buildSingleQuery(
    index: TurbopufferIndex,
    params: TurbopufferQuery
): NamespaceQueryParams {
    const {
        arm,
        query,
        popularityMidpoint = index.popularityMidpoint,
        popularityWeight = 2,
        limit = 30,
    } = params
    const facetFilters = params.filters ?? []
    // Without text to match, list rows in the index's browse order (the most
    // popular first, as Algolia does)
    if (!query.trim())
        return {
            rank_by: index.browseRankBy,
            filters: combine(facetFilters),
            limit: distinctLimit(index, limit),
            include_attributes: [...index.attributes],
        }

    const terms = bm25Terms(index, query)
    const matchFilters = tokenFilters(index, query)
    // Synonyms match like the query's own words, without the prefix match
    const synonyms = params.expandSynonyms ? querySynonyms(query) : ""
    if (synonyms) {
        if (!params.synonymsMatchOnly)
            terms.push(...bm25Terms(index, synonyms, false))
        matchFilters.push(...tokenFilters(index, synonyms))
    }
    if (params.boost)
        terms.push(["Product", params.boost.weight, params.boost.filter])
    if (arm !== "T0")
        terms.push([
            "Product",
            popularityWeight,
            [
                "Saturate",
                ["Attribute", "popularity"],
                { midpoint: popularityMidpoint },
            ],
        ])
    if (arm === "T2" || params.fuzzy) {
        terms.push(fuzzyMatch(query))
        matchFilters.push(fuzzyMatch(query))
    }

    // BM25 alone scores non-matching rows zero, which drops them. A summed
    // popularity term gives every row a score, so the other arms keep out
    // rows that match neither a query token nor the fuzzy query.
    const filters = [...facetFilters]
    if (arm !== "T0") filters.push(["Or", matchFilters])

    return {
        rank_by: ["Sum", terms],
        filters: combine(filters),
        limit: distinctLimit(index, limit),
        include_attributes: [...index.attributes],
        compute_attributes: highlightAttributes(params),
    }
}

/**
 * T3: T1 and a vector query on `search_text`, fused with reciprocal rank
 * fusion. T4: the same two queries, with their candidates scored by a rerank
 * model on `search_text` instead. Every candidate comes back, since the two
 * halves can return different rows of one result (two chunks of one article),
 * which only collapse into one after the fusion or rerank.
 */
function buildHybridQuery(
    index: TurbopufferIndex,
    params: TurbopufferQuery
): NamespaceMultiQueryParams {
    const poolSize = params.poolSize ?? params.limit ?? 30
    const reranked = params.arm === "T4"
    // The rerank model reads `search_text`, which must come back from every query
    const include_attributes = reranked
        ? [...index.attributes, "search_text"]
        : [...index.attributes]
    return {
        queries: [
            {
                ...buildSingleQuery(index, { ...params, limit: poolSize }),
                include_attributes,
            },
            {
                rank_by: ["search_text", "ANN", ["Embed", params.query]],
                filters: combine(params.filters ?? []),
                limit: distinctLimit(index, poolSize),
                include_attributes,
                compute_attributes: highlightAttributes(params),
            },
        ],
        rerank_by: reranked
            ? {
                  model: params.rerankModel ?? TURBOPUFFER_RERANK_MODELS[0],
                  attribute: "search_text",
                  query: rerankQuery(params),
              }
            : ["RRF"],
        limit: 2 * poolSize,
    }
}

const blendsPopularity = (params: TurbopufferQuery): boolean =>
    params.arm === "T4" && (params.rerankPopularityWeight ?? 0) > 0

/** T4's rows re-sorted by model score plus weighted popularity */
function blendPopularity(
    rows: Row[],
    index: TurbopufferIndex,
    params: TurbopufferQuery
): Row[] {
    const weight = params.rerankPopularityWeight ?? 0
    const midpoint = params.popularityMidpoint ?? index.popularityMidpoint
    const score = (row: Row): number =>
        Number(row.$dist ?? 0) +
        weight * saturatedPopularity(Number(row.popularity ?? 0), midpoint)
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

/** One query or multi-query against a namespace, over plain `fetch` */
async function postQuery<TResponse>(
    apiKey: string,
    namespace: string,
    body: unknown,
    region: TurbopufferRegion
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
        }
    )
    if (!response.ok)
        throw new Error(
            `turbopuffer query failed: ${response.status} ${await response.text()}`
        )
    return (await response.json()) as TResponse
}

/**
 * Runs one arm over plain `fetch`, so it works in Cloudflare Functions as well
 * as in Node (the SDK depends on undici).
 */
export async function queryTurbopuffer(
    apiKey: string,
    index: TurbopufferIndex,
    params: TurbopufferQuery,
    region: TurbopufferRegion
): Promise<TurbopufferResult> {
    const hybrid =
        (params.arm === "T3" || params.arm === "T4") &&
        params.query.trim() !== ""
    const body = hybrid
        ? buildHybridQuery(index, params)
        : buildSingleQuery(index, params)
    const json = await postQuery<
        NamespaceQueryResponse | NamespaceMultiQueryResponse
    >(apiKey, index.namespace, body, region)
    const rows = ("results" in json ? json.results[0]?.rows : json.rows) ?? []
    return {
        rows: hybrid
            ? distinctRows(
                  blendsPopularity(params)
                      ? blendPopularity(rows, index, params)
                      : rows,
                  index
              ).slice(0, params.limit ?? 30)
            : rows,
        performance: json.performance,
        billing: json.billing,
    }
}

/** turbopuffer's most groups per query, above the ~2,000 pages a grouped count sees */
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
    region: TurbopufferRegion,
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
        region
    )
    return distinct
        ? (json.aggregation_groups?.length ?? 0)
        : Number(json.aggregations?.count ?? 0)
}
