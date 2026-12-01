import { describe, expect, it } from "vitest"
import { setUpTestHarness } from "./setUpTestHarness.js"

const server = setUpTestHarness("./functions/test/wrangler.search.e2e.jsonc")

// Runs the real /api/search handler with engine=algolia inside an actual
// Workers (workerd) runtime, unlike searchApi.integration.test.ts which
// exercises the same code under Node. This is what actually proves the
// algoliasearch `liteClient` + fetch requester combination — not just the raw
// REST fetch it replaced — works in the runtime it's deployed to.
describe("search endpoint inside a real Workers runtime", () => {
    it("searches charts", async () => {
        const response = await server.fetch(
            "/api/search?engine=algolia&type=charts&q=population&hitsPerPage=3"
        )
        expect(response.status).toBe(200)

        const body = (await response.json()) as {
            query: string
            results: unknown[]
            nbHits: number
        }
        expect(body.query).toBe("population")
        expect(body.results.length).toBeGreaterThan(0)
        expect(body.nbHits).toBeGreaterThan(0)
    })

    it("searches pages", async () => {
        const response = await server.fetch(
            "/api/search?engine=algolia&type=pages&q=climate%20change&hitsPerPage=3"
        )
        expect(response.status).toBe(200)

        const body = (await response.json()) as {
            query: string
            results: unknown[]
            nbHits: number
        }
        expect(body.query).toBe("climate change")
        expect(body.results.length).toBeGreaterThan(0)
        expect(body.nbHits).toBeGreaterThan(0)
    })

    // This harness has no ASSETS binding, so this also proves that browsing
    // topic pages without a query never needs /topicTagGraph.json.
    it("browses topic pages without a query", async () => {
        const response = await server.fetch(
            "/api/search?engine=algolia&type=topics&hitsPerPage=3"
        )
        expect(response.status).toBe(200)

        const body = (await response.json()) as {
            results: { type: string }[]
            nbHits: number
        }
        expect(body.results.length).toBe(3)
        for (const page of body.results)
            expect(["topic-page", "linear-topic-page"]).toContain(page.type)
    })

    it("returns a validation error for an unknown topic", async () => {
        const response = await server.fetch(
            "/api/search?engine=algolia&type=charts&topics=NotARealTopic123"
        )
        expect(response.status).toBe(400)
    })

    // "malaria worldwide" has no exact match ("worldwide" doesn't appear on
    // any malaria chart) but shares the distinctive word "malaria" with many
    // charts — this is the site's own example of a query the closest-matches
    // fallback should rescue instead of returning nbHits: 0.
    it("rescues a query with no exact match via closest matches", async () => {
        const response = await server.fetch(
            "/api/search?engine=algolia&type=charts&q=malaria%20worldwide"
        )
        expect(response.status).toBe(200)

        const body = (await response.json()) as {
            results: unknown[]
            nbHits: number
            closestMatches?: boolean
        }
        expect(body.closestMatches).toBe(true)
        expect(body.results.length).toBeGreaterThan(0)
        expect(body.nbHits).toBeGreaterThan(0)
    })

    it('stays honestly empty for a non-distinctive query ("world cup")', async () => {
        const response = await server.fetch(
            "/api/search?engine=algolia&type=charts&q=world%20cup"
        )
        expect(response.status).toBe(200)

        const body = (await response.json()) as {
            results: unknown[]
            nbHits: number
            closestMatches?: boolean
        }
        expect(body.closestMatches).toBeUndefined()
        expect(body.results).toEqual([])
        expect(body.nbHits).toBe(0)
    })

    describe("cached queries proxy", () => {
        const emptyQueryBody = JSON.stringify({
            requests: [
                {
                    indexName: "explorer-views-and-charts",
                    query: "",
                    hitsPerPage: 3,
                },
            ],
        })

        it("proxies an empty-query search to Algolia and caches it", async () => {
            const response = await server.fetch("/api/search/cached-queries", {
                method: "POST",
                body: emptyQueryBody,
            })
            expect(response.status).toBe(200)
            expect(response.headers.get("Cache-Control")).toBe(
                "public, max-age=86400"
            )

            const body = (await response.json()) as {
                results: { hits: unknown[]; nbHits: number }[]
            }
            expect(body.results).toHaveLength(1)
            expect(body.results[0].hits.length).toBeGreaterThan(0)
            expect(body.results[0].nbHits).toBeGreaterThan(0)

            // The same request again should now be served from the cache
            const cachedResponse = await server.fetch(
                "/api/search/cached-queries",
                { method: "POST", body: emptyQueryBody }
            )
            expect(cachedResponse.status).toBe(200)
            expect(cachedResponse.headers.get("X-Cache")).toBe("HIT")

            const cachedBody = (await cachedResponse.json()) as {
                results: unknown[]
            }
            expect(cachedBody.results).toHaveLength(1)
        })

        it("rejects a non-empty query", async () => {
            const response = await server.fetch("/api/search/cached-queries", {
                method: "POST",
                body: JSON.stringify({
                    requests: [
                        {
                            indexName: "explorer-views-and-charts",
                            query: "population",
                        },
                    ],
                }),
            })
            expect(response.status).toBe(400)
        })
    })
})
