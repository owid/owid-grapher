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

/** Where Cloudflare runs a request, and where it places the reader (`request.cf`) */
export interface ReaderLocation {
    /** The data center running the function, as an IATA code such as "FRA" */
    colo?: string
    /** Decimal degrees; Cloudflare sends them as strings such as "50.11" */
    latitude?: string | number
    longitude?: string | number
    /** ISO 3166-1 alpha-2 code */
    country?: string
    /** NA, SA, EU, AF, AS, OC or AN */
    continent?: string
}

/** Where each region's data centers are, as [latitude, longitude] */
const REGION_COORDINATES: Record<TurbopufferRegion, readonly [number, number]> =
    {
        "aws-eu-central-1": [50.11, 8.68], // Frankfurt
        "aws-us-west-2": [45.84, -119.7], // Boardman, Oregon
    }

/**
 * Head start Oregon gets over Frankfurt when comparing distances. The cables
 * across the Pacific run nearly straight, while traffic from East Asia to
 * Europe goes the long way round, so by distance alone Hong Kong, Shanghai,
 * Taipei, Seoul and Manila would pick Frankfurt even though Oregon answers
 * them ~100 ms sooner (~100–130 ms against 200+). 2,000 km flips those and
 * leaves Singapore, India and the rest of Southeast Asia with Frankfurt.
 */
const OREGON_HEAD_START_KM = 2000

const EARTH_RADIUS_KM = 6371

/** Great-circle distance in km (haversine) */
function distanceKm(
    [lat1, lon1]: readonly [number, number],
    [lat2, lon2]: readonly [number, number]
): number {
    const rad = Math.PI / 180
    const dLat = (lat2 - lat1) * rad
    const dLon = (lon2 - lon1) * rad
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2
    return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a))
}

function readerCoordinates(
    location: ReaderLocation | undefined
): [number, number] | undefined {
    const lat = Number.parseFloat(String(location?.latitude))
    const lon = Number.parseFloat(String(location?.longitude))
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return
    return [lat, lon]
}

/**
 * A set of space-separated data center codes. Marked pure where it's called,
 * so the site bundle, which imports this module but not the region picker,
 * leaves the lists out.
 */
function coloSet(codes: string): ReadonlySet<string> {
    return new Set(codes.trim().split(/\s+/))
}

/**
 * Cloudflare data centers (`request.cf.colo`) by the turbopuffer region they're
 * nearer. Oregon: those Cloudflare's status page lists under North America,
 * Latin America & the Caribbean and Oceania, and East Asia's (China, Hong
 * Kong, Japan, Macau, Mongolia, the Philippines, South Korea, Taiwan, Guam).
 * Frankfurt: Europe, Africa, the Middle East and the rest of Asia. Built in
 * December 2026 from https://www.cloudflarestatus.com/api/v2/components.json;
 * a data center opened since is in neither list and falls back to where
 * Cloudflare places the reader.
 */
const COLOS_NEARER_OREGON = /* @__PURE__ */ coloSet(
    `
    ABQ ACX ADL AKL ANC ARI ARU ASU ATL AUS AVA BAQ BEL BGI BGR BNA BNE BOG
    BOS BSB CAN CAW CBR CEB CFC CGB CGD CGO CGY CHC CKG CLE CLO CLT CMH CNF
    COR CRK CSX CTU CVG CWB CZX DEN DFW DLC DTW EWR EZE FLN FOC FOR FSD FUK
    FUO GDL GEO GIG GND GRU GUA GUM GYE GYN HAK HBA HGH HKG HNL HYN IAD IAH
    ICN IND JAX JDO JOI JXG KHH KHN KIN KIX KMG KWE LAS LAX LHW LIM LPB LYA
    MAO MCI MDE MEL MEM MEX MFM MIA MNL MSP MTY NOU NQN NRT NVT OKA OKC OMA
    ORD ORF PBM PDX PER PHL PHX PIT PKX PMW POA POS PPT PTY QRO QWJ RAO RDU
    REC RIC SAN SAP SAT SCL SDQ SEA SFO SHA SJC SJK SJO SJP SJU SJW SLC SMF
    SOD SSA STI STL SUV SYD SZX TAO TEN TGU TLH TNA TPA TPE TYN UDI UIO ULN
    VCP VIX WLG WUH XAP XFN XIY YHZ YUL YVR YWG YXE YYC YYZ
`
)
const COLOS_NEARER_FRANKFURT = /* @__PURE__ */ coloSet(
    `
    AAE ABJ ACC ADB ADD AGR AIP AKX ALA ALG AMD AMM AMS ARN ASK ATH BAH BBI
    BCN BDQ BEG BEY BGW BKK BLR BOD BOM BRU BSR BTS BUD BWN CAI CCU CDG CGK
    CGP CJB CMB CNN CNX COK CPH CPT CZL DAC DAD DAR DEL DKR DLA DME DMM DOH
    DPS DUB DUR DUS DXB DYU EBB EBL EVN FCO FIH FRA FRU GBE GOT GVA GYD HAM
    HAN HEL HFA HRE HYD ISB IST ISU IXC JAI JED JHB JIB JNB JOG JRG KBP KCH
    KEF KGL KHI KIV KNU KTM KUL KWI LAD LCA LED LHE LHR LIS LJU LLK LLW LOS
    LUH LUN LUX LYS MAA MAD MAN MBA MCT MLA MLE MLG MPM MRS MRU MSQ MUC MXP
    NAG NBO NJF NQZ ORN OSL OTP OUA PAT PBH PMO PNH PNQ PRG PRN RIX RUH RUN
    SGN SIN SKG SKP SOF STR TBS TEZ TIA TLL TLV TNR TUN TXL UDR URT VIE VNO
    VTE WAW WDH WRO XNH ZAG ZDM ZRH
`
)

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

/** Where Cloudflare places the reader: their coordinates, else continent and country */
function readerNearOregon(location: ReaderLocation | undefined): boolean {
    const coordinates = readerCoordinates(location)
    return coordinates
        ? distanceKm(coordinates, REGION_COORDINATES["aws-us-west-2"]) -
              OREGON_HEAD_START_KM <
              distanceKm(coordinates, REGION_COORDINATES["aws-eu-central-1"])
        : CONTINENTS_NEARER_OREGON.has(location?.continent ?? "") ||
              COUNTRIES_NEARER_OREGON.has(location?.country ?? "")
}

/**
 * The configured regions in the order a request should try them: the nearer
 * of Frankfurt and Oregon first, then the others as fallbacks. The query
 * leaves from the Cloudflare data center running the function, so that
 * decides (`COLOS_NEARER_OREGON`). It differs from where the reader is for
 * clients behind a VPN or a cloud host: a bot placed in the US but served
 * from Frankfurt otherwise crossed the Atlantic on every query. A data center
 * missing from the lists falls back to the reader's coordinates, by
 * great-circle distance with Oregon's head start for the Pacific
 * (`OREGON_HEAD_START_KM`), and without coordinates to continent and country.
 *
 * Still a static guess: a cleaner one would pick by measured latency, e.g. a
 * running average of each region's response time per data center.
 */
export function turbopufferRegionsForReader(
    location: ReaderLocation | undefined,
    regions: readonly TurbopufferRegion[]
): TurbopufferRegion[] {
    const colo = location?.colo?.trim().toUpperCase() ?? ""
    const nearOregon = COLOS_NEARER_OREGON.has(colo)
        ? true
        : COLOS_NEARER_FRANKFURT.has(colo)
          ? false
          : readerNearOregon(location)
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
     * Unstemmed copies of text fields, by field, that the last word also
     * matches as a prefix where a query needs every word (`requireWords`,
     * `textScore: "allWords"`)
     */
    unstemmedFields?: Readonly<Record<string, string>>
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
        "originalAvailableEntities",
        "availableTabs",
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
    // Featured-metric copies first, by their rank in the topic, as Algolia's
    // `11000 − ranking` score did
    browseRankBy: [
        ["isFM", "desc"],
        ["fmRank", "asc"],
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
        "content",
        "authors",
        "date",
        "modifiedDate",
        "thumbnailUrl",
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
    /**
     * Match only rows with every query word (the last as a prefix) or a
     * synonym of it, as Algolia does, or with all but one of them, rather
     * than any one word
     */
    requireWords?: "all" | "allButOne"
    /**
     * Rows with the last word whole (or a synonym of it), not only as the
     * start of a longer word, score this much more: "usa" prefers "United
     * States" to "usage", "ai" "Artificial Intelligence" to "Air pollution"
     */
    wholeLastWordWeight?: number
    /**
     * Also match a one-word query within one typo; a longer query's typos are
     * left to its other words and, with `rerank`, the vector half
     */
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
     * match matches them (the last word as a prefix). Each row gets an
     * `<attribute>_highlight` with the attribute's text and the matched ranges.
     */
    highlight?: readonly string[]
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
 * Each query word's match on a field: the word (the last as a prefix) or a
 * synonym of a phrase the word is part of, so "energy uk" finds "Energy in
 * the United Kingdom". Each word is a clause of its own, as in
 * `splitLastWord`.
 */
function wordMatches(
    index: TurbopufferIndex,
    field: string,
    query: string
): Filter[] {
    const words = findWordSynonyms(query, getSynonymMap())
    // A prefix matches only the start of a stemmed word's stem, so the last
    // word also matches the field as typed: "populat" starts no word of
    // "popul" ("population" stemmed) but starts "population"
    const prefixFields = [field, index.unstemmedFields?.[field]].filter(
        (name): name is string => name !== undefined
    )
    return words.map(({ word, synonyms }, i): Filter => [
        "Or",
        [
            ...(i === words.length - 1
                ? prefixFields.map((name): Filter => [
                      name,
                      "ContainsAnyToken",
                      word,
                      { last_as_prefix: true },
                  ])
                : // A token sequence, since a token filter can match as a
                  // prefix (see `synonymFilters`): "per" finding "Peru"
                  [[field, "ContainsTokenSequence", word] as Filter]),
            ...synonyms.map((synonym): Filter => [
                field,
                "ContainsTokenSequence",
                synonym,
            ]),
        ],
    ])
}

/** Rows with a text field that matches every query word, or all but one */
const wordsFilter = (
    index: TurbopufferIndex,
    query: string,
    words: "all" | "allButOne" = "all"
): Filter => [
    "Or",
    index.textFields.flatMap(([field]): Filter[] => {
        const matches = wordMatches(index, field, query)
        if (words === "all" || matches.length < 2) return [["And", matches]]
        return matches.map((_, skipped): Filter => [
            "And",
            matches.filter((_, i) => i !== skipped),
        ])
    }),
]

/** Rows with the query's last word whole, or a synonym of it */
function wholeLastWordFilter(index: TurbopufferIndex, query: string): Filter {
    const words = findWordSynonyms(query, getSynonymMap())
    const { word, synonyms } = words[words.length - 1]
    return [
        "Or",
        index.textFields.flatMap(([field]) =>
            [word, ...synonyms].map((phrase): Filter => [
                field,
                "ContainsTokenSequence",
                phrase,
            ])
        ),
    ]
}

/**
 * Whether the query is in Latin script, the only one a fuzzy match is for:
 * every row's `search_text` is in English, so a query in another script
 * matches nothing fuzzily, and turbopuffer then spends seconds on it
 * (Cyrillic and Greek queries of 15–60 characters took 0.9–4.7 s instead of
 * ~0.15 s, December 2026). The vector half still finds what such a query means.
 */
const isLatinScript = (query: string): boolean =>
    /^[\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]*$/u.test(query)

/**
 * Whether the query is a single word, the only kind a fuzzy match helps.
 * turbopuffer matches the whole query as one string, so its cost grows with
 * the query's length: it added 0.6–1.6 s of server time to a query of several
 * words or a long slug (production, December 2026). Without it, 16 of 18
 * queries of several words found the same top 10 charts, typos included
 * ("life expectncy", "obeisty rate"), since their other words and the vector
 * half find them. Hyphens and underscores split words too, so a pasted slug
 * counts as several.
 */
const isOneWord = (query: string): boolean =>
    query.trim().split(/[\s_-]+/).length === 1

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

/**
 * The charts index's filters, as the Algolia index's facet filters: country
 * and topic filters, and which featured-metric (FM) copies take part. FM
 * copies are editorial picks for browsing a topic, so a typed search leaves
 * them out; the income-group-specific ones (an FM restricted to, say,
 * low-income countries) only show once a country is selected.
 */
export function chartFilters({
    query = "",
    countries = [],
    requireAllCountries = false,
    topics = [],
}: {
    query?: string
    countries?: string[]
    requireAllCountries?: boolean
    /** Charts tagged with any of these topics */
    topics?: string[]
}): Filter[] {
    const filters: Filter[] = []
    if (countries.length > 0)
        filters.push(entityFilter(countries, requireAllCountries))
    else filters.push(["isIncomeGroupSpecificFM", "Eq", false])
    if (topics.length > 0) filters.push(["tags", "ContainsAny", topics])
    if (query.trim()) filters.push(["isFM", "Eq", false])
    return filters
}

/**
 * The pages index's filters: any of the gdoc types, a topic tag, and for
 * featured viz, the search a page is pinned for
 */
export function pageFilters({
    pageTypes = [],
    topic,
    pinnedFor,
}: {
    pageTypes?: readonly string[]
    topic?: string
    /** A search normalized by `normalizePinnedSearch` */
    pinnedFor?: string
}): Filter[] {
    const filters: Filter[] = []
    if (pageTypes.length > 0) filters.push(["type", "In", [...pageTypes]])
    if (topic) filters.push(["tags", "Contains", topic])
    if (pinnedFor) filters.push(["pinnedForSearches", "Contains", pinnedFor])
    return filters
}

/** The `<attribute>_highlight` attributes a query asks for, each the whole attribute */
function highlightAttributes(
    params: TurbopufferQuery
): NamespaceQueryParams["compute_attributes"] {
    if (!params.highlight?.length || !params.query.trim()) return undefined
    return Object.fromEntries(
        params.highlight.map((attribute) => [
            `${attribute}_highlight`,
            [
                "Highlight",
                attribute,
                {
                    fragment_by: "none",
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
            include_attributes: [...index.attributes],
        }

    const text = textClauses(index, query, { lastAsPrefix: true })
    const terms: RankByText[] =
        params.textScore === "allWords"
            ? [["Product", 1, wordsFilter(index, query)]]
            : text.terms
    const matchFilters = params.requireWords
        ? [wordsFilter(index, query, params.requireWords)]
        : text.filters
    // Synonyms match like the query's own words, without the prefix match
    const synonyms = querySynonyms(query)
    if (synonyms.length > 0) {
        const synonymClauses = textClauses(index, synonyms.join(" "), {
            lastAsPrefix: false,
        })
        if (!params.synonymsMatchOnly && params.textScore !== "allWords")
            terms.push(...synonymClauses.terms)
        // wordsFilter already takes each word's synonyms
        if (!params.requireWords)
            matchFilters.push(...synonymFilters(index, synonyms))
    }
    if (params.boost)
        terms.push(["Product", params.boost.weight, params.boost.filter])
    if (params.wholeLastWordWeight)
        terms.push([
            "Product",
            params.wholeLastWordWeight,
            wholeLastWordFilter(index, query),
        ])
    terms.push(["Product", popularityWeight, POPULARITY])
    if (params.fuzzy && isOneWord(query) && isLatinScript(query)) {
        terms.push(fuzzyMatch(query.trim()))
        matchFilters.push(fuzzyMatch(query.trim()))
    }

    return {
        rank_by: ["Sum", terms],
        // The popularity term gives every row a score, so rows that match
        // neither a query word nor the fuzzy query are filtered out
        filters: combine([...facetFilters, ["Or", matchFilters]]),
        limit: distinctLimit(index, limit),
        include_attributes: [...index.attributes],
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
    /** The region that answered: the first one, unless it failed or was slow */
    region: TurbopufferRegion
    /**
     * How many regions the query was sent to: 1, or more when the first
     * failed or was slow and another was asked too (see postQuery)
     */
    regionsAsked: number
}

/**
 * How long a query waits for a region before also asking the next one, and
 * taking whichever answers first. Healthy searches answer well within it
 * (p95 ~0.8 s from Oregon, ~0.4 s from Frankfurt, December 2026), but ~0.4%
 * of queries hung for 3–10 s in one region, while the same query took ~0.2 s
 * in the other. The cost is a duplicate query for those few. On 18 December
 * 2026 it fired far more often: ~9% of queries that started in Frankfurt
 * (turbopuffer's own time 1–2.3 s on a hot cache), ~6% of all; the trace's
 * search.tpuf_hedged and its time breakdown track it.
 */
export const TURBOPUFFER_HEDGE_MS = 1_500

/**
 * How long any region gets before its query counts as failed, the last one
 * included. A region that's down usually fails at once (no connection, a
 * 5xx), so this is for one that takes the query and hangs.
 */
export const TURBOPUFFER_REGION_TIMEOUT_MS = 10_000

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
    signal: AbortSignal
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
 * One query or multi-query against a namespace, answered by the first region
 * that can. turbopuffer doesn't replicate between regions, so each holds its
 * own copy of the namespace (the indexer writes every region). The next
 * region is asked as soon as one fails, or alongside it once it has taken
 * `TURBOPUFFER_HEDGE_MS`; the first answer wins and the other query is
 * aborted.
 */
async function postQuery<TResponse>(
    apiKey: string,
    namespace: string,
    body: NamespaceQueryParams | NamespaceMultiQueryParams,
    regions: readonly TurbopufferRegion[]
): Promise<{
    json: TResponse
    region: TurbopufferRegion
    regionsAsked: number
}> {
    if (regions.length === 0) throw new Error("No turbopuffer region to query")
    return new Promise((resolve, reject) => {
        const inFlight = new Set<AbortController>()
        const timers = new Set<ReturnType<typeof setTimeout>>()
        let next = 0
        let settled = false
        let lastError: unknown

        const settle = (): void => {
            settled = true
            for (const timer of timers) clearTimeout(timer)
            for (const controller of inFlight) controller.abort()
        }

        const ask = (): void => {
            if (settled || next >= regions.length) return
            const region = regions[next++]
            const controller = new AbortController()
            inFlight.add(controller)
            const timeout = setTimeout(
                () =>
                    controller.abort(
                        new Error(
                            `turbopuffer query timed out in ${region} after ${TURBOPUFFER_REGION_TIMEOUT_MS} ms`
                        )
                    ),
                TURBOPUFFER_REGION_TIMEOUT_MS
            )
            const hedge = setTimeout(ask, TURBOPUFFER_HEDGE_MS)
            timers.add(timeout).add(hedge)

            postQueryInRegion<TResponse>(
                apiKey,
                namespace,
                body,
                region,
                controller.signal
            ).then(
                (json) => {
                    if (settled) return
                    settle()
                    resolve({ json, region, regionsAsked: next })
                },
                (error: unknown) => {
                    clearTimeout(timeout)
                    clearTimeout(hedge)
                    inFlight.delete(controller)
                    if (settled) return
                    const retryable =
                        !(error instanceof TurbopufferQueryError) ||
                        isRegionFailure(error.status)
                    if (!retryable) {
                        settle()
                        reject(error)
                        return
                    }
                    lastError = error
                    if (next < regions.length) {
                        console.warn(
                            `turbopuffer: ${region} failed, trying ${regions[next]}: ${error instanceof Error ? error.message : String(error)}`
                        )
                        ask()
                    } else if (inFlight.size === 0) {
                        settle()
                        reject(lastError)
                    }
                }
            )
        }

        ask()
    })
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
    const { json, region, regionsAsked } = await postQuery<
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
        region,
        regionsAsked,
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
    const { json } = await postQuery<NamespaceQueryResponse>(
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
