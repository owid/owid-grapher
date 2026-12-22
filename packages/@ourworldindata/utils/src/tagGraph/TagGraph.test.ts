import { describe, it, expect } from "vitest"
import { TagGraphEdge, TagGraphTag } from "@ourworldindata/types"
import { slugify } from "../Util.js"
import { TagGraph, validateTagGraphEdges } from "./TagGraph.js"

const ROOT_ID = 1

const OUTLINE_LINE_RE =
    /^(?<indent>\s*)(?<detached>~ )?(?<name>.+?)(?: \((?<weight>\d+)\))?(?: \[(?<flagList>.+)\])?$/

/**
 * Builds a TagGraph from an indented outline with one tag per line.
 * Makes these tests much, much easier to read.
 */
function buildGraph(outline: string): {
    graph: TagGraph
    id: (name: string) => number
} {
    const tags = new Map<string, TagGraphTag>()
    const edges: TagGraphEdge[] = []
    const ancestors = [{ indent: -1, id: ROOT_ID }]

    for (const rawLine of outline.split("\n")) {
        const line = rawLine.trimEnd()
        if (!line) continue

        const { indent, detached, name, weight, flagList } =
            line.match(OUTLINE_LINE_RE)!.groups!

        if (!tags.has(name)) {
            const flags = new Set(flagList?.split(", "))
            const isTopic = flags.has("topic")
            tags.set(name, {
                id: ROOT_ID + 1 + tags.size,
                name,
                isTopic,
                isSearchable: isTopic || flags.has("searchable"),
                slug: isTopic || flags.has("slug") ? slugify(name) : null,
            })
        } else if (flagList) {
            throw new Error(`Give flags for "${name}" on its first line only`)
        }

        const tagId = tags.get(name)!.id
        while (ancestors.at(-1)!.indent >= indent.length) ancestors.pop()
        if (!detached) {
            edges.push({
                parentId: ancestors.at(-1)!.id,
                childId: tagId,
                weight: Number(weight ?? 100),
            })
        }
        ancestors.push({ indent: indent.length, id: tagId })
    }

    return {
        graph: new TagGraph({
            rootId: ROOT_ID,
            tags: [...tags.values()],
            edges,
        }),
        id: (name: string): number => {
            const tag = tags.get(name)
            if (!tag) throw new Error(`No tag named "${name}" in the outline`)
            return tag.id
        },
    }
}

function names(tags: { name: string }[]): string[] {
    return tags.map((tag) => tag.name)
}

function describeEdges(graph: TagGraph, edges: TagGraphEdge[]): string[] {
    const nameOf = (id: number): string => graph.getTagById(id)?.name ?? "root"
    return edges.map(
        (edge) => `${nameOf(edge.parentId)} > ${nameOf(edge.childId)}`
    )
}

describe(validateTagGraphEdges, () => {
    const toEdges = (...pairs: [number, number, number?][]): TagGraphEdge[] =>
        pairs.map(([parentId, childId, weight = 100]) => ({
            parentId,
            childId,
            weight,
        }))

    it("accepts a diamond DAG", () => {
        const edges = toEdges([1, 2], [2, 3, 110], [2, 4], [3, 5], [4, 5])
        expect(
            validateTagGraphEdges(edges, ROOT_ID, new Set([1, 2, 3, 4, 5]))
        ).toEqual({ valid: true, edges })
    })

    it.each([
        ["self-loop", toEdges([2, 2]), /self-loop/i],
        ["edge into root", toEdges([2, ROOT_ID]), /cannot be a child/i],
        ["duplicate edge", toEdges([1, 2, 100], [1, 2, 200]), /duplicate/i],
        ["cycle", toEdges([1, 2], [2, 3], [3, 4], [4, 2]), /cycle/i],
        [
            "disconnected cycle",
            toEdges([1, 2], [10, 11], [11, 12], [12, 10]),
            /cycle/i,
        ],
        [
            "non-finite weight",
            [{ parentId: 1, childId: 2, weight: Number.NaN }],
            /finite/i,
        ],
    ])("rejects %s", (_label, input, expectedError) => {
        expect(validateTagGraphEdges(input, ROOT_ID)).toEqual({
            valid: false,
            error: expect.stringMatching(expectedError),
        })
    })

    it("rejects unknown tag IDs when validTagIds is provided", () => {
        expect(
            validateTagGraphEdges(toEdges([1, 999]), ROOT_ID, new Set([1, 2]))
        ).toEqual({
            valid: false,
            error: expect.stringMatching(/unknown/i),
        })
    })
})

describe(TagGraph, () => {
    describe("ordering, roles, and cycle queries", () => {
        const { graph, id } = buildGraph(`
            Energy and Environment (100)
                Climate & Air (100)
                    Air Pollution [topic]
                Energy (110) [topic]
            Health (120)
                Air Pollution
            ~ Orphan Parent
                Orphan Child
            ~ Unattached Tag
        `)

        it("orders areas and children by descending weight then ascending name", () => {
            expect(names(graph.getAreas())).toEqual([
                "Health",
                "Energy and Environment",
            ])
            expect(
                names(graph.getChildren(id("Energy and Environment")))
            ).toEqual(["Energy", "Climate & Air"])
        })

        it("classifies areas, descendants, and disconnected orphans accurately", () => {
            const role = (name: string): string => graph.getRole(id(name))

            expect(role("Energy and Environment")).toBe("area")
            expect(role("Health")).toBe("area")
            expect(role("Energy")).toBe("descendant")
            expect(role("Air Pollution")).toBe("descendant")
            expect(role("Orphan Parent")).toBe("orphan")
            expect(role("Orphan Child")).toBe("orphan")
            expect(role("Unattached Tag")).toBe("orphan")
        })

        it("detects cycles through ancestors of coparents", () => {
            const wouldCreateCycle = (parent: string, child: string): boolean =>
                graph.wouldCreateCycle(id(parent), id(child))

            expect(graph.getAncestors(id("Air Pollution"))).toEqual(
                new Set([
                    ROOT_ID,
                    id("Energy and Environment"),
                    id("Climate & Air"),
                    id("Health"),
                ])
            )

            // Putting any ancestor under Air Pollution closes a loop, including
            // Energy and Environment, which isn't on the path through Health.
            expect(
                wouldCreateCycle("Air Pollution", "Energy and Environment")
            ).toBe(true)
            expect(wouldCreateCycle("Air Pollution", "Climate & Air")).toBe(
                true
            )
            expect(wouldCreateCycle("Air Pollution", "Health")).toBe(true)
            expect(wouldCreateCycle("Air Pollution", "Air Pollution")).toBe(
                true
            )
            expect(graph.wouldCreateCycle(id("Air Pollution"), ROOT_ID)).toBe(
                true
            )
            expect(wouldCreateCycle("Air Pollution", "Energy")).toBe(false)
        })
    })

    describe("removeEdgeAndPruneOrphans", () => {
        const { graph, id } = buildGraph(`
            Energy and Environment
                Air Pollution [topic]
                    Indoor Air Pollution [topic]
            Health
                Diseases
                    Cancer [topic]
                Air Pollution
        `)

        it("prunes orphaned subtrees while preserving subtrees reachable via another parent", () => {
            const remaining = graph.removeEdgeAndPruneOrphans(
                ROOT_ID,
                id("Health")
            )

            expect(describeEdges(graph, remaining)).toEqual([
                "root > Energy and Environment",
                "Energy and Environment > Air Pollution",
                "Air Pollution > Indoor Air Pollution",
            ])
        })

        it("preserves children when removing only one parent of a multi-parent node", () => {
            const remaining = graph.removeEdgeAndPruneOrphans(
                id("Health"),
                id("Air Pollution")
            )

            expect(describeEdges(graph, remaining)).toEqual([
                "root > Energy and Environment",
                "Energy and Environment > Air Pollution",
                "Air Pollution > Indoor Air Pollution",
                "root > Health",
                "Health > Diseases",
                "Diseases > Cancer",
            ])
        })
    })

    describe("getBestBreadcrumbTags", () => {
        it("uses a tag's first path in priority order, even when a later path has more topics", () => {
            const { graph, id } = buildGraph(`
                A Poverty Area (200)
                    Women's Employment (200) [topic]
                Human Rights (100)
                    Women's Rights (100) [topic]
                        Women's Employment (100)
            `)

            expect(
                names(graph.getBestBreadcrumbTags([id("Women's Employment")]))
            ).toEqual(["Women's Employment"])
        })

        it("across tags, prefers the path with the most topics, then the lowest leaf tag ID, regardless of input order", () => {
            const { graph, id } = buildGraph(`
                Health
                    Vaccination [topic]
                    Diseases
                        Cancer [topic]
                Energy and Environment
                    Energy [topic]
                        Nuclear Energy [topic]
            `)
            const best = (...tagNames: string[]): string[] =>
                names(graph.getBestBreadcrumbTags(tagNames.map(id)))

            expect(best("Cancer", "Nuclear Energy")).toEqual([
                "Energy",
                "Nuclear Energy",
            ])
            expect(best("Cancer", "Vaccination")).toEqual(["Vaccination"])
            expect(best("Vaccination", "Cancer")).toEqual(["Vaccination"])
        })

        it("excludes non-topic tags even if they carry a slug", () => {
            const { graph, id } = buildGraph(`
                Health
                    Draft Topic [searchable, slug]
                        Published Child [topic]
            `)

            expect(
                names(graph.getBestBreadcrumbTags([id("Published Child")]))
            ).toEqual(["Published Child"])
            expect(graph.getBestBreadcrumbTags([id("Health")])).toEqual([])
            expect(graph.getBestBreadcrumbTags([999])).toEqual([])
        })
    })

    describe("getTopicAreaNameForTagNames", () => {
        it("returns the area of the best path, even when the area is not a topic", () => {
            const { graph } = buildGraph(`
                Health
                    Cancer [topic]
                Energy and Environment
                    Energy [topic]
                        Nuclear Energy [topic]
                ~ Orphan
            `)
            const area = (...tagNames: string[]): string | undefined =>
                graph.getTopicAreaNameForTagNames(tagNames)

            expect(area("Cancer")).toBe("Health")
            expect(area("Cancer", "Nuclear Energy")).toBe(
                "Energy and Environment"
            )
            expect(area("Health")).toBe("Health")
            expect(area("Orphan", "Unknown")).toBeUndefined()
        })
    })

    describe("expandToSearchableTagNames", () => {
        const { graph } = buildGraph(`
            Health
                Life & Death
                    Life Expectancy (110) [topic]
                        Child Mortality [topic]
                        Internal Subtag
                    Infant Mortality (100) [topic]
                        Child Mortality
                Crime [searchable]
            ~ Orphan Searchable [searchable]
        `)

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
                "Child Mortality",
                "Health",
                "Infant Mortality",
                "Life Expectancy",
            ])
        })

        it("includes searchableInAlgolia tags and expands non-searchable leaves to searchable ancestors", () => {
            expect(graph.expandToSearchableTagNames(["Crime"])).toEqual([
                "Crime",
                "Health",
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
            ).toEqual(["Crime", "Health", "Life Expectancy"])
        })
    })

    describe("toPublicAreas", () => {
        it("preserves sub-area DFS cluster order, deduplicates within an area, and blanks non-topic slugs", () => {
            // - Life Expectancy has the highest weight (200) but stays in its
            //   sub-area's cluster, after Population Change's topics.
            // - Fertility Rate is reachable twice within the first area.
            // - Life Expectancy sits under both areas, which is allowed.
            const { graph, id } = buildGraph(`
                Population and Demographic Change (110)
                    Population Change (108)
                        Population Growth (107) [topic]
                        Gender Ratio (105) [topic]
                        Draft Searchable Tag (100) [searchable, slug]
                    Births & Deaths (105)
                        Life Expectancy (200) [topic]
                            Fertility Rate (100) [topic]
                        Fertility Rate (103)
                    Empty Sub-area (100)
                Health (100)
                    Life Expectancy (100)
            `)
            const topic = (
                name: string,
                slug: string | null
            ): { id: number; name: string; slug: string | null } => ({
                id: id(name),
                name,
                slug,
            })

            expect(graph.toPublicAreas()).toEqual([
                {
                    id: id("Population and Demographic Change"),
                    name: "Population and Demographic Change",
                    topics: [
                        topic("Population Growth", "population-growth"),
                        topic("Gender Ratio", "gender-ratio"),
                        topic("Draft Searchable Tag", null),
                        topic("Life Expectancy", "life-expectancy"),
                        topic("Fertility Rate", "fertility-rate"),
                    ],
                },
                {
                    id: id("Health"),
                    name: "Health",
                    topics: [
                        topic("Life Expectancy", "life-expectancy"),
                        topic("Fertility Rate", "fertility-rate"),
                    ],
                },
            ])
        })
    })

    describe("toAdminTree", () => {
        it("unrolls the graph into a tree with accurate paths", () => {
            const { graph, id } = buildGraph(`
                Area
                    Topic A (110) [topic]
                        Topic B [topic]
            `)

            const tree = graph.toAdminTree()
            const area = tree.children[0]
            const topicA = area.children[0]
            const topicB = topicA.children[0]

            expect(tree.path).toEqual([ROOT_ID])
            expect(area.path).toEqual([ROOT_ID, id("Area")])
            expect(topicA.path).toEqual([ROOT_ID, id("Area"), id("Topic A")])
            expect(topicB.path).toEqual([
                ROOT_ID,
                id("Area"),
                id("Topic A"),
                id("Topic B"),
            ])
            expect(topicB.children).toEqual([])
        })
    })
})
