import { describe, it, expect } from "vitest"
import { searchCharts, searchPages, searchTopicPages } from "./searchApi.js"
import {
    FilterType,
    OwidGdocType,
    PublicTagGraphArea,
    PublicTagGraphTopic,
} from "@ourworldindata/types"
import type { AlgoliaConfig } from "./algoliaClient.js"

interface LegacyTagGraphNode {
    id: number
    name: string
    slug: string | null
    isTopic: boolean
    isSearchable: boolean
    children: LegacyTagGraphNode[]
}

// TODO: production serves the legacy nested shape until the PublicTagGraphArea[]
// format is deployed. Remove this conversion once it is.
function toPublicAreas(
    json: PublicTagGraphArea[] | { children: LegacyTagGraphNode[] }
): PublicTagGraphArea[] {
    if (Array.isArray(json)) return json
    const collectTopics = (
        nodes: LegacyTagGraphNode[]
    ): PublicTagGraphTopic[] =>
        nodes.flatMap((node) => [
            ...(node.isSearchable
                ? [
                      {
                          id: node.id,
                          name: node.name,
                          slug: node.isTopic ? node.slug : null,
                      },
                  ]
                : []),
            ...collectTopics(node.children),
        ])
    return json.children.map((area) => ({
        id: area.id,
        name: area.name,
        topics: collectTopics(area.children),
    }))
}

describe("searchCharts with real Algolia", () => {
    // Real Algolia credentials for testing
    const algoliaConfig: AlgoliaConfig = {
        appId: "ASCB5XMYF2",
        apiKey: "bafe9c4659e5657bf750a38fbee5c269",
        indexPrefix: undefined, // Production index (no prefix)
    }

    it("performs basic search with query", async () => {
        const result = await searchCharts(
            algoliaConfig,
            {
                query: "population",
                filters: [],
                requireAllCountries: false,
            },
            0,
            5 // Small page size for testing
        )

        expect(result.query).toBe("population")
        expect(result.results.length).toBeGreaterThan(0)
        expect(result.results.length).toBeLessThanOrEqual(5)
        expect(result.nbHits).toBeGreaterThan(0)

        // Check first result has required fields
        expect(result.results[0]).toHaveProperty("title")
        expect(result.results[0]).toHaveProperty("slug")
        expect(result.results[0]).toHaveProperty("type")
        expect(result.results[0]).toHaveProperty("url")

        // URL should be properly constructed
        expect(result.results[0].url).toMatch(
            /^https:\/\/ourworldindata\.org\/(grapher|explorers)\//
        )
    })

    it("returns results with country filter", async () => {
        const result = await searchCharts(
            algoliaConfig,
            {
                query: "gdp",
                filters: [{ type: FilterType.COUNTRY, name: "United States" }],
                requireAllCountries: false,
            },
            0,
            5
        )

        expect(result.query).toBe("gdp")
        expect(result.results.length).toBeGreaterThan(0)
    })

    it("returns results requiring all countries", async () => {
        const result = await searchCharts(
            algoliaConfig,
            {
                query: "gdp",
                filters: [
                    { type: FilterType.COUNTRY, name: "France" },
                    { type: FilterType.COUNTRY, name: "Germany" },
                ],
                requireAllCountries: true,
            },
            0,
            5
        )

        expect(result.query).toBe("gdp")
        // Results should exist (charts that have both France and Germany)
        expect(result.nbHits).toBeGreaterThan(0)
    })

    it("filters by topic", async () => {
        const result = await searchCharts(
            algoliaConfig,
            {
                query: "",
                filters: [{ type: FilterType.TOPIC, name: "Health" }],
                requireAllCountries: false,
            },
            0,
            5
        )

        expect(result.results.length).toBeGreaterThan(0)
    })

    it("throws helpful error for invalid topic when no results found", async () => {
        await expect(
            searchCharts(
                algoliaConfig,
                {
                    query: "",
                    filters: [
                        { type: FilterType.TOPIC, name: "InvalidTopicName123" },
                    ],
                    requireAllCountries: false,
                },
                0,
                5
            )
        ).rejects.toThrow(/does not exist. Available topics:/)
    })

    it("does not claim a valid topic doesn't exist just because the search found nothing", async () => {
        // The topic list this validation consults comes from a facet query, and
        // Algolia caps facet values at 100 unless asked for more, while the
        // index carries ~140 topic tags. "Polio" is a real topic that falls
        // outside the 100 commonest, so before maxValuesPerFacet was set this
        // rejected it as nonexistent whenever a query returned nothing.
        const result = await searchCharts(
            algoliaConfig,
            {
                query: "zzzzqqqqnotarealquery",
                filters: [{ type: FilterType.TOPIC, name: "Polio" }],
                requireAllCountries: false,
            },
            0,
            5
        )

        expect(result.nbHits).toBe(0)
        expect(result.results).toEqual([])
    })

    it("handles pagination", async () => {
        const page0 = await searchCharts(
            algoliaConfig,
            {
                query: "population",
                filters: [],
                requireAllCountries: false,
            },
            0,
            3
        )

        const page1 = await searchCharts(
            algoliaConfig,
            {
                query: "population",
                filters: [],
                requireAllCountries: false,
            },
            1,
            3
        )

        expect(page0.page).toBe(0)
        expect(page0.hitsPerPage).toBe(3)
        expect(page0.results.length).toBe(3)

        expect(page1.page).toBe(1)
        expect(page1.hitsPerPage).toBe(3)
        expect(page1.results.length).toBe(3)

        // Pages should have different results
        expect(page0.results[0].slug).not.toBe(page1.results[0].slug)
    })

    it("constructs correct URLs for different chart types", async () => {
        const result = await searchCharts(
            algoliaConfig,
            {
                query: "covid",
                filters: [],
                requireAllCountries: false,
            },
            0,
            20
        )

        expect(result.results.length).toBeGreaterThan(0)

        // Find examples of different types if they exist
        const chartResult = result.results.find((r) => r.type === "chart")
        const explorerResult = result.results.find(
            (r) => r.type === "explorerView"
        )

        if (chartResult) {
            expect(chartResult.url).toBe(
                `https://ourworldindata.org/grapher/${chartResult.slug}`
            )
        }

        if (explorerResult) {
            expect(explorerResult.url).toMatch(
                /^https:\/\/ourworldindata\.org\/explorers\//
            )
        }
    })

    it("removes internal Algolia fields from results", async () => {
        const result = await searchCharts(
            algoliaConfig,
            {
                query: "population",
                filters: [],
                requireAllCountries: false,
            },
            0,
            1
        )

        expect(result.results.length).toBeGreaterThan(0)

        // Internal Algolia fields should be removed
        expect(result.results[0]).not.toHaveProperty("objectID")
        expect(result.results[0]).not.toHaveProperty("_highlightResult")
        expect(result.results[0]).not.toHaveProperty("_snippetResult")

        // Required fields should be present
        expect(result.results[0]).toHaveProperty("title")
        expect(result.results[0]).toHaveProperty("slug")
        expect(result.results[0]).toHaveProperty("type")
        expect(result.results[0]).toHaveProperty("url")
    })

    it("returns empty results for nonsense query", async () => {
        const result = await searchCharts(
            algoliaConfig,
            {
                query: "xyzabc123nonsense456",
                filters: [],
                requireAllCountries: false,
            },
            0,
            20
        )

        expect(result.query).toBe("xyzabc123nonsense456")
        expect(result.results.length).toBe(0)
        expect(result.nbHits).toBe(0)
    })

    it("uses custom base URL for staging deployments", async () => {
        const stagingUrl = "https://staging-pr-123.owid.io"
        const result = await searchCharts(
            algoliaConfig,
            {
                query: "population",
                filters: [],
                requireAllCountries: false,
            },
            0,
            3,
            stagingUrl
        )

        expect(result.results.length).toBeGreaterThan(0)

        // All URLs should use the staging base URL
        result.results.forEach((hit) => {
            expect(hit.url).toMatch(/^https:\/\/staging-pr-123\.owid\.io\//)
        })
    })
})

describe("searchPages with real Algolia", () => {
    const algoliaConfig: AlgoliaConfig = {
        appId: "ASCB5XMYF2",
        apiKey: "bafe9c4659e5657bf750a38fbee5c269",
        indexPrefix: undefined,
    }

    it("searches for 'banana production' pages", async () => {
        const result = await searchPages(
            algoliaConfig,
            "banana production",
            0,
            5
        )

        expect(result.query).toBe("banana production")
        expect(result.results.length).toBeGreaterThan(0)
        expect(result.results.length).toBeLessThanOrEqual(5)
        expect(result.nbHits).toBeGreaterThan(0)

        // Check first result has required fields
        const firstResult = result.results[0]
        expect(firstResult).toHaveProperty("title")
        expect(firstResult).toHaveProperty("slug")
        expect(firstResult).toHaveProperty("type")
        expect(firstResult).toHaveProperty("url")

        // URL should be properly constructed
        expect(firstResult.url).toMatch(/^https:\/\/ourworldindata\.org\//)

        console.log("\nFirst page result for 'banana production':")
        console.log(`Title: ${firstResult.title}`)
        console.log(`Slug: ${firstResult.slug}`)
        console.log(`Type: ${firstResult.type}`)
        console.log(`URL: ${firstResult.url}`)
    })

    it("performs basic page search", async () => {
        const result = await searchPages(algoliaConfig, "climate change", 0, 5)

        expect(result.query).toBe("climate change")
        expect(result.results.length).toBeGreaterThan(0)
        expect(result.offset).toBe(0)
        expect(result.length).toBe(5)

        // Check required fields
        expect(result.results[0]).toHaveProperty("title")
        expect(result.results[0]).toHaveProperty("slug")
        expect(result.results[0]).toHaveProperty("type")
        expect(result.results[0]).toHaveProperty("url")
    })

    it("handles pagination with offset", async () => {
        const page1 = await searchPages(algoliaConfig, "health", 0, 3)
        const page2 = await searchPages(algoliaConfig, "health", 3, 3)

        expect(page1.offset).toBe(0)
        expect(page1.length).toBe(3)
        expect(page1.results.length).toBe(3)

        expect(page2.offset).toBe(3)
        expect(page2.length).toBe(3)
        expect(page2.results.length).toBe(3)

        // Pages should have different results
        expect(page1.results[0].slug).not.toBe(page2.results[0].slug)
    })

    it("filters by page types", async () => {
        const result = await searchPages(algoliaConfig, "about", 0, 5, [
            "about-page",
        ])

        expect(result.results.length).toBeGreaterThan(0)
        // All results should be about-pages
        result.results.forEach((page) => {
            expect(page.type).toBe("about-page")
        })
    })

    it("builds type-specific URLs for non-article page types", async () => {
        // data-insights bake to /data-insights/<slug> (see
        // getPrefixedGdocPath), different from the bare /<slug> used by
        // article/about-page.
        const diResult = await searchPages(algoliaConfig, "co2", 0, 5, [
            "data-insight",
        ])
        expect(diResult.results.length).toBeGreaterThan(0)
        diResult.results.forEach((page) => {
            expect(page.type).toBe("data-insight")
            expect(page.url).toBe(
                `https://ourworldindata.org/data-insights/${page.slug}`
            )
        })
    })

    it("removes internal Algolia fields from results", async () => {
        const result = await searchPages(algoliaConfig, "population", 0, 1)

        expect(result.results.length).toBeGreaterThan(0)

        // Internal Algolia fields should be removed
        expect(result.results[0]).not.toHaveProperty("objectID")
        expect(result.results[0]).not.toHaveProperty("_highlightResult")
        expect(result.results[0]).not.toHaveProperty("_snippetResult")

        // Required fields should be present
        expect(result.results[0]).toHaveProperty("title")
        expect(result.results[0]).toHaveProperty("slug")
        expect(result.results[0]).toHaveProperty("type")
        expect(result.results[0]).toHaveProperty("url")
    })

    it("returns empty results for nonsense query", async () => {
        const result = await searchPages(
            algoliaConfig,
            "xyzabc123nonsense456",
            0,
            10
        )

        expect(result.query).toBe("xyzabc123nonsense456")
        expect(result.results.length).toBe(0)
        expect(result.nbHits).toBe(0)
    })

    it("uses custom base URL for staging deployments", async () => {
        const stagingUrl = "https://staging-pr-123.owid.io"
        const result = await searchPages(
            algoliaConfig,
            "climate change",
            0,
            3,
            ["article", "about-page"],
            stagingUrl
        )

        expect(result.results.length).toBeGreaterThan(0)

        // All URLs should use the staging base URL
        result.results.forEach((hit) => {
            expect(hit.url).toMatch(/^https:\/\/staging-pr-123\.owid\.io\//)
        })
    })
})

describe("searchTopicPages with real Algolia", () => {
    const algoliaConfig: AlgoliaConfig = {
        appId: "ASCB5XMYF2",
        apiKey: "bafe9c4659e5657bf750a38fbee5c269",
        indexPrefix: undefined,
    }
    const fetchTagGraph = (): Promise<PublicTagGraphArea[]> =>
        fetch("https://ourworldindata.org/topicTagGraph.json")
            .then((r) => r.json<Parameters<typeof toPublicAreas>[0]>())
            .then(toPublicAreas)

    it("recommends the Economic Growth page for 'gdp'", async () => {
        const result = await searchTopicPages(
            algoliaConfig,
            { query: "gdp", filters: [], requireAllCountries: false },
            fetchTagGraph,
            0,
            3
        )

        expect(result.query).toBe("gdp")
        expect(result.results[0].slug).toBe("economic-growth")
        expect(result.results[0].url).toBe(
            "https://ourworldindata.org/economic-growth"
        )
        expect(result.results.length).toBe(3)
        expect(result.nbHits).toBeGreaterThan(3)
        result.results.forEach((page) => {
            expect([
                OwidGdocType.TopicPage,
                OwidGdocType.LinearTopicPage,
            ]).toContain(page.type)
        })
    })

    it("keeps the topic filter when falling back to the text search", async () => {
        // A query no chart matches, so the recommendation is empty and the
        // fallback text search must still honour the requested topic.
        const result = await searchTopicPages(
            algoliaConfig,
            {
                query: "max roser",
                filters: [{ type: FilterType.TOPIC, name: "Health" }],
                requireAllCountries: false,
            },
            fetchTagGraph,
            0,
            5
        )

        expect(result.results.length).toBeGreaterThan(0)
        expect(result.results.map((page) => page.slug)).not.toContain(
            "economic-growth"
        )
    })

    it("rejects a topic that doesn't exist", async () => {
        await expect(
            searchTopicPages(
                algoliaConfig,
                {
                    query: "gdp",
                    filters: [
                        { type: FilterType.TOPIC, name: "InvalidTopicName123" },
                    ],
                    requireAllCountries: false,
                },
                fetchTagGraph,
                0,
                5
            )
        ).rejects.toThrow(/does not exist. Available topics:/)
    })

    it("paginates the recommended topics", async () => {
        const state = { query: "co2", filters: [], requireAllCountries: false }
        const page1 = await searchTopicPages(
            algoliaConfig,
            state,
            fetchTagGraph,
            0,
            2
        )
        const page2 = await searchTopicPages(
            algoliaConfig,
            state,
            fetchTagGraph,
            2,
            2
        )

        expect(page1.results.length).toBe(2)
        expect(page2.results.length).toBe(2)
        expect(page1.nbHits).toBe(page2.nbHits)
        expect(page1.results.map((p) => p.slug)).not.toContain(
            page2.results[0].slug
        )
    })
})
