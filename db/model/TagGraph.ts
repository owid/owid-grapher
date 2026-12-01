import {
    BreadcrumbItem,
    JsonError,
    MinimalTag,
    MinimalTagWithMetadata,
    OwidGdocType,
    PostsGdocsTableName,
    TagGraphEdge,
    TagGraphRootName,
    TagGraphTableName,
    TagGraphTag,
    TagsTableName,
} from "@ourworldindata/types"
import { TagGraph, validateTagGraphEdges } from "@ourworldindata/utils"
import { BAKED_BASE_URL } from "../../settings/serverSettings.js"
import { IS_ARCHIVE } from "../../settings/clientSettings.mjs"
import { PROD_URL } from "../../site/SiteConstants.js"
import * as db from "../db.js"

/**
 * The canonical gdoc types that qualify a tag (with matching published slug)
 * as a topic (`isTopic = true`).
 */
export const TOPIC_PAGE_GDOC_TYPES: readonly OwidGdocType[] = [
    OwidGdocType.TopicPage,
    OwidGdocType.LinearTopicPage,
]

interface RawTagGraphTagRow {
    id: number
    name: string
    slug: string | null
    isTopic: 0 | 1
    isSearchable: 0 | 1
}

/**
 * Loads the full normalized tag graph from MySQL in two flat queries
 * (all tags with canonical `isTopic`/`isSearchable` flags + all `tag_graph` edges).
 */
export async function loadTagGraph(
    trx: db.KnexReadonlyTransaction
): Promise<TagGraph> {
    const rawTags = await db.knexRaw<RawTagGraphTagRow>(
        trx,
        `-- sql
        SELECT
            t.id,
            t.name,
            t.slug,
            (tp.slug IS NOT NULL) AS isTopic,
            (tp.slug IS NOT NULL OR t.searchableInAlgolia = TRUE) AS isSearchable
        FROM ${TagsTableName} t
        LEFT JOIN (
            SELECT DISTINCT slug
            FROM ${PostsGdocsTableName}
            WHERE published = TRUE
              AND type IN (:topicPageTypes)
              AND slug IS NOT NULL
        ) tp ON tp.slug = t.slug
        ORDER BY t.name ASC`,
        { topicPageTypes: TOPIC_PAGE_GDOC_TYPES }
    )

    const rootRow = rawTags.find((row) => row.name === TagGraphRootName)
    if (!rootRow) throw new Error("Tag graph root not found")

    const tags: TagGraphTag[] = []
    for (const row of rawTags) {
        if (row.id === rootRow.id) continue
        tags.push({
            id: row.id,
            name: row.name,
            slug: row.slug,
            isTopic: Boolean(row.isTopic),
            isSearchable: Boolean(row.isSearchable),
        })
    }

    const edges = await db.knexRaw<TagGraphEdge>(
        trx,
        `-- sql
        SELECT parentId, childId, weight
        FROM ${TagGraphTableName}
        ORDER BY parentId ASC, childId ASC`
    )

    return new TagGraph({
        rootId: rootRow.id,
        tags,
        edges,
    })
}

/**
 * Validates and persists the full set of `tag_graph` edges inside a write
 * transaction. Rejects malformed input, unknown tag IDs, self-loops,
 * duplicate edges, and cycles. Uses tuple matching for deletes and
 * `ON DUPLICATE KEY UPDATE` for upserts.
 */
export async function saveTagGraphEdges(
    trx: db.KnexReadWriteTransaction,
    inputEdges: unknown
): Promise<void> {
    const tagRows = await db.knexRaw<{ id: number; name: string }>(
        trx,
        `-- sql
        SELECT id, name FROM ${TagsTableName}`
    )
    const rootRow = tagRows.find((row) => row.name === TagGraphRootName)
    if (!rootRow) throw new Error("Tag graph root not found")

    const validTagIds = new Set<number>()
    for (const row of tagRows) {
        if (row.id !== rootRow.id) validTagIds.add(row.id)
    }

    const validation = validateTagGraphEdges(
        inputEdges,
        rootRow.id,
        validTagIds
    )
    if (!validation.valid) {
        throw new JsonError(validation.error, 400)
    }

    const existingRows = await db.knexRaw<TagGraphEdge>(
        trx,
        `-- sql
        SELECT parentId, childId, weight
        FROM ${TagGraphTableName}`
    )

    const edgeKey = (edge: TagGraphEdge): string =>
        `${edge.parentId}:${edge.childId}`

    const existingByKey = new Map(
        existingRows.map((row) => [edgeKey(row), row])
    )
    const nextByKey = new Map(
        validation.edges.map((row) => [edgeKey(row), row])
    )

    const edgesToDelete = existingRows.filter(
        (row) => !nextByKey.has(edgeKey(row))
    )
    const edgesToUpsert = validation.edges.filter((row) => {
        const existing = existingByKey.get(edgeKey(row))
        return !existing || existing.weight !== row.weight
    })

    if (edgesToDelete.length > 0) {
        const placeholders = edgesToDelete.map(() => "(?, ?)").join(", ")
        const bindings = edgesToDelete.flatMap((edge) => [
            edge.parentId,
            edge.childId,
        ])
        await db.knexRaw(
            trx,
            `-- sql
            DELETE FROM ${TagGraphTableName}
            WHERE (parentId, childId) IN (${placeholders})`,
            bindings
        )
    }

    if (edgesToUpsert.length > 0) {
        const placeholders = edgesToUpsert.map(() => "(?, ?, ?)").join(", ")
        const bindings = edgesToUpsert.flatMap((edge) => [
            edge.parentId,
            edge.childId,
            edge.weight,
        ])
        await db.knexRaw(
            trx,
            `-- sql
            INSERT INTO ${TagGraphTableName} (parentId, childId, weight)
            VALUES ${placeholders}
            ON DUPLICATE KEY UPDATE weight = VALUES(weight)`,
            bindings
        )
    }
}

export async function getMinimalTagsWithMetadata(
    trx: db.KnexReadonlyTransaction
): Promise<MinimalTagWithMetadata[]> {
    const tagGraph = await loadTagGraph(trx)
    return tagGraph.getAllTagsWithRole()
}

/**
 * Fetch all published topic tags (tags whose slug matches a published
 * TopicPage or LinearTopicPage).
 */
export async function getAllTopicTags(
    trx: db.KnexReadonlyTransaction
): Promise<{ slug: string; name: string; id: number }[]> {
    return db.knexRaw<{ slug: string; name: string; id: number }>(
        trx,
        `-- sql
        SELECT DISTINCT t.slug, t.name, t.id
        FROM ${TagsTableName} t
        JOIN ${PostsGdocsTableName} pg ON pg.slug = t.slug
        WHERE pg.published = TRUE
          AND pg.type IN (:topicPageTypes)
          AND t.slug IS NOT NULL`,
        { topicPageTypes: TOPIC_PAGE_GDOC_TYPES }
    )
}

/**
 * Fetch names of all top-level area tags and searchable tags (published topic
 * pages or `searchableInAlgolia`).
 */
export async function getAllAreaAndTopicTagNames(
    trx: db.KnexReadonlyTransaction
): Promise<string[]> {
    const tagGraph = await loadTagGraph(trx)
    return tagGraph.getAreaAndSearchableTagNames()
}

export function getBestBreadcrumbs(
    tags: readonly MinimalTag[],
    tagGraph: TagGraph
): BreadcrumbItem[] {
    const bestTags = tagGraph.getBestBreadcrumbTags(tags.map((t) => t.id))
    const baseUrl = IS_ARCHIVE ? PROD_URL : BAKED_BASE_URL
    return bestTags.map((tag) => ({
        label: tag.name,
        href: `${baseUrl}/${tag.slug}`,
    }))
}
