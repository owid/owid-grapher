/**
 * Algolia rejects a query of 512 bytes or more ("expected string shorter
 * than 512 bytes"), which people reach by pasting whole paragraphs, such as
 * chatbot prompts, into search. Their first words still say what they want,
 * so the query is cut to fit instead.
 */
export const MAX_SEARCH_QUERY_BYTES = 511

const encoder = new TextEncoder()

export const utf8ByteLength = (text: string): number =>
    encoder.encode(text).length

/** `text` cut to at most `maxBytes` of UTF-8, never inside a character */
export function truncateToUtf8Bytes(text: string, maxBytes: number): string {
    if (utf8ByteLength(text) <= maxBytes) return text
    let bytes = 0
    let end = 0
    // Iterating a string yields whole code points, surrogate pairs included
    for (const char of text) {
        const charBytes = utf8ByteLength(char)
        if (bytes + charBytes > maxBytes) break
        bytes += charBytes
        end += char.length
    }
    return text.slice(0, end)
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value)

const truncateQueryOf = <T extends Record<string, unknown>>(params: T): T =>
    typeof params.query === "string" &&
    utf8ByteLength(params.query) > MAX_SEARCH_QUERY_BYTES
        ? {
              ...params,
              query: truncateToUtf8Bytes(params.query, MAX_SEARCH_QUERY_BYTES),
          }
        : params

const truncateRequest = (request: unknown): unknown => {
    if (!isRecord(request)) return request
    const truncated = truncateQueryOf(request)
    const params = truncated.params
    // The query can also sit in `params`, as an object (autocomplete) or a
    // URL-encoded string (algoliasearch v4's format)
    if (isRecord(params))
        return { ...truncated, params: truncateQueryOf(params) }
    if (typeof params === "string") {
        const parsed = new URLSearchParams(params)
        const query = parsed.get("query")
        if (query && utf8ByteLength(query) > MAX_SEARCH_QUERY_BYTES) {
            parsed.set(
                "query",
                truncateToUtf8Bytes(query, MAX_SEARCH_QUERY_BYTES)
            )
            return { ...truncated, params: parsed.toString() }
        }
    }
    return truncated
}

/**
 * An Algolia multi-query request body (`{ requests: [...] }`) with every
 * query cut to what Algolia accepts; anything else is returned as it is
 */
export function truncateSearchPayloadQueries(payload: unknown): unknown {
    if (!isRecord(payload) || !Array.isArray(payload.requests)) return payload
    return { ...payload, requests: payload.requests.map(truncateRequest) }
}
