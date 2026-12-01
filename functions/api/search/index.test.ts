import { describe, it, expect, vi, beforeEach, assert } from "vitest"
import { onRequestGet } from "./index.js"
import * as turbopufferSearch from "./turbopufferSearch.js"
import type { Env } from "../../_common/env.js"

// The searches themselves are stubbed; turbopufferSearch.test.ts tests them
vi.mock(import("./turbopufferSearch.js"), async (importOriginal) => {
    const actual = await importOriginal()
    return {
        ...actual,
        searchChartsTurbopuffer: vi.fn(),
        searchPagesTurbopuffer: vi.fn(),
        recommendTopicPagesTurbopuffer: vi.fn(),
    }
})

describe("Search API endpoint", () => {
    const mockEnv: Env = {
        TURBOPUFFER_API_KEY: "tpuf_test",
    } as Env

    // The engine object every search returns; its values don't matter here
    const ENGINE = {
        name: "turbopuffer" as const,
        region: "aws-eu-central-1" as const,
        serverMs: 0,
        cacheTemperature: "hot",
    }

    beforeEach(() => {
        vi.clearAllMocks()
    })

    describe("type parameter validation", () => {
        it("defaults to charts when type is not specified", async () => {
            const mockSearchCharts = vi
                .spyOn(turbopufferSearch, "searchChartsTurbopuffer")
                .mockResolvedValue({
                    engine: ENGINE,
                    query: "test",
                    results: [],
                    nbHits: 0,
                    page: 0,
                    nbPages: 0,
                    hitsPerPage: 20,
                })

            const request = new Request("http://localhost/api/search?q=test")
            await onRequestGet({ request, env: mockEnv } as any)

            expect(mockSearchCharts).toHaveBeenCalled()
        })

        it("accepts type=charts", async () => {
            const mockSearchCharts = vi
                .spyOn(turbopufferSearch, "searchChartsTurbopuffer")
                .mockResolvedValue({
                    engine: ENGINE,
                    query: "test",
                    results: [],
                    nbHits: 0,
                    page: 0,
                    nbPages: 0,
                    hitsPerPage: 20,
                })

            const request = new Request(
                "http://localhost/api/search?q=test&type=charts"
            )
            await onRequestGet({ request, env: mockEnv } as any)

            expect(mockSearchCharts).toHaveBeenCalled()
        })

        it("accepts type=pages", async () => {
            const mockSearchPages = vi
                .spyOn(turbopufferSearch, "searchPagesTurbopuffer")
                .mockResolvedValue({
                    engine: ENGINE,
                    query: "test",
                    results: [],
                    nbHits: 0,
                    offset: 0,
                    length: 20,
                })

            const request = new Request(
                "http://localhost/api/search?q=test&type=pages"
            )
            await onRequestGet({ request, env: mockEnv } as any)

            expect(mockSearchPages).toHaveBeenCalled()
        })

        it("rejects invalid type parameter", async () => {
            const request = new Request(
                "http://localhost/api/search?q=test&type=invalid"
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
                    engine: ENGINE,
                    query: "test",
                    results: [],
                    nbHits: 0,
                    offset: 0,
                    length: 10,
                })

            const request = new Request(
                "http://localhost/api/search?q=test&type=pages&page=2&hitsPerPage=10"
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
                    engine: ENGINE,
                    query: "climate",
                    results: [],
                    nbHits: 0,
                    offset: 0,
                    length: 20,
                })

            const request = new Request(
                "http://localhost/api/search?q=climate&type=pages"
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

        it("starts at offset instead of page when given, so a first page can be shorter", async () => {
            const mockSearchPages = vi
                .spyOn(turbopufferSearch, "searchPagesTurbopuffer")
                .mockResolvedValue({
                    engine: ENGINE,
                    query: "climate",
                    results: [],
                    nbHits: 0,
                    offset: 2,
                    length: 6,
                })

            const request = new Request(
                "http://localhost/api/search?q=climate&type=pages&offset=2&hitsPerPage=6"
            )
            await onRequestGet({ request, env: mockEnv } as any)

            expect(mockSearchPages).toHaveBeenCalledWith(
                expect.anything(),
                expect.objectContaining({
                    query: "climate",
                    pageTypes: ["article", "about-page"],
                }),
                2,
                6,
                "http://localhost"
            )
        })

        it("rejects a negative offset", async () => {
            const request = new Request(
                "http://localhost/api/search?q=climate&type=pages&offset=-1"
            )
            const response = await onRequestGet({
                request,
                env: mockEnv,
            } as any)

            expect(response.status).toBe(400)
        })
    })

    describe("pageTypes parameter", () => {
        it("passes a single pageTypes value through to the pages search", async () => {
            const mockSearchPages = vi
                .spyOn(turbopufferSearch, "searchPagesTurbopuffer")
                .mockResolvedValue({
                    engine: ENGINE,
                    query: "malaria",
                    results: [],
                    nbHits: 0,
                    offset: 0,
                    length: 20,
                })

            const request = new Request(
                "http://localhost/api/search?q=malaria&type=pages&pageTypes=data-insight"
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
                    engine: ENGINE,
                    query: "malaria",
                    results: [],
                    nbHits: 0,
                    offset: 0,
                    length: 20,
                })

            const request = new Request(
                "http://localhost/api/search?q=malaria&type=pages&pageTypes=article,%20about-page"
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
                "http://localhost/api/search?q=malaria&type=pages&pageTypes=bogus-type"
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
            engine: ENGINE,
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
                "http://localhost/api/search?q=deaths&resultType=writing"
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
                "http://localhost/api/search?q=deaths&topic=Health"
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
                engine: ENGINE,
                query: "gdp",
                results: [],
                nbHits: 0,
                offset: 0,
                length: 20,
            })

            const request = new Request(
                "http://localhost/api/search?q=gdp&type=topics&pageTypes=bogus"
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
                engine: ENGINE,
                query: "vaccines",
                results: [],
                nbHits: 0,
                offset: 0,
                length: 20,
            })

            const request = new Request(
                "http://localhost/api/search?q=vaccines&type=pages&pageTypes=topic-page&datasetProducts=WDI"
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
                'Ignored parameter "datasetProducts": it applies only to type=charts and type=topics.',
            ])
        })

        it("treats a parameter named after an Object property as unknown", async () => {
            vi.spyOn(
                turbopufferSearch,
                "searchChartsTurbopuffer"
            ).mockResolvedValue(chartsResponse)

            const request = new Request(
                "http://localhost/api/search?q=deaths&toString=1&constructor=x"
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
                engine: ENGINE,
                query: "",
                results: [],
                nbHits: 0,
                offset: 0,
                length: 20,
            }
            vi.spyOn(
                turbopufferSearch,
                "recommendTopicPagesTurbopuffer"
            ).mockResolvedValue(topicsResponse)
            const warningsFor = async (qs: string): Promise<unknown> => {
                const response = await onRequestGet({
                    request: new Request(`http://localhost/api/search?${qs}`),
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
                engine: ENGINE,
                query: "gdp",
                results: [],
                nbHits: 0,
                offset: 0,
                length: 20,
            })

            const response = await onRequestGet({
                request: new Request(
                    "http://localhost/api/search?q=gdp&type=pages&topics=&countries="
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
                "http://localhost/api/search?q=deaths&utm_source=owid-skills"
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
        const tagGraph = { name: "tag-graph-root", children: [] }
        const envWithAssets = {
            ...mockEnv,
            ASSETS: {
                fetch: vi
                    .fn()
                    .mockResolvedValue(new Response(JSON.stringify(tagGraph))),
            },
        } as unknown as Env
        const emptyPagesResponse = {
            engine: ENGINE,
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
                "http://localhost/api/search?q=gdp&type=topics&countries=France"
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
                "http://localhost/api/search?q=gdp&type=pages&pageTypes=topic-page"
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

    describe("pagination validation", () => {
        it("rejects negative page", async () => {
            const request = new Request(
                "http://localhost/api/search?q=test&page=-1"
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
                "http://localhost/api/search?q=test&page=1001"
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
                "http://localhost/api/search?q=test&hitsPerPage=0"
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
                "http://localhost/api/search?q=test&hitsPerPage=101"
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
            const request = new Request("http://localhost/api/search?q=test")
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
                engine: ENGINE,
                query: "test",
                results: [],
                nbHits: 0,
                page: 0,
                nbPages: 0,
                hitsPerPage: 20,
            })

            const request = new Request("http://localhost/api/search?q=test")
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
                "http://localhost/api/search?q=test&type=invalid"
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
