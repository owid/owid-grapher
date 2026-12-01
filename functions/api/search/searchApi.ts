import {
    Filter,
    ChartRecordType,
    SearchChartHit,
    OwidGdocType,
    SearchHitHighlights,
} from "@ourworldindata/types"
import { getCanonicalUrl } from "@ourworldindata/components"

/**
 * Error thrown when the client provides invalid search parameters (e.g. an
 * out-of-range hitsPerPage). The API handler uses this to distinguish
 * user-facing validation errors (→ 400, no Sentry) from unexpected failures
 * (→ 500, report to Sentry).
 */
export class SearchValidationError extends Error {
    constructor(message: string) {
        super(message)
        this.name = "SearchValidationError"
    }
}

/** A chart hit as the API returns it, with its URL */
export type EnrichedSearchChartHit = SearchChartHit

/** A page hit as the API returns it, with its URL */
export type EnrichedSearchPageHit = {
    title: string
    slug: string
    type: string
    thumbnailUrl?: string
    date?: string
    content?: string
    authors?: string[]
    excerpt?: string
    excerptLong?: string[]
    availableEntities?: string[]
    url: string
} & SearchHitHighlights

export interface SearchState {
    query: string
    filters: Filter[]
    requireAllCountries: boolean
}

export interface SearchApiResponse {
    query: string
    results: EnrichedSearchChartHit[]
    nbHits: number
    page: number
    nbPages: number
    hitsPerPage: number
}

export interface SearchPagesApiResponse {
    query: string
    results: EnrichedSearchPageHit[]
    nbHits: number
    offset: number
    length: number
}

export function chartHitUrl(
    hit: { type: string; slug: string; queryParams?: string },
    baseUrl: string
): string {
    const queryParams = hit.queryParams || ""
    switch (hit.type) {
        case ChartRecordType.ExplorerView:
            return `${baseUrl}/explorers/${hit.slug}${queryParams}`
        case ChartRecordType.MultiDimView:
            return `${baseUrl}/grapher/${hit.slug}${queryParams}`
        default:
            // Regular charts carry no query params
            return `${baseUrl}/grapher/${hit.slug}`
    }
}

// Minimal set of attributes needed for page search
export const PAGE_ATTRIBUTES = [
    "title",
    "thumbnailUrl",
    "date",
    "slug",
    "type",
    "content",
    "authors",
    "modifiedDate",
]

/** What type=pages searches without a `pageTypes` param: the site's writing section */
export const DEFAULT_PAGE_TYPES = ["article", "about-page"]

/**
 * A page hit's URL from its slug and type: gdoc types bake to different path
 * prefixes (data insights to /data-insights/, profiles to /profile/), and
 * getCanonicalUrl is what the baker itself uses.
 */
export function pageHitUrl(
    hit: { slug: string; type: string },
    baseUrl: string
): string {
    return getCanonicalUrl(baseUrl, {
        slug: hit.slug,
        content: { type: hit.type as OwidGdocType },
    })
}
