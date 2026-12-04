import {
    BreadcrumbItem,
    JsonError,
    MinimalTag,
    MinimalTagWithMetadata,
    OwidGdocType,
    PostsGdocsTableName,
    PublicTagGraphArea,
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
 * Loads the public shape of the tag graph (areas with their flattened topics),
 * as served at `/topicTagGraph.json`.
 */
export async function loadTopicTagGraph(
    trx: db.KnexReadonlyTransaction
): Promise<PublicTagGraphArea[]> {
    const tagGraph = await loadTagGraph(trx)
    return tagGraph.toPublicAreas()
}

/**
 * Validates and persists the full set of `tag_graph` edges inside a write
 * transaction, replacing whatever was there. Rejects malformed input, unknown
 * tag IDs, self-loops, duplicate edges, and cycles.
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

    const validation = validateTagGraphEdges(
        inputEdges,
        rootRow.id,
        new Set(tagRows.map((row) => row.id))
    )
    if (!validation.valid) {
        throw new JsonError(validation.error, 400)
    }

    await trx(TagGraphTableName).delete()
    if (validation.edges.length > 0) {
        await trx(TagGraphTableName).insert(validation.edges)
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
export async function getAreaAndSearchableTagNames(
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
