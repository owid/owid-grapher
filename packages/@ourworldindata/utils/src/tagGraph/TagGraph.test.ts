import { describe, it, expect } from "vitest"
import { TagGraphEdge, TagGraphTag } from "@ourworldindata/types"
import { TagGraph, validateTagGraphEdges } from "./TagGraph.js"

/**
 * Contract suite for the pure TagGraph DAG model and edge validator.
 *
 * Responsibilities under test:
 * - `validateTagGraphEdges`: enforces structural validity and acyclicity before
 *   any edge set is persisted or applied.
 * - `TagGraph`: indexes a normalized `{ rootId, tags, edges }` DAG with
 *   deterministic `(weight DESC, name ASC)` sibling order and provides
 *   cycle-safe projections for site nav/homepage (`toPublicAreas`), breadcrumbs
 *   (`getBestBreadcrumbTags`), Algolia faceting (`expandToSearchableTagNames`),
 *   admin editing (`toAdminTree`, `getAncestors`, `wouldCreateCycle`,
 *   `removeEdgeAndPruneOrphans`), and tag roles (`getRole`).
 */

const ROOT_ID = 1

function makeTag(
    id: number,
    name: string,
    opts: {
        slug?: string | null
        isTopic?: boolean
        isSearchable?: boolean
    } = {}
): TagGraphTag {
    const isTopic = opts.isTopic ?? Boolean(opts.slug)
    return {
        id,
        name,
        slug: opts.slug ?? null,
        isTopic,
        isSearchable: opts.isSearchable ?? isTopic,
    }
}

function makeEdge(
    parentId: number,
    childId: number,
    weight: number = 100
): TagGraphEdge {
    return { parentId, childId, weight }
}

describe(validateTagGraphEdges, () => {
    it("accepts a valid diamond DAG", () => {
        const edges = [
            makeEdge(ROOT_ID, 2),
            makeEdge(2, 3, 110),
            makeEdge(2, 4, 100),
            makeEdge(3, 5),
            makeEdge(4, 5),
        ]
        const result = validateTagGraphEdges(
            edges,
            ROOT_ID,
            new Set([2, 3, 4, 5])
        )
        expect(result).toEqual({ valid: true, edges })
    })

    it("rejects non-array and malformed edge payloads", () => {
        expect(validateTagGraphEdges("not-an-array", ROOT_ID).valid).toBe(false)
        expect(validateTagGraphEdges({}, ROOT_ID).valid).toBe(false)
        expect(validateTagGraphEdges([null], ROOT_ID).valid).toBe(false)
        expect(
            validateTagGraphEdges(
                [{ parentId: 1.5, childId: 2, weight: 100 }],
                ROOT_ID
            ).valid
        ).toBe(false)
        expect(
            validateTagGraphEdges(
                [{ parentId: 1, childId: 2, weight: Number.NaN }],
                ROOT_ID
            ).valid
        ).toBe(false)
        expect(
            validateTagGraphEdges(
                [{ parentId: 1, childId: 2, weight: Number.POSITIVE_INFINITY }],
                ROOT_ID
            ).valid
        ).toBe(false)
    })

    it("rejects self-loops, edges into root, duplicates, and unknown tag IDs", () => {
        expect(validateTagGraphEdges([makeEdge(2, 2)], ROOT_ID).valid).toBe(
            false
        )
        expect(
            validateTagGraphEdges([makeEdge(2, ROOT_ID)], ROOT_ID).valid
        ).toBe(false)
        expect(
            validateTagGraphEdges(
                [makeEdge(ROOT_ID, 2, 100), makeEdge(ROOT_ID, 2, 200)],
                ROOT_ID
            ).valid
        ).toBe(false)
        expect(
            validateTagGraphEdges(
                [makeEdge(ROOT_ID, 999)],
                ROOT_ID,
                new Set([2, 3])
            ).valid
        ).toBe(false)
    })

    it("rejects 2-node, multi-node, and disconnected cycles", () => {
        expect(
            validateTagGraphEdges(
                [makeEdge(ROOT_ID, 2), makeEdge(2, 3), makeEdge(3, 2)],
                ROOT_ID
            ).valid
        ).toBe(false)

        expect(
            validateTagGraphEdges(
                [
                    makeEdge(ROOT_ID, 2),
                    makeEdge(2, 3),
                    makeEdge(3, 4),
                    makeEdge(4, 2),
                ],
                ROOT_ID
            ).valid
        ).toBe(false)

        // Disconnected cycle unreachable from root must still be rejected
        expect(
            validateTagGraphEdges(
                [
                    makeEdge(ROOT_ID, 2),
                    makeEdge(10, 11),
                    makeEdge(11, 12),
                    makeEdge(12, 10),
                ],
                ROOT_ID
            ).valid
        ).toBe(false)
    })
})

describe(TagGraph, () => {
    describe("ordering, roles, and cycle queries", () => {
        const graph = new TagGraph({
            rootId: ROOT_ID,
            tags: [
                makeTag(2, "Energy and Environment"),
                makeTag(3, "Health"),
                makeTag(4, "Energy", { slug: "energy" }),
                makeTag(5, "Climate & Air"),
                makeTag(6, "Air Pollution", { slug: "air-pollution" }),
                makeTag(7, "Orphan Parent"),
                makeTag(8, "Orphan Child"),
                makeTag(9, "Unattached Tag"),
            ],
            edges: [
                makeEdge(ROOT_ID, 2, 100),
                makeEdge(ROOT_ID, 3, 120),
                makeEdge(2, 5, 100),
                makeEdge(2, 4, 110),
                makeEdge(5, 6, 100),
                makeEdge(3, 6, 100),
                // Disconnected orphan edge
                makeEdge(7, 8, 100),
            ],
        })

        it("orders areas and children by descending weight then ascending name", () => {
            expect(graph.getAreas().map((a) => a.name)).toEqual([
                "Health",
                "Energy and Environment",
            ])
            expect(graph.getChildren(2).map((c) => c.name)).toEqual([
                "Energy",
                "Climate & Air",
            ])
        })

        it("classifies areas, descendants, and disconnected orphans accurately", () => {
            expect(graph.getRole(2)).toBe("area")
            expect(graph.getRole(3)).toBe("area")
            expect(graph.getRole(4)).toBe("descendant")
            expect(graph.getRole(6)).toBe("descendant")
            expect(graph.getRole(7)).toBe("orphan")
            expect(graph.getRole(8)).toBe("orphan")
            expect(graph.getRole(9)).toBe("orphan")
            expect(graph.getRole(ROOT_ID)).toBe("orphan")
        })

        it("detects cycles through ancestors of coparents", () => {
            // Air Pollution (6) has two parent paths:
            //   root -> Energy and Environment (2) -> Climate & Air (5) -> Air Pollution (6)
            //   root -> Health (3) -> Air Pollution (6)
            // Adding Energy and Environment (2) as a child of Air Pollution (6)
            // would create a cycle 2 -> 5 -> 6 -> 2 even when viewing under Health.
            expect(graph.getAncestors(6)).toEqual(new Set([ROOT_ID, 2, 3, 5]))
            expect(graph.wouldCreateCycle(6, 2)).toBe(true)
            expect(graph.wouldCreateCycle(6, 5)).toBe(true)
            expect(graph.wouldCreateCycle(6, 3)).toBe(true)
            expect(graph.wouldCreateCycle(6, 6)).toBe(true)
            expect(graph.wouldCreateCycle(6, ROOT_ID)).toBe(true)
            expect(graph.wouldCreateCycle(6, 4)).toBe(false)
        })
    })

    describe("removeEdgeAndPruneOrphans", () => {
        const graph = new TagGraph({
            rootId: ROOT_ID,
            tags: [
                makeTag(2, "Health"),
                makeTag(3, "Energy and Environment"),
                makeTag(4, "Diseases"),
                makeTag(5, "Cancer", { slug: "cancer" }),
                makeTag(6, "Air Pollution", { slug: "air-pollution" }),
                makeTag(7, "Indoor Air Pollution", {
                    slug: "indoor-air-pollution",
                }),
            ],
            edges: [
                makeEdge(ROOT_ID, 2),
                makeEdge(ROOT_ID, 3),
                makeEdge(2, 4),
                makeEdge(4, 5),
                makeEdge(2, 6),
                makeEdge(3, 6),
                makeEdge(6, 7),
            ],
        })

        it("prunes orphaned subtrees while preserving subtrees reachable via another parent", () => {
            // Removing Health (2) orphans Diseases -> Cancer, but Air Pollution -> Indoor Air Pollution
            // remains reachable via Energy and Environment (3).
            expect(graph.removeEdgeAndPruneOrphans(ROOT_ID, 2)).toEqual([
                makeEdge(ROOT_ID, 3),
                makeEdge(3, 6),
                makeEdge(6, 7),
            ])
        })

        it("preserves children when removing only one parent of a multi-parent node", () => {
            // Removing Health -> Air Pollution leaves Air Pollution reachable under Energy and Environment
            expect(graph.removeEdgeAndPruneOrphans(2, 6)).toEqual([
                makeEdge(ROOT_ID, 2),
                makeEdge(ROOT_ID, 3),
                makeEdge(2, 4),
                makeEdge(4, 5),
                makeEdge(3, 6),
                makeEdge(6, 7),
            ])
        })
    })

    describe("getBestBreadcrumbTags", () => {
        it("selects the longest topic path even when a shorter path sorts earlier or has higher weight", () => {
            const graph = new TagGraph({
                rootId: ROOT_ID,
                tags: [
                    makeTag(2, "A Poverty Area"),
                    makeTag(3, "Human Rights"),
                    makeTag(4, "Women's Rights", { slug: "womens-rights" }),
                    makeTag(5, "Women's Employment", {
                        slug: "womens-employment",
                    }),
                ],
                edges: [
                    // Higher weight AND alphabetically earlier, but shorter topic path (len 1)
                    makeEdge(ROOT_ID, 2, 200),
                    makeEdge(2, 5, 200),
                    // Lower weight AND alphabetically later, but longer topic path (len 2)
                    makeEdge(ROOT_ID, 3, 100),
                    makeEdge(3, 4, 100),
                    makeEdge(4, 5, 100),
                ],
            })

            expect(graph.getBestBreadcrumbTags([5]).map((t) => t.name)).toEqual(
                ["Women's Rights", "Women's Employment"]
            )
        })

        it("breaks equal-length topic path ties by descending weight then name", () => {
            const graph = new TagGraph({
                rootId: ROOT_ID,
                tags: [
                    makeTag(2, "Energy and Environment"),
                    makeTag(3, "Climate & Air"),
                    makeTag(4, "Energy", { slug: "energy" }),
                    makeTag(5, "CO2 Emissions", { slug: "co2-emissions" }),
                    makeTag(6, "Nuclear Energy", { slug: "nuclear-energy" }),
                ],
                edges: [
                    makeEdge(ROOT_ID, 2),
                    makeEdge(2, 3, 100),
                    makeEdge(2, 4, 110),
                    makeEdge(3, 5, 100),
                    makeEdge(4, 6, 100),
                    makeEdge(5, 6, 100),
                ],
            })

            // Both paths have 2 topics ([Energy, Nuclear Energy] vs [CO2 Emissions, Nuclear Energy]);
            // Energy has weight 110 > Climate & Air weight 100.
            expect(graph.getBestBreadcrumbTags([6]).map((t) => t.name)).toEqual(
                ["Energy", "Nuclear Energy"]
            )
        })

        it("excludes non-topic tags even if they carry a slug", () => {
            const graph = new TagGraph({
                rootId: ROOT_ID,
                tags: [
                    makeTag(2, "Health"),
                    makeTag(3, "Draft Topic", {
                        slug: "draft-topic",
                        isTopic: false,
                        isSearchable: true,
                    }),
                    makeTag(4, "Published Child", { slug: "published-child" }),
                ],
                edges: [makeEdge(ROOT_ID, 2), makeEdge(2, 3), makeEdge(3, 4)],
            })

            expect(graph.getBestBreadcrumbTags([4]).map((t) => t.name)).toEqual(
                ["Published Child"]
            )
            expect(graph.getBestBreadcrumbTags([2])).toEqual([])
            expect(graph.getBestBreadcrumbTags([999])).toEqual([])
        })
    })

    describe("expandToSearchableTagNames", () => {
        const graph = new TagGraph({
            rootId: ROOT_ID,
            tags: [
                makeTag(2, "Health"),
                makeTag(3, "Life & Death"),
                makeTag(4, "Life Expectancy", { slug: "life-expectancy" }),
                makeTag(5, "Infant Mortality", { slug: "infant-mortality" }),
                makeTag(6, "Child Mortality", { slug: "child-mortality" }),
                makeTag(7, "Crime", { isTopic: false, isSearchable: true }),
                makeTag(8, "Internal Subtag"),
                makeTag(9, "Orphan Searchable", {
                    isTopic: false,
                    isSearchable: true,
                }),
            ],
            edges: [
                makeEdge(ROOT_ID, 2),
                makeEdge(2, 3),
                makeEdge(3, 4, 110),
                makeEdge(3, 5, 100),
                makeEdge(4, 6),
                makeEdge(5, 6),
                makeEdge(2, 7),
                makeEdge(4, 8),
            ],
        })

        it("returns empty array for empty, unknown, or orphan inputs", () => {
            expect(graph.expandToSearchableTagNames([])).toEqual([])
            expect(graph.expandToSearchableTagNames(["Unknown"])).toEqual([])
            expect(
                graph.expandToSearchableTagNames(["Orphan Searchable"])
            ).toEqual([])
        })

        it("expands across multiple paths while omitting sub-areas and deduplicating", () => {
            expect(
                graph.expandToSearchableTagNames(["Child Mortality"])
            ).toEqual([
                "Health",
                "Life Expectancy",
                "Child Mortality",
                "Infant Mortality",
            ])
        })

        it("includes searchableInAlgolia tags and expands non-searchable leaves to searchable ancestors", () => {
            expect(graph.expandToSearchableTagNames(["Crime"])).toEqual([
                "Health",
                "Crime",
            ])
            expect(
                graph.expandToSearchableTagNames(["Internal Subtag"])
            ).toEqual(["Health", "Life Expectancy"])
        })

        it("deduplicates shared ancestors across multiple input tags", () => {
            expect(
                graph.expandToSearchableTagNames([
                    "Crime",
                    "Life Expectancy",
                    "Unknown",
                ])
            ).toEqual(["Health", "Crime", "Life Expectancy"])
        })
    })

    describe("toPublicAreas", () => {
        it("preserves sub-area DFS cluster order, deduplicates within an area, and blanks non-topic slugs", () => {
            const graph = new TagGraph({
                rootId: ROOT_ID,
                tags: [
                    makeTag(2, "Population and Demographic Change"),
                    makeTag(3, "Health"),
                    makeTag(4, "Population Change"),
                    makeTag(5, "Births & Deaths"),
                    makeTag(6, "Population Growth", {
                        slug: "population-growth",
                    }),
                    makeTag(7, "Gender Ratio", { slug: "gender-ratio" }),
                    makeTag(8, "Life Expectancy", { slug: "life-expectancy" }),
                    makeTag(9, "Fertility Rate", { slug: "fertility-rate" }),
                    makeTag(10, "Draft Searchable Tag", {
                        slug: "unpublished-draft",
                        isTopic: false,
                        isSearchable: true,
                    }),
                    makeTag(11, "Empty Sub-area"),
                ],
                edges: [
                    makeEdge(ROOT_ID, 2, 110),
                    makeEdge(ROOT_ID, 3, 100),
                    // Population Change (weight 108) comes before Births & Deaths (weight 105)
                    makeEdge(2, 4, 108),
                    makeEdge(2, 5, 105),
                    makeEdge(2, 11, 100),
                    // Even though Life Expectancy has higher edge weight (200) under Births & Deaths,
                    // it must stay clustered after Population Change's topics
                    makeEdge(4, 6, 107),
                    makeEdge(4, 7, 105),
                    makeEdge(5, 8, 200),
                    makeEdge(5, 9, 103),
                    // Duplicate path to Fertility Rate inside the same area must be deduplicated
                    makeEdge(8, 9, 100),
                    // Non-topic searchable tag with stale slug under Population Change
                    makeEdge(4, 10, 100),
                    // Life Expectancy also appears under a second area (Health) — allowed across areas
                    makeEdge(3, 8, 100),
                ],
            })

            expect(graph.toPublicAreas()).toEqual([
                {
                    id: 2,
                    name: "Population and Demographic Change",
                    topics: [
                        {
                            id: 6,
                            name: "Population Growth",
                            slug: "population-growth",
                        },
                        { id: 7, name: "Gender Ratio", slug: "gender-ratio" },
                        { id: 10, name: "Draft Searchable Tag", slug: null },
                        {
                            id: 8,
                            name: "Life Expectancy",
                            slug: "life-expectancy",
                        },
                        {
                            id: 9,
                            name: "Fertility Rate",
                            slug: "fertility-rate",
                        },
                    ],
                },
                {
                    id: 3,
                    name: "Health",
                    topics: [
                        {
                            id: 8,
                            name: "Life Expectancy",
                            slug: "life-expectancy",
                        },
                        {
                            id: 9,
                            name: "Fertility Rate",
                            slug: "fertility-rate",
                        },
                    ],
                },
            ])
        })
    })

    describe("toAdminTree and cycle resilience", () => {
        it("unrolls a diamond DAG with accurate paths and guards against malformed cycles", () => {
            const cyclicGraph = new TagGraph({
                rootId: ROOT_ID,
                tags: [
                    makeTag(2, "Area"),
                    makeTag(3, "Topic A", { slug: "topic-a" }),
                    makeTag(4, "Topic B", { slug: "topic-b" }),
                ],
                edges: [
                    makeEdge(ROOT_ID, 2, 100),
                    makeEdge(2, 3, 110),
                    makeEdge(3, 4, 100),
                    // Malformed back-edge that would stack-overflow without cycle protection
                    makeEdge(4, 2, 100),
                ],
            })

            const tree = cyclicGraph.toAdminTree()
            expect(tree.path).toEqual([ROOT_ID])
            expect(tree.children[0].path).toEqual([ROOT_ID, 2])
            expect(tree.children[0].children[0].path).toEqual([ROOT_ID, 2, 3])
            expect(tree.children[0].children[0].children[0].path).toEqual([
                ROOT_ID,
                2,
                3,
                4,
            ])
            expect(tree.children[0].children[0].children[0].children).toEqual(
                []
            )

            // Public and breadcrumb projections also terminate cleanly
            expect(
                cyclicGraph.toPublicAreas()[0].topics.map((t) => t.id)
            ).toEqual([3, 4])
            expect(
                cyclicGraph.getBestBreadcrumbTags([4]).map((t) => t.id)
            ).toEqual([3, 4])
        })
    })
})
