import {
    AdminTagGraphNode,
    MinimalTagWithMetadata,
    NormalizedTagGraph,
    PublicTagGraphArea,
    PublicTagGraphTopic,
    TagGraphEdge,
    TagGraphRole,
    TagGraphRootName,
    TagGraphTag,
} from "@ourworldindata/types"

export type TagGraphValidationResult =
    | { valid: true; edges: TagGraphEdge[] }
    | { valid: false; error: string }

function pushToMap<K, V>(map: Map<K, V[]>, key: K, value: V): void {
    const list = map.get(key)
    if (list) {
        list.push(value)
    } else {
        map.set(key, [value])
    }
}

/**
 * Validate a proposed set of tag_graph edges before persisting or applying them.
 * Rejects malformed entries, non-finite weights, self-loops, edges pointing into
 * the root, duplicate (parentId, childId) pairs, unknown tag IDs (when
 * validTagIds, which must include the root, is provided), and any cycle in the
 * directed graph.
 */
export function validateTagGraphEdges(
    input: unknown,
    rootId: number,
    validTagIds?: ReadonlySet<number>
): TagGraphValidationResult {
    if (!Array.isArray(input)) {
        return { valid: false, error: "Edges must be an array" }
    }

    const edges: TagGraphEdge[] = []
    const seenEdgeKeys = new Set<string>()
    const adjacency = new Map<number, number[]>()
    const allNodes = new Set<number>()

    for (let i = 0; i < input.length; i++) {
        const raw = input[i]
        if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
            return {
                valid: false,
                error: `Edge at index ${i} must be an object`,
            }
        }

        const { parentId, childId, weight } = raw as Record<string, unknown>
        if (
            typeof parentId !== "number" ||
            !Number.isInteger(parentId) ||
            typeof childId !== "number" ||
            !Number.isInteger(childId) ||
            typeof weight !== "number" ||
            !Number.isFinite(weight)
        ) {
            return {
                valid: false,
                error: `Edge at index ${i} must have integer parentId, integer childId, and finite numeric weight`,
            }
        }

        if (parentId === childId) {
            return {
                valid: false,
                error: `Self-loop detected on tag ${parentId}`,
            }
        }

        if (childId === rootId) {
            return {
                valid: false,
                error: `Tag graph root (${rootId}) cannot be a child`,
            }
        }

        if (validTagIds) {
            if (!validTagIds.has(parentId)) {
                return {
                    valid: false,
                    error: `Unknown parent tag ID: ${parentId}`,
                }
            }
            if (!validTagIds.has(childId)) {
                return {
                    valid: false,
                    error: `Unknown child tag ID: ${childId}`,
                }
            }
        }

        const edgeKey = `${parentId}:${childId}`
        if (seenEdgeKeys.has(edgeKey)) {
            return {
                valid: false,
                error: `Duplicate edge from ${parentId} to ${childId}`,
            }
        }
        seenEdgeKeys.add(edgeKey)

        edges.push({ parentId, childId, weight })
        allNodes.add(parentId)
        allNodes.add(childId)
        pushToMap(adjacency, parentId, childId)
    }

    // 3-color DFS cycle detection (0 = unvisited, 1 = visiting, 2 = visited)
    const state = new Map<number, 0 | 1 | 2>()
    const hasCycleFrom = (nodeId: number): boolean => {
        state.set(nodeId, 1)
        for (const childId of adjacency.get(nodeId) ?? []) {
            const childState = state.get(childId) ?? 0
            if (childState === 1) return true
            if (childState === 0 && hasCycleFrom(childId)) return true
        }
        state.set(nodeId, 2)
        return false
    }

    for (const nodeId of allNodes) {
        if ((state.get(nodeId) ?? 0) === 0 && hasCycleFrom(nodeId)) {
            return {
                valid: false,
                error: "Tag graph contains a cycle",
            }
        }
    }

    return { valid: true, edges }
}

/**
 * Immutable representation of the OWID tag DAG. Assumes the edges are acyclic,
 * which `validateTagGraphEdges` enforces on save.
 *
 * Outgoing edges from each parent are sorted by `weight DESC, child.name ASC`,
 * which establishes a deterministic priority order for site navigation,
 * homepage topic clustering, and breadcrumb tie-breaking.
 */
export class TagGraph {
    readonly rootId: number
    private readonly tags: readonly TagGraphTag[]
    private readonly edges: readonly TagGraphEdge[]
    private readonly tagsById: ReadonlyMap<number, TagGraphTag>
    private readonly tagsByName: ReadonlyMap<string, TagGraphTag>
    private readonly childrenByParentId: ReadonlyMap<
        number,
        readonly TagGraphEdge[]
    >
    private readonly parentsByChildId: ReadonlyMap<number, readonly number[]>
    private readonly areaIds: ReadonlySet<number>
    private readonly reachableFromRoot: ReadonlySet<number>

    private cachedPathsByTagId: Map<number, TagGraphTag[][]> | null = null

    constructor(data: NormalizedTagGraph) {
        this.rootId = data.rootId
        this.tags = data.tags

        const tagsById = new Map<number, TagGraphTag>()
        const tagsByName = new Map<string, TagGraphTag>()
        for (const tag of data.tags) {
            tagsById.set(tag.id, tag)
            tagsByName.set(tag.name, tag)
        }
        this.tagsById = tagsById
        this.tagsByName = tagsByName

        this.edges = data.edges.filter((edge) => tagsById.has(edge.childId))

        const childrenByParentId = new Map<number, TagGraphEdge[]>()
        const parentsByChildId = new Map<number, number[]>()

        for (const edge of this.edges) {
            pushToMap(childrenByParentId, edge.parentId, edge)
            pushToMap(parentsByChildId, edge.childId, edge.parentId)
        }

        // Sort each parent's outgoing edges by descending weight, tie-breaking by tag name
        for (const children of childrenByParentId.values()) {
            children.sort((a, b) => {
                if (b.weight !== a.weight) return b.weight - a.weight
                const aName = tagsById.get(a.childId)!.name
                const bName = tagsById.get(b.childId)!.name
                return aName.localeCompare(bName)
            })
        }

        this.childrenByParentId = childrenByParentId
        this.parentsByChildId = parentsByChildId

        this.areaIds = new Set(
            (childrenByParentId.get(this.rootId) ?? []).map((e) => e.childId)
        )
        this.reachableFromRoot = this.computeReachableFromRoot()
    }

    private computeReachableFromRoot(): Set<number> {
        const visited = new Set<number>([this.rootId])
        const stack: number[] = [this.rootId]
        while (stack.length > 0) {
            const currentId = stack.pop()!
            for (const edge of this.childrenByParentId.get(currentId) ?? []) {
                if (!visited.has(edge.childId)) {
                    visited.add(edge.childId)
                    stack.push(edge.childId)
                }
            }
        }
        return visited
    }

    getAllTags(): readonly TagGraphTag[] {
        return this.tags
    }

    toNormalized(): NormalizedTagGraph {
        return {
            rootId: this.rootId,
            tags: [...this.tags],
            edges: [...this.edges],
        }
    }

    getTagById(id: number): TagGraphTag | undefined {
        return this.tagsById.get(id)
    }

    getAreas(): TagGraphTag[] {
        return this.getChildren(this.rootId)
    }

    getChildren(tagId: number): TagGraphTag[] {
        const edges = this.childrenByParentId.get(tagId) ?? []
        return edges.map((edge) => this.tagsById.get(edge.childId)!)
    }

    getRole(tagId: number): TagGraphRole {
        if (this.areaIds.has(tagId)) return "area"
        if (tagId !== this.rootId && this.reachableFromRoot.has(tagId)) {
            return "descendant"
        }
        return "orphan"
    }

    getAllTagsWithRole(): MinimalTagWithMetadata[] {
        return this.tags.map((tag) => ({
            ...tag,
            tagGraphRole: this.getRole(tag.id),
        }))
    }

    /**
     * All tag names that are either top-level areas or searchable (published
     * topic page or `searchableInAlgolia`), including searchable orphan tags.
     */
    getAreaAndSearchableTagNames(): string[] {
        return this.tags
            .filter((tag) => this.isAreaOrSearchable(tag))
            .map((tag) => tag.name)
    }

    private isAreaOrSearchable(tag: TagGraphTag): boolean {
        return tag.isSearchable || this.areaIds.has(tag.id)
    }

    getParents(tagId: number): TagGraphTag[] {
        return (this.parentsByChildId.get(tagId) ?? [])
            .map((id) => this.tagsById.get(id))
            .filter((tag): tag is TagGraphTag => tag !== undefined)
    }

    /**
     * All ancestor IDs of `tagId` across every parent path (excluding `tagId` itself).
     */
    getAncestors(tagId: number): Set<number> {
        const ancestors = new Set<number>()
        const stack: number[] = [...(this.parentsByChildId.get(tagId) ?? [])]
        while (stack.length > 0) {
            const currentId = stack.pop()!
            if (ancestors.has(currentId)) continue
            ancestors.add(currentId)
            for (const parentId of this.parentsByChildId.get(currentId) ?? []) {
                if (!ancestors.has(parentId)) stack.push(parentId)
            }
        }
        return ancestors
    }

    wouldCreateCycle(parentId: number, childId: number): boolean {
        return (
            parentId === childId ||
            childId === this.rootId ||
            this.getAncestors(parentId).has(childId)
        )
    }

    /**
     * Removes `(parentId, childId)` and prunes any descendant edges that are no
     * longer reachable from `rootId`. Edges still reachable via another parent
     * are preserved.
     */
    removeEdgeAndPruneOrphans(
        parentId: number,
        childId: number
    ): TagGraphEdge[] {
        const remainingEdges = this.edges.filter(
            (edge) => !(edge.parentId === parentId && edge.childId === childId)
        )
        const next = new TagGraph({
            rootId: this.rootId,
            tags: [...this.tags],
            edges: remainingEdges,
        })
        return remainingEdges.filter((edge) =>
            next.reachableFromRoot.has(edge.parentId)
        )
    }

    private getPathsByTagId(): Map<number, TagGraphTag[][]> {
        if (this.cachedPathsByTagId) return this.cachedPathsByTagId

        const pathsByTagId = new Map<number, TagGraphTag[][]>()

        const dfs = (parentId: number, currentPath: TagGraphTag[]): void => {
            for (const tag of this.getChildren(parentId)) {
                const nextPath = [...currentPath, tag]
                pushToMap(pathsByTagId, tag.id, nextPath)
                dfs(tag.id, nextPath)
            }
        }

        dfs(this.rootId, [])
        this.cachedPathsByTagId = pathsByTagId
        return pathsByTagId
    }

    /**
     * All root-to-tag paths (excluding root) in priority order
     * (`weight DESC, name ASC` at each branching point).
     */
    getPathsToTag(tagId: number): TagGraphTag[][] {
        return this.getPathsByTagId().get(tagId) ?? []
    }

    /**
     * Selects one root-to-tag path for a set of tags. Considers only the first
     * path of each tag (in graph priority order), prefers the one with the most
     * published topics, and breaks ties by the lowest leaf tag ID so input order
     * cannot change the result. Breadcrumbs and a page's topic area both derive
     * from this path.
     */
    getBestPath(tagIds: readonly number[]): TagGraphTag[] {
        let bestPath: TagGraphTag[] = []
        let bestTopicCount = -1

        for (const tagId of tagIds) {
            const path = this.getPathsToTag(tagId)[0]
            if (!path) continue
            const topicCount = path.filter((tag) => tag.isTopic).length
            if (
                topicCount > bestTopicCount ||
                (topicCount === bestTopicCount && tagId < bestPath.at(-1)!.id)
            ) {
                bestPath = path
                bestTopicCount = topicCount
            }
        }

        return bestPath
    }

    /** The published topics on the best path, which are the clickable breadcrumbs. */
    getBestBreadcrumbTags(tagIds: readonly number[]): TagGraphTag[] {
        return this.getBestPath(tagIds).filter((tag) => tag.isTopic)
    }

    /** The top-level area of the best path; undefined if no tag is in the graph. */
    getTopicAreaNameForTagNames(
        tagNames: readonly string[]
    ): string | undefined {
        const tagIds = tagNames.flatMap((name) => {
            const tag = this.tagsByName.get(name)
            return tag ? [tag.id] : []
        })
        return this.getBestPath(tagIds)[0]?.name
    }

    /**
     * Returns all Algolia-facetable tags (areas, published topics, and
     * `searchableInAlgolia` tags) inherited by the given tags, including the
     * tags themselves when searchable. Sub-areas and orphan tags are omitted.
     *
     * @example
     * // Given:
     * //   Energy and Environment (area) -> Energy (topic) -> Nuclear Energy (topic)
     * //   Energy and Environment (area) -> Climate & Air (sub-area) -> CO2 (topic) -> Nuclear Energy
     * // expandToSearchableTagNames(["Nuclear Energy"])
     * // => ["CO2", "Energy", "Energy and Environment", "Nuclear Energy"]
     */
    expandToSearchableTagNames(tagNames: readonly string[]): string[] {
        const result = new Set<string>()
        for (const tagName of tagNames) {
            const tag = this.tagsByName.get(tagName)
            if (!tag || !this.reachableFromRoot.has(tag.id)) continue

            for (const id of [tag.id, ...this.getAncestors(tag.id)]) {
                if (!this.reachableFromRoot.has(id)) continue
                const node = this.tagsById.get(id)
                if (node && this.isAreaOrSearchable(node)) {
                    result.add(node.name)
                }
            }
        }
        return [...result].sort()
    }

    /**
     * Flattens each area into a list of unique searchable topics in sub-area
     * cluster order for the public site nav, homepage, and search.
     *
     * @example
     * // Given:
     * //   Population (area) -> Population Change (sub-area) -> Population Growth (topic)
     * //   Population (area) -> Births & Deaths (sub-area)   -> Life Expectancy (topic)
     * // => [{ id: 2, name: "Population", topics: [Population Growth, Life Expectancy] }]
     */
    toPublicAreas(): PublicTagGraphArea[] {
        return this.getAreas().map((area) => {
            const topics: PublicTagGraphTopic[] = []
            const visited = new Set<number>()

            const visitChildren = (parentId: number): void => {
                for (const tag of this.getChildren(parentId)) {
                    if (visited.has(tag.id)) continue
                    visited.add(tag.id)

                    if (tag.isSearchable) {
                        topics.push({
                            id: tag.id,
                            name: tag.name,
                            slug: tag.isTopic ? tag.slug : null,
                        })
                    }
                    visitChildren(tag.id)
                }
            }

            visitChildren(area.id)
            return {
                id: area.id,
                name: area.name,
                topics,
            }
        })
    }

    /**
     * Unrolls the DAG into a tree with explicit `path` arrays for the admin
     * drag-and-drop editor.
     */
    toAdminTree(): AdminTagGraphNode {
        const buildChildren = (
            parentId: number,
            path: number[]
        ): AdminTagGraphNode[] =>
            (this.childrenByParentId.get(parentId) ?? []).map((edge) => {
                const tag = this.tagsById.get(edge.childId)!
                const childPath = [...path, tag.id]
                return {
                    id: tag.id,
                    name: tag.name,
                    slug: tag.slug,
                    isTopic: tag.isTopic,
                    isSearchable: tag.isSearchable,
                    weight: edge.weight,
                    path: childPath,
                    children: buildChildren(tag.id, childPath),
                }
            })

        return {
            id: this.rootId,
            name: TagGraphRootName,
            slug: null,
            isTopic: false,
            isSearchable: false,
            weight: 0,
            path: [this.rootId],
            children: buildChildren(this.rootId, [this.rootId]),
        }
    }
}
