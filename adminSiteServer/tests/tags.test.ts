import { describe, it, expect, beforeEach } from "vitest"
import { getAdminTestEnv } from "./testEnv.js"
import {
    DbInsertTag,
    DbInsertTagGraphNode,
    DbInsertPostGdoc,
    DbInsertPostGdocXTag,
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
    getTagHierarchiesByChildName,
    getTopicHierarchiesByChildName,
    getBestBreadcrumbs,
    TransactionCloseMode,
} from "../../db/db.js"
import { loadTagGraph, saveTagGraphEdges } from "../../db/model/TagGraph.js"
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

    const dummyTagGraph: DbInsertTagGraphNode[] = [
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
            const { __rootId, ...flatTagGraph } =
                await env.fetchJson("/flatTagGraph.json")

            await env.request({
                method: "POST",
                path: "/tagGraph",
                body: JSON.stringify({
                    tagGraph: {
                        ...flatTagGraph,
                        [__rootId]: [
                            ...flatTagGraph[__rootId],
                            { parentId: __rootId, childId: 6, weight: 100 },
                        ],
                    },
                }),
                expectStatus: 400,
            })

            await env.request({
                method: "POST",
                path: "/tagGraph",
                body: JSON.stringify({
                    tagGraph: {
                        ...flatTagGraph,
                        "2": flatTagGraph["2"].filter(
                            ({ childId }: { childId: number }) => childId !== 6
                        ),
                    },
                }),
            })
            const updated = await env.fetchJson("/flatTagGraph.json")
            expect(
                updated["2"].map(({ childId }: { childId: number }) => childId)
            ).toEqual([3])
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

    it("should save tag graph edges safely without Cartesian-product deletions, update weights, and reject cycles", async () => {
        // Add an extra unrelated edge (parentId: 3, childId: 5, weight: 100) that shares
        // parentId/childId/weight values with edges we will delete below.
        await env
            .testKnex(TagGraphTableName)
            .insert({ parentId: 3, childId: 5, weight: 100 })

        await knexReadWriteTransaction(
            async (trx) => {
                // Delete (3 -> 4, weight 100) and (5 -> 4, weight 100) while keeping (3 -> 5, weight 100)
                // and updating (2 -> 3) weight from 110 to 150.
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

    it("should be able to generate parent tag arrays with sub-areas", async () => {
        await knexReadonlyTransaction(
            async (trx) => {
                const tagHierarchiesByChildName =
                    await getTagHierarchiesByChildName(trx)

                expect(
                    tagHierarchiesByChildName["CO2 & Greenhouse Gas Emissions"]
                ).toEqual([
                    [
                        {
                            id: 2,
                            name: "Energy and Environment",
                            slug: null,
                        },
                        {
                            id: 6,
                            name: "Climate & Air",
                            slug: null,
                        },
                        {
                            id: 5,
                            name: "CO2 & Greenhouse Gas Emissions",
                            slug: "co2-and-greenhouse-gas-emissions",
                        },
                    ],
                ])
            },
            TransactionCloseMode.KeepOpen,
            env.testKnex
        )
    })

    it("should be able to generate parent tag arrays without sub-areas", async () => {
        await knexReadonlyTransaction(
            async (trx) => {
                const topicHierarchiesByChildName =
                    await getTopicHierarchiesByChildName(trx)

                expect(
                    topicHierarchiesByChildName[
                        "CO2 & Greenhouse Gas Emissions"
                    ]
                ).toEqual([
                    [
                        {
                            id: 2,
                            name: "Energy and Environment",
                            slug: null,
                        },
                        {
                            id: 5,
                            name: "CO2 & Greenhouse Gas Emissions",
                            slug: "co2-and-greenhouse-gas-emissions",
                        },
                    ],
                ])
            },
            TransactionCloseMode.KeepOpen,
            env.testKnex
        )
    })

    it("should be able to generate a tag graph", async () => {
        const json = await env.fetchJson("/flatTagGraph.json")
        expect(json).toEqual({
            "1": [
                {
                    childId: 2,
                    isTopic: 0,
                    name: "Energy and Environment",
                    slug: null,
                    parentId: 1,
                    weight: 100,
                    isSearchable: 0,
                },
            ],
            "2": [
                {
                    childId: 3,
                    isTopic: 1,
                    name: "Energy",
                    slug: "energy",
                    parentId: 2,
                    weight: 110,
                    isSearchable: 1,
                },
                {
                    childId: 6,
                    isTopic: 0,
                    name: "Climate & Air",
                    slug: null,
                    parentId: 2,
                    weight: 100,
                    isSearchable: 0,
                },
            ],
            "3": [
                {
                    childId: 4,
                    isTopic: 1,
                    name: "Nuclear Energy",
                    slug: "nuclear-energy",
                    parentId: 3,
                    weight: 100,
                    isSearchable: 1,
                },
            ],
            "5": [
                {
                    childId: 4,
                    isTopic: 1,
                    name: "Nuclear Energy",
                    slug: "nuclear-energy",
                    parentId: 5,
                    weight: 100,
                    isSearchable: 1,
                },
            ],
            "6": [
                {
                    childId: 5,
                    isTopic: 1,
                    name: "CO2 & Greenhouse Gas Emissions",
                    parentId: 6,
                    slug: "co2-and-greenhouse-gas-emissions",
                    weight: 100,
                    isSearchable: 1,
                },
            ],
            __rootId: 1,
        })
    })

    it("should be able to generate a set of breadcrumbs for a tag", async () => {
        await knexReadonlyTransaction(
            async (trx) => {
                const tagHierarchiesByChildName =
                    await getTagHierarchiesByChildName(trx)
                const breadcrumbs = getBestBreadcrumbs(
                    [
                        {
                            id: 4,
                            name: "Nuclear Energy",
                            slug: "nuclear-energy",
                        },
                    ],
                    tagHierarchiesByChildName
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
                const tagHierarchiesByChildName =
                    await getTagHierarchiesByChildName(trx)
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
                    tagHierarchiesByChildName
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
                const tagHierarchiesByChildName =
                    await getTagHierarchiesByChildName(trx)
                const breadcrumbs = getBestBreadcrumbs(
                    [
                        {
                            id: 2,
                            name: "Energy and Environment",
                            slug: "",
                        },
                    ],
                    tagHierarchiesByChildName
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

                const tagHierarchiesByChildName =
                    await getTagHierarchiesByChildName(trx)
                const breadcrumbs = getBestBreadcrumbs(
                    [
                        {
                            id: 9,
                            name: "Women's Employment",
                            slug: "womens-employment",
                        },
                    ],
                    tagHierarchiesByChildName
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
