import { describe, it, expect, vi, beforeEach, assert } from "vitest"
import { onRequestGet } from "./index.js"
import * as turbopufferSearch from "./turbopufferSearch.js"
import * as searchApi from "./searchApi.js"
import type { Env } from "../../_common/env.js"

// The searches themselves are stubbed; turbopufferSearch.test.ts and
// searchApi.integration.test.ts test them
vi.mock(import("./turbopufferSearch.js"), async (importOriginal) => {
    const actual = await importOriginal()
    return {
        ...actual,
        searchChartsTurbopuffer: vi.fn(),
        searchPagesTurbopuffer: vi.fn(),
        recommendTopicPagesTurbopuffer: vi.fn(),
    }
})
// The request's root span, to read the search.* tags off
const rootSpan = vi.hoisted(() => ({ setAttributes: vi.fn() }))
vi.mock(import("@sentry/cloudflare"), async (importOriginal) => ({
    ...(await importOriginal()),
    getActiveSpan: vi.fn(() => rootSpan as any),
    getRootSpan: vi.fn(() => rootSpan as any),
}))
vi.mock(import("./searchApi.js"), async (importOriginal) => {
    const actual = await importOriginal()
    return {
        ...actual,
        searchCharts: vi.fn(),
        searchPages: vi.fn(),
        searchTopicPages: vi.fn(),
    }
})

describe("Search API endpoint", () => {
    const mockEnv: Env = {
        TURBOPUFFER_API_KEY: "tpuf_test",
    } as Env

    beforeEach(() => {
        vi.clearAllMocks()
    })

    describe("type parameter validation", () => {
        it("defaults to charts when type is not specified", async () => {
            const mockSearchCharts = vi
                .spyOn(turbopufferSearch, "searchChartsTurbopuffer")
                .mockResolvedValue({
                    query: "test",
                    results: [],
                    nbHits: 0,
                    page: 0,
                    nbPages: 0,
                    hitsPerPage: 20,
                })

            const request = new Request(
                "http://localhost/api/search?engine=turbopuffer&q=test"
            )
            await onRequestGet({ request, env: mockEnv } as any)

            expect(mockSearchCharts).toHaveBeenCalled()
        })

        it("accepts type=charts", async () => {
            const mockSearchCharts = vi
                .spyOn(turbopufferSearch, "searchChartsTurbopuffer")
                .mockResolvedValue({
                    query: "test",
                    results: [],
                    nbHits: 0,
                    page: 0,
                    nbPages: 0,
                    hitsPerPage: 20,
                })

            const request = new Request(
                "http://localhost/api/search?engine=turbopuffer&q=test&type=charts"
            )
            await onRequestGet({ request, env: mockEnv } as any)

            expect(mockSearchCharts).toHaveBeenCalled()
        })

        it("accepts type=pages", async () => {
            const mockSearchPages = vi
                .spyOn(turbopufferSearch, "searchPagesTurbopuffer")
                .mockResolvedValue({
                    query: "test",
                    results: [],
                    nbHits: 0,
                    offset: 0,
                    length: 20,
                })

            const request = new Request(
                "http://localhost/api/search?engine=turbopuffer&q=test&type=pages"
            )
            await onRequestGet({ request, env: mockEnv } as any)

            expect(mockSearchPages).toHaveBeenCalled()
        })

        it("rejects invalid type parameter", async () => {
            const request = new Request(
                "http://localhost/api/search?engine=turbopuffer&q=test&type=invalid"
            )
            const response = await onRequestGet({
                request,
                env: mockEnv,
            } as any)

            expect(response.status).toBe(400)
            const body = await response.json()
            assert(typeof body === "object" && body !== null && "error" in body)
            expect(body.error).toBe("Invalid type parameter")
        })
    })

    describe("pages search", () => {
        it("converts page/hitsPerPage to offset/length for pages", async () => {
            const mockSearchPages = vi
                .spyOn(turbopufferSearch, "searchPagesTurbopuffer")
                .mockResolvedValue({
                    query: "test",
                    results: [],
                    nbHits: 0,
                    offset: 0,
                    length: 10,
                })

            const request = new Request(
                "http://localhost/api/search?engine=turbopuffer&q=test&type=pages&page=2&hitsPerPage=10"
            )
            await onRequestGet({ request, env: mockEnv } as any)

            expect(mockSearchPages).toHaveBeenCalledWith(
                expect.anything(),
                expect.objectContaining({
                    query: "test",
                    pageTypes: ["article", "about-page"],
                }),
                20, // page 2 * hitsPerPage 10 = offset 20
                10,
                "http://localhost"
            )
        })

        it("uses default pagination for pages", async () => {
            const mockSearchPages = vi
                .spyOn(turbopufferSearch, "searchPagesTurbopuffer")
                .mockResolvedValue({
                    query: "climate",
                    results: [],
                    nbHits: 0,
                    offset: 0,
                    length: 20,
                })

            const request = new Request(
                "http://localhost/api/search?engine=turbopuffer&q=climate&type=pages"
            )
            await onRequestGet({ request, env: mockEnv } as any)

            expect(mockSearchPages).toHaveBeenCalledWith(
                expect.anything(),
                expect.objectContaining({
                    query: "climate",
                    pageTypes: ["article", "about-page"],
                }),
                0, // default page 0
                20, // default hitsPerPage 20
                "http://localhost"
            )
        })
    })

    describe("pageTypes parameter", () => {
        it("passes a single pageTypes value through to the pages search", async () => {
            const mockSearchPages = vi
                .spyOn(turbopufferSearch, "searchPagesTurbopuffer")
                .mockResolvedValue({
                    query: "malaria",
                    results: [],
                    nbHits: 0,
                    offset: 0,
                    length: 20,
                })

            const request = new Request(
                "http://localhost/api/search?engine=turbopuffer&q=malaria&type=pages&pageTypes=data-insight"
            )
            await onRequestGet({ request, env: mockEnv } as any)

            expect(mockSearchPages).toHaveBeenCalledWith(
                expect.anything(),
                expect.objectContaining({
                    query: "malaria",
                    pageTypes: ["data-insight"],
                }),
                0,
                20,
                "http://localhost"
            )
        })

        it("parses and trims a comma-separated pageTypes list", async () => {
            const mockSearchPages = vi
                .spyOn(turbopufferSearch, "searchPagesTurbopuffer")
                .mockResolvedValue({
                    query: "malaria",
                    results: [],
                    nbHits: 0,
                    offset: 0,
                    length: 20,
                })

            const request = new Request(
                "http://localhost/api/search?engine=turbopuffer&q=malaria&type=pages&pageTypes=article,%20about-page"
            )
            await onRequestGet({ request, env: mockEnv } as any)

            expect(mockSearchPages).toHaveBeenCalledWith(
                expect.anything(),
                expect.objectContaining({
                    query: "malaria",
                    pageTypes: ["article", "about-page"],
                }),
                0,
                20,
                "http://localhost"
            )
        })

        it("rejects an unknown pageTypes value without searching", async () => {
            const mockSearchPages = vi.spyOn(
                turbopufferSearch,
                "searchPagesTurbopuffer"
            )

            const request = new Request(
                "http://localhost/api/search?engine=turbopuffer&q=malaria&type=pages&pageTypes=bogus-type"
            )
            const response = await onRequestGet({
                request,
                env: mockEnv,
            } as any)

            expect(response.status).toBe(400)
            const body = await response.json()
            assert(typeof body === "object" && body !== null && "error" in body)
            expect(body.error).toContain("bogus-type")
            expect(mockSearchPages).not.toHaveBeenCalled()
        })
    })

    describe("unknown parameters", () => {
        const chartsResponse = {
            query: "deaths",
            results: [],
            nbHits: 0,
            page: 0,
            nbPages: 0,
            hitsPerPage: 20,
        }

        it("ignores the search page's resultType, with a warning and a hint", async () => {
            const mockSearchCharts = vi
                .spyOn(turbopufferSearch, "searchChartsTurbopuffer")
                .mockResolvedValue(chartsResponse)

            const request = new Request(
                "http://localhost/api/search?engine=turbopuffer&q=deaths&resultType=writing"
            )
            const response = await onRequestGet({
                request,
                env: mockEnv,
            } as any)

            expect(response.status).toBe(200)
            expect(mockSearchCharts).toHaveBeenCalled()
            const body = await response.json()
            assert(
                typeof body === "object" && body !== null && "warnings" in body
            )
            expect(body.warnings).toEqual([
                expect.stringMatching(/"resultType".*type=pages/),
            ])
        })

        it("names a misspelled parameter in a warning", async () => {
            vi.spyOn(
                turbopufferSearch,
                "searchChartsTurbopuffer"
            ).mockResolvedValue(chartsResponse)

            const request = new Request(
                "http://localhost/api/search?engine=turbopuffer&q=deaths&topic=Health"
            )
            const response = await onRequestGet({
                request,
                env: mockEnv,
            } as any)

            expect(response.status).toBe(200)
            const body = await response.json()
            assert(
                typeof body === "object" && body !== null && "warnings" in body
            )
            expect(body.warnings).toEqual([expect.stringContaining('"topic"')])
        })

        it("warns about a parameter the chosen type doesn't use, without validating it", async () => {
            vi.spyOn(
                turbopufferSearch,
                "recommendTopicPagesTurbopuffer"
            ).mockResolvedValue({
                query: "gdp",
                results: [],
                nbHits: 0,
                offset: 0,
                length: 20,
            })

            const request = new Request(
                "http://localhost/api/search?engine=turbopuffer&q=gdp&type=topics&pageTypes=bogus"
            )
            const response = await onRequestGet({
                request,
                env: mockEnv,
            } as any)

            expect(response.status).toBe(200)
            const body = await response.json()
            assert(
                typeof body === "object" && body !== null && "warnings" in body
            )
            expect(body.warnings).toEqual([
                'Ignored parameter "pageTypes": it applies only to type=pages.',
            ])
        })

        it("warns when type=pages is sent a filter only charts and topics read", async () => {
            vi.spyOn(
                turbopufferSearch,
                "searchPagesTurbopuffer"
            ).mockResolvedValue({
                query: "vaccines",
                results: [],
                nbHits: 0,
                offset: 0,
                length: 20,
            })

            const request = new Request(
                "http://localhost/api/search?engine=turbopuffer&q=vaccines&type=pages&pageTypes=topic-page&topics=Health"
            )
            const response = await onRequestGet({
                request,
                env: mockEnv,
            } as any)

            const body = await response.json()
            assert(
                typeof body === "object" && body !== null && "warnings" in body
            )
            expect(body.warnings).toEqual([
                'Ignored parameter "topics": it applies only to type=charts and type=topics.',
            ])
        })

        it("treats a parameter named after an Object property as unknown", async () => {
            vi.spyOn(
                turbopufferSearch,
                "searchChartsTurbopuffer"
            ).mockResolvedValue(chartsResponse)

            const request = new Request(
                "http://localhost/api/search?engine=turbopuffer&q=deaths&toString=1&constructor=x"
            )
            const response = await onRequestGet({
                request,
                env: mockEnv,
            } as any)

            expect(response.status).toBe(200)
            const body = await response.json()
            assert(
                typeof body === "object" && body !== null && "warnings" in body
            )
            expect(body.warnings).toEqual([
                expect.stringMatching(
                    /^Ignored unknown parameter\(s\): "toString", "constructor"\. Valid parameters: [^.]+\.$/
                ),
            ])
        })

        it("warns that type=topics filters by country only with a query", async () => {
            const topicsResponse = {
                query: "",
                results: [],
                nbHits: 1,
                offset: 0,
                length: 20,
            }
            vi.spyOn(
                turbopufferSearch,
                "recommendTopicPagesTurbopuffer"
            ).mockResolvedValue(topicsResponse)
            const warningsFor = async (qs: string): Promise<unknown> => {
                const response = await onRequestGet({
                    request: new Request(
                        `http://localhost/api/search?engine=turbopuffer&${qs}`
                    ),
                    env: mockEnv,
                } as any)
                const body = await response.json()
                assert(typeof body === "object" && body !== null)
                return "warnings" in body ? body.warnings : undefined
            }

            expect(
                await warningsFor(
                    "type=topics&countries=France&requireAllCountries=true&topics=Health"
                )
            ).toEqual([
                'Ignored parameter "countries": type=topics filters by country only when charts match a query.',
                'Ignored parameter "requireAllCountries": type=topics filters by country only when charts match a query.',
            ])
            expect(
                await warningsFor("type=topics&q=gdp&countries=France")
            ).toBeUndefined()
        })

        it("doesn't warn about a parameter sent without a value", async () => {
            vi.spyOn(
                turbopufferSearch,
                "searchPagesTurbopuffer"
            ).mockResolvedValue({
                query: "gdp",
                results: [],
                nbHits: 0,
                offset: 0,
                length: 20,
            })

            const response = await onRequestGet({
                request: new Request(
                    "http://localhost/api/search?engine=turbopuffer&q=gdp&type=pages&topics=&countries="
                ),
                env: mockEnv,
            } as any)

            const body = await response.json()
            assert(typeof body === "object" && body !== null)
            expect(body).not.toHaveProperty("warnings")
        })

        it("accepts utm_* tags without a warning", async () => {
            vi.spyOn(
                turbopufferSearch,
                "searchChartsTurbopuffer"
            ).mockResolvedValue(chartsResponse)

            const request = new Request(
                "http://localhost/api/search?engine=turbopuffer&q=deaths&utm_source=owid-skills"
            )
            const response = await onRequestGet({
                request,
                env: mockEnv,
            } as any)

            expect(response.status).toBe(200)
            const body = await response.json()
            assert(typeof body === "object" && body !== null)
            expect(body).not.toHaveProperty("warnings")
        })
    })

    describe("topic page recommendations", () => {
        const tagGraph = [{ id: 1, name: "Health", topics: [] }]
        const envWithAssets = {
            ...mockEnv,
            ASSETS: {
                fetch: vi
                    .fn()
                    .mockResolvedValue(new Response(JSON.stringify(tagGraph))),
            },
        } as unknown as Env
        const emptyPagesResponse = {
            query: "gdp",
            results: [],
            nbHits: 0,
            offset: 0,
            length: 20,
        }

        it("answers type=topics from the matching charts, with the filters", async () => {
            const mockSearchTopicPages = vi
                .spyOn(turbopufferSearch, "recommendTopicPagesTurbopuffer")
                .mockResolvedValue(emptyPagesResponse)
            const mockSearchPages = vi.spyOn(
                turbopufferSearch,
                "searchPagesTurbopuffer"
            )

            const request = new Request(
                "http://localhost/api/search?engine=turbopuffer&q=gdp&type=topics&countries=France"
            )
            await onRequestGet({ request, env: envWithAssets } as any)

            expect(mockSearchTopicPages).toHaveBeenCalledWith(
                expect.anything(),
                {
                    query: "gdp",
                    filters: [{ type: "country", name: "France" }],
                    requireAllCountries: false,
                },
                expect.any(Function),
                0,
                20,
                "http://localhost"
            )
            expect(mockSearchPages).not.toHaveBeenCalled()

            const loadTagGraph = mockSearchTopicPages.mock.calls[0][2]
            expect(await loadTagGraph()).toEqual(tagGraph)
            expect(
                (envWithAssets.ASSETS.fetch as any).mock.calls[0][0].toString()
            ).toBe("http://localhost/topicTagGraph.json")
        })

        it("leaves type=pages a text search over exactly the requested page types", async () => {
            const mockSearchTopicPages = vi.spyOn(
                turbopufferSearch,
                "recommendTopicPagesTurbopuffer"
            )
            const mockSearchPages = vi
                .spyOn(turbopufferSearch, "searchPagesTurbopuffer")
                .mockResolvedValue(emptyPagesResponse)

            const request = new Request(
                "http://localhost/api/search?engine=turbopuffer&q=gdp&type=pages&pageTypes=topic-page"
            )
            await onRequestGet({ request, env: envWithAssets } as any)

            expect(mockSearchPages).toHaveBeenCalledWith(
                expect.anything(),
                expect.objectContaining({
                    query: "gdp",
                    pageTypes: ["topic-page"],
                }),
                0,
                20,
                "http://localhost"
            )
            expect(mockSearchTopicPages).not.toHaveBeenCalled()
        })
    })

    describe("engine parameter", () => {
        const algoliaEnv = {
            ALGOLIA_ID: "app",
            ALGOLIA_SEARCH_KEY: "key",
        } as Env
        const emptyCharts = {
            query: "test",
            results: [],
            nbHits: 0,
            page: 0,
            nbPages: 0,
            hitsPerPage: 20,
        }

        it("answers from Algolia with engine=algolia, without a turbopuffer key", async () => {
            const algoliaCharts = vi
                .spyOn(searchApi, "searchCharts")
                .mockResolvedValue({ ...emptyCharts, closestMatches: true })
            const request = new Request(
                "http://localhost/api/search?q=test&engine=algolia"
            )
            const response = await onRequestGet({
                request,
                env: algoliaEnv,
            } as any)

            expect(response.status).toBe(200)
            expect(algoliaCharts).toHaveBeenCalledWith(
                expect.objectContaining({ appId: "app", apiKey: "key" }),
                { query: "test", filters: [], requireAllCountries: false },
                0,
                20,
                "http://localhost"
            )
            expect(
                turbopufferSearch.searchChartsTurbopuffer
            ).not.toHaveBeenCalled()
            const body = await response.json()
            assert(typeof body === "object" && body !== null)
            expect(body).toMatchObject({ closestMatches: true })
        })

        it("routes each type to its Algolia search", async () => {
            const algoliaPages = vi
                .spyOn(searchApi, "searchPages")
                .mockResolvedValue({
                    query: "test",
                    results: [],
                    nbHits: 0,
                    offset: 0,
                    length: 20,
                })
            const algoliaTopics = vi
                .spyOn(searchApi, "searchTopicPages")
                .mockResolvedValue({
                    query: "test",
                    results: [],
                    nbHits: 0,
                    offset: 0,
                    length: 20,
                })
            for (const type of ["pages", "topics"])
                await onRequestGet({
                    request: new Request(
                        `http://localhost/api/search?q=test&engine=algolia&type=${type}`
                    ),
                    env: algoliaEnv,
                } as any)

            expect(algoliaPages).toHaveBeenCalledOnce()
            expect(algoliaTopics).toHaveBeenCalledOnce()
            expect(
                turbopufferSearch.searchPagesTurbopuffer
            ).not.toHaveBeenCalled()
            expect(
                turbopufferSearch.recommendTopicPagesTurbopuffer
            ).not.toHaveBeenCalled()
        })

        it("answers from turbopuffer by default", async () => {
            vi.spyOn(
                turbopufferSearch,
                "searchChartsTurbopuffer"
            ).mockResolvedValue({ ...emptyCharts, nbHits: 1 })
            const response = await onRequestGet({
                request: new Request("http://localhost/api/search?q=test"),
                env: mockEnv,
            } as any)

            expect(response.status).toBe(200)
            expect(await response.json()).toMatchObject({ nbHits: 1 })
            expect(
                turbopufferSearch.searchChartsTurbopuffer
            ).toHaveBeenCalledOnce()
            expect(searchApi.searchCharts).not.toHaveBeenCalled()
        })

        it("tells in Server-Timing where a turbopuffer answer's time went", async () => {
            vi.spyOn(
                turbopufferSearch,
                "searchChartsTurbopuffer"
            ).mockImplementation(async (tpuf) => {
                tpuf.timings?.push({
                    namespace: "owid-charts-v1",
                    region: "aws-eu-central-1",
                    firstRegion: "aws-us-west-2",
                    regionsAsked: 2,
                    ms: 160,
                    serverMs: 150,
                    embeddingMs: 12,
                    rerankMs: 110,
                    executionMs: 149,
                    exhaustiveSearchCount: 0,
                    cacheTemperature: "hot",
                })
                return { ...emptyCharts, nbHits: 1 }
            })
            const response = await onRequestGet({
                request: new Request("http://localhost/api/search?q=test"),
                env: mockEnv,
            } as any)

            expect(response.headers.get("Server-Timing")).toBe(
                'edge-cache;desc=miss, tpuf-0;dur=160;desc="owid-charts-v1 aws-eu-central-1 hot server=150ms embed=12ms rerank=110ms first=aws-us-west-2"'
            )
        })

        it("tags the trace with the slowest query, so a rescued query isn't charged to another's region", async () => {
            vi.spyOn(
                turbopufferSearch,
                "searchChartsTurbopuffer"
            ).mockImplementation(async (tpuf) => {
                // Pushed as each query finishes: the fast one first
                tpuf.timings?.push(
                    {
                        namespace: "owid-charts-v1",
                        region: "aws-eu-central-1",
                        firstRegion: "aws-eu-central-1",
                        regionsAsked: 1,
                        ms: 300,
                        serverMs: 280,
                        embeddingMs: 10,
                        cacheTemperature: "hot",
                    },
                    {
                        namespace: "owid-pages-v1",
                        region: "aws-us-west-2",
                        firstRegion: "aws-eu-central-1",
                        regionsAsked: 2,
                        ms: 1800,
                        serverMs: 200,
                        rerankMs: 120,
                        executionMs: 190,
                        exhaustiveSearchCount: 0,
                        cacheTemperature: "warm",
                    }
                )
                return { ...emptyCharts, nbHits: 1 }
            })
            await onRequestGet({
                request: new Request("http://localhost/api/search?q=test"),
                env: mockEnv,
            } as any)

            expect(rootSpan.setAttributes).toHaveBeenCalledWith({
                "search.edge_cache": "miss",
                "search.tpuf_queries": 2,
                "search.tpuf_region": "aws-us-west-2",
                "search.tpuf_first_region": "aws-eu-central-1",
                "search.tpuf_hedged": "true",
                "search.tpuf_ms": 1800,
                "search.tpuf_server_ms": 280,
                "search.tpuf_cache_temperature": "hot,warm",
                // The slow query didn't report its embedding time
                "search.tpuf_embedding_ms": undefined,
                "search.tpuf_rerank_ms": 120,
                "search.tpuf_execution_ms": 190,
                "search.tpuf_exhaustive_search_count": 0,
            })
        })

        it("rejects an unknown engine", async () => {
            const response = await onRequestGet({
                request: new Request(
                    "http://localhost/api/search?q=test&engine=google"
                ),
                env: mockEnv,
            } as any)

            expect(response.status).toBe(400)
            const body = await response.json()
            assert(typeof body === "object" && body !== null && "error" in body)
            expect(body.error).toContain("turbopuffer, algolia")
        })
    })

    describe("query validation", () => {
        it("rejects a query over 512 characters", async () => {
            const response = await onRequestGet({
                request: new Request(
                    `http://localhost/api/search?engine=turbopuffer&q=${"a ".repeat(257)}`
                ),
                env: mockEnv,
            } as any)

            expect(response.status).toBe(400)
            expect(
                turbopufferSearch.searchChartsTurbopuffer
            ).not.toHaveBeenCalled()
        })

        it("rejects more than 50 countries or a country name over 200 characters, and accepts 50", async () => {
            const status = async (countries: string[]): Promise<number> =>
                (
                    await onRequestGet({
                        request: new Request(
                            `http://localhost/api/search?engine=turbopuffer&q=gdp&countries=${encodeURIComponent(countries.join("~"))}`
                        ),
                        env: mockEnv,
                    } as any)
                ).status
            const names = (n: number): string[] =>
                Array.from({ length: n }, (_, i) => `Country ${i}`)

            expect(await status(names(51))).toBe(400)
            expect(await status(["x".repeat(201)])).toBe(400)
            expect(
                turbopufferSearch.searchChartsTurbopuffer
            ).not.toHaveBeenCalled()
            expect(await status(names(50))).toBe(200)
        })

        it("filters by a region named in any case, and passes other entity names through", async () => {
            await onRequestGet({
                request: new Request(
                    "http://localhost/api/search?engine=turbopuffer&q=gdp&countries=france~CZECH%20REPUBLIC~Africa%20(FAO)"
                ),
                env: mockEnv,
            } as any)

            expect(
                turbopufferSearch.searchChartsTurbopuffer
            ).toHaveBeenCalledWith(
                expect.anything(),
                expect.objectContaining({
                    filters: [
                        { type: "country", name: "France" },
                        { type: "country", name: "Czechia" },
                        { type: "country", name: "Africa (FAO)" },
                    ],
                }),
                0,
                20,
                "http://localhost"
            )
        })
    })

    describe("pagination validation", () => {
        it("rejects a page that isn't a number", async () => {
            const request = new Request(
                "http://localhost/api/search?engine=turbopuffer&q=test&page=abc"
            )
            const response = await onRequestGet({
                request,
                env: mockEnv,
            } as any)

            expect(response.status).toBe(400)
            const body = await response.json()
            assert(typeof body === "object" && body !== null && "error" in body)
            expect(body.error).toBe("Invalid page parameter")
        })

        it("rejects negative page", async () => {
            const request = new Request(
                "http://localhost/api/search?engine=turbopuffer&q=test&page=-1"
            )
            const response = await onRequestGet({
                request,
                env: mockEnv,
            } as any)

            expect(response.status).toBe(400)
            const body = await response.json()
            assert(typeof body === "object" && body !== null && "error" in body)
            expect(body.error).toBe("Invalid page parameter")
        })

        it("rejects page > MAX_PAGE", async () => {
            const request = new Request(
                "http://localhost/api/search?engine=turbopuffer&q=test&page=1001"
            )
            const response = await onRequestGet({
                request,
                env: mockEnv,
            } as any)

            expect(response.status).toBe(400)
            const body = await response.json()
            assert(typeof body === "object" && body !== null && "error" in body)
            expect(body.error).toBe("Invalid page parameter")
        })

        it("rejects hitsPerPage < 1", async () => {
            const request = new Request(
                "http://localhost/api/search?engine=turbopuffer&q=test&hitsPerPage=0"
            )
            const response = await onRequestGet({
                request,
                env: mockEnv,
            } as any)

            expect(response.status).toBe(400)
            const body = await response.json()
            assert(typeof body === "object" && body !== null && "error" in body)
            expect(body.error).toBe("Invalid hitsPerPage parameter")
        })

        it("rejects hitsPerPage > MAX_HITS_PER_PAGE", async () => {
            const request = new Request(
                "http://localhost/api/search?engine=turbopuffer&q=test&hitsPerPage=101"
            )
            const response = await onRequestGet({
                request,
                env: mockEnv,
            } as any)

            expect(response.status).toBe(400)
            const body = await response.json()
            assert(typeof body === "object" && body !== null && "error" in body)
            expect(body.error).toBe("Invalid hitsPerPage parameter")
        })
    })

    describe("environment variables", () => {
        it("returns an error when TURBOPUFFER_API_KEY is missing", async () => {
            const request = new Request(
                "http://localhost/api/search?engine=turbopuffer&q=test"
            )
            const response = await onRequestGet({
                request,
                env: { ...mockEnv, TURBOPUFFER_API_KEY: undefined },
            } as any)

            expect(response.status).toBe(500)
            const body = await response.json()
            assert(typeof body === "object" && body !== null && "error" in body)
            expect(body.error).toBe(
                "An error occurred while processing the search request"
            )
        })
    })

    describe("response format", () => {
        it("returns successful response with correct headers", async () => {
            vi.spyOn(
                turbopufferSearch,
                "searchChartsTurbopuffer"
            ).mockResolvedValue({
                query: "test",
                results: [],
                nbHits: 0,
                page: 0,
                nbPages: 0,
                hitsPerPage: 20,
            })

            const request = new Request(
                "http://localhost/api/search?engine=turbopuffer&q=test"
            )
            const response = await onRequestGet({
                request,
                env: mockEnv,
            } as any)

            expect(response.status).toBe(200)
            expect(response.headers.get("Content-Type")).toBe(
                "application/json"
            )
            expect(response.headers.get("Cache-Control")).toBe(
                "public, max-age=600"
            )
            expect(response.headers.get("Access-Control-Allow-Origin")).toBe(
                "*"
            )
        })

        it("returns error response with CORS headers", async () => {
            const request = new Request(
                "http://localhost/api/search?engine=turbopuffer&q=test&type=invalid"
            )
            const response = await onRequestGet({
                request,
                env: mockEnv,
            } as any)

            expect(response.status).toBe(400)
            expect(response.headers.get("Access-Control-Allow-Origin")).toBe(
                "*"
            )
        })
    })
})
