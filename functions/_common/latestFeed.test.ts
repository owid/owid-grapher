import { describe, it, expect, vi, beforeEach } from "vitest"
import {
    OwidGdocType,
    type LatestType,
    type PageChronologicalRecord,
} from "@ourworldindata/types"
import type { Env } from "./env.js"
import {
    loadLatestFeed,
    parseLatestTypes,
    queryLatestFeed,
} from "./latestFeed.js"
import { onRequestGet } from "../api/latest.js"

// Only the fields the feed filters on; cards read the rest
const record = (
    slug: string,
    type: OwidGdocType,
    latestType: LatestType | undefined,
    tags: string[]
): PageChronologicalRecord =>
    ({ slug, type, latestType, tags }) as PageChronologicalRecord

// Newest first, as the bake writes them
const RECORDS = [
    record("energy-insight", OwidGdocType.DataInsight, "data-insight", [
        "Energy",
    ]),
    record("health-article", OwidGdocType.Article, "article", ["Health"]),
    record("energy-topic-page", OwidGdocType.TopicPage, undefined, ["Energy"]),
    record("both-article", OwidGdocType.Article, "article", [
        "Energy",
        "Health",
    ]),
    record("energy-update", OwidGdocType.Announcement, "data-update", [
        "Energy",
    ]),
]

const slugs = (records: PageChronologicalRecord[]): string[] =>
    records.map((r) => r.slug)

describe(queryLatestFeed, () => {
    const query = { topics: [], latestTypes: [], offset: 0, length: 20 }

    it("lists everything /latest shows, newest first, without topic pages", () => {
        const page = queryLatestFeed(RECORDS, query)
        expect(slugs(page.hits)).toEqual([
            "energy-insight",
            "health-article",
            "both-article",
            "energy-update",
        ])
        expect(page.nbHits).toBe(4)
    })

    it("includes topic pages for the atom feed", () => {
        const page = queryLatestFeed(RECORDS, {
            ...query,
            includeTopicPages: true,
        })
        expect(slugs(page.hits)).toContain("energy-topic-page")
    })

    it("keeps records tagged with any of the topics and of any of the types", () => {
        const page = queryLatestFeed(RECORDS, {
            ...query,
            topics: ["Health", "Nonexistent"],
            latestTypes: ["article", "data-update"],
        })
        expect(slugs(page.hits)).toEqual(["health-article", "both-article"])
    })

    it("counts each filter's options under the other filter alone", () => {
        // Energy + article: the type counts ignore the type filter, the topic
        // counts ignore the topic filter
        const page = queryLatestFeed(RECORDS, {
            ...query,
            topics: ["Energy"],
            latestTypes: ["article"],
        })
        expect(slugs(page.hits)).toEqual(["both-article"])
        expect(page.latestTypeFacetCounts).toEqual({
            "data-insight": 1,
            article: 1,
            "data-update": 1,
        })
        expect(page.tagFacetCounts).toEqual({ Health: 2, Energy: 1 })
    })

    it("pages through the matches and counts them all", () => {
        const page = queryLatestFeed(RECORDS, {
            ...query,
            offset: 1,
            length: 2,
        })
        expect(slugs(page.hits)).toEqual(["health-article", "both-article"])
        expect(page.nbHits).toBe(4)
    })
})

describe(parseLatestTypes, () => {
    it("splits on ~ and separates types it doesn't know", () => {
        expect(parseLatestTypes("article~bogus~data-insight")).toEqual({
            latestTypes: ["article", "data-insight"],
            unknown: ["bogus"],
        })
        expect(parseLatestTypes(null)).toEqual({ latestTypes: [], unknown: [] })
    })
})

const jsonResponse = (body: unknown, etag?: string): Response =>
    new Response(JSON.stringify(body), {
        headers: etag ? { ETag: etag } : {},
    })

describe(loadLatestFeed, () => {
    const url = new URL("https://ourworldindata.org/api/latest")

    it("reuses the parsed records while the baked file's ETag is unchanged", async () => {
        const fetchAsset = vi
            .fn<(request: Request) => Promise<Response>>()
            .mockResolvedValueOnce(jsonResponse(RECORDS, '"v1"'))
            .mockResolvedValueOnce(new Response(null, { status: 304 }))
            .mockResolvedValueOnce(jsonResponse(RECORDS.slice(0, 1), '"v2"'))
        const env = { ASSETS: { fetch: fetchAsset } } as unknown as Env

        expect(await loadLatestFeed(env, url)).toHaveLength(5)
        expect(await loadLatestFeed(env, url)).toHaveLength(5)
        expect(fetchAsset.mock.calls[1][0].headers.get("If-None-Match")).toBe(
            '"v1"'
        )
        // A new deploy bakes a new file
        expect(await loadLatestFeed(env, url)).toHaveLength(1)
    })

    it("builds the file from the admin server on a local functions server", async () => {
        const fetchAsset = vi.fn(
            async () => new Response(null, { status: 404 })
        )
        const env = {
            ENV: "development",
            ADMIN_BASE_URL: "http://localhost:3030",
            ASSETS: { fetch: fetchAsset },
        } as unknown as Env
        const fetchSpy = vi
            .spyOn(globalThis, "fetch")
            .mockResolvedValue(jsonResponse(RECORDS))

        expect(await loadLatestFeed(env, url)).toHaveLength(5)
        expect(String(fetchSpy.mock.calls[0][0])).toBe(
            "http://localhost:3030/latest.json"
        )
        fetchSpy.mockRestore()
    })
})

describe("GET /api/latest", () => {
    const env = {
        ASSETS: { fetch: async () => jsonResponse(RECORDS, '"v3"') },
    } as unknown as Env
    const get = (query: string) =>
        onRequestGet({
            request: new Request(
                `https://ourworldindata.org/api/latest${query}`
            ),
            env,
        } as any)

    beforeEach(() => vi.restoreAllMocks())

    it("filters by the topics and type in the URL", async () => {
        const response = await get("?topics=Health~Energy&type=data-update")
        expect(response.status).toBe(200)
        const page = await response.json<{ hits: PageChronologicalRecord[] }>()
        expect(slugs(page.hits)).toEqual(["energy-update"])
    })

    it.each([
        ["?type=bogus", /Allowed types/],
        ["?offset=-1", /offset/],
        ["?length=0", /length/],
        ["?length=101", /length/],
    ])("rejects %s", async (query, message) => {
        const response = await get(query)
        expect(response.status).toBe(400)
        expect((await response.json<{ error: string }>()).error).toMatch(
            message
        )
    })
})
