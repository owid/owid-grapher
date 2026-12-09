import { describe, it, expect, beforeEach } from "vitest"
import { getAdminTestEnv } from "./testEnv.js"
import {
    DbInsertTag,
    DbInsertTagGraphEdge,
    DbInsertPostGdoc,
    DbInsertPostGdocXTag,
    NormalizedTagGraph,
    TagsTableName,
    TagGraphTableName,
    PostsGdocsTableName,
    PostsGdocsXTagsTableName,
    TagGraphRootName,
    OwidGdocType,
} from "@ourworldindata/types"
import {
    knexReadonlyTransaction,
    knexReadWriteTransaction,
    TransactionCloseMode,
} from "../../db/db.js"
import {
    loadTagGraph,
    saveTagGraphEdges,
    getBestBreadcrumbs,
} from "../../db/model/TagGraph.js"
import { UNCATEGORIZED_TAG_ID } from "../../settings/serverSettings.js"

const env = getAdminTestEnv()

describe("Tag graph and breadcrumbs", { timeout: 15000 }, () => {
    // oxfmt-ignore
    const dummyTags: DbInsertTag[] = [
        { name: TagGraphRootName, id: 1  },
        { name: "Energy and Environment", id: 2  },
        { name: "Climate & Air", id: 6 },
        { name: "Energy", slug: "energy", id: 3 },
        { name: "Nuclear Energy", slug: "nuclear-energy", id: 4 },
        { name: "CO2 & Greenhouse Gas Emissions", slug: "co2-and-greenhouse-gas-emissions", id: 5 },
    ]

    const dummyTagGraph: DbInsertTagGraphEdge[] = [
        { parentId: 1, childId: 2 },
        { parentId: 2, childId: 6 },
        { parentId: 2, childId: 3, weight: 110 },
        { parentId: 6, childId: 5 },
        { parentId: 3, childId: 4 },
        { parentId: 5, childId: 4 },
    ]

    function makeDummyTopicPage(slug: string): DbInsertPostGdoc {
        return {
            slug,
            content: JSON.stringify({
                type: OwidGdocType.TopicPage,
                authors: [] as string[],
            }),
            id: slug,
            published: 1,
            publishedAt: new Date(),
            markdown: "",
        }
    }

    const dummyTopicPages: DbInsertPostGdoc[] = [
        makeDummyTopicPage("energy"),
        makeDummyTopicPage("nuclear-energy"),
        makeDummyTopicPage("co2-and-greenhouse-gas-emissions"),
    ]

    const dummyPostTags: DbInsertPostGdocXTag[] = [
        { gdocId: "energy", tagId: 3 },
        { gdocId: "nuclear-energy", tagId: 4 },
        { gdocId: "co2-and-greenhouse-gas-emissions", tagId: 5 },
    ]

    beforeEach(async () => {
        await env.testKnex(TagsTableName).insert(dummyTags)
        await env.testKnex(TagGraphTableName).insert(dummyTagGraph)
        await env.testKnex(PostsGdocsTableName).insert(dummyTopicPages)
        await env.testKnex(PostsGdocsXTagsTableName).insert(dummyPostTags)
    })

    it("should be able to see all the tags", async () => {
        await env.testKnex(TagsTableName).insert([
            { id: 7, name: "Orphan parent" },
            { id: 8, name: "Orphan child" },
        ])
        await env
            .testKnex(TagGraphTableName)
            .insert({ parentId: 7, childId: 8 })
        const tags = await env.fetchJson("/tags.json")
        expect(tags).toEqual({
            tags: [
                {
                    id: 6,
                    tagGraphRole: "descendant",
                    isTopic: false,
                    name: "Climate & Air",
                    slug: null,
                    isSearchable: false,
                },
                {
                    id: 5,
                    tagGraphRole: "descendant",
                    isTopic: true,
                    name: "CO2 & Greenhouse Gas Emissions",
                    slug: "co2-and-greenhouse-gas-emissions",
                    isSearchable: true,
                },
                {
                    id: 3,
                    tagGraphRole: "descendant",
                    isTopic: true,
                    name: "Energy",
                    slug: "energy",
                    isSearchable: true,
                },
                {
                    id: 2,
                    tagGraphRole: "area",
                    isTopic: false,
                    name: "Energy and Environment",
                    slug: null,
                    isSearchable: false,
                },
                {
                    id: 4,
                    tagGraphRole: "descendant",
                    isTopic: true,
                    name: "Nuclear Energy",
                    slug: "nuclear-energy",
                    isSearchable: true,
                },
                {
                    id: 8,
                    tagGraphRole: "orphan",
                    isTopic: false,
                    name: "Orphan child",
                    slug: null,
                    isSearchable: false,
                },
                {
                    id: 7,
                    tagGraphRole: "orphan",
                    isTopic: false,
                    name: "Orphan parent",
                    slug: null,
                    isSearchable: false,
                },
            ],
        })
    })

    describe("top-level topic areas are hardcoded, so the admin refuses to change them", () => {
        it("rejects renaming or deleting an area tag, but allows editing its slug", async () => {
            await env.request({
                method: "PUT",
                path: "/tags/2",
                body: JSON.stringify({
                    tag: { name: "Energy & Environment", slug: null },
                }),
                expectStatus: 400,
            })
            await env.request({
                method: "DELETE",
                path: "/tags/2/delete",
                expectStatus: 400,
            })
            const { tag } = await env.request({
                method: "PUT",
                path: "/tags/2",
                body: JSON.stringify({
                    tag: {
                        name: "Energy and Environment",
                        slug: "energy-and-environment",
                    },
                }),
            })
            expect(tag.slug).toBe("energy-and-environment")
        })

        it("rejects a tag graph that adds or removes an area, but allows other edits", async () => {
            const { rootId, edges } = (await env.fetchJson(
                "/tagGraph.json"
            )) as NormalizedTagGraph

            await env.request({
                method: "POST",
                path: "/tagGraph",
                body: JSON.stringify({
                    edges: [
                        ...edges,
                        { parentId: rootId, childId: 6, weight: 100 },
                    ],
                }),
                expectStatus: 400,
            })
            const unchanged = await env.fetchJson("/tagGraph.json")
            expect(unchanged.edges).toEqual(edges)

            const withoutClimate = edges.filter(
                (edge) => !(edge.parentId === 2 && edge.childId === 6)
            )
            await env.request({
                method: "POST",
                path: "/tagGraph",
                body: JSON.stringify({ edges: withoutClimate }),
            })
            const updated = await env.fetchJson("/tagGraph.json")
            expect(updated.edges).toEqual(withoutClimate)
        })
    })

    it("should list the Google Docs posts using a tag", async () => {
        const { tag } = await env.fetchJson("/tags/3.json")

        expect(tag.gdocs).toHaveLength(1)
        expect(tag.gdocs[0]).toEqual(
            expect.objectContaining({
                id: "energy",
                slug: "energy",
                title: "",
                authors: [],
                type: OwidGdocType.TopicPage,
                published: true,
                tags: expect.arrayContaining([
                    expect.objectContaining({ id: 3, name: "Energy" }),
                ]),
            })
        )
    })

    it("should list only untagged Google Docs posts for the uncategorized tag", async () => {
        await env
            .testKnex(TagsTableName)
            .insert({ id: UNCATEGORIZED_TAG_ID, name: "Uncategorized" })
        await env
            .testKnex(PostsGdocsTableName)
            .insert(makeDummyTopicPage("untagged"))

        const { tag } = await env.fetchJson(
            `/tags/${UNCATEGORIZED_TAG_ID}.json`
        )

        expect(tag.gdocs).toHaveLength(1)
        expect(tag.gdocs[0]).toEqual(
            expect.objectContaining({
                id: "untagged",
                slug: "untagged",
                tags: [],
            })
        )
    })

    it("should load the normalized tag graph with real booleans and canonical isTopic", async () => {
        await env.testKnex(TagsTableName).insert([
            { id: 9, name: "Draft Topic", slug: "draft-topic" },
            { id: 10, name: "Article Tag", slug: "some-article" },
            {
                id: 11,
                name: "Crime",
                searchableInAlgolia: true,
            },
        ])
        await env.testKnex(PostsGdocsTableName).insert([
            {
                slug: "draft-topic",
                content: JSON.stringify({
                    type: OwidGdocType.TopicPage,
                    authors: [] as string[],
                }),
                id: "draft-topic",
                published: 0,
                publishedAt: null,
                markdown: "",
            },
            {
                slug: "some-article",
                content: JSON.stringify({
                    type: OwidGdocType.Article,
                    authors: [] as string[],
                }),
                id: "some-article",
                published: 1,
                publishedAt: new Date(),
                markdown: "",
            },
        ])

        await knexReadonlyTransaction(
            async (trx) => {
                const tagGraph = await loadTagGraph(trx)

                expect(tagGraph.getTagById(3)).toEqual({
                    id: 3,
                    name: "Energy",
                    slug: "energy",
                    isTopic: true,
                    isSearchable: true,
                })
                expect(tagGraph.getTagById(6)).toEqual({
                    id: 6,
                    name: "Climate & Air",
                    slug: null,
                    isTopic: false,
                    isSearchable: false,
                })
                // Unpublished topic pages and published articles do not count as topics
                expect(tagGraph.getTagById(9)?.isTopic).toBe(false)
                expect(tagGraph.getTagById(10)?.isTopic).toBe(false)
                // searchableInAlgolia marks a non-topic tag as searchable
                expect(tagGraph.getTagById(11)).toEqual({
                    id: 11,
                    name: "Crime",
                    slug: null,
                    isTopic: false,
                    isSearchable: true,
                })
            },
            TransactionCloseMode.KeepOpen,
            env.testKnex
        )
    })

    it("should compute root-to-tag paths with sub-areas and searchable ancestor expansions without sub-areas", async () => {
        await knexReadonlyTransaction(
            async (trx) => {
                const tagGraph = await loadTagGraph(trx)

                expect(
                    tagGraph
                        .getPathsToTag(5)
                        .map((path) => path.map((t) => t.name))
                ).toEqual([
                    [
                        "Energy and Environment",
                        "Climate & Air",
                        "CO2 & Greenhouse Gas Emissions",
                    ],
                ])

                expect(
                    tagGraph.expandToSearchableTagNames([
                        "CO2 & Greenhouse Gas Emissions",
                    ])
                ).toEqual([
                    "CO2 & Greenhouse Gas Emissions",
                    "Energy and Environment",
                ])
            },
            TransactionCloseMode.KeepOpen,
            env.testKnex
        )
    })

    it("should replace the saved tag graph edges and reject cycles", async () => {
        await knexReadWriteTransaction(
            async (trx) => {
                await saveTagGraphEdges(trx, [
                    { parentId: 1, childId: 2, weight: 100 },
                    { parentId: 2, childId: 6, weight: 100 },
                    { parentId: 2, childId: 3, weight: 150 },
                    { parentId: 6, childId: 5, weight: 100 },
                    { parentId: 3, childId: 5, weight: 100 },
                ])
            },
            TransactionCloseMode.KeepOpen,
            env.testKnex
        )

        const persistedEdges = await env
            .testKnex(TagGraphTableName)
            .select("parentId", "childId", "weight")
            .orderBy(["parentId", "childId"])

        expect(persistedEdges).toEqual([
            { parentId: 1, childId: 2, weight: 100 },
            { parentId: 2, childId: 3, weight: 150 },
            { parentId: 2, childId: 6, weight: 100 },
            { parentId: 3, childId: 5, weight: 100 },
            { parentId: 6, childId: 5, weight: 100 },
        ])

        // Cyclic edge set must be rejected
        await expect(
            knexReadWriteTransaction(
                async (trx) => {
                    await saveTagGraphEdges(trx, [
                        { parentId: 1, childId: 2, weight: 100 },
                        { parentId: 2, childId: 3, weight: 100 },
                        { parentId: 3, childId: 2, weight: 100 },
                    ])
                },
                TransactionCloseMode.KeepOpen,
                env.testKnex
            )
        ).rejects.toThrow("cycle")
    })

    it("should serve the normalized tag graph and public topic tag graph over HTTP", async () => {
        const normalized = await env.fetchJson("/tagGraph.json")
        expect(normalized).toEqual({
            rootId: 1,
            tags: [
                {
                    id: 6,
                    name: "Climate & Air",
                    slug: null,
                    isTopic: false,
                    isSearchable: false,
                },
                {
                    id: 5,
                    name: "CO2 & Greenhouse Gas Emissions",
                    slug: "co2-and-greenhouse-gas-emissions",
                    isTopic: true,
                    isSearchable: true,
                },
                {
                    id: 3,
                    name: "Energy",
                    slug: "energy",
                    isTopic: true,
                    isSearchable: true,
                },
                {
                    id: 2,
                    name: "Energy and Environment",
                    slug: null,
                    isTopic: false,
                    isSearchable: false,
                },
                {
                    id: 4,
                    name: "Nuclear Energy",
                    slug: "nuclear-energy",
                    isTopic: true,
                    isSearchable: true,
                },
            ],
            edges: [
                { parentId: 1, childId: 2, weight: 100 },
                { parentId: 2, childId: 3, weight: 110 },
                { parentId: 2, childId: 6, weight: 100 },
                { parentId: 3, childId: 4, weight: 100 },
                { parentId: 5, childId: 4, weight: 100 },
                { parentId: 6, childId: 5, weight: 100 },
            ],
        })

        // Public projection flattens sub-areas in DFS cluster order and deduplicates
        // Nuclear Energy (which appears under both Energy and CO2 in the same area).
        const publicAreas = await env.fetchJson("/topicTagGraph.json")
        expect(publicAreas).toEqual([
            {
                id: 2,
                name: "Energy and Environment",
                topics: [
                    { id: 3, name: "Energy", slug: "energy" },
                    { id: 4, name: "Nuclear Energy", slug: "nuclear-energy" },
                    {
                        id: 5,
                        name: "CO2 & Greenhouse Gas Emissions",
                        slug: "co2-and-greenhouse-gas-emissions",
                    },
                ],
            },
        ])
    })

    it("should persist valid edges and reject malformed or cyclic payloads on POST /tagGraph", async () => {
        const res = await env.request({
            method: "POST",
            path: "/tagGraph",
            body: JSON.stringify({
                edges: [
                    { parentId: 1, childId: 2, weight: 100 },
                    { parentId: 2, childId: 3, weight: 125 },
                    { parentId: 3, childId: 4, weight: 100 },
                ],
            }),
            expectStatus: 200,
        })
        expect(res).toEqual({ success: true })

        const updated = await env.fetchJson("/tagGraph.json")
        expect(updated.edges).toEqual([
            { parentId: 1, childId: 2, weight: 100 },
            { parentId: 2, childId: 3, weight: 125 },
            { parentId: 3, childId: 4, weight: 100 },
        ])

        // Reject cyclic edges over HTTP with 400
        await env.request({
            method: "POST",
            path: "/tagGraph",
            body: JSON.stringify({
                edges: [
                    { parentId: 1, childId: 2, weight: 100 },
                    { parentId: 2, childId: 3, weight: 100 },
                    { parentId: 3, childId: 2, weight: 100 },
                ],
            }),
            expectStatus: 400,
        })

        // Reject non-array edges over HTTP with 400
        await env.request({
            method: "POST",
            path: "/tagGraph",
            body: JSON.stringify({ edges: "not-an-array" }),
            expectStatus: 400,
        })
    })

    it("should be able to generate a set of breadcrumbs for a tag", async () => {
        await knexReadonlyTransaction(
            async (trx) => {
                const tagGraph = await loadTagGraph(trx)
                const breadcrumbs = getBestBreadcrumbs(
                    [
                        {
                            id: 4,
                            name: "Nuclear Energy",
                            slug: "nuclear-energy",
                        },
                    ],
                    tagGraph
                )
                // breadcrumb hrefs are env-dependent, so we just assert on the labels
                const labelsOnly = breadcrumbs.map((b) => b.label)
                expect(labelsOnly).toEqual(["Energy", "Nuclear Energy"])
            },
            TransactionCloseMode.KeepOpen,
            env.testKnex
        )
    })

    it("should generate an optimal set of breadcrumbs when given multiple tags", async () => {
        await knexReadonlyTransaction(
            async (trx) => {
                const tagGraph = await loadTagGraph(trx)
                const breadcrumbs = getBestBreadcrumbs(
                    [
                        {
                            id: 4,
                            name: "Nuclear Energy",
                            slug: "nuclear-energy",
                        },
                        {
                            id: 5,
                            name: "CO2 & Greenhouse Gas Emissions",
                            slug: "co2-and-greenhouse-gas-emissions",
                        },
                    ],
                    tagGraph
                )
                // breadcrumb hrefs are env-dependent, so we just assert on the labels
                const labelsOnly = breadcrumbs.map((b) => b.label)
                expect(labelsOnly).toEqual(["Energy", "Nuclear Energy"])
            },
            TransactionCloseMode.KeepOpen,
            env.testKnex
        )
    })

    it("should return an empty array when there are no topic tags in any of the tags' ancestors", async () => {
        await knexReadonlyTransaction(
            async (trx) => {
                const tagGraph = await loadTagGraph(trx)
                const breadcrumbs = getBestBreadcrumbs(
                    [
                        {
                            id: 2,
                            name: "Energy and Environment",
                            slug: "",
                        },
                    ],
                    tagGraph
                )
                // breadcrumb hrefs are env-dependent, so we just assert on the labels
                const labelsOnly = breadcrumbs.map((b) => b.label)
                expect(labelsOnly).toEqual([])
            },
            TransactionCloseMode.KeepOpen,
            env.testKnex
        )
    })

    it("when a tag has two paths, it selects the first in graph traversal order", async () => {
        await knexReadonlyTransaction(
            async (trx) => {
                // Equal edge weights put Human Rights before Poverty alphabetically:
                // 1. Human Rights > Women's Rights > Women's Employment
                // 2. Poverty and Economic Development > Women's Employment
                // The first path wins because of traversal order, not its length.
                // oxfmt-ignore
                await env.testKnex(TagsTableName).insert([
                    { name: "Human Rights", id: 7 },
                    { name: "Women's Rights", slug: "womens-rights", id: 8 },
                    { name: "Women's Employment", slug: "womens-employment", id: 9 },
                    { name: "Poverty and Economic Development", id: 10 },
                ])
                await env.testKnex(TagGraphTableName).insert([
                    { parentId: 1, childId: 7 },
                    { parentId: 7, childId: 8 },
                    { parentId: 8, childId: 9 },
                    { parentId: 1, childId: 10 },
                    { parentId: 10, childId: 9 },
                ])
                await env
                    .testKnex(PostsGdocsTableName)
                    .insert([
                        makeDummyTopicPage("womens-rights"),
                        makeDummyTopicPage("womens-employment"),
                    ])
                await env.testKnex(PostsGdocsXTagsTableName).insert([
                    { gdocId: "womens-rights", tagId: 8 },
                    { gdocId: "womens-employment", tagId: 9 },
                ])

                const tagGraph = await loadTagGraph(trx)
                const breadcrumbs = getBestBreadcrumbs(
                    [
                        {
                            id: 9,
                            name: "Women's Employment",
                            slug: "womens-employment",
                        },
                    ],
                    tagGraph
                )
                // breadcrumb hrefs are env-dependent, so we just assert on the labels
                const labelsOnly = breadcrumbs.map((b) => b.label)
                expect(labelsOnly).toEqual([
                    "Women's Rights",
                    "Women's Employment",
                ])
            },
            TransactionCloseMode.KeepOpen,
            env.testKnex
        )
    })
})
