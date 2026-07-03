import { OwidGdocType } from "@ourworldindata/types"
import { formatArchieLink } from "./helpers.js"
import { SqlQueryFn } from "./types.js"

export type { SqlQueryFn }

export interface ResolvedGdocLink {
    id: string
    /** Plain docs.google.com URL — use this in `dbTransform` */
    url: string
    title: string | null
    /**
     * Hyperlinked title (`<a href="...">Title</a>`, falling back to plain `url`
     * when the doc has no title) — use this in gdoc-side `transform` so authors
     * see a readable link instead of an opaque doc ID.
     */
    anchorHtml: string
}

const OWID_HOSTS = new Set(["ourworldindata.org", "www.ourworldindata.org"])

/** Paths that never resolve to a gdoc */
const NON_GDOC_PATH_PREFIXES = ["grapher/", "explorers/", "uploads/", "images/"]

const MAX_REDIRECT_HOPS = 5

/**
 * How URL paths map to posts_gdocs rows — the inverse of
 * getPrefixedGdocPath in @ourworldindata/utils. Slug is not unique
 * across types, so lookups must be type-aware.
 */
function pathToGdocLookup(path: string): {
    slug: string
    types: OwidGdocType[]
} {
    const prefixed = (
        prefix: string,
        types: OwidGdocType[]
    ): { slug: string; types: OwidGdocType[] } | null =>
        path.startsWith(`${prefix}/`)
            ? { slug: path.slice(prefix.length + 1), types }
            : null
    return (
        prefixed("data-insights", [OwidGdocType.DataInsight]) ??
        prefixed("team", [OwidGdocType.Author]) ??
        prefixed("profile", [OwidGdocType.Profile]) ?? {
            slug: path,
            types: [
                OwidGdocType.Article,
                OwidGdocType.TopicPage,
                OwidGdocType.LinearTopicPage,
                OwidGdocType.AboutPage,
                OwidGdocType.Announcement,
                OwidGdocType.FeaturedViz,
            ],
        }
    )
}

/**
 * Extracts a clean slug path from an OWID URL, or null when the URL can't
 * cleanly map to a gdoc: non-HTTP(S) schemes, non-OWID hosts, the homepage,
 * malformed percent-encoding, and URLs carrying a query string or anchor (a
 * docs.google.com URL can't represent those, so rewriting would lose
 * information — the link is left alone instead).
 */
function pathFromOwidUrl(url: URL): string | null {
    if (url.protocol !== "http:" && url.protocol !== "https:") return null
    if (!OWID_HOSTS.has(url.hostname)) return null
    if (url.search !== "" || url.hash !== "") return null
    let decoded: string
    try {
        decoded = decodeURIComponent(url.pathname)
    } catch {
        return null
    }
    const path = decoded.replace(/^\/+|\/+$/g, "")
    return path === "" ? null : path
}

/**
 * Creates a resolver from ourworldindata.org URLs to the published gdocs
 * behind them (id, docs.google.com URL, title, and ready-to-write anchor HTML),
 * following exact-match redirect chains. Deliberately conservative: anything
 * that doesn't resolve cleanly (grapher/explorer pages, wildcard-only
 * redirects, query strings, anchors, unknown or ambiguous slugs) returns null,
 * and the calling transform should leave the link unchanged.
 *
 * Results are cached per resolver instance — create one per run.
 */
export function createOwidUrlResolver(
    query: SqlQueryFn
): (url: string) => Promise<ResolvedGdocLink | null> {
    const cache = new Map<string, Promise<ResolvedGdocLink | null>>()
    return (url: string) => {
        const cached = cache.get(url)
        if (cached) return cached
        const result = resolveOwidUrl(url, query)
        cache.set(url, result)
        result.catch(() => cache.delete(url))
        return result
    }
}

const resolversByQuery = new WeakMap<
    SqlQueryFn,
    (url: string) => Promise<ResolvedGdocLink | null>
>()

/**
 * Resolves an ourworldindata.org URL to the published gdoc behind it
 * (`{ id, url, title, anchorHtml }`), caching results per `query` function
 * instance.
 */
export function resolveOwidUrlToGdoc(
    url: string,
    query: SqlQueryFn
): Promise<ResolvedGdocLink | null> {
    let resolve = resolversByQuery.get(query)
    if (!resolve) {
        resolve = createOwidUrlResolver(query)
        resolversByQuery.set(query, resolve)
    }
    return resolve(url)
}

async function resolveOwidUrl(
    url: string,
    query: SqlQueryFn
): Promise<ResolvedGdocLink | null> {
    let parsed: URL
    try {
        parsed = new URL(url.trim())
    } catch {
        return null
    }
    let path = pathFromOwidUrl(parsed)
    if (path === null) return null

    // Follow exact-match redirects. Wildcard redirect rules are not
    // evaluated — a URL that only resolves through one returns null.
    const seen = new Set<string>([path])
    let resolvedRedirects = false
    for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
        const rows = (await query(
            "SELECT target FROM redirects WHERE source = ?",
            [`/${path}`]
        )) as Array<{ target: string }>
        if (rows.length === 0) {
            resolvedRedirects = true
            break
        }
        if (hop === MAX_REDIRECT_HOPS) return null
        const target = rows[0].target.trim()
        let targetUrl: URL
        try {
            targetUrl = target.startsWith("/")
                ? new URL(`https://ourworldindata.org${target}`)
                : new URL(target)
        } catch {
            return null
        }
        const nextPath = pathFromOwidUrl(targetUrl)
        if (nextPath === null) return null
        if (seen.has(nextPath)) return null // redirect cycle
        seen.add(nextPath)
        path = nextPath
    }
    if (!resolvedRedirects) return null

    if (NON_GDOC_PATH_PREFIXES.some((prefix) => path.startsWith(prefix)))
        return null

    const { slug, types } = pathToGdocLookup(path)
    if (slug === "") return null

    const matches = (await query(
        `SELECT id, content->>'$.title' AS title FROM posts_gdocs WHERE slug = ? AND published = 1 AND type IN (${types.map(() => "?").join(",")})`,
        [slug, ...types]
    )) as Array<{ id: string; title?: string | null }>

    // exactly one published gdoc, or we don't guess
    if (matches.length !== 1) return null
    const id = matches[0].id
    const docUrl = `https://docs.google.com/document/d/${id}/edit`
    const title = matches[0].title?.replace(/\s+/g, " ").trim() || null
    return {
        id,
        url: docUrl,
        title,
        anchorHtml: formatArchieLink(docUrl, title),
    }
}
