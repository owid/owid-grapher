import { MultiDimDimensionChoices } from "@ourworldindata/types"
import {
    extractMultiDimChoicesFromSearchParams,
    MultiDimDataPageConfig,
    omitNotApplicableDimensions,
    queryParamsToStr,
} from "@ourworldindata/utils"

// Source path must start with /grapher/ or /explorers/ followed by a slug.
const SOURCE_PATH_PATTERN = /^\/(grapher|explorers)\/.+$/
const INVALID_SOURCE_PATH_MESSAGE =
    "Source path must start with /grapher/ or /explorers/."
const GRAPHER_QUERY_PARAMS_MESSAGE =
    "Query params are only supported for /explorers/ sources, not /grapher/."
const GRAPHER_PREFIX = "/grapher/"
const DUMMY_ORIGIN = "https://example.invalid"

export type ParsedRedirectSource =
    | { success: true; path: string; params: Record<string, string> }
    | { success: false; error: string }

function parseHttpUrl(input: string): URL | null {
    let url: URL
    try {
        url = new URL(input.trim(), DUMMY_ORIGIN)
    } catch {
        return null
    }
    return url.protocol === "https:" || url.protocol === "http:" ? url : null
}

/**
 * Parses and validates a redirect source (full HTTP(S) URL or relative path
 * like "/grapher/foo" or "/explorers/bar?tab=map") into its pathname and
 * query-param match conditions.
 */
export function parseRedirectSource(input: string): ParsedRedirectSource {
    if (!input.trim()) {
        return { success: false, error: "Please provide a source path." }
    }
    const url = parseHttpUrl(input)
    if (!url) return { success: false, error: INVALID_SOURCE_PATH_MESSAGE }
    const path = url.pathname.replace(/\/+$/, "")
    const params = Object.fromEntries(url.searchParams)
    if (!SOURCE_PATH_PATTERN.test(path)) {
        return { success: false, error: INVALID_SOURCE_PATH_MESSAGE }
    }
    if (path.startsWith(GRAPHER_PREFIX) && Object.keys(params).length > 0) {
        return { success: false, error: GRAPHER_QUERY_PARAMS_MESSAGE }
    }
    return { success: true, path, params }
}

export type ParsedRedirectTarget =
    | {
          success: true
          /** Null when the URL targets the top-level multi-dim (no dimension params). */
          dimensions: MultiDimDimensionChoices | null
      }
    | { success: false; error: string }

/**
 * Parses and validates a pasted target URL (full or relative) against the given
 * multi-dim. URLs without dimension query params target the top-level multi-dim
 * (`dimensions: null`); non-dimension Grapher params such as `country` or `tab`
 * are ignored.
 */
export function parseRedirectTarget(
    input: string,
    slug: string,
    config: MultiDimDataPageConfig
): ParsedRedirectTarget {
    if (!input.trim()) {
        return { success: false, error: "Please provide a target." }
    }
    const url = parseHttpUrl(input)
    if (!url) return { success: false, error: "Please provide a valid URL." }

    const expectedPath = `${GRAPHER_PREFIX}${slug}`
    if (url.pathname.replace(/\/+$/, "") !== expectedPath) {
        return {
            success: false,
            error: `URL must point to ${expectedPath}.`,
        }
    }

    const urlChoices = extractMultiDimChoicesFromSearchParams(
        url.searchParams,
        config
    )
    const hasDimensionChoice = Object.values(urlChoices).some(
        (value) => value !== ""
    )
    if (!hasDimensionChoice) {
        return { success: true, dimensions: null }
    }

    const { selectedChoices } = config.filterToAvailableChoices(urlChoices, {
        mode: "fill-unspecified",
    })
    const view = config.findViewByDimensions(selectedChoices)
    if (!view) {
        return {
            success: false,
            error: "No view matches the dimensions in this URL.",
        }
    }
    return { success: true, dimensions: view.dimensions }
}

/** Formats the canonical relative path for a multi-dim redirect target. */
export function formatRedirectTargetPath(
    slug: string,
    dimensions: MultiDimDimensionChoices | null
): string {
    const basePath = `${GRAPHER_PREFIX}${slug}`
    return dimensions
        ? `${basePath}${queryParamsToStr(omitNotApplicableDimensions(dimensions))}`
        : basePath
}

/** Formats source query params for display (a `null` value denotes a wildcard). */
export function formatSourceQueryParams(
    params: Record<string, string | null> | null
): string | null {
    if (!params || Object.keys(params).length === 0) return null
    return Object.entries(params)
        .map(([key, value]) =>
            value === null ? `${key}=*` : `${key}=${value}`
        )
        .join("&")
}
