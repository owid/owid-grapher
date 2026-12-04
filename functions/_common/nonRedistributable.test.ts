import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { GrapherState } from "@ourworldindata/grapher"
import {
    isRequestFromOwidSite,
    NON_REDISTRIBUTABLE_HEADER,
    serveChartDataJson,
} from "./nonRedistributable.js"

// The image renderer imports font binaries that Vite can't load in tests
vi.mock(import("./grapherRenderer.js"), () => ({}))

const VALUES_URL = "https://ourworldindata.org/grapher/some-chart.values.json"

const OWID_ORIGIN = { Origin: "https://ourworldindata.org" }
const OWID_REFERER = { Referer: "https://ourworldindata.org/search?q=deaths" }
const FOREIGN_ORIGIN = { Origin: "https://example.com" }
const NO_HEADERS = {}

function makeRequest(
    headers: Record<string, string>,
    url: string = VALUES_URL
): Request {
    return new Request(url, { headers })
}

function grapherStateWithData({
    nonRedistributable,
}: {
    nonRedistributable: boolean
}): GrapherState {
    const column = { def: { nonRedistributable } }
    return {
        inputTable: { columnsAsArray: [column] },
    } as unknown as GrapherState
}

describe(isRequestFromOwidSite, () => {
    it.each([
        ["our site's Origin", OWID_ORIGIN],
        [
            "a subdomain's Origin",
            { Origin: "https://archive.ourworldindata.org" },
        ],
        ["a preview's Origin", { Origin: "https://branch.owid.pages.dev" }],
        ["a local dev server's Origin", { Origin: "http://localhost:3030" }],
        [
            "a staging server's Origin",
            { Origin: "http://staging-site-some-branch" },
        ],
        ["our site's Referer, without Origin", OWID_REFERER],
    ])("accepts %s", (_, headers) => {
        expect(isRequestFromOwidSite(makeRequest(headers))).toBe(true)
    })

    it.each([
        ["no headers", NO_HEADERS],
        ["a foreign Origin", FOREIGN_ORIGIN],
        [
            "a lookalike domain",
            { Origin: "https://ourworldindata.org.example.com" },
        ],
        ["our domain over plain HTTP", { Origin: "http://ourworldindata.org" }],
        [
            "our URL in a foreign Referer's query",
            { Referer: "https://example.com/?r=https://ourworldindata.org" },
        ],
        // Sandboxed iframes and file:// pages
        ['Origin "null"', { Origin: "null" }],
        // Origin, when present, decides on its own
        [
            "a foreign Origin with our Referer",
            { ...FOREIGN_ORIGIN, ...OWID_REFERER },
        ],
        ['Origin "null" with our Referer', { Origin: "null", ...OWID_REFERER }],
        // Only the data API trusts our servers' User-Agent; nothing server-side
        // calls these endpoints
        [
            "our servers' User-Agent",
            { "User-Agent": "owid-grapher/1.0 (Our World In Data)" },
        ],
    ])("rejects %s", (_, headers) => {
        expect(isRequestFromOwidSite(makeRequest(headers))).toBe(false)
    })
})

/**
 * The edge cache is keyed on the URL alone, so a response that a browser on
 * our site warmed must not be served to a script on a later hit, and the 403
 * a script gets must not be served to our site. The cache below is a stand-in
 * for caches.default with the same keying.
 */
describe(serveChartDataJson, () => {
    let cache: Map<string, Response>

    beforeEach(() => {
        cache = new Map()
        vi.stubGlobal("caches", {
            default: {
                match: async (request: Request) =>
                    cache.get(request.url)?.clone(),
                put: async (request: Request, response: Response) => {
                    cache.set(request.url, response)
                },
            },
        })
    })

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    async function serve(
        headers: Record<string, string>,
        options: { nonRedistributable: boolean; url?: string }
    ): Promise<{ response: Response; computed: boolean }> {
        const request = makeRequest(headers, options.url)
        const pending: Promise<unknown>[] = []
        let computed = false
        const response = await serveChartDataJson(
            {
                request,
                waitUntil: (promise: Promise<unknown>) => {
                    pending.push(promise)
                },
            },
            new URL(request.url).searchParams,
            async () => {
                computed = true
                return {
                    json: { value: 42 },
                    grapherState: grapherStateWithData(options),
                }
            }
        )
        await Promise.all(pending)
        return { response, computed }
    }

    async function expectValues(
        response: Response,
        cacheControl: string
    ): Promise<void> {
        expect(response.status).toBe(200)
        expect(response.headers.get("Cache-Control")).toBe(cacheControl)
        expect(await response.json()).toEqual({ value: 42 })
    }

    // Restricted values may stay in the browser's cache, but not in shared ones
    const PRIVATE = "private, max-age=3600"
    const PUBLIC = "max-age=3600"

    async function expectRefused(response: Response): Promise<void> {
        expect(response.status).toBe(403)
        expect(response.headers.get("Cache-Control")).toBe("no-store")
        // Same shape as the CSV download's 403
        expect(await response.json()).toEqual({
            status: 403,
            error: expect.stringContaining(
                "This chart contains non-redistributable data"
            ),
        })
    }

    describe("for a chart with non-redistributable data", () => {
        const restricted = { nonRedistributable: true }

        describe.each([
            ["our site's Origin", OWID_ORIGIN],
            ["our site's Referer", OWID_REFERER],
        ])("serves values to requests with %s", (_, headers) => {
            it("on a cache miss", async () => {
                const { response, computed } = await serve(headers, restricted)
                expect(computed).toBe(true)
                await expectValues(response, PRIVATE)
            })

            it("on a cache hit", async () => {
                await serve(OWID_REFERER, restricted)
                const { response, computed } = await serve(headers, restricted)
                expect(computed).toBe(false)
                await expectValues(response, PRIVATE)
            })
        })

        describe.each([
            ["a foreign Origin", FOREIGN_ORIGIN],
            ["no Origin or Referer", NO_HEADERS],
        ])("refuses requests with %s", (_, headers) => {
            it("on a cache miss, still caching the values for our site", async () => {
                const { response, computed } = await serve(headers, restricted)
                expect(computed).toBe(true)
                await expectRefused(response)

                const fromOwidSite = await serve(OWID_REFERER, restricted)
                expect(fromOwidSite.computed).toBe(false)
                await expectValues(fromOwidSite.response, PRIVATE)
            })

            it("on a cache hit warmed by our site", async () => {
                await serve(OWID_REFERER, restricted)
                const { response, computed } = await serve(headers, restricted)
                expect(computed).toBe(false)
                await expectRefused(response)
            })
        })

        it("refuses requests from elsewhere with nocache, which skips the cache", async () => {
            const { response, computed } = await serve(NO_HEADERS, {
                ...restricted,
                url: `${VALUES_URL}?nocache`,
            })
            expect(computed).toBe(true)
            await expectRefused(response)
            expect(cache.size).toBe(0)
        })
    })

    describe("for a chart with open data", () => {
        const open = { nonRedistributable: false }

        it.each([
            ["our site's Referer", OWID_REFERER],
            ["a foreign Origin", FOREIGN_ORIGIN],
            ["no Origin or Referer", NO_HEADERS],
        ])("serves values to requests with %s", async (_, headers) => {
            const miss = await serve(headers, open)
            expect(miss.computed).toBe(true)
            await expectValues(miss.response, PUBLIC)

            const hit = await serve(headers, open)
            expect(hit.computed).toBe(false)
            await expectValues(hit.response, PUBLIC)
        })
    })

    it("recomputes a cached entry without the marker for requests from elsewhere", async () => {
        // An entry cached before this check existed
        cache.set(VALUES_URL, Response.json({ value: 42 }))

        const fromOwidSite = await serve(OWID_REFERER, {
            nonRedistributable: true,
        })
        expect(fromOwidSite.computed).toBe(false)
        expect(await fromOwidSite.response.json()).toEqual({ value: 42 })

        const fromElsewhere = await serve(NO_HEADERS, {
            nonRedistributable: true,
        })
        expect(fromElsewhere.computed).toBe(true)
        await expectRefused(fromElsewhere.response)
        expect(
            cache.get(VALUES_URL)?.headers.get(NON_REDISTRIBUTABLE_HEADER)
        ).toBe("1")
    })
})
