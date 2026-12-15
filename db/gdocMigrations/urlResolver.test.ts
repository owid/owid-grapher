import { describe, expect, it } from "vitest"
import { SqlQueryFn } from "./types.js"
import { createOwidUrlResolver } from "./urlResolver.js"

interface FakeGdoc {
    id: string
    slug: string
    type: string
    title?: string | null
    published?: boolean
}

function fakeDb(options: {
    redirects?: Record<string, string>
    gdocs?: FakeGdoc[]
}): { query: SqlQueryFn; queryCount: () => number } {
    let count = 0
    const query: SqlQueryFn = async (sql, parameters) => {
        count++
        if (sql.includes("FROM redirects")) {
            const target = options.redirects?.[String(parameters![0])]
            return target ? [{ target }] : []
        }
        if (sql.includes("FROM posts_gdocs")) {
            const [slug, ...types] = parameters as string[]
            return (options.gdocs ?? [])
                .filter(
                    (gdoc) =>
                        gdoc.slug === slug &&
                        types.includes(gdoc.type) &&
                        gdoc.published !== false
                )
                .map((gdoc) => ({ id: gdoc.id, title: gdoc.title ?? null }))
        }
        throw new Error(`unexpected sql: ${sql}`)
    }
    return { query, queryCount: () => count }
}

const lifeExpectancyGdoc: FakeGdoc = {
    id: "gdoc-abc",
    slug: "life-expectancy",
    type: "article",
    title: "Life Expectancy",
}

const expectedLifeExpectancy = {
    id: "gdoc-abc",
    url: "https://docs.google.com/document/d/gdoc-abc/edit",
    title: "Life Expectancy",
    anchorHtml:
        '<a href="https://docs.google.com/document/d/gdoc-abc/edit">Life Expectancy</a>',
}

describe(createOwidUrlResolver, () => {
    it("resolves a direct article slug with title and anchorHtml", async () => {
        const { query } = fakeDb({ gdocs: [lifeExpectancyGdoc] })
        const resolve = createOwidUrlResolver(query)
        expect(
            await resolve("https://ourworldindata.org/life-expectancy")
        ).toEqual(expectedLifeExpectancy)
        // www host and trailing slash also work
        expect(
            await resolve("https://www.ourworldindata.org/life-expectancy/")
        ).toEqual(expectedLifeExpectancy)
    })

    it("escapes HTML in titles and falls back to plain url when untitled", async () => {
        const { query } = fakeDb({
            gdocs: [
                {
                    id: "gdoc-co2",
                    slug: "co2",
                    type: "topic-page",
                    title: 'CO2 & "Greenhouse"\n<Emissions>',
                },
                {
                    id: "gdoc-untitled",
                    slug: "untitled",
                    type: "article",
                    title: null,
                },
            ],
        })
        const resolve = createOwidUrlResolver(query)
        expect(await resolve("https://ourworldindata.org/co2")).toEqual({
            id: "gdoc-co2",
            url: "https://docs.google.com/document/d/gdoc-co2/edit",
            title: 'CO2 & "Greenhouse" <Emissions>',
            anchorHtml:
                '<a href="https://docs.google.com/document/d/gdoc-co2/edit">CO2 &amp; &quot;Greenhouse&quot; &lt;Emissions&gt;</a>',
        })
        expect(await resolve("https://ourworldindata.org/untitled")).toEqual({
            id: "gdoc-untitled",
            url: "https://docs.google.com/document/d/gdoc-untitled/edit",
            title: null,
            anchorHtml: "https://docs.google.com/document/d/gdoc-untitled/edit",
        })
    })

    it("follows exact-match redirect chains", async () => {
        const { query } = fakeDb({
            redirects: {
                "/old-slug": "/interim-slug",
                "/interim-slug": "https://ourworldindata.org/life-expectancy",
            },
            gdocs: [lifeExpectancyGdoc],
        })
        const resolve = createOwidUrlResolver(query)
        expect(await resolve("https://ourworldindata.org/old-slug")).toEqual(
            expectedLifeExpectancy
        )
    })

    it("returns null on redirect cycles", async () => {
        const { query } = fakeDb({
            redirects: { "/a": "/b", "/b": "/a" },
            gdocs: [],
        })
        const resolve = createOwidUrlResolver(query)
        expect(await resolve("https://ourworldindata.org/a")).toBeNull()
    })

    it("returns null when a redirect chain exceeds MAX_REDIRECT_HOPS", async () => {
        const { query } = fakeDb({
            redirects: {
                "/h0": "/h1",
                "/h1": "/h2",
                "/h2": "/h3",
                "/h3": "/h4",
                "/h4": "/h5",
                "/h5": "/life-expectancy",
            },
            gdocs: [
                { id: "gdoc-h5", slug: "h5", type: "article" },
                lifeExpectancyGdoc,
            ],
        })
        const resolve = createOwidUrlResolver(query)
        expect(await resolve("https://ourworldindata.org/h0")).toBeNull()
    })

    it("resolves featured-viz top-level slugs", async () => {
        const { query } = fakeDb({
            gdocs: [
                {
                    id: "gdoc-fv",
                    slug: "income-mountains",
                    type: "featured-viz",
                    title: "Income Mountains",
                },
            ],
        })
        const resolve = createOwidUrlResolver(query)
        expect(
            await resolve("https://ourworldindata.org/income-mountains")
        ).toEqual({
            id: "gdoc-fv",
            url: "https://docs.google.com/document/d/gdoc-fv/edit",
            title: "Income Mountains",
            anchorHtml:
                '<a href="https://docs.google.com/document/d/gdoc-fv/edit">Income Mountains</a>',
        })
    })

    it("resolves prefixed paths type-aware", async () => {
        const { query } = fakeDb({
            gdocs: [
                {
                    id: "gdoc-di",
                    slug: "some-insight",
                    type: "data-insight",
                    title: "Some Insight",
                },
                {
                    id: "gdoc-author",
                    slug: "jane-doe",
                    type: "author",
                    title: "Jane Doe",
                },
                // same slug as the data insight, but an article — must not match
                {
                    id: "gdoc-article",
                    slug: "some-insight",
                    type: "article",
                    title: "Wrong match",
                },
            ],
        })
        const resolve = createOwidUrlResolver(query)
        expect(
            await resolve(
                "https://ourworldindata.org/data-insights/some-insight"
            )
        ).toEqual({
            id: "gdoc-di",
            url: "https://docs.google.com/document/d/gdoc-di/edit",
            title: "Some Insight",
            anchorHtml:
                '<a href="https://docs.google.com/document/d/gdoc-di/edit">Some Insight</a>',
        })
        expect(
            await resolve("https://ourworldindata.org/team/jane-doe")
        ).toEqual({
            id: "gdoc-author",
            url: "https://docs.google.com/document/d/gdoc-author/edit",
            title: "Jane Doe",
            anchorHtml:
                '<a href="https://docs.google.com/document/d/gdoc-author/edit">Jane Doe</a>',
        })
    })

    it.each([
        ["grapher pages", "https://ourworldindata.org/grapher/life-expectancy"],
        ["explorer pages", "https://ourworldindata.org/explorers/co2"],
        ["external hosts", "https://example.com/life-expectancy"],
        [
            "query strings",
            "https://ourworldindata.org/life-expectancy?tab=chart",
        ],
        ["anchors", "https://ourworldindata.org/life-expectancy#key-insights"],
        ["the homepage", "https://ourworldindata.org/"],
        [
            "gdoc urls (idempotency)",
            "https://docs.google.com/document/d/gdoc-abc/edit",
        ],
        ["non-urls", "not a url"],
        [
            "malformed percent-encoding",
            "https://ourworldindata.org/100%-renewable",
        ],
    ])("returns null for %s", async (_description, url) => {
        const { query } = fakeDb({ gdocs: [lifeExpectancyGdoc] })
        const resolve = createOwidUrlResolver(query)
        expect(await resolve(url)).toBeNull()
    })

    it("returns null for ambiguous and unpublished slugs", async () => {
        const { query } = fakeDb({
            gdocs: [
                { id: "gdoc-1", slug: "poverty", type: "article" },
                { id: "gdoc-2", slug: "poverty", type: "topic-page" },
                {
                    id: "gdoc-3",
                    slug: "draft-page",
                    type: "article",
                    published: false,
                },
            ],
        })
        const resolve = createOwidUrlResolver(query)
        expect(await resolve("https://ourworldindata.org/poverty")).toBeNull()
        expect(
            await resolve("https://ourworldindata.org/draft-page")
        ).toBeNull()
    })

    it("caches results per resolver instance", async () => {
        const { query, queryCount } = fakeDb({ gdocs: [lifeExpectancyGdoc] })
        const resolve = createOwidUrlResolver(query)
        await resolve("https://ourworldindata.org/life-expectancy")
        const countAfterFirst = queryCount()
        await resolve("https://ourworldindata.org/life-expectancy")
        expect(queryCount()).toEqual(countAfterFirst)
    })
})
