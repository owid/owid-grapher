/**
 * /api/search answered from turbopuffer. The tests stub `fetch` and check
 * both sides of the boundary: the query bodies sent to turbopuffer (which
 * namespace, filters and tuning) and the responses built from its rows
 * (hits, highlights, paging and counts).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { onRequestGet } from "./index.js"
import type { Env } from "../../_common/env.js"
import type { SearchApiResponse, SearchPagesApiResponse } from "./searchApi.js"
import type {
    PublicTagGraphArea,
    SearchAutocompleteResponse,
} from "@ourworldindata/types"

const env = {
    ENV: "development",
    TURBOPUFFER_API_KEY: "tpuf_test",
} as Env

const performance = {
    server_total_ms: 21,
    embedding_ms: 8,
    cache_temperature: "hot",
}
const billing = {
    billable_logical_bytes_queried: 1,
    billable_logical_bytes_returned: 1,
}

const lifeExpectancy = {
    id: "1",
    $dist: 0.9,
    chart_key: "grapher/life-expectancy",
    type: "chart",
    slug: "life-expectancy",
    queryParams: "",
    title: "Life expectancy",
    subtitle: "Period life expectancy at birth",
    source: "UN WPP (2024)",
    variantName: "",
    containerTitle: "",
    availableEntities: ["France"],
    availableTabs: ["chart", "map"],
    publishedAt: "2020-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    tags: ["Life Expectancy"],
    popularity: 0.9,
}
const covidDeaths = {
    id: "covid-3",
    $dist: 0.5,
    chart_key: "explorer/covid?metric=deaths",
    type: "explorerView",
    slug: "covid",
    queryParams: "?metric=deaths",
    title: "Covid deaths",
    subtitle: "Confirmed deaths",
    variantName: "",
    containerTitle: "Covid explorer",
    availableEntities: ["France"],
    availableTabs: ["chart"],
    explorerType: "indicator",
    tags: ["COVID-19"],
    popularity: 0.8,
}

/** What turbopuffer answers a query with, by the shape of the query */
function respond(
    body: Record<string, unknown>,
    rows: unknown[],
    count: number
): Response {
    if (body.aggregate_by)
        return new Response(
            JSON.stringify(
                body.group_by
                    ? {
                          aggregation_groups: Array.from(
                              { length: count },
                              (_, i) => ({ path: `/${i}`, count: 2 })
                          ),
                          performance,
                          billing,
                      }
                    : { aggregations: { count }, performance, billing }
            )
        )
    if (body.queries)
        return new Response(
            JSON.stringify({ results: [{ rows }], performance, billing })
        )
    return new Response(JSON.stringify({ rows, performance, billing }))
}

const search = async (
    params: string,
    searchEnv: Env = env,
    location?: { country?: string; continent?: string }
): Promise<Response> =>
    onRequestGet({
        request: Object.assign(
            // A test's own engine comes first, and the first value wins
            new Request(
                `http://localhost/api/search?${params}&engine=turbopuffer`
            ),
            { cf: location }
        ),
        env: searchEnv,
    } as any)

const searchJson = async <T = SearchApiResponse>(
    params: string,
    searchEnv: Env = env
): Promise<T & { warnings?: string[] }> => {
    const response = await search(params, searchEnv)
    expect(response.status).toBe(200)
    return response.json()
}

describe("/api/search on turbopuffer", () => {
    const fetchMock = vi.fn()
    /** The rows each namespace returns, and the count of every count query */
    let rows: unknown[]
    let pageRows: unknown[]
    let count: number
    /** The bodies turbopuffer was sent, with the namespace each went to */
    const sent = (): { url: string; body: any }[] =>
        fetchMock.mock.calls.map(([url, init]) => ({
            url,
            body: JSON.parse(init.body),
        }))

    beforeEach(() => {
        rows = [lifeExpectancy, covidDeaths]
        pageRows = []
        count = 2
        fetchMock.mockImplementation(async (url: string, init: RequestInit) =>
            respond(
                JSON.parse(init.body as string),
                url.includes("owid-pages") ? pageRows : rows,
                count
            )
        )
        vi.stubGlobal("fetch", fetchMock)
    })

    afterEach(() => {
        vi.unstubAllGlobals()
        fetchMock.mockReset()
    })

    describe("charts", () => {
        it("searches with the site's tuning: text and vector candidates reranked by zerank-2, with synonyms and fuzzy matches", async () => {
            await searchJson("q=life")

            const [{ url, body }] = sent()
            expect(url).toBe(
                "https://aws-eu-central-1.turbopuffer.com/v2/namespaces/owid-charts-v1/query"
            )
            expect(body.rerank_by.model).toBe("zeroentropy/zerank-2")
            // A pool of 50 from each half
            expect(body.queries[0].limit.total).toBe(50)
            expect(body.limit).toBe(100)
            const textRanking = JSON.stringify(body.queries[0].rank_by)
            expect(textRanking).toContain("Fuzzy")
            expect(textRanking).toContain('"life"')
        })

        it("leaves out featured-metric copies from a typed search, and income-group ones without a country", async () => {
            await searchJson("q=life")
            const filters = JSON.stringify(sent()[0].body.queries[1].filters)
            expect(filters).toContain('["isFM","Eq",false]')
            expect(filters).toContain('["isIncomeGroupSpecificFM","Eq",false]')

            fetchMock.mockClear()
            await searchJson("q=life&countries=France")
            const withCountry = JSON.stringify(
                sent()[0].body.queries[1].filters
            )
            expect(withCountry).not.toContain("isIncomeGroupSpecificFM")
            expect(withCountry).toContain(
                '["availableEntities","ContainsAny",["France"]]'
            )
        })

        it("filters by topic and all countries", async () => {
            await searchJson(
                "q=life&countries=France~Spain&requireAllCountries=true&topics=Health"
            )
            const filters = sent()[0].body.queries[1].filters[1]
            expect(filters).toEqual(
                expect.arrayContaining([
                    [
                        "And",
                        [
                            ["availableEntities", "Contains", "France"],
                            ["availableEntities", "Contains", "Spain"],
                        ],
                    ],
                    ["tags", "ContainsAny", ["Health"]],
                ])
            )
        })

        it("returns the public attributes with links, leaving out empty values and the index's own", async () => {
            const json = await searchJson("q=life")

            expect(json.results).toEqual([
                {
                    title: "Life expectancy",
                    slug: "life-expectancy",
                    subtitle: "Period life expectancy at birth",
                    source: "UN WPP (2024)",
                    type: "chart",
                    availableEntities: ["France"],
                    availableTabs: ["chart", "map"],
                    publishedAt: "2020-01-01T00:00:00.000Z",
                    updatedAt: "2026-01-01T00:00:00.000Z",
                    url: "http://localhost/grapher/life-expectancy",
                },
                {
                    title: "Covid deaths",
                    containerTitle: "Covid explorer",
                    slug: "covid",
                    subtitle: "Confirmed deaths",
                    type: "explorerView",
                    queryParams: "?metric=deaths",
                    explorerType: "indicator",
                    availableEntities: ["France"],
                    availableTabs: ["chart"],
                    url: "http://localhost/explorers/covid?metric=deaths",
                },
            ])
        })

        it("filters by any of each dataset facet's values", async () => {
            await searchJson(
                "q=gdp&datasetProducts=World%20Development%20Indicators~Maddison%20Project%20Database&datasetProducers=World%20Bank"
            )
            const filters = sent()[0].body.queries[1].filters[1]
            expect(filters).toEqual(
                expect.arrayContaining([
                    [
                        "datasetProducts",
                        "ContainsAny",
                        [
                            "World Development Indicators",
                            "Maddison Project Database",
                        ],
                    ],
                    ["datasetProducers", "ContainsAny", ["World Bank"]],
                ])
            )
        })

        it("highlights the query's words in each subtitle, from either half of the search", async () => {
            rows = [
                {
                    ...lifeExpectancy,
                    subtitle_highlight: [
                        {
                            text: "Period life expectancy at birth",
                            fragment_range: [0, 31],
                            match_ranges: [[7, 11]],
                        },
                    ],
                },
                { ...covidDeaths, subtitle_highlight: [] },
            ]
            const json = await searchJson("q=life")

            const { body } = sent()[0]
            for (const half of body.queries)
                expect(half.compute_attributes.subtitle_highlight).toEqual([
                    "Highlight",
                    "subtitle",
                    expect.objectContaining({ fragment_by: "none" }),
                ])
            expect(json.results[0].highlights).toEqual({ subtitle: [[7, 11]] })
            expect(json.results[1]).not.toHaveProperty("highlights")
        })

        it("cuts every page of a typed search from the same ranked rows, and counts only those", async () => {
            const json = await searchJson("q=life&page=1&hitsPerPage=1")

            // The rerank scores a fixed pool, so page 1 asks for the same top 100
            expect(sent()).toHaveLength(1)
            expect(sent()[0].body.limit).toBe(100)
            expect(json.results.map((hit) => hit.slug)).toEqual(["covid"])
            expect(json).toMatchObject({ nbHits: 2, nbPages: 2, page: 1 })
        })

        it("keeps the rows the rerank model scores near the best, and none when even the best is unrelated", async () => {
            rows = [lifeExpectancy, { ...covidDeaths, $dist: 0.05 }]
            const json = await searchJson("q=life")
            expect(json.results.map((hit) => hit.slug)).toEqual([
                "life-expectancy",
            ])
            expect(json.nbHits).toBe(1)

            // The vector half returns its pool even for gibberish
            rows = [
                { ...lifeExpectancy, $dist: 0.004 },
                { ...covidDeaths, $dist: 0.001 },
            ]
            const gibberish = await searchJson("q=asdfghjk")
            expect(gibberish.results).toEqual([])
            expect(gibberish.nbHits).toBe(0)
        })

        it("browses without a query with featured-metric copies first in their topic's order, then by popularity, in the same order every time, counting every chart except featured-metric copies", async () => {
            count = 12_000
            const json = await searchJson("page=2&hitsPerPage=20")

            const [query, counting] = sent().map(({ body }) => body)
            // Each page is its own query, so ties need a stable order
            expect(query.rank_by).toEqual([
                ["isFM", "desc"],
                ["fmRank", "asc"],
                ["popularity", "desc"],
                ["id", "asc"],
            ])
            expect(query.limit.total).toBe(60)
            expect(counting.aggregate_by).toEqual({ count: ["Count"] })
            expect(counting.group_by).toBeUndefined()
            expect(JSON.stringify(counting.filters)).toContain(
                '["isFM","Eq",false]'
            )
            // An exact count, though browsing pages no further than the 1000th result
            expect(json).toMatchObject({ nbHits: 12_000, nbPages: 50 })
        })

        it("counts a topic's charts one per chart, featured-metric copies included", async () => {
            // A topic's FM copy can be listed without its chart, which
            // needn't carry the topic's tag
            count = 13
            const json = await searchJson("topics=Health")

            const counting = sent()[1].body
            expect(counting.group_by).toEqual(["chart_key"])
            expect(JSON.stringify(counting.filters)).not.toContain("isFM")
            expect(json.nbHits).toBe(13)
        })
    })

    describe("pages", () => {
        const chunk = {
            $dist: 0.9,
            type: "article",
            slug: "vaccines",
            path: "/vaccines",
            title: "Vaccines",
            thumbnailUrl: "https://example.org/thumb.png",
            date: "2026-01-01T00:00:00.000Z",
            authors: ["A. Author"],
            excerpt: "How vaccines work",
            excerptLong: [],
            popularity: 0.4,
        }

        it("searches the page types without fuzzy matching, one hit per page", async () => {
            pageRows = [
                {
                    ...chunk,
                    id: "a-c1",
                    content: "First. Vaccines saved lives.",
                },
            ]
            const json = await searchJson<SearchPagesApiResponse>(
                "type=pages&q=vaccines&pageTypes=article"
            )

            const [{ url, body }] = sent()
            expect(url).toContain("/v2/namespaces/owid-pages-v1/query")
            // Articles share their rerank with data insights and profiles
            expect(body.queries[1].filters).toEqual([
                "type",
                "In",
                ["data-insight", "article", "about-page", "profile"],
            ])
            expect(body.queries[1].limit.per.attributes).toEqual(["path"])
            expect(body.queries[0].limit.total).toBe(30)
            expect(JSON.stringify(body.queries[0].rank_by)).not.toContain(
                "Fuzzy"
            )
            expect(json.warnings).toBeUndefined()
            expect(json.results).toEqual([
                {
                    type: "article",
                    slug: "vaccines",
                    title: "Vaccines",
                    thumbnailUrl: "https://example.org/thumb.png",
                    date: "2026-01-01T00:00:00.000Z",
                    authors: ["A. Author"],
                    content: "First. Vaccines saved lives.",
                    excerpt: "How vaccines work",
                    excerptLong: [],
                    url: "http://localhost/vaccines",
                },
            ])
        })

        it("ranks data insights, articles and profiles in one rerank, each search keeping its own types", async () => {
            pageRows = [
                { ...chunk, id: "a-c0", content: "Vaccines." },
                // Far below the article, but the best data insight
                {
                    ...chunk,
                    $dist: 0.05,
                    id: "di-c0",
                    type: "data-insight",
                    slug: "measles",
                    path: "/data-insights/measles",
                    title: "Measles cases fell",
                    content: "Vaccines.",
                },
            ]
            const insights = await searchJson<SearchPagesApiResponse>(
                "type=pages&q=vaccines&pageTypes=data-insight"
            )
            const articles = await searchJson<SearchPagesApiResponse>(
                "type=pages&q=vaccines&pageTypes=article"
            )

            // The same ranking request, so the second finds it cached
            const [first, second] = sent()
            expect(second.body).toEqual(first.body)
            // The relevance cut is relative to the best row of the kept types
            expect(insights.results.map((hit) => hit.slug)).toEqual(["measles"])
            expect(articles.results.map((hit) => hit.slug)).toEqual([
                "vaccines",
            ])
        })

        it("ranks other page types on their own", async () => {
            pageRows = [{ ...chunk, id: "a-c0", content: "Vaccines." }]
            await searchJson<SearchPagesApiResponse>(
                "type=pages&q=vaccines&pageTypes=article,topic-page"
            )

            const [{ body }] = sent()
            expect(body.queries[1].filters).toEqual([
                "type",
                "In",
                ["article", "topic-page"],
            ])
            expect(body.queries[0].limit.total).toBe(20)
        })

        it("cuts a 20-word snippet around the first match with its words highlighted, as Algolia did", async () => {
            pageRows = [
                {
                    ...chunk,
                    id: "a-c0",
                    content: "First. Vaccines saved lives.",
                    content_highlight: [
                        {
                            text: "First. Vaccines saved lives.",
                            fragment_range: [0, 28],
                            match_ranges: [[7, 15]],
                        },
                    ],
                },
                // Longer than the snippet, so cut with "…" where the text goes on
                {
                    ...chunk,
                    id: "b-c0",
                    slug: "polio",
                    path: "/polio",
                    content:
                        "w0 w1 w2 w3 w4 w5 w6 w7 w8 w9 w10 w11 w12 w13 w14 w15 w16 w17 w18 w19 w20 w21 w22 w23 w24 vaccines w26 w27 w28 w29",
                    content_highlight: [
                        {
                            text: "w0 w1 w2 w3 w4 w5 w6 w7 w8 w9 w10 w11 w12 w13 w14 w15 w16 w17 w18 w19 w20 w21 w22 w23 w24 vaccines w26 w27 w28 w29",
                            fragment_range: [0, 114],
                            match_ranges: [[90, 98]],
                        },
                    ],
                },
                // Found by the vector half alone, so no word matched
                {
                    ...chunk,
                    id: "c-c0",
                    slug: "immunization",
                    path: "/immunization",
                    content: "Shots prevent disease.",
                    content_highlight: [
                        {
                            text: "Shots prevent disease.",
                            fragment_range: [0, 22],
                            match_ranges: [],
                        },
                    ],
                },
            ]
            const json = await searchJson<SearchPagesApiResponse>(
                "type=pages&q=vaccines"
            )

            for (const half of sent()[0].body.queries)
                expect(half.compute_attributes.content_highlight).toEqual([
                    "Highlight",
                    "content",
                    expect.objectContaining({ fragment_by: "none" }),
                ])
            expect(json.results[0].snippet).toEqual({
                text: "First. Vaccines saved lives.",
                highlights: [[7, 15]],
            })
            // Words 10–29: the match sits mid-window, and the text ends with the window
            const window =
                "… w10 w11 w12 w13 w14 w15 w16 w17 w18 w19 w20 w21 w22 w23 w24 vaccines w26 w27 w28 w29"
            expect(json.results[1].snippet).toEqual({
                text: window,
                highlights: [
                    [
                        window.indexOf("vaccines"),
                        window.indexOf("vaccines") + 8,
                    ],
                ],
            })
            expect(json.results[2].snippet).toEqual({
                text: "Shots prevent disease.",
                highlights: [],
            })
        })

        it("starts at any offset of the ranked pages", async () => {
            pageRows = ["a", "b", "c", "d"].map((slug, i) => ({
                ...chunk,
                id: `${slug}-c0`,
                slug,
                path: `/${slug}`,
                $dist: 0.9 - i * 0.01,
            }))
            const json = await searchJson<SearchPagesApiResponse>(
                "type=pages&q=vaccines&offset=1&hitsPerPage=2"
            )
            expect(json.results.map((hit) => hit.slug)).toEqual(["b", "c"])
            expect(json).toMatchObject({ nbHits: 4, offset: 1, length: 2 })
        })

        it("keeps profiles of the selected countries and other pages that name every one of them in their title or topics", async () => {
            await searchJson<SearchPagesApiResponse>(
                "type=pages&pageTypes=article,profile&countries=france~spain&topics=Energy"
            )
            const { filters } = sent()[0].body
            expect(filters).toEqual([
                "And",
                [
                    ["type", "In", ["article", "profile"]],
                    [
                        "Or",
                        [
                            [
                                "And",
                                [
                                    ["type", "Eq", "profile"],
                                    [
                                        "availableEntities",
                                        "ContainsAny",
                                        ["France", "Spain"],
                                    ],
                                ],
                            ],
                            [
                                "And",
                                [
                                    ["type", "NotEq", "profile"],
                                    [
                                        "Or",
                                        [
                                            [
                                                "title",
                                                "ContainsTokenSequence",
                                                "France",
                                            ],
                                            [
                                                "tags",
                                                "ContainsTokenSequence",
                                                "France",
                                            ],
                                        ],
                                    ],
                                    [
                                        "Or",
                                        [
                                            [
                                                "title",
                                                "ContainsTokenSequence",
                                                "Spain",
                                            ],
                                            [
                                                "tags",
                                                "ContainsTokenSequence",
                                                "Spain",
                                            ],
                                        ],
                                    ],
                                ],
                            ],
                        ],
                    ],
                    ["tags", "Contains", "Energy"],
                ],
            ])
        })

        it("counts pages, not their chunks, when browsing", async () => {
            count = 7
            const json = await searchJson<SearchPagesApiResponse>(
                "type=pages&pageTypes=data-insight"
            )
            const counting = sent()[1].body
            expect(counting.group_by).toEqual(["path"])
            expect(json.nbHits).toBe(7)
        })
    })

    describe("topics", () => {
        const tagGraph: PublicTagGraphArea[] = [
            {
                id: 1,
                name: "Health",
                topics: [
                    { id: 2, name: "Life Expectancy", slug: "life-expectancy" },
                    { id: 3, name: "COVID-19", slug: "coronavirus" },
                ],
            },
        ]
        const envWithAssets = {
            ...env,
            ASSETS: {
                fetch: vi.fn(
                    async () => new Response(JSON.stringify(tagGraph))
                ),
            },
        } as unknown as Env

        it("recommends the topic pages of the best-ranked charts, best first", async () => {
            pageRows = [
                {
                    type: "topic-page",
                    slug: "coronavirus",
                    title: "COVID-19",
                    path: "/coronavirus",
                },
                {
                    type: "topic-page",
                    slug: "life-expectancy",
                    title: "Life Expectancy",
                    path: "/life-expectancy",
                },
            ]
            const json = await searchJson<SearchPagesApiResponse>(
                "type=topics&q=life",
                envWithAssets
            )

            const [charts, pages] = sent()
            expect(charts.url).toContain("owid-charts-v1")
            expect(pages.body.filters[1]).toContainEqual([
                "path",
                "In",
                ["/life-expectancy", "/coronavirus"],
            ])
            expect(json.results.map((hit) => hit.slug)).toEqual([
                "life-expectancy",
                "coronavirus",
            ])
        })

        it("searches topic pages by their text when no chart has a topic page", async () => {
            rows = [{ ...covidDeaths, tags: ["Uncharted"] }]
            await searchJson<SearchPagesApiResponse>(
                "type=topics&q=life",
                envWithAssets
            )
            const pages = sent()[1]
            expect(pages.url).toContain("owid-pages-v1")
            expect(JSON.stringify(pages.body)).toContain(
                '["type","In",["topic-page","linear-topic-page"]]'
            )
        })

        it("rejects a topic that isn't in the tag graph when nothing matches, listing the ones that are", async () => {
            rows = []
            count = 0
            const response = await search("q=life&topics=Helth", envWithAssets)
            expect(response.status).toBe(400)
            const { error }: { error: string } = await response.json()
            expect(error).toContain('The topic "Helth" does not exist')
            expect(error).toContain(
                "Available topics: COVID-19, Health, Life Expectancy"
            )

            // An existing topic without matches is just an empty result
            const empty = await searchJson(
                "q=life&topics=Health",
                envWithAssets
            )
            expect(empty.nbHits).toBe(0)
        })
    })

    describe("autocomplete", () => {
        type Autocomplete = SearchAutocompleteResponse
        const page = (type: string, slug: string, title: string) => ({
            type,
            slug,
            title,
            path: `/${slug}`,
        })
        const chartTitled = (slug: string, title: string) => ({
            ...lifeExpectancy,
            chart_key: `grapher/${slug}`,
            slug,
            title,
        })
        /** The rows each kind of suggestion's query returns */
        let profileRows: unknown[]
        let featuredVizRows: unknown[]
        /** The body sent for each kind of suggestion */
        const sentFor = (
            kind: "charts" | "pages" | "profiles" | "featuredViz"
        ): any =>
            sent().find(({ url, body }) => kindOf(url, body) === kind)?.body
        const kindOf = (url: string, body: any): string => {
            if (!url.includes("owid-pages")) return "charts"
            const filters = JSON.stringify(body.filters)
            if (filters.includes("pinnedForSearches")) return "featuredViz"
            if (filters.includes('["type","In",["profile"]]')) return "profiles"
            return "pages"
        }

        beforeEach(() => {
            profileRows = []
            featuredVizRows = []
            fetchMock.mockImplementation(
                async (url: string, init: RequestInit) => {
                    const body = JSON.parse(init.body as string)
                    const kind = kindOf(url, body)
                    return respond(
                        body,
                        kind === "charts"
                            ? rows
                            : kind === "profiles"
                              ? profileRows
                              : kind === "featuredViz"
                                ? featuredVizRows
                                : pageRows,
                        count
                    )
                }
            )
        })

        it("matches titles alone with the last word as a prefix, ordering equal matches by popularity, without vectors or a rerank", async () => {
            await searchJson<Autocomplete>("type=autocomplete&q=CO2%20emis")

            const charts = sentFor("charts")
            const [sum, [everyWord, exactWords, wholeLastWord, popularity]] =
                charts.rank_by
            expect(sum).toBe("Sum")
            // Every title with the words scores alike, through a synonym too
            // ("CO₂ emissions" and "Carbon dioxide emissions" for "co2")
            expect(everyWord.slice(0, 2)).toEqual(["Product", 1])
            expect(JSON.stringify(everyWord)).toContain('"carbon dioxide"')
            // Words and one-word synonyms score above longer synonyms, as
            // Algolia's "exact" criterion does
            expect(exactWords.slice(0, 2)).toEqual(["Product", 1])
            expect(JSON.stringify(exactWords)).toContain('"co₂"')
            expect(JSON.stringify(exactWords)).not.toContain('"carbon dioxide"')
            // A whole last word scores above a prefix
            expect(wholeLastWord).toEqual([
                "Product",
                1,
                ["Or", [["title", "ContainsTokenSequence", "emis"]]],
            ])
            expect(popularity).toEqual([
                "Product",
                1,
                ["Max", [0, ["Attribute", "popularity"]]],
            ])
            expect(charts.rerank_by).toBeUndefined()
            expect(charts.queries).toBeUndefined()
            // Synonyms widen which titles match ("CO₂") without scoring
            expect(JSON.stringify(charts.filters)).toContain(
                '["title","ContainsTokenSequence","co₂"]'
            )
            expect(JSON.stringify(charts.filters)).toContain(
                '["title","ContainsTokenSequence","carbon dioxide"]'
            )
            expect(JSON.stringify(charts.filters)).toContain(
                '["isFM","Eq",false]'
            )
            expect(charts.include_attributes).toEqual([
                "chart_key",
                "type",
                "slug",
                "queryParams",
                "title",
            ])
            // The typed words in the title, a whole last word included, which
            // the prefix match alone misses when its stem differs ("emissions")
            expect(
                charts.compute_attributes.title_highlight[2].rank_fragments_by
            ).toEqual([
                "Sum",
                [
                    ["$fragment", "BM25", "co2 emis", { last_as_prefix: true }],
                    ["$fragment", "BM25", "co2 emis"],
                ],
            ])
        })

        it("matches titles with every typed word, and with all but one when none has every one", async () => {
            // No chart title has every word, so the charts index is asked again
            let chartQueries = 0
            fetchMock.mockImplementation(
                async (url: string, init: RequestInit) => {
                    const body = JSON.parse(init.body as string)
                    const isChart = kindOf(url, body) === "charts"
                    if (isChart) chartQueries++
                    return respond(
                        body,
                        isChart && chartQueries > 1 ? rows : [],
                        count
                    )
                }
            )
            const json = await searchJson<Autocomplete>(
                "type=autocomplete&q=tobacco%20us"
            )

            const sentCharts = sent().filter(
                ({ url, body }) => kindOf(url, body) === "charts"
            )
            expect(sentCharts).toHaveLength(2)
            // Every word ("tobacco" whole, "us" as a prefix), then either
            const [every, allButOne] = sentCharts.map(({ body }) =>
                JSON.stringify(body.filters)
            )
            expect(every).toContain(
                '["And",[["Or",[["title","ContainsTokenSequence","tobacco"]'
            )
            expect(allButOne).toContain(
                '["And",[["Or",[["title","ContainsAnyToken","us",{"last_as_prefix":true}]'
            )
            // where BM25 ranks the rarer word's matches first
            expect(JSON.stringify(sentCharts[1].body.rank_by)).toContain(
                '["title","BM25","tobacco"]'
            )
            expect(json.charts.length).toBeGreaterThan(0)
        })

        it("suggests each chart title once, the first three, with the typed words highlighted", async () => {
            rows = [
                {
                    ...chartTitled("co2", "CO₂ emissions"),
                    title_highlight: [
                        {
                            text: "CO₂ emissions",
                            fragment_range: [0, 13],
                            match_ranges: [[4, 13]],
                        },
                    ],
                },
                // The same chart as an explorer view
                { ...covidDeaths, title: "CO₂ emissions" },
                chartTitled("co2-per-capita", "CO₂ emissions per capita"),
                chartTitled("co2-by-fuel", "CO₂ emissions by fuel"),
                chartTitled("co2-by-sector", "CO₂ emissions by sector"),
            ]
            const json = await searchJson<Autocomplete>(
                "type=autocomplete&q=co2%20emis"
            )

            expect(sentFor("charts").limit.total).toBe(20)
            expect(json.charts.map((hit) => hit.slug)).toEqual([
                "co2",
                "co2-per-capita",
                "co2-by-fuel",
            ])
            expect(json.charts[0]).toMatchObject({
                url: "http://localhost/grapher/co2",
                highlights: { title: [[4, 13]] },
            })
        })

        describe("when no chart title matches", () => {
            const population = {
                ...chartTitled("population", "Population"),
                $dist: 0.9,
            }
            /** Rows a title match returns when its query has a word */
            let matchFor: Record<string, Record<string, unknown[]>>
            beforeEach(() => {
                matchFor = {}
                fetchMock.mockImplementation(
                    async (url: string, init: RequestInit) => {
                        const body = JSON.parse(init.body as string)
                        const kind = kindOf(url, body)
                        // The reranked chart search finds what a typo meant
                        if (body.queries)
                            return respond(body, [population], count)
                        const ranking = JSON.stringify(body.rank_by)
                        const word = Object.keys(matchFor).find((word) =>
                            ranking.includes(`"${word}"`)
                        )
                        return respond(
                            body,
                            (word && matchFor[word][kind]) || [],
                            count
                        )
                    }
                )
            })

            it("corrects a typo from the chart search's titles and matches titles again", async () => {
                matchFor.population = {
                    charts: [population],
                    pages: [
                        page(
                            "topic-page",
                            "population-growth",
                            "Population Growth"
                        ),
                    ],
                    profiles: [
                        page(
                            "profile",
                            "population-demography/czechia",
                            "Population and Demography in Czechia"
                        ),
                    ],
                }
                const json = await searchJson<Autocomplete>(
                    "type=autocomplete&q=popultion&userCountry=Czechia"
                )

                const chartSearch = sent().find(
                    ({ body }) => body.queries
                )?.body
                expect(chartSearch.rerank_by.model).toBe("zeroentropy/zerank-2")
                expect(json).toMatchObject({
                    query: "popultion",
                    charts: [{ slug: "population" }],
                    pages: [{ slug: "population-growth" }],
                    profiles: [{ slug: "population-demography/czechia" }],
                })
                expect(json).not.toHaveProperty("correctedQuery")
            })

            it("cuts a last word typed past its stem until it matches, before correcting typos", async () => {
                // "population" is stored as "popul", so "populat" starts no word
                matchFor.popul = {
                    charts: [population],
                    profiles: [
                        page(
                            "profile",
                            "population-demography/czechia",
                            "Population and Demography in Czechia"
                        ),
                    ],
                }
                const json = await searchJson<Autocomplete>(
                    "type=autocomplete&q=populat&userCountry=Czechia"
                )
                expect(sent().some(({ body }) => body.queries)).toBe(false)
                expect(json).toMatchObject({
                    query: "populat",
                    charts: [{ slug: "population" }],
                    profiles: [{ slug: "population-demography/czechia" }],
                })
            })

            it("prefers a shorter last word that every word matches to titles with all but one", async () => {
                // "mortality" is stored as "mortal", so no title has every
                // word of "child mortalit", and all but one finds "Child Labor"
                const childMortality = chartTitled(
                    "child-mortality",
                    "Child mortality rate"
                )
                const childLabor = chartTitled("child-labor", "Child Labor")
                fetchMock.mockImplementation(
                    async (url: string, init: RequestInit) => {
                        const body = JSON.parse(init.body as string)
                        if (kindOf(url, body) !== "charts")
                            return respond(body, [], count)
                        const filters = JSON.stringify(body.filters)
                        const allButOne = JSON.stringify(body.rank_by).includes(
                            '"BM25"'
                        )
                        return respond(
                            body,
                            allButOne
                                ? [childLabor]
                                : filters.includes('"mortal"')
                                  ? [childMortality]
                                  : [],
                            count
                        )
                    }
                )
                const json = await searchJson<Autocomplete>(
                    "type=autocomplete&q=child%20mortalit"
                )
                expect(json.charts).toMatchObject([{ slug: "child-mortality" }])
            })

            it("keeps titles with all but one word when the last word starts a title word as typed", async () => {
                // No title has both words of "gdp india", but "india" is a
                // whole word, so cutting it to "indi" ("individuals") is wrong
                const gdp = chartTitled("gdp-per-capita", "GDP per capita")
                const individuals = chartTitled(
                    "income-tax",
                    "Taxes on incomes of individuals"
                )
                const india = chartTitled(
                    "india-population",
                    "India population"
                )
                fetchMock.mockImplementation(
                    async (url: string, init: RequestInit) => {
                        const body = JSON.parse(init.body as string)
                        if (kindOf(url, body) !== "charts")
                            return respond(body, [], count)
                        const filters = JSON.stringify(body.filters)
                        const allButOne = JSON.stringify(body.rank_by).includes(
                            '"BM25"'
                        )
                        const hits = allButOne
                            ? [gdp]
                            : !filters.includes('"gdp"') &&
                                filters.includes('"india"')
                              ? [india]
                              : filters.includes('"indi"')
                                ? [individuals]
                                : []
                        return respond(body, hits, count)
                    }
                )
                const json = await searchJson<Autocomplete>(
                    "type=autocomplete&q=gdp%20india"
                )
                expect(json.charts).toMatchObject([{ slug: "gdp-per-capita" }])
                expect(json).not.toHaveProperty("correctedQuery")
            })

            it("doesn't run the chart search when a page's title matches", async () => {
                matchFor.malthus = {
                    pages: [page("article", "malthus", "Malthus was wrong")],
                }
                const json = await searchJson<Autocomplete>(
                    "type=autocomplete&q=malthus"
                )
                expect(sent().some(({ body }) => body.queries)).toBe(false)
                expect(json).toMatchObject({
                    charts: [],
                    pages: [{ slug: "malthus" }],
                })
            })

            it("cuts a last word whose prefix matches only a page, when the cut matches charts", async () => {
                // "popula" starts "popular" (a page) but not "population",
                // stored as "popul"
                matchFor.popula = {
                    pages: [page("article", "top-charts", "Most popular work")],
                }
                matchFor.popul = { charts: [population] }
                const json = await searchJson<Autocomplete>(
                    "type=autocomplete&q=popula"
                )
                expect(json).toMatchObject({
                    query: "popula",
                    charts: [{ slug: "population" }],
                })
            })

            it("doesn't correct a query that matches a profile's title", async () => {
                matchFor.peru = {
                    profiles: [
                        page("profile", "energy/peru", "Energy in Peru"),
                    ],
                }
                const json = await searchJson<Autocomplete>(
                    "type=autocomplete&q=peru"
                )
                expect(sent().some(({ body }) => body.queries)).toBe(false)
                expect(json).toMatchObject({
                    charts: [],
                    profiles: [{ slug: "energy/peru" }],
                })
            })

            it("suggests the chart search's results when no typed word is close to their titles", async () => {
                const json = await searchJson<Autocomplete>(
                    "type=autocomplete&q=qwertyu"
                )
                // Only what a suggestion shows, without a highlight
                expect(json.charts).toEqual([
                    {
                        type: "chart",
                        slug: "population",
                        title: "Population",
                        url: "http://localhost/grapher/population",
                    },
                ])
                expect(json.pages).toEqual([])
            })
        })

        it("suggests pages other than profiles and featured viz, which have their own suggestions", async () => {
            pageRows = [page("article", "co2-emissions", "CO₂ emissions")]
            profileRows = [page("profile", "co2/france", "CO₂ in France")]
            featuredVizRows = [
                page("featured-viz", "co2-explained", "CO₂ explained"),
            ]
            const json = await searchJson<Autocomplete>(
                "type=autocomplete&q=co2"
            )

            expect(sentFor("pages").filters[1][0]).toEqual([
                "type",
                "NotIn",
                ["profile", "featured-viz"],
            ])
            expect(sentFor("pages").limit.total).toBe(2)
            expect(sentFor("featuredViz").filters[1]).toContainEqual([
                "pinnedForSearches",
                "Contains",
                "co2",
            ])
            expect(json).toMatchObject({
                query: "co2",
                pages: [{ slug: "co2-emissions" }],
                profiles: [{ slug: "co2/france" }],
                featuredViz: { slug: "co2-explained" },
            })
        })

        it("ranks the reader's country's profile above more popular ones, but below a better title match", async () => {
            await searchJson<Autocomplete>(
                "type=autocomplete&q=energy%20fr&userCountry=Canada"
            )
            const { rank_by } = sentFor("profiles")
            // A title with every typed word scores 1, whatever its BM25 score;
            // the boost and popularity stay below it
            expect(rank_by[1]).toEqual([
                [
                    "Product",
                    1,
                    [
                        "Or",
                        [
                            [
                                "And",
                                [
                                    [
                                        "Or",
                                        [
                                            [
                                                "title",
                                                "ContainsTokenSequence",
                                                "energy",
                                            ],
                                        ],
                                    ],
                                    [
                                        "Or",
                                        [
                                            [
                                                "title",
                                                "ContainsAnyToken",
                                                "fr",
                                                { last_as_prefix: true },
                                            ],
                                        ],
                                    ],
                                ],
                            ],
                        ],
                    ],
                ],
                ["Product", 0.5, ["availableEntities", "Contains", "Canada"]],
                ["Product", 0.5, ["Max", [0, ["Attribute", "popularity"]]]],
            ])
            expect(sentFor("profiles").limit.total).toBe(1)

            fetchMock.mockClear()
            await searchJson<Autocomplete>("type=autocomplete&q=energy")
            expect(JSON.stringify(sentFor("profiles").rank_by)).not.toContain(
                "availableEntities"
            )
        })

        it("counts a typed word as in a profile's title when a synonym of it is", async () => {
            // "uk" as a prefix is in "Energy in Ukraine"; its synonym puts
            // "Energy in the United Kingdom" on a par
            await searchJson<Autocomplete>(
                "type=autocomplete&q=energy%20uk&userCountry=United%20Kingdom"
            )
            const [[, , allWords]] = sentFor("profiles").rank_by[1]
            expect(allWords[1][0][1][1]).toEqual([
                "Or",
                [
                    [
                        "title",
                        "ContainsAnyToken",
                        "uk",
                        { last_as_prefix: true },
                    ],
                    ["title", "ContainsTokenSequence", "united kingdom"],
                ],
            ])
        })

        it.each(["%20%20", "!!!", "%25"])(
            "suggests nothing for a query without a letter or digit (%s), without asking turbopuffer",
            async (q) => {
                const json = await searchJson<Autocomplete>(
                    `type=autocomplete&q=${q}`
                )
                expect(json).toMatchObject({
                    profiles: [],
                    pages: [],
                    featuredViz: null,
                    charts: [],
                })
                expect(fetchMock).not.toHaveBeenCalled()
            }
        )

        it("warns that userCountry applies only to autocomplete", async () => {
            const json = await searchJson("q=life&userCountry=France")
            expect(json.warnings).toEqual([
                expect.stringContaining('Ignored parameter "userCountry"'),
            ])
        })

        it("is answered by turbopuffer only", async () => {
            const response = await search(
                "type=autocomplete&q=co2&engine=algolia"
            )
            expect(response.status).toBe(400)
            expect(fetchMock).not.toHaveBeenCalled()
        })
    })

    describe("featured-viz", () => {
        const featuredViz = {
            id: "fv-c0",
            type: "featured-viz",
            slug: "causes-of-death",
            path: "/featured-viz/causes-of-death",
            title: "What do people die from?",
            excerpt: "The leading causes of death",
            popularity: 0.5,
        }

        it("finds the featured viz pinned for the search, within the topic, and returns it alone", async () => {
            pageRows = [featuredViz]
            const json = await searchJson<{
                query: string
                featuredViz: unknown
            }>("type=featured-viz&q=Cause-of-Death%3F&topics=Health")

            const [{ url, body }] = sent()
            expect(url).toContain("/namespaces/owid-pages-v1/")
            expect(body.filters).toEqual([
                "And",
                [
                    ["type", "In", ["featured-viz"]],
                    ["tags", "Contains", "Health"],
                    ["pinnedForSearches", "Contains", "cause of death"],
                ],
            ])
            expect(body.limit.total).toBe(1)
            expect(json.featuredViz).toMatchObject({
                slug: "causes-of-death",
                excerpt: "The leading causes of death",
            })
        })

        it("finds the topic's featured viz without a search, and none without either, without asking turbopuffer", async () => {
            await searchJson("type=featured-viz&topics=Health")
            expect(sent()[0].body.filters).toEqual([
                "And",
                [
                    ["type", "In", ["featured-viz"]],
                    ["tags", "Contains", "Health"],
                ],
            ])

            fetchMock.mockClear()
            const json = await searchJson<{ featuredViz: unknown }>(
                "type=featured-viz&q=%3F%21"
            )
            expect(json.featuredViz).toBeNull()
            expect(fetchMock).not.toHaveBeenCalled()
        })

        it("is answered by turbopuffer only", async () => {
            const response = await search(
                "type=featured-viz&q=co2&engine=algolia"
            )
            expect(response.status).toBe(400)
        })
    })

    describe("regions", () => {
        const hostsAsked = async (
            location: { country: string; continent: string },
            searchEnv: Env
        ): Promise<string[]> => {
            fetchMock.mockClear()
            await search("q=life", searchEnv, location)
            return fetchMock.mock.calls.map(
                ([url]) => new URL(url as string).host
            )
        }

        const US = { country: "US", continent: "NA" }
        const DE = { country: "DE", continent: "EU" }
        const JP = { country: "JP", continent: "AS" }

        it("queries Frankfurt from everywhere while it's the only region", async () => {
            expect(await hostsAsked(US, env)).toEqual([
                "aws-eu-central-1.turbopuffer.com",
            ])
            expect(await hostsAsked(DE, env)).toEqual([
                "aws-eu-central-1.turbopuffer.com",
            ])
        })

        it("queries the Americas and East Asia from Oregon once it's configured", async () => {
            const both = {
                ...env,
                TURBOPUFFER_REGIONS: "aws-eu-central-1,aws-us-west-2",
            }
            expect(await hostsAsked(US, both)).toEqual([
                "aws-us-west-2.turbopuffer.com",
            ])
            expect(await hostsAsked(JP, both)).toEqual([
                "aws-us-west-2.turbopuffer.com",
            ])
            expect(await hostsAsked(DE, both)).toEqual([
                "aws-eu-central-1.turbopuffer.com",
            ])
        })
    })

    describe("namespaces", () => {
        const namespacesQueried = async (
            params: string,
            searchEnv: Env
        ): Promise<string[]> => {
            fetchMock.mockClear()
            await search(params, searchEnv)
            return sent().map(({ url }) => new URL(url).pathname.split("/")[3])
        }

        it("searches production's namespaces without a prefix", async () => {
            expect(await namespacesQueried("q=life", env)).toEqual([
                "owid-charts-v1",
            ])
        })

        it("searches a staging server's own copy of every namespace under its prefix", async () => {
            const staging = {
                ...env,
                TURBOPUFFER_NAMESPACE_PREFIX: "staging-site-search-fix",
            }
            expect(await namespacesQueried("q=life", staging)).toEqual([
                "staging-site-search-fix-owid-charts-v1",
            ])
            expect(
                await namespacesQueried("type=pages&q=life", staging)
            ).toEqual(["staging-site-search-fix-owid-pages-v1"])
            // Autocomplete queries both indexes, with its own attributes
            const autocomplete = await namespacesQueried(
                "type=autocomplete&q=life",
                staging
            )
            expect(autocomplete.length).toBeGreaterThan(0)
            expect(
                autocomplete.every((ns) =>
                    ns.startsWith("staging-site-search-fix-")
                )
            ).toBe(true)
        })
    })
})
