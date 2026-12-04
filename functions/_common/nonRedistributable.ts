// Some indicators come from sources that don't let us redistribute their data
// (`nonRedistributable: true` in their metadata). Our charts still show it,
// but we don't hand it out in bulk: their CSV and ZIP downloads are refused
// for everyone, and their values (`.values.json`, `.search-result.json`) are
// only served to our own sites, which display them in search results and
// related-chart cards.
//
// The values rule mirrors the one the data API worker applies to
// `.data.json` (owid/cloudflare-workers, workers/owid-api/src/nonRedistributable.ts).
// Like there, this is friction, not DRM: a script can send any `Origin` or
// `Referer` it likes.

import type { GrapherState } from "@ourworldindata/grapher"
import { error, StatusError } from "itty-router"

const NON_REDISTRIBUTABLE_MESSAGE =
    "This chart contains non-redistributable data that we are not allowed to re-share"

export function hasNonRedistributableData(grapherState: GrapherState): boolean {
    return grapherState.inputTable.columnsAsArray.some(
        (col) => col.def.nonRedistributable
    )
}

export function ensureDownloadOfDataAllowed(grapherState: GrapherState): void {
    if (hasNonRedistributableData(grapherState)) {
        throw new StatusError(
            403,
            `${NON_REDISTRIBUTABLE_MESSAGE} and it therefore cannot be downloaded as a CSV.`
        )
    }
}

// Browsers on these sites (and their subdomains) are allowed, over HTTPS
const OWID_DOMAINS = ["ourworldindata.org", "owid.io", "owid.pages.dev"]

// Local dev servers and staging servers (on Tailscale, so plain HTTP)
const DEV_HOSTNAME_REGEX = /^(localhost|127\.0\.0\.1|staging-site-[a-z0-9-]+)$/

/**
 * Whether a URL (an `Origin`, or a `Referer`) is on one of our sites. Same
 * rule as the data API worker's `isOwidOrigin`.
 */
export function isOwidSiteUrl(urlString: string | null): boolean {
    if (!urlString) return false

    let url: URL
    try {
        url = new URL(urlString)
    } catch {
        // e.g. the literal "null" of sandboxed iframes and file:// pages
        return false
    }

    if (DEV_HOSTNAME_REGEX.test(url.hostname)) {
        return url.protocol === "http:" || url.protocol === "https:"
    }

    return (
        url.protocol === "https:" &&
        OWID_DOMAINS.some(
            (domain) =>
                url.hostname === domain || url.hostname.endsWith(`.${domain}`)
        )
    )
}

/**
 * Whether a request comes from a page on one of our sites.
 *
 * Cross-origin fetches (e.g. a local admin calling production) carry an
 * `Origin`, which page scripts can't change, so it decides on its own. Our
 * site's own calls are same-origin GETs, for which browsers send no `Origin`,
 * but they do send the page's URL as `Referer` (the default
 * `strict-origin-when-cross-origin` policy keeps it for same-origin requests).
 * `Sec-Fetch-Site` would be more direct, but Safari < 16.4 doesn't send it.
 *
 * No server-side caller fetches these endpoints, so there is no `User-Agent`
 * exemption like the data API's.
 */
export function isRequestFromOwidSite(request: Request): boolean {
    const origin = request.headers.get("Origin")
    if (origin !== null) return isOwidSiteUrl(origin)
    return isOwidSiteUrl(request.headers.get("Referer"))
}

/**
 * Marks every cached values response as computed from restricted ("1") or
 * open ("0") data, so that a cache hit can be checked without loading the
 * chart. Responses keep the header; it says no more than the 403 does.
 */
export const NON_REDISTRIBUTABLE_HEADER = "x-owid-non-redistributable"

function nonRedistributableValuesResponse(): Response {
    const response = error(
        403,
        `${NON_REDISTRIBUTABLE_MESSAGE} and it therefore is only available in our charts on ourworldindata.org.`
    )
    response.headers.set("Cache-Control", "no-store")
    return response
}

/**
 * Serves JSON computed from a chart's data, cached in the edge cache by URL
 * (unless `nocache` is set), and refuses it to requests that don't come from
 * our sites if the chart has non-redistributable data.
 *
 * The cache key is the URL alone, so a response a browser on our site warmed
 * is stored with its marker and checked again on every hit. A request from
 * elsewhere still computes and caches the response on a miss, but gets a 403.
 */
export async function serveChartDataJson(
    ctx: { request: Request; waitUntil: (promise: Promise<unknown>) => void },
    searchParams: URLSearchParams,
    compute: () => Promise<{ json: unknown; nonRedistributable: boolean }>
): Promise<Response> {
    const { request } = ctx
    const isFromOwidSite = isRequestFromOwidSite(request)
    const shouldCache = searchParams.get("nocache") === null

    if (shouldCache) {
        const cached = await caches.default.match(request)
        const marker = cached?.headers.get(NON_REDISTRIBUTABLE_HEADER)
        if (cached && (isFromOwidSite || marker === "0")) return cached
        if (cached && marker === "1") return nonRedistributableValuesResponse()
        // An unmarked entry predates this check: recompute it
    }

    const { json, nonRedistributable } = await compute()
    const response = Response.json(json, {
        headers: {
            "Cache-Control": shouldCache ? "max-age=3600" : "no-cache",
            [NON_REDISTRIBUTABLE_HEADER]: nonRedistributable ? "1" : "0",
        },
    })
    if (shouldCache)
        ctx.waitUntil(caches.default.put(request, response.clone()))

    if (nonRedistributable && !isFromOwidSite)
        return nonRedistributableValuesResponse()
    return response
}
