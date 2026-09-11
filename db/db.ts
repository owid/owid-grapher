import * as _ from "lodash-es"
import knex, { Knex } from "knex"
import {
    GRAPHER_DB_HOST,
    GRAPHER_DB_USER,
    GRAPHER_DB_PASS,
    GRAPHER_DB_NAME,
    GRAPHER_DB_PORT,
    BAKED_BASE_URL,
} from "../settings/serverSettings.js"
import { IS_ARCHIVE } from "../settings/clientSettings.mjs"
import { PROD_URL } from "../site/SiteConstants.js"
import { registerExitHandler } from "./cleanup.js"
import { createTagGraph, Url } from "@ourworldindata/utils"
import {
    ImageMetadata,
    MinimalDataInsightInterface,
    OwidGdocType,
    DBRawPostGdocWithTags,
    parsePostsGdocsWithTagsRow,
    DBEnrichedPostGdocWithTags,
    parsePostsGdocsRow,
    TagGraphRootName,
    FlatTagGraph,
    FlatTagGraphNode,
    MinimalTagWithMetadata,
    DbPlainPostGdocLink,
    ContentGraphLinkType,
    OwidGdoc,
    DbPlainTag,
    TagGraphNode,
    MinimalExplorerInfo,
    DbEnrichedImage,
    DbEnrichedImageWithUserId,
    DbEnrichedImageWithPageviews,
    MinimalTag,
    BreadcrumbItem,
    PostsGdocsTableName,
    OwidGdocBaseInterface,
    TagGraphRoot,
    FeaturedMetricByParentTagNameDictionary,
    ChartConfigsTableName,
    ChartsTableName,
    FeaturedMetricsTableName,
    TagsTableName,
    PostsGdocsXTagsTableName,
    PostsGdocsLinksTableName,
    TopicPageOrphanReport,
    TagGraphTableName,
    ExplorersTableName,
    MultiDimDataPagesTableName,
    MultiDimExplorerPresentation,
    OwidGdocMinimalAnnouncementInterface,
    DbRawPostGdoc,
    UNLISTED_TAG_NAME,
} from "@ourworldindata/types"
import { gdocFromJSON } from "./model/Gdoc/GdocFactory.js"
import { getCanonicalUrl } from "@ourworldindata/components"
import { rawGdocToMinimalPost } from "./model/Gdoc/GdocBase.js"

/**
 * TEMPORARY: Transaction-scoped caching helper for baking performance
 *
 * Caches the result of an async function on the knex transaction object.
 * Cache is automatically cleared when the transaction ends, making it safe
 * for both long-running baking transactions and short web app requests.
 *
 * @param knex - The knex transaction object
 * @param cacheKey - Unique key for this cached function
 * @param fn - The async function to cache
 * @returns The cached or computed result
 *
 * @example
 * export async function getDods(knex: KnexReadonlyTransaction) {
 *   return cachedInTransaction(knex, 'dods', async () => {
 *     return knexRaw(knex, `SELECT * FROM dods`)
 *   })
 * }
 */
export async function cachedInTransaction<T>(
    knex: KnexReadonlyTransaction,
    cacheKey: string,
    fn: () => Promise<T>
): Promise<T> {
    const cache = ((knex as any).__queryCache =
        (knex as any).__queryCache || {})
    if (cache[cacheKey] !== undefined) {
        return cache[cacheKey]
    }
    const result = await fn()
    cache[cacheKey] = result
    return result
}

// Return the first match from a mysql query
export const closeTypeOrmAndKnexConnections = async (): Promise<void> => {
    if (_knexInstance) {
        await _knexInstance.destroy()
        _knexInstance = undefined
    }
}

let _knexInstance: Knex | undefined = undefined

export function setKnexInstance(knexInstance: Knex<any, any[]>): void {
    _knexInstance = knexInstance
}

const getNewKnexInstance = (): Knex<any, any[]> => {
    return knex({
        client: "mysql2",
        asyncStackTraces: true,
        connection: {
            host: GRAPHER_DB_HOST,
            user: GRAPHER_DB_USER,
            password: GRAPHER_DB_PASS,
            database: GRAPHER_DB_NAME,
            port: GRAPHER_DB_PORT,
            charset: "utf8mb4",
            typeCast: (field: any, next: any) => {
                if (field.type === "TINY" && field.length === 1) {
                    return field.string() === "1" // 1 = true, 0 = false
                }

                return next()
            },

            // The mysql2 driver will return JSON objects by default, which is nice, but we have many code paths that
            // expect JSON strings, so we instead tell it to return JSON strings.
            //@ts-expect-error This is an option in mysql2 v3.10+, but it's not yet reflected in the knex types
            jsonStrings: true,
        },
    })
}

export const knexInstance = (): Knex<any, any[]> => {
    if (_knexInstance) return _knexInstance

    _knexInstance = getNewKnexInstance()

    registerExitHandler(async () => {
        if (_knexInstance) await _knexInstance.destroy()
    })

    return _knexInstance
}

declare const __read_capability: unique symbol
declare const __write_capability: unique symbol
export type KnexReadonlyTransaction = Knex.Transaction<any, any[]> & {
    readonly [__read_capability]: "read"
}

export type KnexReadWriteTransaction = Knex.Transaction<any, any[]> & {
    readonly [__read_capability]: "read"
    readonly [__write_capability]: "write"
}

export enum TransactionCloseMode {
    Close,
    KeepOpen,
}

async function knexTransaction<T, KT>(
    transactionFn: (trx: KT) => Promise<T>,
    closeConnection: TransactionCloseMode,
    readonly: boolean,
    knex: Knex<any, any[]>,
    { isolationLevel }: { isolationLevel?: Knex.IsolationLevels } = {}
): Promise<T> {
    try {
        const options: Knex.TransactionConfig = {
            ...(readonly ? { readOnly: true } : {}),
            ...(isolationLevel ? { isolationLevel } : {}),
        }
        const result = await knex.transaction(
            async (trx) => transactionFn(trx as KT),
            options
        )
        return result
    } finally {
        if (closeConnection === TransactionCloseMode.Close) {
            await knex.destroy()
            if (knex === _knexInstance) _knexInstance = undefined
        }
    }
}

export async function knexReadonlyTransaction<T>(
    transactionFn: (trx: KnexReadonlyTransaction) => Promise<T>,
    closeConnection: TransactionCloseMode = TransactionCloseMode.KeepOpen,
    knex: Knex<any, any[]> = knexInstance()
): Promise<T> {
    return knexTransaction(transactionFn, closeConnection, true, knex)
}

export async function knexReadWriteTransaction<T>(
    transactionFn: (trx: KnexReadWriteTransaction) => Promise<T>,
    closeConnection: TransactionCloseMode = TransactionCloseMode.KeepOpen,
    knex: Knex<any, any[]> = knexInstance(),
    options?: { isolationLevel?: Knex.IsolationLevels }
): Promise<T> {
    return knexTransaction(transactionFn, closeConnection, false, knex, options)
}
export const knexRaw = async <TRow = unknown>(
    knex: Knex<any, any[]>,
    str: string,
    params?: any[] | Record<string, any>
): Promise<TRow[]> => {
    try {
        const rawReturnConstruct = await knex.raw(str, params ?? [])
        return rawReturnConstruct[0]
    } catch (e) {
        console.error("Exception when executing SQL statement!", {
            sql: str,
            params,
            error: e,
        })
        throw e
    }
}

export const knexRawFirst = async <TRow = unknown>(
    knex: KnexReadonlyTransaction,
    str: string,
    params?: any[] | Record<string, any>
): Promise<TRow | undefined> => {
    const results = await knexRaw<TRow>(knex, str, params)
    if (results.length === 0) return undefined
    return results[0]
}

export const knexRawInsert = async (
    knex: KnexReadWriteTransaction,
    str: string,
    params?: any[]
): Promise<{ insertId: number }> => (await knex.raw(str, params ?? []))[0]

export const getExplorerTags = async (
    knex: KnexReadonlyTransaction
): Promise<{ slug: string; tags: Pick<DbPlainTag, "name" | "id">[] }[]> => {
    return knexRaw<{ slug: string; tags: string }>(
        knex,
        `-- sql
        SELECT
        ext.explorerSlug as slug,
        CASE
            WHEN COUNT(t.id) = 0 THEN JSON_ARRAY()
            ELSE JSON_ARRAYAGG(JSON_OBJECT('name', t.name, 'id', t.id))
        END AS tags
        FROM
            explorer_tags ext
        LEFT JOIN tags t ON
            ext.tagId = t.id
        GROUP BY
            ext.explorerSlug`
    ).then((rows) =>
        rows.map((row) => ({
            slug: row.slug,
            tags: JSON.parse(row.tags) as Pick<DbPlainTag, "name" | "id">[],
        }))
    )
}

export const getPublishedExplorersBySlug = async (
    knex: KnexReadonlyTransaction,
    includeUnlisted: boolean = true
): Promise<Record<string, MinimalExplorerInfo>> => {
    return cachedInTransaction(
        knex,
        includeUnlisted
            ? "publishedExplorersBySlug"
            : "unlistedPublishedExplorersBySlug",
        async () => {
            const tags = await getExplorerTags(knex)
            const tagsBySlug = _.keyBy(tags, "slug")
            return knexRaw(
                knex,
                `-- sql
            SELECT
                e.slug,
                e.config->>"$.explorerTitle" as title,
                e.config->>"$.explorerSubtitle" as subtitle,
                e.createdAt,
                e.updatedAt
            FROM
                explorers e
            WHERE
                e.isPublished = TRUE`
            ).then((rows) => {
                let processed = rows.map((row: any) => {
                    const tagsForExplorer = tagsBySlug[row.slug]
                    return {
                        slug: row.slug,
                        title: row.title,
                        subtitle: row.subtitle === "null" ? "" : row.subtitle,
                        tags: tagsForExplorer
                            ? tagsForExplorer.tags.map((tag) => tag.name)
                            : [],
                        createdAt: row.createdAt,
                        updatedAt: row.updatedAt,
                    }
                })
                if (!includeUnlisted) {
                    processed = processed.filter(
                        (row) => !row.tags.includes(UNLISTED_TAG_NAME)
                    )
                }
                return _.keyBy(processed, "slug")
            })
        }
    )
}

export const getPublishedDataInsights = (
    knex: KnexReadonlyTransaction,
    limit = Number.MAX_SAFE_INTEGER // default to no limit
): Promise<MinimalDataInsightInterface[]> => {
    return knexRaw(
        knex,
        `-- sql
        SELECT
            content->>'$.title' AS title,
            authors,
            publishedAt,
            updatedAt,
            slug,
            ROW_NUMBER() OVER (ORDER BY publishedAt DESC) - 1 AS \`index\`
        FROM posts_gdocs
        WHERE type = '${OwidGdocType.DataInsight}'
            AND published = TRUE
            AND publishedAt <= NOW()
        ORDER BY publishedAt DESC
        LIMIT ?`,
        [limit]
    ).then((results) =>
        results.map((record: any) => ({
            ...record,
            index: Number(record.index),
            authors: JSON.parse(record.authors),
        }))
    ) as Promise<MinimalDataInsightInterface[]>
}

export async function checkIfSlugCollides(
    knex: KnexReadonlyTransaction,
    gdoc: OwidGdocBaseInterface
): Promise<boolean> {
    const existingGdocs = await knex(PostsGdocsTableName)
        .where({
            slug: gdoc.slug,
            published: true,
        })
        .whereNot({
            id: gdoc.id,
        })
        .then((rows) => rows.map(parsePostsGdocsRow))

    if (existingGdocs.length === 0) return false

    const incomingCanonicalUrl = getCanonicalUrl("", gdoc)

    return existingGdocs.some(
        (existing) => getCanonicalUrl("", existing) === incomingCanonicalUrl
    )
}

export const getTotalNumberOfCharts = (
    knex: KnexReadonlyTransaction
): Promise<number> => {
    return knexRawFirst<{ count: number }>(
        knex,
        `-- sql
            SELECT COUNT(*) AS count
            FROM charts c
            JOIN chart_configs cc ON c.configId = cc.id
            WHERE cc.config ->> "$.isPublished" = "true"
        `
    ).then((res) => res?.count ?? 0)
}

export const getTotalNumberOfInUseGrapherTags = (
    knex: KnexReadonlyTransaction
): Promise<number> => {
    return knexRawFirst<{ count: number }>(
        knex,
        `
        SELECT COUNT(DISTINCT(tagId)) AS count
        FROM chart_tags
        WHERE chartId IN (
        SELECT id
        FROM charts
        WHERE publishedAt IS NOT NULL)`
    ).then((res) => res?.count ?? 0)
}

/**
 * For usage with GdocFactory.load, until we refactor Gdocs to be entirely Knex-based.
 */
export const getHomepageId = (
    knex: KnexReadonlyTransaction
): Promise<string | undefined> => {
    return knexRawFirst<{ id: string }>(
        knex,
        `-- sql
        SELECT
            posts_gdocs.id
        FROM
            posts_gdocs
        WHERE
            type = '${OwidGdocType.Homepage}'
            AND published = TRUE`
    ).then((result) => result?.id)
}

export const getHomepageAnnouncements = (
    knex: KnexReadonlyTransaction
): Promise<OwidGdocMinimalAnnouncementInterface[]> => {
    return knexRaw<DbRawPostGdoc>(
        knex,
        `-- sql
        SELECT
            pg.*
        FROM ${PostsGdocsTableName} pg
        WHERE pg.published = TRUE
        AND pg.publishedAt <= NOW()
        AND pg.type = '${OwidGdocType.Announcement}'
        AND pg.publicationContext = 'listed'
        -- Topic updates are surfaced as topic pages in the homepage's featured
        -- work column, so listing them here too would show them twice.
        -- COALESCE because a kicker-less announcement has a JSON NULL here,
        -- which would otherwise make the comparison NULL and drop the row.
        AND COALESCE(pg.content ->> '$.kicker', '') != 'topic-update'
        ORDER BY pg.publishedAt DESC
        LIMIT 3
        `
    ).then(
        (rows) =>
            rows.map(
                rawGdocToMinimalPost
            ) as OwidGdocMinimalAnnouncementInterface[]
    )
}

export async function checkIsImageInDB(
    trx: KnexReadonlyTransaction,
    filename: string
): Promise<boolean> {
    const image = await trx("images").where("filename", filename).first()
    return !!image
}

export const getImageMetadataByFilenames = async (
    knex: KnexReadonlyTransaction,
    filenames: string[]
): Promise<Record<string, ImageMetadata & { id: number }>> => {
    if (filenames.length === 0) return {}
    const rows = await knexRaw<ImageMetadata & { id: number }>(
        knex,
        `-- sql
        SELECT
            id,
            filename,
            defaultAlt,
            updatedAt,
            originalWidth,
            originalHeight,
            cloudflareId
        FROM
            images
        WHERE filename IN (?)
        AND replacedBy IS NULL`,
        [filenames]
    )
    return _.keyBy(rows, "filename")
}

/**
 * The types baked by `bakeGDocPosts` - doesn't include data insights, author
 * pages, profiles or the homepage, which all have their own bake steps.
 */
export const GDOC_POST_BAKE_TYPES: OwidGdocType[] = [
    OwidGdocType.Article,
    OwidGdocType.LinearTopicPage,
    OwidGdocType.TopicPage,
    OwidGdocType.AboutPage,
    OwidGdocType.Announcement,
    OwidGdocType.FeaturedViz,
]

export const getPublishedGdocsWithTags = async (
    knex: KnexReadonlyTransaction,
    gdocTypes: OwidGdocType[] = GDOC_POST_BAKE_TYPES,
    options: { excludeDeprecated?: boolean } = {}
): Promise<DBEnrichedPostGdocWithTags[]> => {
    const { excludeDeprecated = false } = options
    const query = `-- sql
        SELECT
        g.manualBreadcrumbs,
        g.content,
        g.createdAt,
        g.id,
        g.markdown,
        g.publicationContext,
        g.published,
        g.publishedAt,
        g.revisionId,
        g.slug,
        g.updatedAt,
        if( COUNT(t.id) = 0, JSON_ARRAY(), JSON_ARRAYAGG(
            JSON_OBJECT(
              'id', t.id,
              'name', t.name,
              'slug', t.slug
          ))) AS tags
    FROM
        posts_gdocs g
    LEFT JOIN posts_gdocs_x_tags gxt ON
        g.id = gxt.gdocId
    LEFT JOIN tags t ON
        gxt.tagId = t.id
    WHERE
        g.published = 1
        AND g.type IN (:gdocTypes)
        AND g.publishedAt <= NOW()
        ${
            excludeDeprecated
                ? `AND (g.content ->> '$."deprecation-notice"' IS NULL)`
                : ""
        }
    GROUP BY g.id
    ORDER BY g.publishedAt DESC`
    return knexRaw<DBRawPostGdocWithTags>(knex, query, {
        gdocTypes,
    }).then((rows) => rows.map(parsePostsGdocsWithTagsRow))
}

// Ids of published gdocs of the given types that went live in the last
// `withinHours`.
export const getRecentlyPublishedGdocIds = async (
    knex: KnexReadonlyTransaction,
    gdocTypes: OwidGdocType[],
    withinHours = 24
): Promise<string[]> => {
    const rows = await knexRaw<{ id: string }>(
        knex,
        `-- sql
        SELECT id FROM posts_gdocs
        WHERE published = 1
          AND type IN (:gdocTypes)
          AND publishedAt <= NOW()
          AND publishedAt > (NOW() - INTERVAL :hours HOUR)`,
        { gdocTypes, hours: withinHours }
    )
    return rows.map((r) => r.id)
}

export const getNonGrapherExplorerViewCount = (
    knex: KnexReadonlyTransaction
): Promise<number> => {
    return knexRawFirst<{ count: number }>(
        knex,
        `-- sql
        SELECT
            COUNT(*) as count
        FROM
            explorers,
            json_table(config, "$.blocks[*]"
                COLUMNS (
                    type TEXT PATH "$.type",
                    NESTED PATH "$.block[*]"
                        COLUMNS (grapherId INT PATH "$.grapherId")
                    )
            ) t1
        WHERE
            isPublished = 1
            AND type = "graphers"
            AND grapherId IS NULL`
    ).then((res) => res?.count ?? 0)
}

/** Published multi-dim pages that present themselves as data explorers. */
export const getMultiDimDataExplorerCount = (
    knex: KnexReadonlyTransaction
): Promise<number> => {
    const pageType: MultiDimExplorerPresentation["pageType"] = "data-explorer"
    return knexRawFirst<{ count: number }>(
        knex,
        `-- sql
        SELECT
            COUNT(*) AS count
        FROM ${MultiDimDataPagesTableName}
        WHERE published = TRUE
            AND config ->> "$.presentation.pageType" = ?
            -- Like explorers, unlisted ones aren't listed on /explorers
            AND NOT JSON_CONTAINS(
                COALESCE(config -> "$.topicTags", JSON_ARRAY()),
                JSON_QUOTE(?)
            )`,
        [pageType, UNLISTED_TAG_NAME]
    ).then((res) => Number(res?.count ?? 0))
}

export const getMultiDimViewCount = (
    knex: KnexReadonlyTransaction
): Promise<number> => {
    return knexRawFirst<{ count: number }>(
        knex,
        `-- sql
        SELECT
            COALESCE(SUM(JSON_LENGTH(config -> "$.views")), 0) AS count
        FROM ${MultiDimDataPagesTableName}
        WHERE published = TRUE`
    ).then((res) => Number(res?.count ?? 0))
}

/**
 * 1. Fetch all records in tag_graph:
 *    - isTopic = true when there is a published TP/LTP with the same slug as the tag
 *    - isSearchable = true when isTopic OR the tag has searchableInAlgolia set
 * 2. Group tags by their parentId
 * 3. Return the flat tag graph along with a __rootId property so that the UI knows which record is the root node
 */
export async function getFlatTagGraph(knex: KnexReadonlyTransaction): Promise<
    FlatTagGraph & {
        __rootId: number
    }
> {
    const tagGraphByParentId = await knexRaw<FlatTagGraphNode>(
        knex,
        `-- sql
        SELECT
            tg.parentId,
            tg.childId,
            tg.weight,
            t.slug,
            t.name,
            p.slug IS NOT NULL AS isTopic,
            (p.slug IS NOT NULL OR t.searchableInAlgolia = TRUE) AS isSearchable
        FROM
            tag_graph tg
        LEFT JOIN tags t ON
            tg.childId = t.id
        LEFT JOIN posts_gdocs p ON
            t.slug = p.slug AND p.published = 1 AND p.type IN (:types)
        -- order by descending weight, tiebreak by name
        ORDER BY tg.weight DESC, t.name ASC`,
        {
            types: [OwidGdocType.TopicPage, OwidGdocType.LinearTopicPage],
        }
    ).then((rows) => _.groupBy(rows, "parentId"))

    const tagGraphRootIdResult = await knexRawFirst<{
        id: number
    }>(
        knex,
        `-- sql
        SELECT id FROM tags WHERE name = "${TagGraphRootName}"`
    )
    if (!tagGraphRootIdResult) throw new Error("Tag graph root not found")

    return { ...tagGraphByParentId, __rootId: tagGraphRootIdResult.id }
}

// DFS through the tag graph and track all paths from a child to the root
// e.g. { "childTag": [ [parentTag1, parentTag2, childTag], [parentTag3, childTag] ] }
// Use with getUniqueNamesFromTopicHierarchies to collapse all paths to the child into
// a single array of unique parent tag names, including the original tags if they are topics.
export async function getTagHierarchiesByChildName(
    trx: KnexReadonlyTransaction,
    includeAreasAndTopicsOnly: boolean = false,
    flatTagGraphWithRootId?: FlatTagGraph & { __rootId: number }
): Promise<
    Record<DbPlainTag["name"], Pick<DbPlainTag, "id" | "name" | "slug">[][]>
> {
    const { __rootId, ...flatTagGraph } =
        flatTagGraphWithRootId ?? (await getFlatTagGraph(trx))
    const areaAndTopicTagNames = await getAllAreaAndTopicTagNames(trx)
    const tagGraph = createTagGraph(flatTagGraph, __rootId)
    const tagsById = await trx<DbPlainTag>("tags")
        .select("id", "name", "slug")
        .then((tags) => _.keyBy(tags, "id"))

    const pathsByChildName: Record<
        DbPlainTag["name"],
        Pick<DbPlainTag, "id" | "name" | "slug">[][]
    > = {}

    function trackAllPaths(
        node: TagGraphNode,
        currentPath: Pick<DbPlainTag, "id" | "name" | "slug">[] = []
    ): void {
        const currentTag = tagsById[node.id]

        const newPath = [...currentPath, currentTag]

        // Don't add paths for root node
        if (node.id !== __rootId) {
            const nodeName = currentTag.name
            if (!pathsByChildName[nodeName]) {
                pathsByChildName[nodeName] = []
            }

            let pathToAdd = newPath.slice(1) // Exclude root

            if (includeAreasAndTopicsOnly) {
                pathToAdd = pathToAdd.filter((tag) =>
                    areaAndTopicTagNames.includes(tag.name)
                )
            }

            // Only add non-empty paths
            if (pathToAdd.length > 0) {
                pathsByChildName[nodeName].push(pathToAdd)
            }
        }

        for (const child of node.children) {
            trackAllPaths(child, newPath)
        }
    }

    trackAllPaths(tagGraph)

    return pathsByChildName
}

export const getTopicHierarchiesByChildName = (
    trx: KnexReadonlyTransaction,
    flatTagGraphWithRootId?: FlatTagGraph & { __rootId: number }
): Promise<
    Record<DbPlainTag["name"], Pick<DbPlainTag, "id" | "name" | "slug">[][]>
> => getTagHierarchiesByChildName(trx, true, flatTagGraphWithRootId)

/**
 * Collapse `getTagHierarchiesByChildName` output into `tag name -> area name`.
 * A tag that sits under several areas resolves to the highest-weight one.
 */
export function topicAreaNamesFromTagHierarchies(
    tagHierarchiesByChildName: Record<
        string,
        Pick<DbPlainTag, "id" | "name" | "slug">[][]
    >
): Record<string, string> {
    const areaNamesByTagName: Record<string, string> = {}
    for (const [tagName, paths] of Object.entries(tagHierarchiesByChildName)) {
        const areaName = paths[0]?.[0]?.name
        if (areaName) areaNamesByTagName[tagName] = areaName
    }
    return areaNamesByTagName
}

/** `tag name -> area name`, for pages that resolve their area from topic tags alone. */
export async function getTopicAreaNamesByTagName(
    trx: KnexReadonlyTransaction
): Promise<Record<string, string>> {
    const tagHierarchies = await getTopicHierarchiesByChildName(trx)
    return topicAreaNamesFromTagHierarchies(tagHierarchies)
}

/** The top-level areas of the tag graph, in `weight DESC, name ASC` order. */
export async function getTopicAreaNames(
    trx: KnexReadonlyTransaction,
    flatTagGraphWithRootId?: FlatTagGraph & { __rootId: number }
): Promise<string[]> {
    const { __rootId, ...flatTagGraph } =
        flatTagGraphWithRootId ?? (await getFlatTagGraph(trx))
    return (flatTagGraph[__rootId] ?? []).map(({ name }) => name)
}

/**
 * The first tag that maps to a top-level area wins. A tag with no mapping is
 * skipped rather than suppressing a later one that does map, so pages tagged
 * e.g. `Announcements | Global Health` still resolve to `Global Health`.
 */
export function getTopicAreaNameForTagNames(
    tagNames: string[],
    areaNamesByTagName: Record<string, string>
): string | undefined {
    for (const tagName of tagNames) {
        const areaName = areaNamesByTagName[tagName]
        if (areaName) return areaName
    }
    return undefined
}

/**
 * Gdoc tags come from a many-to-many table with no ordering column, so sort a
 * copy by name first: the same gdoc must resolve to the same area whether its
 * tags were loaded in bulk (JSON_ARRAYAGG, unspecified order) or one by one.
 */
export function getTopicAreaNameForGdocTags(
    tags: { name: string }[],
    areaNamesByTagName: Record<string, string>
): string | undefined {
    const tagNames = tags
        .map((tag) => tag.name)
        // `sensitivity: "base"` reports names that differ only by case or
        // diacritics as equal, which would leave their order down to the
        // input; fall back to a raw comparison for a total ordering.
        .sort(
            (a, b) =>
                a.localeCompare(b, "en", { sensitivity: "base" }) ||
                (a < b ? -1 : a > b ? 1 : 0)
        )
    return getTopicAreaNameForTagNames(tagNames, areaNamesByTagName)
}

export interface TopicAreaAssignments {
    /** tag name -> area name */
    byTagName: Record<string, string>
    /** chart id -> area name; see getTopicAreaNamesByChartId */
    byChartId: Record<number, string>
}

/**
 * Everything needed to resolve a page's topic area, resolved once per bake
 * and handed to the workers. Omit `chartIds` to cover every chart.
 */
export async function getTopicAreaAssignments(
    trx: KnexReadonlyTransaction,
    chartIds?: number[]
): Promise<TopicAreaAssignments> {
    const flatTagGraph = await getFlatTagGraph(trx)
    const byTagName = topicAreaNamesFromTagHierarchies(
        await getTopicHierarchiesByChildName(trx, flatTagGraph)
    )
    const areaNames = await getTopicAreaNames(trx, flatTagGraph)
    const byChartId = await getTopicAreaNamesByChartId(
        trx,
        byTagName,
        areaNames,
        chartIds
    )
    return { byTagName, byChartId }
}

/**
 * `chart id -> area name`, by two routes in order:
 *
 * 1. the first y indicator's authored topic tags (`tags_variables_topic_tags`,
 *    the DB mirror of `presentation.topicTagsLinks`), first tag wins — the
 *    same rule data pages apply to their own indicator;
 * 2. the chart's own `chart_tags`. That table has no ordering column, so
 *    with several tags the candidate areas are ranked by `areaNames` order
 *    (the root's child order, weight DESC then name), the same tie-break
 *    `topicAreaNamesFromTagHierarchies` applies to a tag under several areas.
 *
 * Charts that resolve through neither route are absent from the result.
 */
export async function getTopicAreaNamesByChartId(
    trx: KnexReadonlyTransaction,
    areaNamesByTagName: Record<string, string>,
    areaNames: string[],
    chartIds?: number[]
): Promise<Record<number, string>> {
    if (_.isEmpty(areaNamesByTagName)) return {}
    if (chartIds && chartIds.length === 0) return {}
    const chartFilter = chartIds ? "AND chartId IN (:chartIds)" : ""
    const params = chartIds ? { chartIds } : {}

    const areaNamesByChartId: Record<number, string> = {}

    const indicatorRows = await knexRaw<{
        chartId: number
        tagName: string | null
    }>(
        trx,
        `-- sql
        SELECT cd.chartId, t.name AS tagName
        FROM chart_dimensions cd
        LEFT JOIN tags_variables_topic_tags tv ON tv.variableId = cd.variableId
        LEFT JOIN tags t ON t.id = tv.tagId
        WHERE cd.property = 'y' ${chartFilter}
        -- displayOrder is not unique, so tie-break by tag name and then
        -- id: the "first tag" picked below must be the same every bake
        ORDER BY cd.chartId, cd.\`order\`, tv.displayOrder, t.name, tv.tagId`,
        params
    )
    // Only the first row per chart counts: the first y indicator's first tag.
    const seenChartIds = new Set<number>()
    for (const { chartId, tagName } of indicatorRows) {
        if (seenChartIds.has(chartId)) continue
        seenChartIds.add(chartId)
        const areaName = tagName ? areaNamesByTagName[tagName] : undefined
        if (areaName) areaNamesByChartId[chartId] = areaName
    }

    const areaRankByName = new Map(areaNames.map((name, i) => [name, i]))
    const chartTagRows = await knexRaw<{ chartId: number; tagName: string }>(
        trx,
        `-- sql
        SELECT ct.chartId, t.name AS tagName
        FROM chart_tags ct
        JOIN tags t ON t.id = ct.tagId
        WHERE 1 ${chartFilter}`,
        params
    )
    const bestRankByChartId = new Map<number, number>()
    for (const { chartId, tagName } of chartTagRows) {
        if (areaNamesByChartId[chartId]) continue
        const rank = areaRankByName.get(areaNamesByTagName[tagName])
        if (rank === undefined) continue
        const best = bestRankByChartId.get(chartId)
        if (best === undefined || rank < best)
            bestRankByChartId.set(chartId, rank)
    }
    for (const [chartId, rank] of bestRankByChartId)
        areaNamesByChartId[chartId] = areaNames[rank]

    return areaNamesByChartId
}

export function getBestBreadcrumbs(
    tags: MinimalTag[],
    parentTagArraysByChildName: Record<
        string,
        Pick<DbPlainTag, "id" | "name" | "slug">[][]
    >
): BreadcrumbItem[] {
    // For each tag, find the best path according to our criteria
    // e.g. { "Nuclear Energy ": ["Energy and Environment", "Energy"], "Air Pollution": ["Energy and Environment"] }
    const result = new Map<number, Pick<DbPlainTag, "id" | "name" | "slug">[]>()

    for (const tag of tags) {
        const paths = parentTagArraysByChildName[tag.name]
        if (paths && paths.length > 0) {
            // Since getFlatTagGraph already orders by weight DESC and name ASC,
            // the first path in the array will be our best path
            result.set(tag.id, paths[0])
        }
    }

    // Only keep the topics in the paths, because only topics are clickable as breadcrumbs
    const topicsOnly = result.values().reduce(
        (acc, path) => {
            return [...acc, path.filter((tag) => tag.slug)]
        },
        [] as Pick<DbPlainTag, "id" | "name" | "slug">[][]
    )

    // Pick the longest path from result, assuming that the longest path is the best
    const longestPath = topicsOnly.reduce((best, path) => {
        return path.length > best.length ? path : best
    }, [])

    const baseUrl = IS_ARCHIVE ? PROD_URL : BAKED_BASE_URL
    const breadcrumbs = longestPath.map((tag) => ({
        label: tag.name,
        href: `${baseUrl}/${tag.slug}`,
    }))

    return breadcrumbs
}

export async function updateTagGraph(
    knex: KnexReadWriteTransaction,
    tagGraph: FlatTagGraph
): Promise<void> {
    const tagGraphRows: {
        parentId: number
        childId: number
        weight: number
    }[] = []

    for (const children of Object.values(tagGraph)) {
        for (const child of children) {
            tagGraphRows.push({
                parentId: child.parentId,
                childId: child.childId,
                weight: child.weight,
            })
        }
    }

    const existingTagGraphRows = await knexRaw<{
        parentId: number
        childId: number
        weight: number
    }>(
        knex,
        `-- sql
        SELECT parentId, childId, weight FROM tag_graph
    `
    )
    // Remove rows that are not in the new tag graph
    // Add rows that are in the new tag graph but not in the existing tag graph
    const rowsToDelete = existingTagGraphRows.filter(
        (row) =>
            !tagGraphRows.some(
                (newRow) =>
                    newRow.parentId === row.parentId &&
                    newRow.childId === row.childId &&
                    newRow.weight === row.weight
            )
    )
    const rowsToAdd = tagGraphRows.filter(
        (newRow) =>
            !existingTagGraphRows.some(
                (row) =>
                    newRow.parentId === row.parentId &&
                    newRow.childId === row.childId &&
                    newRow.weight === row.weight
            )
    )

    if (rowsToDelete.length > 0) {
        await knexRaw(
            knex,
            `-- sql
            DELETE FROM tag_graph
            WHERE parentId IN (?)
            AND childId IN (?)
            AND weight IN (?)
        `,
            [
                rowsToDelete.map((row) => row.parentId),
                rowsToDelete.map((row) => row.childId),
                rowsToDelete.map((row) => row.weight),
            ]
        )
    }

    if (rowsToAdd.length > 0) {
        await knexRaw(
            knex,
            `-- sql
            INSERT INTO tag_graph (parentId, childId, weight)
            VALUES ?
        `,
            [rowsToAdd.map((row) => [row.parentId, row.childId, row.weight])]
        )
    }
}

type RawMinimalTagWithMetadata = Omit<
    MinimalTagWithMetadata,
    "isTopic" | "isSearchable"
> & {
    isTopic: 0 | 1
    isSearchable: 0 | 1
}

export function getMinimalTagsWithMetadata(
    knex: KnexReadonlyTransaction
): Promise<MinimalTagWithMetadata[]> {
    return knexRaw<RawMinimalTagWithMetadata>(
        knex,
        `-- sql
        WITH RECURSIVE tags_in_graph AS (
            SELECT id
            FROM tags
            WHERE name = '${TagGraphRootName}'

            UNION DISTINCT

            SELECT tg.childId
            FROM tag_graph tg
            JOIN tags_in_graph parent ON tg.parentId = parent.id
        )
        SELECT t.id,
        t.name,
        t.slug,
        CASE
            WHEN EXISTS (
                SELECT 1
                FROM tag_graph tg
                JOIN tags root ON tg.parentId = root.id
                WHERE tg.childId = t.id
                    AND root.name = '${TagGraphRootName}'
            ) THEN 'area'
            WHEN NOT EXISTS (
                SELECT 1
                FROM tags_in_graph
                WHERE tags_in_graph.id = t.id
            ) THEN 'orphan'
            ELSE 'descendant'
        END AS tagGraphRole,
        t.slug IS NOT NULL AND MAX(IF(pg.type IN (:types), TRUE, FALSE)) AS isTopic,
        (t.slug IS NOT NULL AND MAX(IF(pg.type IN (:types), TRUE, FALSE))) OR t.searchableInAlgolia AS isSearchable
        FROM tags t
        LEFT JOIN posts_gdocs_x_tags gt ON t.id = gt.tagId
        LEFT JOIN posts_gdocs pg ON gt.gdocId = pg.id
        WHERE t.name != '${TagGraphRootName}'
        GROUP BY t.id, t.name
        ORDER BY t.name ASC
    `,
        {
            types: [
                OwidGdocType.TopicPage,
                OwidGdocType.LinearTopicPage,
                OwidGdocType.Article,
            ],
        }
    ).then((tags) =>
        tags.map((tag) => ({
            ...tag,
            isTopic: Boolean(tag.isTopic),
            isSearchable: Boolean(tag.isSearchable),
        }))
    )
}

export async function getGrapherLinkTargets(
    knex: KnexReadonlyTransaction
): Promise<Pick<DbPlainPostGdocLink, "target">[]> {
    return knexRaw<Pick<DbPlainPostGdocLink, "target">>(
        knex,
        `-- sql
        SELECT target
        FROM posts_gdocs_links
        WHERE linkType = '${ContentGraphLinkType.Grapher}'
        `
    )
}

export async function getStaticVizLinkTargets(
    knex: KnexReadonlyTransaction
): Promise<Pick<DbPlainPostGdocLink, "target">[]> {
    return knexRaw<Pick<DbPlainPostGdocLink, "target">>(
        knex,
        `-- sql
        SELECT DISTINCT target
        FROM posts_gdocs_links
        WHERE linkType = '${ContentGraphLinkType.StaticViz}'
        `
    )
}

/**
 * Get the slugs of all datapages that are linked to in KeyIndicator blocks
 * Optionally exclude homepage KeyIndicator blocks, because for prefetching (the one current usecase for this function)
 * the SiteBaker fetches the indicator metadata separately
 */
export async function getLinkedIndicatorSlugs({
    knex,
    excludeHomepage = false,
}: {
    knex: KnexReadonlyTransaction
    excludeHomepage: boolean
}): Promise<Set<string>> {
    let rawQuery = `-- sql
        SELECT * FROM posts_gdocs WHERE published = TRUE`
    if (excludeHomepage) {
        rawQuery += ` AND type != '${OwidGdocType.Homepage}'`
    }
    return knexRaw<OwidGdoc>(knex, rawQuery)
        .then((gdocs) => gdocs.map((gdoc) => gdocFromJSON(gdoc)))
        .then((gdocs) => gdocs.flatMap((gdoc) => gdoc.linkedKeyIndicatorSlugs))
        .then((slugs) => new Set(slugs))
}

export async function selectReplacementChainForImage(
    trx: KnexReadonlyTransaction,
    id: string
): Promise<DbEnrichedImage[]> {
    return knexRaw<DbEnrichedImage>(
        trx,
        `-- sql
        WITH RECURSIVE replacement_chain AS (
            SELECT i.*
            FROM images i
            WHERE id = ?

            UNION ALL

            SELECT i.*
            FROM images i
            INNER JOIN replacement_chain rc ON i.replacedBy = rc.id
        )
        SELECT * FROM replacement_chain
        `,
        [id]
    )
}

export function getCloudflareImages(
    trx: KnexReadonlyTransaction,
    options?: {
        excludeFeaturedImages?: boolean
        excludeThumbnails?: boolean
        excludeResearchAndWriting?: boolean
    }
): Promise<DbEnrichedImageWithPageviews[]> {
    const {
        excludeFeaturedImages = false,
        excludeThumbnails = false,
        excludeResearchAndWriting = false,
    } = options || {}

    let havingClause = ""
    const conditions: string[] = []

    if (excludeFeaturedImages) {
        conditions.push("isFeaturedImage = 0")
        conditions.push("isBodyContent = 1")
    }
    if (excludeThumbnails) {
        conditions.push("i.filename NOT LIKE '%thumbnail%'")
    }
    if (excludeResearchAndWriting) {
        conditions.push("isInResearchAndWriting = 0")
    }

    if (conditions.length > 0) {
        havingClause = `HAVING ${conditions.join(" AND ")}`
    }

    return knexRaw<DbEnrichedImageWithPageviews>(
        trx,
        `-- sql
        SELECT
            i.*,
            COALESCE(SUM(pv.views_365d), 0) AS views_365d,
            MAX(CASE WHEN i.filename = pg.content->>'$."featured-image"' THEN 1 ELSE 0 END) AS isFeaturedImage,
            MAX(CASE WHEN
                JSON_SEARCH(pg.content, 'one', i.filename, NULL, '$.body') IS NOT NULL
                AND (
                    JSON_SEARCH(pg.content, 'one', i.filename, NULL, '$.body[*].primary[*].value.filename') IS NULL
                    AND JSON_SEARCH(pg.content, 'one', i.filename, NULL, '$.body[*].secondary[*].value.filename') IS NULL
                    AND JSON_SEARCH(pg.content, 'one', i.filename, NULL, '$.body[*].rows[*].articles[*].value.filename') IS NULL
                    AND JSON_SEARCH(pg.content, 'one', i.filename, NULL, '$.body[*].more.articles[*].value.filename') IS NULL
                    AND JSON_SEARCH(pg.content, 'one', i.filename, NULL, '$.body[*].latest.articles[*].value.filename') IS NULL
                )
            THEN 1 ELSE 0 END) AS isBodyContent,
            MAX(CASE WHEN
                JSON_SEARCH(pg.content, 'one', i.filename, NULL, '$.body[*].primary[*].value.filename') IS NOT NULL
                OR JSON_SEARCH(pg.content, 'one', i.filename, NULL, '$.body[*].secondary[*].value.filename') IS NOT NULL
                OR JSON_SEARCH(pg.content, 'one', i.filename, NULL, '$.body[*].rows[*].articles[*].value.filename') IS NOT NULL
                OR JSON_SEARCH(pg.content, 'one', i.filename, NULL, '$.body[*].more.articles[*].value.filename') IS NOT NULL
                OR JSON_SEARCH(pg.content, 'one', i.filename, NULL, '$.body[*].latest.articles[*].value.filename') IS NOT NULL
            THEN 1 ELSE 0 END) AS isInResearchAndWriting
        FROM images i
        LEFT JOIN posts_gdocs_x_images pxi ON i.id = pxi.imageId
        LEFT JOIN posts_gdocs pg ON pxi.gdocId = pg.id AND pg.published = 1
        LEFT JOIN analytics_pageviews pv ON pv.url = CONCAT('https://ourworldindata.org/', pg.slug)
            AND pv.day = (SELECT MAX(day) FROM analytics_pageviews)
        WHERE i.cloudflareId IS NOT NULL
        AND i.replacedBy IS NULL
        GROUP BY i.id
        ${havingClause}`
    )
}

export async function getCloudflareImagesByFilename(
    trx: KnexReadonlyTransaction
): Promise<Record<string, DbEnrichedImageWithPageviews>> {
    const images = await getCloudflareImages(trx)
    return _.keyBy(images, "filename")
}

export function getCloudflareImage(
    trx: KnexReadonlyTransaction,
    filename: string
): Promise<DbEnrichedImageWithUserId | undefined> {
    return knexRawFirst(
        trx,
        `-- sql
        SELECT *
        FROM images
        WHERE filename = ?
        AND replacedBy IS NULL`,
        [filename]
    )
}

/**
 * Get the title and admin URL of all gdocs and slideshows that reference each image
 */
export function getImageUsage(trx: KnexReadonlyTransaction): Promise<
    Record<
        number,
        {
            title: string
            id: string
            url: string
        }[]
    >
> {
    return knexRaw<{
        imageId: number
        usages: string
    }>(
        trx,
        `-- sql
        SELECT imageId, JSON_ARRAYAGG(JSON_OBJECT('title', title, 'id', id, 'url', url)) as usages
        FROM (
            SELECT
                i.id as imageId,
                p.content->>'$.title' as title,
                p.id as id,
                CONCAT('/admin/gdocs/', p.id, '/preview') as url
            FROM posts_gdocs p
            JOIN posts_gdocs_x_images pi ON p.id = pi.gdocId
            JOIN images i ON pi.imageId = i.id
            WHERE i.replacedBy IS NULL

            UNION ALL

            SELECT
                i.id as imageId,
                s.title as title,
                CONCAT(s.id, '') as id,
                CONCAT('/admin/slideshows/', s.id, '/edit') as url
            FROM slideshows s
            JOIN slideshow_x_images si ON s.id = si.slideshowId
            JOIN images i ON si.imageId = i.id
            WHERE i.replacedBy IS NULL
        ) all_usages
        GROUP BY imageId`
    ).then((results) =>
        Object.fromEntries(
            results.map((result) => [result.imageId, JSON.parse(result.usages)])
        )
    )
}

// A searchable tag is either a topic (tag with a published topic page) or has searchableInAlgolia set.
// We want to keep tags that have searchable children (i.e. areas and sub-areas) but not leaf nodes that aren't searchable
function checkDoesFlatTagGraphNodeHaveAnySearchableChildren(
    node: FlatTagGraphNode,
    flatTagGraph: FlatTagGraph
): boolean {
    if (node.isSearchable) return true
    const children = flatTagGraph[node.childId]
    if (!children) return false
    return children.some((child) =>
        checkDoesFlatTagGraphNodeHaveAnySearchableChildren(child, flatTagGraph)
    )
}

export async function generateTopicTagGraph(
    knex: KnexReadonlyTransaction
): Promise<TagGraphRoot> {
    const { __rootId, ...parents } = await getFlatTagGraph(knex)

    const tagGraphSearchableOnly = Object.entries(parents).reduce(
        (acc: FlatTagGraph, [parentId, children]) => {
            acc[Number(parentId)] = children.filter((child) => {
                if (child.parentId === __rootId) return true
                return checkDoesFlatTagGraphNodeHaveAnySearchableChildren(
                    child,
                    parents
                )
            })
            return acc
        },
        {} as FlatTagGraph
    )

    return createTagGraph(tagGraphSearchableOnly, __rootId)
}

/**
 * Fetch all topic tags from the database.
 * Topics are any tags that have a slug.
 * Returns name and slug of each topic tag.
 * Note: This does not include area tags, which are the top-level children of the tag
 * graph root and do not have a slug.
 */
export const getAllTopicTags = async (
    trx: KnexReadonlyTransaction
): Promise<{ slug: string; name: string; id: number }[]> => {
    return knexRaw<{ slug: string; name: string; id: number }>(
        trx,
        `-- sql
        SELECT t.slug, t.name, t.id
        FROM ${TagsTableName} t
        JOIN ${PostsGdocsTableName} pg ON pg.slug = t.slug
        WHERE pg.published = TRUE
        AND pg.type IN (:types)
        AND t.slug IS NOT NULL
        `,
        {
            types: [
                OwidGdocType.TopicPage,
                OwidGdocType.LinearTopicPage,
                OwidGdocType.Article,
            ],
        }
    )
}

/**
 * For every published topic page (a tag whose slug matches a published
 * topic-page or linear-topic-page gdoc), find the published articles that are
 * tagged to the topic but NOT linked from the topic page's research-and-writing
 * section. These articles are "orphaned" — they belong to the topic but the
 * topic page hasn't been updated to feature them.
 *
 * Coverage is measured against the topic's tagged articles: covered = tagged
 * articles that the research-and-writing section links to, orphaned = the rest.
 * Only topics that currently have at least one orphan are returned.
 */
const parseAuthorsColumn = (authors: string | string[] | null): string[] => {
    if (!authors) return []
    if (Array.isArray(authors)) return authors
    try {
        const parsed = JSON.parse(authors)
        return Array.isArray(parsed) ? parsed : []
    } catch {
        return []
    }
}

export const getResearchAndWritingOrphans = async (
    trx: KnexReadonlyTransaction
): Promise<TopicPageOrphanReport[]> => {
    // 1. Topic pages: tags whose slug matches a published topic page.
    const topicPages = await knexRaw<{
        tagId: number
        tagName: string
        slug: string
        gdocId: string
    }>(
        trx,
        `-- sql
        SELECT t.id AS tagId, t.name AS tagName, t.slug AS slug, pg.id AS gdocId
        FROM ${TagsTableName} t
        JOIN ${PostsGdocsTableName} pg ON pg.slug = t.slug
        WHERE pg.published = TRUE
        AND pg.type IN (:types)
        AND t.slug IS NOT NULL
        `,
        {
            types: [OwidGdocType.TopicPage, OwidGdocType.LinearTopicPage],
        }
    )

    if (!topicPages.length) return []

    const tagIds = topicPages.map((topicPage) => topicPage.tagId)
    const gdocIds = topicPages.map((topicPage) => topicPage.gdocId)

    // 2. Published articles tagged to those topics.
    const taggedArticles = await knexRaw<{
        tagId: number
        id: string
        slug: string
        title: string
        authors: string | string[]
        publishedAt: Date | null
    }>(
        trx,
        `-- sql
        SELECT
            pgt.tagId AS tagId,
            pg.id AS id,
            pg.slug AS slug,
            pg.content ->> '$.title' AS title,
            pg.authors AS authors,
            pg.publishedAt AS publishedAt
        FROM ${PostsGdocsTableName} pg
        JOIN ${PostsGdocsXTagsTableName} pgt ON pgt.gdocId = pg.id
        WHERE pg.published = TRUE
        AND pg.type = :articleType
        AND pgt.tagId IN (:tagIds)
        -- Exclude SDG tracker articles (slugs like "sdgs/...")
        AND pg.slug NOT LIKE 'sdgs%'
        `,
        { articleType: OwidGdocType.Article, tagIds }
    )

    // 3. The links curated in each topic page's research-and-writing section.
    // (The auto-populated "latest work" block is not recorded here, so it
    // correctly does not count towards coverage.)
    const researchAndWritingLinks = await knexRaw<{
        sourceId: string
        target: string
        linkType: string
    }>(
        trx,
        `-- sql
        SELECT sourceId, target, linkType
        FROM ${PostsGdocsLinksTableName}
        WHERE componentType = 'research-and-writing'
        AND sourceId IN (:gdocIds)
        `,
        { gdocIds }
    )

    // Index the links by topic page. Gdoc links target a gdoc id directly;
    // url links target a URL, from which we extract the slug to match articles.
    const linkedGdocIdsByGdocId = new Map<string, Set<string>>()
    const linkedSlugsByGdocId = new Map<string, Set<string>>()
    for (const link of researchAndWritingLinks) {
        if (link.linkType === ContentGraphLinkType.Gdoc) {
            if (!linkedGdocIdsByGdocId.has(link.sourceId))
                linkedGdocIdsByGdocId.set(link.sourceId, new Set())
            linkedGdocIdsByGdocId.get(link.sourceId)!.add(link.target)
        } else if (link.linkType === ContentGraphLinkType.Url) {
            const slug = Url.fromURL(link.target).slug
            if (slug) {
                if (!linkedSlugsByGdocId.has(link.sourceId))
                    linkedSlugsByGdocId.set(link.sourceId, new Set())
                linkedSlugsByGdocId.get(link.sourceId)!.add(slug)
            }
        }
    }

    const articlesByTagId = new Map<number, typeof taggedArticles>()
    for (const article of taggedArticles) {
        if (!articlesByTagId.has(article.tagId))
            articlesByTagId.set(article.tagId, [])
        articlesByTagId.get(article.tagId)!.push(article)
    }

    const reports: TopicPageOrphanReport[] = []
    for (const topicPage of topicPages) {
        const candidates = articlesByTagId.get(topicPage.tagId) ?? []
        if (!candidates.length) continue

        const linkedGdocIds =
            linkedGdocIdsByGdocId.get(topicPage.gdocId) ?? new Set()
        const linkedSlugs =
            linkedSlugsByGdocId.get(topicPage.gdocId) ?? new Set()

        const orphans = candidates
            .filter(
                (article) =>
                    !linkedGdocIds.has(article.id) &&
                    !linkedSlugs.has(article.slug)
            )
            .map((article) => ({
                id: article.id,
                slug: article.slug,
                title: article.title ?? "",
                authors: parseAuthorsColumn(article.authors),
                publishedAt: article.publishedAt,
            }))
            .sort((a, b) =>
                (a.publishedAt ? new Date(a.publishedAt).getTime() : 0) <
                (b.publishedAt ? new Date(b.publishedAt).getTime() : 0)
                    ? 1
                    : -1
            )

        if (!orphans.length) continue

        const taggedCount = candidates.length
        const orphanedCount = orphans.length
        const coveredCount = taggedCount - orphanedCount
        reports.push({
            tagId: topicPage.tagId,
            tagName: topicPage.tagName,
            slug: topicPage.slug,
            gdocId: topicPage.gdocId,
            taggedCount,
            coveredCount,
            orphanedCount,
            coveragePercent: Math.round((coveredCount / taggedCount) * 100),
            orphans,
        })
    }

    return reports.sort(
        (a, b) =>
            b.orphanedCount - a.orphanedCount ||
            a.tagName.localeCompare(b.tagName)
    )
}

/**
 * Fetch all area and topic tag names from the database.
 * Areas are the top-level children of the tag graph root, and don't have a slug.
 * Topics are tags whose slug matches a published topic-page or linear-topic-page,
 * or tags with searchableInAlgolia set.
 */
const getAllAreaAndTopicTagNames = async (
    trx: KnexReadonlyTransaction
): Promise<string[]> => {
    const results = await knexRaw<{ name: string }>(
        trx,
        `-- sql
        WITH topic_tags AS (
            SELECT t.name
            FROM ${TagsTableName} t
            LEFT JOIN ${PostsGdocsTableName} pg
                ON pg.slug = t.slug
                AND pg.published = TRUE
                AND pg.type IN ('topic-page', 'linear-topic-page')
            WHERE pg.id IS NOT NULL OR t.searchableInAlgolia = TRUE
        ),
        area_tags AS (
            SELECT t.name
            FROM ${TagsTableName} t
            JOIN ${TagGraphTableName} tg ON tg.childId = t.id
            JOIN ${TagsTableName} root ON tg.parentId = root.id
            WHERE root.name = '${TagGraphRootName}'
        )
        SELECT name FROM topic_tags
        UNION
        SELECT name FROM area_tags`
    )

    return results.map((row) => row.name)
}

export const getFeaturedMetricsByParentTagName = async (
    trx: KnexReadonlyTransaction
): Promise<FeaturedMetricByParentTagNameDictionary> => {
    const areaAndTopicTags = await getAllAreaAndTopicTagNames(trx)

    // Prepopulate a dictionary with every topic tag and area
    const blankFeaturedMetricsByParentTagName = Object.fromEntries(
        areaAndTopicTags.map((tag) => [tag, []])
    ) as FeaturedMetricByParentTagNameDictionary

    const featuredMetricsByParentTagName = (await knexRaw(
        trx,
        `-- sql
        SELECT m.*, t.name AS parentTagName, t.id AS parentTagId FROM ${FeaturedMetricsTableName} m
        JOIN ${TagsTableName} t ON m.parentTagId = t.id
        ORDER BY m.ranking ASC`
    ).then((rows) =>
        _.groupBy(rows, "parentTagName")
    )) as FeaturedMetricByParentTagNameDictionary

    return {
        ...blankFeaturedMetricsByParentTagName,
        ...featuredMetricsByParentTagName,
    }
}

/**
 * Takes a URL and checks if it points to a valid grapher, explorer, or multi-dim view.
 * Doesn't validate query params as this would be quite complicated / overkill for our needs
 */
export async function validateChartSlug(
    trx: KnexReadonlyTransaction,
    urlString: string
): Promise<{ isValid: boolean; reason: string }> {
    const url = Url.fromURL(urlString)
    if (url.isExplorer) {
        const urlSlug = url.slug
        if (!urlSlug)
            return { isValid: false, reason: "Missing slug in explorer URL" }

        const explorer = await trx(ExplorersTableName)
            .where({ slug: urlSlug, isPublished: true })
            .first()

        if (!explorer)
            return {
                isValid: false,
                reason: "Explorer not found or not published",
            }

        return { isValid: true, reason: "" }
    }

    if (url.isGrapher) {
        const slug = url.slug
        if (!slug)
            return { isValid: false, reason: "Missing slug in grapher URL" }

        const grapher = await knexRaw(
            trx,
            `-- sql
            SELECT c.id
            FROM ${ChartConfigsTableName} cc
            JOIN ${ChartsTableName} c ON c.configId = cc.id
            WHERE cc.slug = ?
            AND cc.config->>"$.isPublished" = "true"`,
            [slug]
        ).then((rows) => rows[0])

        if (!grapher) {
            const multiDim = await trx(MultiDimDataPagesTableName)
                .where({ slug, published: true })
                .first()

            if (!multiDim)
                return {
                    isValid: false,
                    reason: "Grapher not found or not published",
                }
        }

        return { isValid: true, reason: "" }
    }

    return { isValid: false, reason: "URL is neither explorer nor grapher" }
}

export const getUniqueTopicCount = async (
    trx: KnexReadonlyTransaction
): Promise<number> => {
    const count = await knexRawFirst<{ count: number }>(
        trx,
        `-- sql
        SELECT COUNT(DISTINCT(t.slug)) AS count
        FROM tags t
        LEFT JOIN posts_gdocs p ON t.slug = p.slug
        WHERE t.slug IS NOT NULL AND p.published IS true
        AND p.type IN (:types)`,
        {
            types: [
                OwidGdocType.TopicPage,
                OwidGdocType.LinearTopicPage,
                OwidGdocType.Article,
            ],
        }
    )
        .then((res) => (res ? res.count : 0))
        .catch((e) => {
            console.error("Failed to get unique topic count", e)
            throw e
        })
    // throw on count == 0 also
    if (!count) throw new Error("Failed to get unique topic count")
    return count
}

export const getPublishedArticleCount = async (
    trx: KnexReadonlyTransaction
): Promise<number> => {
    const count = await knexRawFirst<{ count: number }>(
        trx,
        `-- sql
        SELECT COUNT(*) AS count
        FROM posts_gdocs
        WHERE type = :type
          AND published IS TRUE
          AND publishedAt <= NOW()`,
        { type: OwidGdocType.Article }
    )
        .then((res) => (res ? res.count : 0))
        .catch((e) => {
            console.error("Failed to get published article count", e)
            throw e
        })
    if (!count) throw new Error("Failed to get published article count")
    return count
}
