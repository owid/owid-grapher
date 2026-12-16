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

export const sha256Hex = async (text: string): Promise<string> => {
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
    waitUntil: (promise: Promise<unknown>) => void,
    /**
     * Store the value before returning it, for a value the caller's next
     * request will look for, rather than after the response
     */
    { awaitPut = false }: { awaitPut?: boolean } = {}
): Promise<T> {
    // Outside the Workers runtime (unit tests) there is no cache
    const cache = typeof caches === "undefined" ? undefined : caches.default
    if (!cache) return compute()
    const cacheKey = new Request(
        `${origin}/api/search/__cache/${await sha256Hex(key)}`
    )
    const cached = await cache.match(cacheKey)
    if (cached) return cached.json<T>()
    const value = await compute()
    const put = cache.put(
        cacheKey,
        new Response(JSON.stringify(value), {
            headers: {
                "Content-Type": "application/json",
                "Cache-Control": `public, max-age=${seconds}`,
            },
        })
    )
    // A failed put only costs the next request a recompute
    if (awaitPut) await put.catch(() => undefined)
    else waitUntil(put)
    return value
}
