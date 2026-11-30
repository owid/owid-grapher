/**
 * /api/search answered from turbopuffer, as the site and API consumers get it
 * when the deployment has a turbopuffer key. The tests stub `fetch` and check
 * both sides of the boundary: the query bodies sent to turbopuffer (which
 * namespace, filters and tuning) and the responses built from its rows
 * (hits, highlights, paging and counts).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { onRequestGet } from "./index.js"
import type { Env } from "../../_common/env.js"
import type { EnrichedSearchPageHit } from "./searchApi.js"
import type {
    SearchAutocompleteApiResponse,
    TurbopufferPagesApiResponse,
    TurbopufferSearchApiResponse,
} from "./turbopufferSearch.js"

const env = {
    ENV: "development",
    ALGOLIA_ID: "test-app-id",
    ALGOLIA_SEARCH_KEY: "test-api-key",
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
    tags: ["Life Expectancy"],
    popularity: 9000,
    subtitle_highlight: [
        {
            text: "Period life expectancy at birth",
            fragment_range: [0, 31],
            match_ranges: [[7, 11]],
        },
    ],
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
    popularity: 5000,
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
    continent?: string
): Promise<Response> =>
    onRequestGet({
        request: Object.assign(
            new Request(`http://localhost/api/search?${params}`),
            { cf: { continent } }
        ),
        env: searchEnv,
    } as any)

const searchJson = async <T = TurbopufferSearchApiResponse>(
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
        it("searches with the site's tuning: T4 reranked by zerank-2 over synonyms and fuzzy matches", async () => {
            await searchJson("q=life")

            const [{ url, body }] = sent()
            expect(url).toBe(
                "https://aws-eu-central-1.turbopuffer.com/v2/namespaces/owid-charts-spike-v5/query"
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

        it("filters by topic, all countries and dataset facets", async () => {
            await searchJson(
                "q=life&countries=France~Spain&requireAllCountries=true&topics=Health&datasetProducts=WDI~UN%20WPP&datasetProducers=World%20Bank"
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
                    ["datasetProducts", "ContainsAny", ["WDI", "UN WPP"]],
                    ["datasetProducers", "ContainsAny", ["World Bank"]],
                ])
            )
        })

        it("returns hits with links, the search page's attributes and the query's words in the subtitle", async () => {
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
                    url: "http://localhost/grapher/life-expectancy",
                    highlights: { subtitle: [[7, 11]] },
                },
                {
                    title: "Covid deaths",
                    containerTitle: "Covid explorer",
                    slug: "covid",
                    subtitle: "Confirmed deaths",
                    type: "explorerView",
                    queryParams: "?metric=deaths",
                    availableEntities: ["France"],
                    availableTabs: ["chart"],
                    explorerType: "indicator",
                    url: "http://localhost/explorers/covid?metric=deaths",
                },
            ])
            expect(json.engine).toEqual({
                name: "turbopuffer",
                arm: "T4",
                region: "aws-eu-central-1",
                serverMs: 21,
                embeddingMs: 8,
                cacheTemperature: "hot",
            })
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

    describe("all-charts", () => {
        it("lists the charts and multi-dim views of any of the topics with data for every country", async () => {
            await searchJson(
                "type=all-charts&q=life&topics=Health~Life%20Expectancy&countries=France~Spain"
            )
            const filters = sent()[0].body.queries[1].filters[1]
            expect(filters).toEqual(
                expect.arrayContaining([
                    ["tags", "ContainsAny", ["Health", "Life Expectancy"]],
                    ["type", "In", ["chart", "multiDimView"]],
                    [
                        "And",
                        [
                            ["availableEntities", "Contains", "France"],
                            ["availableEntities", "Contains", "Spain"],
                        ],
                    ],
                    ["isFM", "Eq", false],
                ])
            )
        })

        it("blends popularity into the rerank, so a topic's flagship charts come first", async () => {
            rows = [
                { ...covidDeaths, $dist: 0.9, popularity: 0 },
                { ...lifeExpectancy, $dist: 0.85, popularity: 9000 },
            ]
            const json = await searchJson(
                "type=all-charts&q=life&topics=Health"
            )

            expect(json.results.map((hit) => hit.slug)).toEqual([
                "life-expectancy",
                "covid",
            ])
            // The search page ranks by relevance alone
            const page = await searchJson("q=life&topics=Health")
            expect(page.results.map((hit) => hit.slug)).toEqual([
                "covid",
                "life-expectancy",
            ])
        })

        it("tells data explorers among multi-dim views apart", async () => {
            rows = [
                {
                    ...lifeExpectancy,
                    type: "multiDimView",
                    queryParams: "?metric=a",
                    isDataExplorer: true,
                },
                { ...lifeExpectancy, isDataExplorer: false },
            ]
            const json = await searchJson("type=all-charts&topics=Health")
            expect(
                json.results.map((hit) =>
                    "isDataExplorer" in hit ? hit.isDataExplorer : undefined
                )
            ).toEqual([true, undefined])
        })

        it("warns that requireAllCountries doesn't apply, since every country is required", async () => {
            const json = await searchJson(
                "type=all-charts&topics=Health&countries=France&requireAllCountries=true"
            )
            expect(json.warnings).toEqual([
                expect.stringContaining(
                    'Ignored parameter "requireAllCountries"'
                ),
            ])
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
            popularity: 40,
        }

        it("searches the requested page types without fuzzy matching, one hit per page, with its best sentence", async () => {
            pageRows = [
                {
                    ...chunk,
                    id: "a-c1",
                    content: "First. Vaccines saved lives.",
                    content_highlight: [
                        {
                            text: "Vaccines saved lives.",
                            fragment_range: [7, 28],
                            match_ranges: [[7, 15]],
                        },
                    ],
                },
            ]
            const json = await searchJson<TurbopufferPagesApiResponse>(
                "type=pages&q=vaccines&pageTypes=article"
            )

            const [{ url, body }] = sent()
            expect(url).toContain("/v2/namespaces/owid-pages-spike-v2/query")
            expect(body.queries[1].filters).toEqual(["type", "In", ["article"]])
            expect(body.queries[1].limit.per.attributes).toEqual(["path"])
            expect(body.queries[0].limit.total).toBe(20)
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
                    url: "http://localhost/vaccines",
                    // Relative to the sentence, as the site renders it
                    snippet: {
                        text: "Vaccines saved lives.",
                        highlights: [[0, 8]],
                    },
                },
            ])
        })

        it("keeps profiles for the country and other pages that name it", async () => {
            await searchJson<TurbopufferPagesApiResponse>(
                "type=pages&q=health&countries=Chad&topics=Health"
            )
            const filters = JSON.stringify(sent()[0].body.queries[1].filters)
            expect(filters).toContain('["type","Eq","profile"]')
            expect(filters).toContain(
                '["title","ContainsTokenSequence","Chad"]'
            )
            expect(filters).toContain('["tags","Contains","Health"]')
        })

        it("counts pages, not their chunks, when browsing", async () => {
            count = 7
            const json = await searchJson<TurbopufferPagesApiResponse>(
                "type=pages&pageTypes=data-insight"
            )
            const counting = sent()[1].body
            expect(counting.group_by).toEqual(["path"])
            expect(json.nbHits).toBe(7)
        })
    })

    describe("topics", () => {
        const tagGraph = {
            name: "tag-graph-root",
            isTopic: false,
            children: [
                {
                    name: "Health",
                    isTopic: false,
                    slug: null,
                    children: [
                        {
                            name: "Life Expectancy",
                            isTopic: true,
                            slug: "life-expectancy",
                            children: [],
                        },
                        {
                            name: "COVID-19",
                            isTopic: true,
                            slug: "coronavirus",
                            children: [],
                        },
                    ],
                },
            ],
        }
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
            const json = await searchJson<TurbopufferPagesApiResponse>(
                "type=topics&q=life",
                envWithAssets
            )

            const [charts, pages] = sent()
            expect(charts.url).toContain("owid-charts-spike-v5")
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
            await searchJson<TurbopufferPagesApiResponse>(
                "type=topics&q=life",
                envWithAssets
            )
            const pages = sent()[1]
            expect(pages.url).toContain("owid-pages-spike-v2")
            expect(JSON.stringify(pages.body)).toContain(
                '["type","In",["topic-page","linear-topic-page"]]'
            )
        })
    })

    describe("featured viz", () => {
        it("finds the featured viz pinned for the normalized search, within the topic", async () => {
            pageRows = [
                {
                    type: "featured-viz",
                    slug: "causes-of-death",
                    title: "Causes of death",
                    path: "/causes-of-death",
                },
            ]
            const json = await searchJson<{
                result: EnrichedSearchPageHit | null
            }>("type=featured-viz&q=Cause-of-Death%3F&topics=Health")

            expect(sent()[0].body.filters).toEqual([
                "And",
                [
                    ["type", "In", ["featured-viz"]],
                    ["tags", "Contains", "Health"],
                    ["pinnedForSearches", "Contains", "cause of death"],
                ],
            ])
            expect(json.result).toMatchObject({
                slug: "causes-of-death",
                url: "http://localhost/causes-of-death",
            })
        })

        it("has none for a search of punctuation alone", async () => {
            const json = await searchJson<{ result: null }>(
                "type=featured-viz&q=%3F!"
            )
            expect(json.result).toBeNull()
            expect(fetchMock).not.toHaveBeenCalled()
        })
    })

    describe("autocomplete", () => {
        type Autocomplete = SearchAutocompleteApiResponse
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
            expect(charts.rank_by).toEqual([
                "Sum",
                [
                    ["title", "BM25", "co2 emis", { last_as_prefix: true }],
                    [
                        "Product",
                        1,
                        [
                            "Saturate",
                            ["Attribute", "popularity"],
                            { midpoint: 1069 },
                        ],
                    ],
                ],
            ])
            expect(charts.rerank_by).toBeUndefined()
            expect(charts.queries).toBeUndefined()
            // Synonyms widen which titles match ("CO₂") without scoring
            expect(JSON.stringify(charts.filters)).toContain(
                '["title","ContainsAnyToken","co₂ c02 carbon dioxide",{"last_as_prefix":true}]'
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

            expect(sentFor("charts").limit.total).toBe(10)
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
                "type=autocomplete&q=energy&userCountry=Canada"
            )
            const { rank_by } = sentFor("profiles")
            // A prefix match scores 1; the boost and popularity stay below it
            expect(rank_by[1]).toEqual([
                ["title", "BM25", "energy", { last_as_prefix: true }],
                ["Product", 0.5, ["availableEntities", "Contains", "Canada"]],
                [
                    "Product",
                    0.5,
                    [
                        "Saturate",
                        ["Attribute", "popularity"],
                        { midpoint: 1170 },
                    ],
                ],
            ])
            expect(sentFor("profiles").limit.total).toBe(1)

            fetchMock.mockClear()
            await searchJson<Autocomplete>("type=autocomplete&q=energy")
            expect(JSON.stringify(sentFor("profiles").rank_by)).not.toContain(
                "availableEntities"
            )
        })

        it("suggests nothing for a blank query, without asking turbopuffer", async () => {
            const json = await searchJson<Autocomplete>(
                "type=autocomplete&q=%20%20"
            )
            expect(json).toMatchObject({
                profiles: [],
                pages: [],
                featuredViz: null,
                charts: [],
            })
            expect(fetchMock).not.toHaveBeenCalled()
        })

        it("keeps its tuning when a request tries to override it, with a warning", async () => {
            const json = await searchJson<Autocomplete>(
                "type=autocomplete&q=co2&arm=T4&fuzzy=1"
            )
            expect(sentFor("charts").rerank_by).toBeUndefined()
            expect(JSON.stringify(sentFor("charts"))).not.toContain("Fuzzy")
            expect(json.warnings).toEqual(
                expect.arrayContaining([
                    expect.stringContaining('Ignored parameter "arm"'),
                ])
            )
        })

        it("warns that userCountry applies only to autocomplete", async () => {
            const json = await searchJson("q=life&userCountry=France")
            expect(json.warnings).toEqual([
                expect.stringContaining('Ignored parameter "userCountry"'),
            ])
        })

        it("rejects autocomplete on a deployment without turbopuffer", async () => {
            const response = await search("type=autocomplete&q=co2", {
                ...env,
                TURBOPUFFER_API_KEY: undefined,
            })
            expect(response.status).toBe(400)
            expect(fetchMock).not.toHaveBeenCalled()
        })
    })

    describe("regions", () => {
        it("queries Frankfurt, the only copy loaded so far, unless the request names a region", async () => {
            const host = async (
                continent: string,
                params = "q=life"
            ): Promise<string> => {
                fetchMock.mockClear()
                await search(params, env, continent)
                return new URL(fetchMock.mock.calls[0][0]).host
            }
            expect(await host("NA")).toBe("aws-eu-central-1.turbopuffer.com")
            expect(await host("EU")).toBe("aws-eu-central-1.turbopuffer.com")
            expect(await host("EU", "q=life&region=aws-us-east-1")).toBe(
                "aws-us-east-1.turbopuffer.com"
            )
        })
    })

    describe("experiments", () => {
        it("lets a request outside production override the tuning", async () => {
            await searchJson("q=life&arm=T1&synonyms=0&fuzzy=0")
            const { body } = sent()[0]
            // T1 is a single query that adds popularity to BM25
            expect(body.queries).toBeUndefined()
            expect(JSON.stringify(body.rank_by)).toContain("Saturate")
            expect(JSON.stringify(body.rank_by)).not.toContain("Fuzzy")
        })

        it("asks Algolia for engine=algolia", async () => {
            const algoliaFetch = vi.fn(
                async (_input: RequestInfo | URL) =>
                    new Response(
                        JSON.stringify({
                            results: [
                                {
                                    hits: [],
                                    nbHits: 0,
                                    page: 0,
                                    nbPages: 0,
                                    hitsPerPage: 20,
                                },
                            ],
                        })
                    )
            )
            vi.stubGlobal("fetch", algoliaFetch)
            await search("q=life&engine=algolia")
            expect(String(algoliaFetch.mock.calls[0]?.[0])).toContain("algolia")
        })

        it("ignores the experiment parameters in production, with a warning", async () => {
            const json = await searchJson(
                "q=life&arm=T1&region=aws-us-east-1",
                {
                    ...env,
                    ENV: "production",
                }
            )
            const [{ url, body }] = sent()
            expect(url).toContain("aws-eu-central-1")
            expect(body.rerank_by.model).toBe("zeroentropy/zerank-2")
            expect(json.warnings?.[0]).toContain(
                'Ignored unknown parameter(s): "arm", "region".'
            )
        })

        it("rejects an unknown arm, model, pool or region, a non-finite midpoint and engine=tpuf without a key", async () => {
            const status = async (
                params: string,
                searchEnv: Env = env
            ): Promise<number> => (await search(params, searchEnv)).status
            expect(await status("q=life&popw=2")).toBe(400)
            expect(await status("q=life&region=mars")).toBe(400)
            expect(await status("q=life&arm=T9")).toBe(400)
            expect(await status("q=life&model=gpt")).toBe(400)
            expect(await status("q=life&pool=1000")).toBe(400)
            expect(await status("q=life&midpoint=Infinity")).toBe(400)
            expect(
                await status("q=life&engine=tpuf", {
                    ...env,
                    TURBOPUFFER_API_KEY: undefined,
                })
            ).toBe(400)
            expect(fetchMock).not.toHaveBeenCalled()
        })
    })
})
