/**
 * The turbopuffer search indexes (see baker/turbopuffer/readme.md): where
 * they live and how their rows group into results. Shared by the indexer and
 * the readers.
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

/** One namespace's rows */
export interface TurbopufferIndex {
    /** Bump its suffix for a schema change instead of patching the schema in place */
    namespace: string
    /** Rows sharing this attribute are one result, like Algolia's `distinct` */
    distinctBy: string
}

export const TURBOPUFFER_CHARTS_INDEX: TurbopufferIndex = {
    namespace: "owid-charts-v1",
    distinctBy: "chart_key",
}

/**
 * Articles, data insights, topic, about and profile pages: one row per content
 * chunk, as in Algolia's pages index
 */
export const TURBOPUFFER_PAGES_INDEX: TurbopufferIndex = {
    namespace: "owid-pages-v1",
    // A data insight and an article can share a slug (see #6591)
    distinctBy: "path",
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
