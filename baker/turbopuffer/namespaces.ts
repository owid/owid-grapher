import { createHash } from "node:crypto"
import { Turbopuffer, type AttributeSchema } from "@turbopuffer/turbopuffer"
import { ChartRecord, ChartRecordType, PageRecord } from "@ourworldindata/types"
import {
    DEFAULT_TURBOPUFFER_REGION,
    type TurbopufferRegion,
} from "@ourworldindata/utils"
import { TURBOPUFFER_API_KEY } from "../../settings/serverSettings.js"

const EMBEDDING_MODEL = "baai/bge-m3"
const SUBTITLE_CHARS_IN_SEARCH_TEXT = 300
const MAX_ID_BYTES = 64

export function getTurbopufferClient(
    region: TurbopufferRegion = DEFAULT_TURBOPUFFER_REGION
): Turbopuffer {
    if (!TURBOPUFFER_API_KEY) throw new Error("Missing TURBOPUFFER_API_KEY")
    return new Turbopuffer({ apiKey: TURBOPUFFER_API_KEY, region })
}

/** Charts' dates come from the DB as Dates despite ChartRecord's type; explorer views carry ISO strings */
const isoDate = (value: string | Date | undefined): string =>
    value instanceof Date ? value.toISOString() : (value ?? "")

// A type alias, not an interface, so it satisfies the SDK's indexed `Row` type
export type ChartRow = {
    id: string
    /** The record's `id` (e.g. `grapher/life-expectancy`), the key for grouping like Algolia's `distinct` */
    chart_key: string
    type: string
    slug: string
    queryParams: string
    title: string
    subtitle: string
    /** The chart's sources line, shown under its title */
    source: string
    variantName: string
    containerTitle: string
    tags: string[]
    availableEntities: string[]
    /** Featured-metric copies only: the chart's entities before the income-group filter, else [] */
    originalAvailableEntities: string[]
    titleVariant: string
    availableTabs: string[]
    chartConfigId: string
    explorerType: string
    /** ISO dates, which /api/search returns */
    publishedAt: string
    updatedAt: string
    /** Multi-dim views: shown as a data explorer, which the all-charts block previews differently */
    isDataExplorer: boolean
    datasetNamespaces: string[]
    datasetVersions: string[]
    datasetProducts: string[]
    datasetProducers: string[]
    /** A featured-metric copy: listed first when browsing its topic, left out of typed searches */
    isFM: boolean
    isIncomeGroupSpecificFM: boolean
    /** Title, variant, container, the start of the subtitle and tags: embedded, fuzzy-matched, and the text a reranker would score */
    search_text: string
    /** Log-scaled 7-day views, 0 to 1 (see `logScaledPopularity`); FM copies carry their chart's, without the boost */
    popularity: number
    /** An FM copy's rank among its topic's featured metrics (1 first); 0 on other rows */
    fmRank: number
    /** Start time (ms) of the indexing run that last wrote the row (upserted or patched it) */
    indexed_at: number
}

/** A schema entry for each row attribute plus the indexer's `content_hash`, so they can't drift; turbopuffer handles `id` */
type RowSchema<Row> = Record<
    keyof Omit<Row, "id"> | "content_hash",
    AttributeSchema
>

// Plurals and other word forms match, like Algolia's `ignorePlurals`
const STEMMED = { stemming: true }

/** Attributes that move on most runs: patched, not re-upserted (see `incremental.ts`) */
export const CHARTS_VOLATILE_ATTRIBUTES = [
    "popularity",
    "fmRank",
] as const satisfies readonly (keyof ChartRow)[]

export const CHARTS_SCHEMA: RowSchema<ChartRow> = {
    chart_key: "string",
    type: "string",
    slug: { type: "string", filterable: false },
    queryParams: { type: "string", filterable: false },
    title: { type: "string", full_text_search: STEMMED },
    subtitle: { type: "string", full_text_search: STEMMED },
    source: { type: "string", filterable: false },
    variantName: { type: "string", full_text_search: STEMMED },
    containerTitle: { type: "string", full_text_search: STEMMED },
    // Full-text attributes aren't filterable by default, but tags are also a topic filter
    tags: { type: "[]string", full_text_search: STEMMED, filterable: true },
    availableEntities: "[]string",
    originalAvailableEntities: { type: "[]string", filterable: false },
    titleVariant: { type: "string", filterable: false },
    availableTabs: { type: "[]string", filterable: false },
    chartConfigId: { type: "string", filterable: false },
    explorerType: { type: "string", filterable: false },
    publishedAt: { type: "string", filterable: false },
    updatedAt: { type: "string", filterable: false },
    isDataExplorer: { type: "bool", filterable: false },
    datasetNamespaces: "[]string",
    datasetVersions: "[]string",
    datasetProducts: "[]string",
    datasetProducers: "[]string",
    isFM: "bool",
    isIncomeGroupSpecificFM: "bool",
    search_text: {
        type: "string",
        embed: EMBEDDING_MODEL,
        fuzzy: true,
        filterable: false,
    },
    popularity: "float",
    fmRank: "uint",
    indexed_at: "uint",
    content_hash: { type: "string", filterable: false },
}

function rowId(objectID: string): string {
    if (Buffer.byteLength(objectID, "utf8") <= MAX_ID_BYTES) return objectID
    return `sha256-${createHash("sha256").update(objectID).digest("hex").slice(0, 48)}`
}

/**
 * Everything that says what a chart is about, for the embedding: a bare title
 * like "Population" embeds close to every query, so the vector half returned
 * such charts for queries nothing matches
 */
export function makeSearchText(record: ChartRecord): string {
    const { title, variantName, containerTitle, subtitle, tags } = record
    const parts = [
        variantName && variantName !== title
            ? `${title} (${variantName})`
            : title,
        containerTitle,
        (subtitle ?? "").slice(0, SUBTITLE_CHARS_IN_SEARCH_TEXT).trim(),
        tags.length > 0 ? `Topics: ${tags.join(", ")}` : undefined,
    ]
    return parts
        .filter((part): part is string => Boolean(part))
        .map((part) => part.replace(/\.$/, ""))
        .join(". ")
}

/**
 * `ln(1 + value) / ln(1 + max)`: 0 for no views, 1 for the index's most
 * viewed row. Views are heavy-tailed (most charts get a handful a week, a few
 * tens of thousands), and the log spreads them over the whole range, so
 * popularity needs no tuned midpoint and every query weighs it on one scale.
 * It's the formula of the analytics service's `analytics_popularity`.
 */
export const logScaledPopularity = (value: number, max: number): number =>
    max > 0 ? Math.log1p(Math.max(0, value)) / Math.log1p(max) : 0

/**
 * The records with each multi-dim view's `views_7d` counting only its own
 * views. The Algolia records give every view of a multi-dim that replaced an
 * explorer the explorer's busiest view count (its redirects carry no query
 * params), so all 920 views of population-and-demography outranked the
 * dedicated Population chart for "population". The cost: for its first week,
 * a just-migrated multi-dim's views rank as if they were new.
 */
export function withOwnViews(
    records: ChartRecord[],
    viewsByConfigId: ReadonlyMap<string, number>
): ChartRecord[] {
    return records.map((record) =>
        record.type === ChartRecordType.MultiDimView
            ? {
                  ...record,
                  views_7d:
                      viewsByConfigId.get(record.chartConfigId ?? "") ?? 0,
              }
            : record
    )
}

/**
 * One row per record. Featured-metric (FM) copies share their chart's
 * `chart_key`, so the distinct limit keeps one of the two.
 */
export function toChartRow(
    record: ChartRecord,
    {
        indexedAt,
        maxViews,
        fmRank = 0,
        boosted = false,
    }: {
        indexedAt: number
        /** The most 7-day views of any record in the index */
        maxViews: number
        /** An FM copy's rank among its topic's featured metrics */
        fmRank?: number
        /** The original chart of a featured metric with "boost in search" set */
        boosted?: boolean
    }
): ChartRow {
    return {
        id: rowId(record.objectID),
        chart_key: record.id,
        type: record.type,
        slug: record.slug,
        queryParams: record.queryParams ?? "",
        title: record.title,
        subtitle: record.subtitle ?? "",
        source: record.source ?? "",
        variantName: record.variantName ?? "",
        containerTitle: record.containerTitle ?? "",
        tags: record.tags,
        availableEntities: record.availableEntities,
        originalAvailableEntities: record.originalAvailableEntities ?? [],
        titleVariant: record.titleVariant ?? "",
        availableTabs: record.availableTabs,
        chartConfigId: record.chartConfigId ?? "",
        explorerType:
            "explorerType" in record ? String(record.explorerType) : "",
        publishedAt: isoDate(record.publishedAt),
        updatedAt: isoDate(record.updatedAt),
        isDataExplorer:
            "isDataExplorer" in record && record.isDataExplorer === true,
        datasetNamespaces: record.datasetNamespaces,
        datasetVersions: record.datasetVersions,
        datasetProducts: record.datasetProducts,
        datasetProducers: record.datasetProducers,
        isFM: record.isFM,
        isIncomeGroupSpecificFM: record.isIncomeGroupSpecificFM,
        search_text: makeSearchText(record),
        // Views rather than Algolia's `score`, whose weights and offsets were
        // set by hand (see readme.md, "Popularity and featured metrics").
        // A hack, kept from Algolia: the admin's "boost in search" ranks a
        // chart like the index's most viewed one, whatever its views. It
        // exists so "gdp" suggests the GDP chart first (#6493).
        popularity: boosted
            ? 1
            : logScaledPopularity(record.views_7d, maxViews),
        fmRank,
        indexed_at: indexedAt,
    }
}

export type PageRow = {
    id: string
    /** The page's path, the key for grouping its chunks like Algolia's `distinct` */
    path: string
    type: string
    slug: string
    title: string
    excerpt: string
    /** One chunk of the page's text, up to 1,000 characters */
    content: string
    tags: string[]
    authors: string[]
    date: string
    modifiedDate: string
    thumbnailUrl: string
    /** Topic pages: the longer excerpt's paragraphs */
    excerptLong: string[]
    /** Profiles: the entities the profile exists for */
    availableEntities: string[]
    /** Featured viz: the normalized searches the page is pinned for */
    pinnedForSearches: string[]
    /** Topic pages: the titles of the topic's top charts (see topChartTitlesByTopic) */
    chartTitles: string[]
    /** Title, excerpt, this chunk and a topic page's chart titles: embedded, fuzzy-matched, and the text the rerank model scores */
    search_text: string
    /** The record score (1,000 × importance + 7-day views), log-scaled to 0–1 like charts' views */
    popularity: number
    indexed_at: number
}

export const PAGES_VOLATILE_ATTRIBUTES = [
    "popularity",
] as const satisfies readonly (keyof PageRow)[]

export const PAGES_SCHEMA: RowSchema<PageRow> = {
    path: "string",
    type: "string",
    slug: { type: "string", filterable: false },
    title: { type: "string", full_text_search: STEMMED },
    excerpt: { type: "string", full_text_search: STEMMED },
    content: { type: "string", full_text_search: STEMMED },
    tags: { type: "[]string", full_text_search: STEMMED, filterable: true },
    authors: { type: "[]string", full_text_search: true },
    date: { type: "string", filterable: false },
    modifiedDate: { type: "string", filterable: false },
    thumbnailUrl: { type: "string", filterable: false },
    excerptLong: { type: "[]string", filterable: false },
    availableEntities: "[]string",
    pinnedForSearches: "[]string",
    chartTitles: { type: "[]string", full_text_search: STEMMED },
    search_text: {
        type: "string",
        embed: EMBEDDING_MODEL,
        fuzzy: true,
        filterable: false,
    },
    popularity: "float",
    indexed_at: "uint",
    content_hash: { type: "string", filterable: false },
}

export function toPageRow(
    record: PageRecord,
    {
        indexedAt,
        maxScore,
        chartTitles = [],
    }: {
        indexedAt: number
        /** The highest record score in the index */
        maxScore: number
        /** A topic page's top chart titles (see topChartTitlesByTopic) */
        chartTitles?: string[]
    }
): PageRow {
    const excerpt = record.excerpt ?? ""
    const text = [record.title, excerpt, record.content]
        .filter(Boolean)
        .map((part) => part.trim().replace(/\.$/, ""))
        .join(". ")
    return {
        id: rowId(record.objectID),
        path: record.path,
        type: record.type,
        slug: record.slug,
        title: record.title,
        excerpt,
        content: record.content,
        tags: record.tags ?? [],
        authors: record.authors ?? [],
        date: record.date ?? "",
        modifiedDate: record.modifiedDate ?? "",
        thumbnailUrl: record.thumbnailUrl,
        excerptLong: record.excerptLong ?? [],
        availableEntities: record.availableEntities ?? [],
        pinnedForSearches: record.pinnedForSearches ?? [],
        chartTitles,
        search_text:
            chartTitles.length > 0
                ? `${text}. Charts: ${chartTitles.join("; ")}`
                : text,
        popularity: logScaledPopularity(record.score, maxScore),
        indexed_at: indexedAt,
    }
}

/** How many chart titles a topic page's rows carry */
export const CHART_TITLES_PER_TOPIC = 10

/**
 * The titles of each topic's top charts, by topic (tag) name: its featured
 * metrics in their order, then its most popular charts, each title once.
 *
 * Topic pages are mostly charts and key indicators whose text isn't indexed,
 * so their own text often lacks the words a search for them uses: "gdp"
 * appears nowhere in the Economic Growth page's text. Their charts' titles
 * ("GDP per capita") say what a topic page covers, so its rows carry them,
 * for the text match, the vector search and the rerank alike.
 */
export function topChartTitlesByTopic(
    rows: Pick<ChartRow, "title" | "tags" | "isFM" | "fmRank" | "popularity">[]
): Map<string, string[]> {
    // An FM copy's only tag is the topic it's featured in, and its rank is
    // its rank there; other rows count for each of their tags
    const ordered = [
        ...rows.filter((row) => row.isFM).sort((a, b) => a.fmRank - b.fmRank),
        ...rows
            .filter((row) => !row.isFM)
            .sort((a, b) => b.popularity - a.popularity),
    ]
    const titlesByTopic = new Map<string, Set<string>>()
    for (const row of ordered) {
        for (const tag of row.tags) {
            const titles = titlesByTopic.get(tag) ?? new Set<string>()
            if (titles.size < CHART_TITLES_PER_TOPIC) titles.add(row.title)
            titlesByTopic.set(tag, titles)
        }
    }
    return new Map(
        [...titlesByTopic].map(([topic, titles]) => [topic, [...titles]])
    )
}

/** A row of either namespace, as the indexer handles it */
export type IndexRow = ChartRow | PageRow

/**
 * Keeps one row per id, the last one, which is what Algolia ends up with,
 * since turbopuffer rejects a write that holds an id twice. Two featured
 * metrics whose URLs differ only in the order of their query parameters
 * make the same record.
 */
export function uniqueById<T extends { id: string }>(
    rows: T[]
): { rows: T[]; duplicateIds: string[] } {
    const byId = new Map<string, T>()
    const duplicateIds: string[] = []
    for (const row of rows) {
        if (byId.has(row.id)) duplicateIds.push(row.id)
        byId.set(row.id, row)
    }
    return { rows: [...byId.values()], duplicateIds }
}
