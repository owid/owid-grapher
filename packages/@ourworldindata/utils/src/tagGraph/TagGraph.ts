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

/**
 * Validate a proposed set of tag_graph edges before persisting or applying them.
 * Rejects malformed entries, non-finite weights, self-loops, edges pointing into
 * the root, duplicate (parentId, childId) pairs, unknown tag IDs (when
 * validTagIds is provided), and any cycle in the directed graph.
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
            if (parentId !== rootId && !validTagIds.has(parentId)) {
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
        const children = adjacency.get(parentId)
        if (children) {
            children.push(childId)
        } else {
            adjacency.set(parentId, [childId])
        }
    }

    // 3-color DFS cycle detection (0 = unvisited, 1 = visiting, 2 = visited)
    const state = new Map<number, 0 | 1 | 2>()
    const hasCycleFrom = (nodeId: number): boolean => {
        state.set(nodeId, 1)
        const children = adjacency.get(nodeId)
        if (children) {
            for (const childId of children) {
                const childState = state.get(childId) ?? 0
                if (childState === 1) return true
                if (childState === 0 && hasCycleFrom(childId)) return true
            }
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
 * Immutable, cycle-safe representation of the OWID tag DAG.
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
    private cachedSearchableNamesByTagName: Map<string, string[]> | null = null

    constructor(data: NormalizedTagGraph) {
        this.rootId = data.rootId
        this.tags = data.tags
        this.edges = data.edges

        const tagsById = new Map<number, TagGraphTag>()
        const tagsByName = new Map<string, TagGraphTag>()
        for (const tag of data.tags) {
            tagsById.set(tag.id, tag)
            tagsByName.set(tag.name, tag)
        }
        this.tagsById = tagsById
        this.tagsByName = tagsByName

        const childrenByParentId = new Map<number, TagGraphEdge[]>()
        const parentsByChildId = new Map<number, number[]>()

        for (const edge of data.edges) {
            // Only index edges whose child tag exists in the catalog
            if (!tagsById.has(edge.childId)) continue

            const children = childrenByParentId.get(edge.parentId)
            if (children) {
                children.push(edge)
            } else {
                childrenByParentId.set(edge.parentId, [edge])
            }

            const parents = parentsByChildId.get(edge.childId)
            if (parents) {
                parents.push(edge.parentId)
            } else {
                parentsByChildId.set(edge.childId, [edge.parentId])
            }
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

        const areaIds = new Set<number>()
        for (const edge of childrenByParentId.get(this.rootId) ?? []) {
            areaIds.add(edge.childId)
        }
        this.areaIds = areaIds

        this.reachableFromRoot = this.computeReachableFromRoot(
            childrenByParentId,
            this.rootId
        )
    }

    private computeReachableFromRoot(
        childrenByParentId: ReadonlyMap<number, readonly TagGraphEdge[]>,
        rootId: number
    ): Set<number> {
        const visited = new Set<number>([rootId])
        const stack: number[] = [rootId]
        while (stack.length > 0) {
            const currentId = stack.pop()!
            const children = childrenByParentId.get(currentId)
            if (!children) continue
            for (const edge of children) {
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

    getAllEdges(): readonly TagGraphEdge[] {
        return this.edges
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

    getTagByName(name: string): TagGraphTag | undefined {
        return this.tagsByName.get(name)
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
            id: tag.id,
            name: tag.name,
            slug: tag.slug,
            isTopic: tag.isTopic,
            isSearchable: tag.isSearchable,
            tagGraphRole: this.getRole(tag.id),
        }))
    }

    /**
     * All tag names that are either top-level areas or searchable (published
     * topic page or `searchableInAlgolia`), including searchable orphan tags.
     */
    getAreaAndSearchableTagNames(): string[] {
        return this.tags
            .filter((tag) => tag.isSearchable || this.areaIds.has(tag.id))
            .map((tag) => tag.name)
    }

    getParents(tagId: number): TagGraphTag[] {
        const parentIds = this.parentsByChildId.get(tagId) ?? []
        const parents: TagGraphTag[] = []
        for (const parentId of parentIds) {
            const tag = this.tagsById.get(parentId)
            if (tag) parents.push(tag)
        }
        return parents
    }

    /**
     * All ancestor IDs of `tagId` across every parent path (excluding `tagId` itself).
     */
    getAncestors(tagId: number): Set<number> {
        const ancestors = new Set<number>()
        const stack: number[] = [...(this.parentsByChildId.get(tagId) ?? [])]
        while (stack.length > 0) {
            const currentId = stack.pop()!
            if (currentId === tagId || ancestors.has(currentId)) continue
            ancestors.add(currentId)
            const parents = this.parentsByChildId.get(currentId)
            if (parents) {
                for (const parentId of parents) {
                    if (!ancestors.has(parentId)) stack.push(parentId)
                }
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

        const remainingChildrenByParent = new Map<number, TagGraphEdge[]>()
        for (const edge of remainingEdges) {
            const list = remainingChildrenByParent.get(edge.parentId)
            if (list) {
                list.push(edge)
            } else {
                remainingChildrenByParent.set(edge.parentId, [edge])
            }
        }

        const stillReachable = this.computeReachableFromRoot(
            remainingChildrenByParent,
            this.rootId
        )

        return remainingEdges.filter((edge) =>
            stillReachable.has(edge.parentId)
        )
    }

    private getPathsByTagId(): Map<number, TagGraphTag[][]> {
        if (this.cachedPathsByTagId) return this.cachedPathsByTagId

        const pathsByTagId = new Map<number, TagGraphTag[][]>()
        const onStack = new Set<number>([this.rootId])

        const dfs = (parentId: number, currentPath: TagGraphTag[]): void => {
            const children = this.childrenByParentId.get(parentId)
            if (!children) return

            for (const edge of children) {
                if (onStack.has(edge.childId)) continue
                const tag = this.tagsById.get(edge.childId)
                if (!tag) continue

                const nextPath = [...currentPath, tag]
                const existingPaths = pathsByTagId.get(tag.id)
                if (existingPaths) {
                    existingPaths.push(nextPath)
                } else {
                    pathsByTagId.set(tag.id, [nextPath])
                }

                onStack.add(tag.id)
                dfs(tag.id, nextPath)
                onStack.delete(tag.id)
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
     * Evaluates every root-to-tag path for all provided tag IDs, filters each
     * path to published topic tags (`isTopic && slug !== null`), and selects
     * the longest topic path. Length ties break deterministically in input
     * order, then graph priority order (`weight DESC, name ASC`).
     */
    getBestBreadcrumbTags(tagIds: readonly number[]): TagGraphTag[] {
        let bestPath: TagGraphTag[] = []

        for (const tagId of tagIds) {
            for (const path of this.getPathsToTag(tagId)) {
                const topicPath = path.filter(
                    (tag) => tag.isTopic && tag.slug !== null
                )
                if (topicPath.length > bestPath.length) {
                    bestPath = topicPath
                }
            }
        }

        return bestPath
    }

    private getSearchableNamesByTagName(): Map<string, string[]> {
        if (this.cachedSearchableNamesByTagName) {
            return this.cachedSearchableNamesByTagName
        }

        const result = new Map<string, string[]>()
        for (const [tagId, paths] of this.getPathsByTagId()) {
            const tag = this.tagsById.get(tagId)
            if (!tag) continue

            const seen = new Set<string>()
            for (const path of paths) {
                for (const node of path) {
                    if (node.isSearchable || this.areaIds.has(node.id)) {
                        seen.add(node.name)
                    }
                }
            }
            if (seen.size > 0) {
                result.set(tag.name, [...seen])
            }
        }

        this.cachedSearchableNamesByTagName = result
        return result
    }

    /**
     * Expands direct tag names into all unique area and searchable tag names
     * along their paths from the root in the tag graph (used for Algolia
     * faceting). Unknown or orphan tags are ignored.
     */
    expandToSearchableTagNames(tagNames: readonly string[]): string[] {
        const lookup = this.getSearchableNamesByTagName()
        const seen = new Set<string>()
        for (const tagName of tagNames) {
            const expanded = lookup.get(tagName)
            if (!expanded) continue
            for (const name of expanded) {
                seen.add(name)
            }
        }
        return [...seen]
    }

    /**
     * Projects the DAG into the slim 2-level public representation:
     * areas in `(weight DESC, name ASC)` order, each containing unique
     * searchable descendants in sub-area DFS cluster order.
     *
     * `slug` is populated only when `isTopic` is true, so non-topic searchable
     * tags can never render broken topic-page links.
     */
    toPublicAreas(): PublicTagGraphArea[] {
        return this.getAreas().map((area) => {
            const topics: PublicTagGraphTopic[] = []
            const seenInArea = new Set<number>([this.rootId, area.id])

            const visitChildren = (
                parentId: number,
                onStack: Set<number>
            ): void => {
                const children = this.childrenByParentId.get(parentId)
                if (!children) return

                for (const edge of children) {
                    const childId = edge.childId
                    if (onStack.has(childId)) continue
                    const tag = this.tagsById.get(childId)
                    if (!tag) continue

                    if (tag.isSearchable && !seenInArea.has(childId)) {
                        seenInArea.add(childId)
                        topics.push({
                            id: tag.id,
                            name: tag.name,
                            slug: tag.isTopic ? tag.slug : null,
                        })
                    }

                    onStack.add(childId)
                    visitChildren(childId, onStack)
                    onStack.delete(childId)
                }
            }

            visitChildren(area.id, new Set<number>([this.rootId, area.id]))
            return {
                id: area.id,
                name: area.name,
                topics,
            }
        })
    }

    /**
     * Unrolls the DAG into a tree with explicit `path` arrays for the admin
     * drag-and-drop editor. Guards against cycles if malformed data exists.
     */
    toAdminTree(): AdminTagGraphNode {
        const buildChildren = (
            parentId: number,
            path: number[],
            onStack: Set<number>
        ): AdminTagGraphNode[] => {
            const children = this.childrenByParentId.get(parentId)
            if (!children) return []

            const nodes: AdminTagGraphNode[] = []
            for (const edge of children) {
                const childId = edge.childId
                if (onStack.has(childId)) continue
                const tag = this.tagsById.get(childId)
                if (!tag) continue

                const childPath = [...path, childId]
                onStack.add(childId)
                const grandChildren = buildChildren(childId, childPath, onStack)
                onStack.delete(childId)

                nodes.push({
                    id: tag.id,
                    name: tag.name,
                    slug: tag.slug,
                    isTopic: tag.isTopic,
                    isSearchable: tag.isSearchable,
                    weight: edge.weight,
                    path: childPath,
                    children: grandChildren,
                })
            }
            return nodes
        }

        return {
            id: this.rootId,
            name: TagGraphRootName,
            slug: null,
            isTopic: false,
            isSearchable: false,
            weight: 0,
            path: [this.rootId],
            children: buildChildren(
                this.rootId,
                [this.rootId],
                new Set<number>([this.rootId])
            ),
        }
    }
}
