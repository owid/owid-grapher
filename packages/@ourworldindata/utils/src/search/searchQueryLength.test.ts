import { describe, expect, it } from "vitest"
import {
    MAX_SEARCH_QUERY_BYTES,
    truncateSearchPayloadQueries,
    truncateToUtf8Bytes,
    utf8ByteLength,
} from "./searchQueryLength.js"

describe(truncateToUtf8Bytes, () => {
    it("leaves a short enough text as it is", () => {
        expect(truncateToUtf8Bytes("Größe", 7)).toBe("Größe")
    })

    it("never cuts a character in half", () => {
        // ö takes two bytes, so the third byte is mid-ö
        expect(truncateToUtf8Bytes("Größe", 3)).toBe("Gr")
        expect(truncateToUtf8Bytes("a😀b", 4)).toBe("a")
        expect(truncateToUtf8Bytes("a😀b", 5)).toBe("a😀")
    })
})

describe(truncateSearchPayloadQueries, () => {
    // A pasted chatbot prompt, as the search box sent it to Algolia
    const prompt =
        "Erstelle ein horizontales Balkendiagramm über Energieträger. ".repeat(
            20
        )

    it("cuts every request's query to what Algolia accepts, wherever it sits", () => {
        const payload = truncateSearchPayloadQueries({
            requests: [
                { indexName: "charts", query: prompt },
                { indexName: "pages", params: { query: prompt } },
                {
                    indexName: "explorers",
                    params: new URLSearchParams({
                        query: prompt,
                        hitsPerPage: "4",
                    }).toString(),
                },
            ],
        }) as { requests: Record<string, any>[] }

        const [top, object, string] = payload.requests
        for (const query of [
            top.query,
            object.params.query,
            new URLSearchParams(string.params).get("query")!,
        ]) {
            expect(utf8ByteLength(query)).toBeLessThanOrEqual(
                MAX_SEARCH_QUERY_BYTES
            )
            expect(prompt.startsWith(query)).toBe(true)
        }
        expect(new URLSearchParams(string.params).get("hitsPerPage")).toBe("4")
    })

    it("leaves short queries and other payloads alone", () => {
        const payload = { requests: [{ indexName: "charts", query: "co2" }] }
        expect(truncateSearchPayloadQueries(payload)).toEqual(payload)
        expect(truncateSearchPayloadQueries("not json")).toBe("not json")
    })
})
