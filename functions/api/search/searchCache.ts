/**
 * Edge caching for /api/search. Searches cost turbopuffer queries and, with
 * a query, a rerank, while the same few searches (browsing a topic, "co2")
 * come in all day, so both whole responses and the rows behind them are kept
 * in Cloudflare's cache for this data center.
 */

/** How long a search response stays cached at the edge */
export const RESPONSE_CACHE_SECONDS = 60 * 60

/** How long the rows of a reranked search stay cached for its other pages */
export const ROWS_CACHE_SECONDS = 60 * 10

// Requests that are computing a value right now, so concurrent requests for
// the same key in this isolate share one computation
const inFlight = new Map<string, Promise<unknown>>()

const sha256Hex = async (text: string): Promise<string> => {
    const digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(text)
    )
    return [...new Uint8Array(digest)]
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("")
}

/**
 * The value cached under `key`, or `compute`'s, cached for `seconds`. The
 * Cache API only stores GET requests by URL, so the key becomes a synthetic
 * URL under `origin`.
 */
export async function cachedJson<T>(
    origin: string,
    key: string,
    seconds: number,
    compute: () => Promise<T>,
    waitUntil: (promise: Promise<unknown>) => void
): Promise<T> {
    // Outside the Workers runtime (unit tests) there is no cache
    const cache = typeof caches === "undefined" ? undefined : caches.default
    if (!cache) return compute()
    const cacheKey = new Request(
        `${origin}/api/search/__cache/${await sha256Hex(key)}`
    )
    const pending = inFlight.get(cacheKey.url)
    if (pending) return pending as Promise<T>

    const promise = (async (): Promise<T> => {
        const cached = await cache.match(cacheKey)
        if (cached) return cached.json<T>()
        const value = await compute()
        waitUntil(
            cache.put(
                cacheKey,
                new Response(JSON.stringify(value), {
                    headers: {
                        "Content-Type": "application/json",
                        "Cache-Control": `public, max-age=${seconds}`,
                    },
                })
            )
        )
        return value
    })()
    inFlight.set(cacheKey.url, promise)
    try {
        return await promise
    } finally {
        inFlight.delete(cacheKey.url)
    }
}

/**
 * The request URL as a cache key: parameters sorted, and utm_* tags and
 * other noise that can't change the answer dropped
 */
export function normalizedSearchUrl(url: URL): string {
    const params = [...url.searchParams.entries()]
        .filter(([key, value]) => value !== "" && !key.startsWith("utm_"))
        .sort(([a], [b]) => a.localeCompare(b))
    return `${url.pathname}?${new URLSearchParams(params).toString()}`
}
