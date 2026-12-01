export const TagGraphTableName = "tag_graph"

export const TagGraphRootName = "tag-graph-root" as const

export type DbInsertTagGraphNode = {
    parentId: number
    childId: number
    weight?: number
    updatedAt?: string
}

export type DbPlainTagGraphNode = Required<DbInsertTagGraphNode>

export interface TagGraphTag {
    id: number
    name: string
    slug: string | null
    isTopic: boolean
    isSearchable: boolean
}

export interface TagGraphEdge {
    parentId: number
    childId: number
    weight: number
}

export interface NormalizedTagGraph {
    rootId: number
    tags: TagGraphTag[]
    edges: TagGraphEdge[]
}

export interface PublicTagGraphTopic {
    id: number
    name: string
    /** Non-null iff the tag has a published TopicPage or LinearTopicPage. */
    slug: string | null
}

export interface PublicTagGraphArea {
    id: number
    name: string
    /** Unique searchable tags under this area in sub-area DFS cluster order. */
    topics: PublicTagGraphTopic[]
}

export interface AdminTagGraphNode {
    id: number
    name: string
    slug: string | null
    isTopic: boolean
    isSearchable: boolean
    weight: number
    path: number[]
    children: AdminTagGraphNode[]
}
