import * as _ from "lodash-es"
import { getGdocComponentsWithoutChildren } from "@ourworldindata/gdoc-pipeline"
import {
    DbInsertPostGdocComponent,
    DbInsertPostGdocLink,
    OwidEnrichedGdocBlock,
    PostsGdocsComponentsTableName,
    PostsGdocsLinksTableName,
    PostsGdocsMigrationTargetsTableName,
    PostsGdocsTableName,
} from "@ourworldindata/types"
import { AnyGdoc, gdocFromJSON } from "../model/Gdoc/GdocFactory.js"
import { applyFrontmatterOps } from "./helpers.js"
import {
    ComponentGdocMigration,
    EnrichedBlockJson,
    FrontmatterOp,
    GdocMigration,
    MigrationContext,
    SqlQueryFn,
} from "./types.js"

/**
 * Structural subset of TypeORM's QueryRunner (and of anything else that can
 * run parameterized SQL), so this module needs no typeorm import and tests
 * can fake it.
 */
export interface ContentQueryRunner {
    query(sql: string, parameters?: unknown[]): Promise<unknown>
}

export interface DbApplyResult {
    scanned: number
    updated: number
}

/** One posts_gdocs row the migration would change */
export interface DbRowChange {
    id: string
    before: unknown
    after: unknown
}

export interface DbPlanResult {
    scanned: number
    changes: DbRowChange[]
}

export type DbMigrationDirection = "up" | "down"

export interface DbPlanOptions {
    /** Restrict to these posts_gdocs ids (default: every row) */
    ids?: string[]
    /** "down" plans the reverse migration (dbDownTransform / downOps) */
    direction?: DbMigrationDirection
    /** Number of posts_gdocs rows fetched per batch (default: 100) */
    batchSize?: number
}

const DEFAULT_BATCH_SIZE = 100
const INSERT_CHUNK_SIZE = 200

/**
 * Applies a gdoc migration's dbTransform to every posts_gdocs.content row,
 * for use from a thin deploy-time db/migration wrapper:
 *
 *   export class GdocMigrationFoo1751000000000 implements MigrationInterface {
 *       public async up(queryRunner: QueryRunner): Promise<void> {
 *           await applyGdocMigrationToDb(queryRunner, fooMigration)
 *       }
 *       public async down(): Promise<void> {} // content migrations are not reversible
 *   }
 *
 * Walks the enriched content JSON recursively (matching the historical
 * content-migration pattern) rather than going through the typed
 * enriched↔raw conversion, which by deploy time no longer understands the
 * old-shape content this migration exists to rewrite.
 *
 * For every row that changes, also refreshes the pure derived DB state —
 * `posts_gdocs.markdown`, `posts_gdocs_components`, and `posts_gdocs_links`
 * (delete-and-insert for published docs, delete-only for unpublished) — and
 * records `(migration.name, id)` in `posts_gdocs_migration_targets` so the
 * post-deploy CLI knows which source Google Docs still need to be patched
 * even after `posts_gdocs` has moved to the new shape.
 */
export async function applyGdocMigrationToDb(
    queryRunner: ContentQueryRunner,
    migration: GdocMigration
): Promise<DbApplyResult> {
    return writeDbPlan(queryRunner, migration, "up")
}

/**
 * Applies the migration's reverse (dbDownTransform / downOps) to
 * posts_gdocs.content, for the wrapper's down():
 *
 *   public async down(queryRunner: QueryRunner): Promise<void> {
 *       await revertGdocMigrationInDb(queryRunner, fooMigration)
 *   }
 *
 * Throws for migrations that declare no reverse.
 */
export async function revertGdocMigrationInDb(
    queryRunner: ContentQueryRunner,
    migration: GdocMigration
): Promise<DbApplyResult> {
    return writeDbPlan(queryRunner, migration, "down")
}

async function writeDbPlan(
    queryRunner: ContentQueryRunner,
    migration: GdocMigration,
    direction: DbMigrationDirection
): Promise<DbApplyResult> {
    let updated = 0
    const scanned = await scanAndTransformRows(
        queryRunner,
        migration,
        { direction },
        async (change, row) => {
            const contentJson = JSON.stringify(change.after)
            const gdoc = buildGdocForDerivedUpdates(
                row,
                change.after,
                migration.name
            )

            // Assign updatedAt = updatedAt so MySQL's ON UPDATE
            // CURRENT_TIMESTAMP does not bump timestamps on structural
            // migrations.
            if (gdoc) {
                gdoc.updateMarkdown()
                await queryRunner.query(
                    `UPDATE ${PostsGdocsTableName} SET content = ?, markdown = ?, updatedAt = updatedAt WHERE id = ?`,
                    [contentJson, gdoc.markdown ?? null, change.id]
                )
            } else {
                await queryRunner.query(
                    `UPDATE ${PostsGdocsTableName} SET content = ?, updatedAt = updatedAt WHERE id = ?`,
                    [contentJson, change.id]
                )
            }

            await refreshComponentsForGdoc(
                queryRunner,
                change.id,
                change.after,
                migration.name
            )

            if (gdoc) {
                await refreshLinksForGdoc(
                    queryRunner,
                    gdoc,
                    Boolean(row.published),
                    migration.name
                )
            }

            if (direction === "up") {
                await queryRunner.query(
                    `INSERT INTO ${PostsGdocsMigrationTargetsTableName} (migrationName, gdocId) VALUES (?, ?) ON DUPLICATE KEY UPDATE migratedAt = CURRENT_TIMESTAMP`,
                    [migration.name, change.id]
                )
            } else {
                await queryRunner.query(
                    `DELETE FROM ${PostsGdocsMigrationTargetsTableName} WHERE migrationName = ? AND gdocId = ?`,
                    [migration.name, change.id]
                )
            }
            updated++
        }
    )
    console.log(
        `gdoc migration "${migration.name}" (${direction}): scanned ${scanned} posts_gdocs rows, updated ${updated}`
    )
    return { scanned, updated }
}

function buildGdocForDerivedUpdates(
    row: ContentRow,
    afterContent: unknown,
    migrationName: string
): AnyGdoc | null {
    try {
        return gdocFromJSON({
            id: row.id,
            slug: row.slug,
            content: afterContent,
            published: Boolean(row.published),
        })
    } catch (error) {
        console.warn(
            `gdoc migration "${migrationName}": skipping markdown/links refresh for ${row.id} (${error instanceof Error ? error.message : String(error)})`
        )
        return null
    }
}

async function refreshComponentsForGdoc(
    queryRunner: ContentQueryRunner,
    gdocId: string,
    afterContent: unknown,
    migrationName: string
): Promise<void> {
    if (!_.isPlainObject(afterContent)) return
    const rawBody = (afterContent as Record<string, unknown>).body
    const body = Array.isArray(rawBody)
        ? (rawBody as OwidEnrichedGdocBlock[])
        : undefined
    let components: DbInsertPostGdocComponent[]
    try {
        components = getGdocComponentsWithoutChildren(gdocId, body)
    } catch (error) {
        console.warn(
            `gdoc migration "${migrationName}": skipping ${PostsGdocsComponentsTableName} refresh for ${gdocId} (${error instanceof Error ? error.message : String(error)})`
        )
        return
    }
    await queryRunner.query(
        `DELETE FROM ${PostsGdocsComponentsTableName} WHERE gdocId = ?`,
        [gdocId]
    )
    for (const chunk of _.chunk(components, INSERT_CHUNK_SIZE)) {
        const placeholders = chunk.map(() => "(?, ?, ?, ?)").join(", ")
        const params = chunk.flatMap((component) => [
            component.gdocId,
            component.config,
            component.parent,
            component.path,
        ])
        await queryRunner.query(
            `INSERT INTO ${PostsGdocsComponentsTableName} (gdocId, config, parent, path) VALUES ${placeholders}`,
            params
        )
    }
}

async function refreshLinksForGdoc(
    queryRunner: ContentQueryRunner,
    gdoc: AnyGdoc,
    published: boolean,
    migrationName: string
): Promise<void> {
    let links: DbInsertPostGdocLink[] = []
    if (published) {
        try {
            links = gdoc.links
        } catch (error) {
            console.warn(
                `gdoc migration "${migrationName}": skipping ${PostsGdocsLinksTableName} refresh for ${gdoc.id} (${error instanceof Error ? error.message : String(error)})`
            )
            return
        }
    }
    await queryRunner.query(
        `DELETE FROM ${PostsGdocsLinksTableName} WHERE sourceId = ?`,
        [gdoc.id]
    )
    if (!published || links.length === 0) return
    for (const chunk of _.chunk(links, INSERT_CHUNK_SIZE)) {
        const placeholders = chunk.map(() => "(?, ?, ?, ?, ?, ?, ?)").join(", ")
        const params = chunk.flatMap((link) => [
            link.sourceId,
            link.target,
            link.linkType,
            link.componentType,
            link.text,
            link.queryString,
            link.hash,
        ])
        await queryRunner.query(
            `INSERT INTO ${PostsGdocsLinksTableName} (sourceId, target, linkType, componentType, text, queryString, hash) VALUES ${placeholders}`,
            params
        )
    }
}

/**
 * The read-only half of applyGdocMigrationToDb: computes what the migration
 * would change in posts_gdocs without writing anything. The CLI's `db-plan`
 * command prints this as a report so a dbTransform can be checked against
 * real stored content before the deploy that applies it.
 */
export async function planGdocMigrationDb(
    queryRunner: ContentQueryRunner,
    migration: GdocMigration,
    options: DbPlanOptions = {}
): Promise<DbPlanResult> {
    const changes: DbRowChange[] = []
    const scanned = await scanAndTransformRows(
        queryRunner,
        migration,
        options,
        (change) => {
            changes.push(change)
        }
    )
    return { scanned, changes }
}

interface ContentRow {
    id: string
    slug: string
    content: string
    published: number | boolean
}

async function* iterateContentBatches(
    queryRunner: ContentQueryRunner,
    ids: string[] | undefined,
    batchSize: number
): AsyncGenerator<ContentRow[]> {
    if (ids !== undefined) {
        if (ids.length === 0) return
        for (const idChunk of _.chunk(ids, batchSize)) {
            const rows = (await queryRunner.query(
                `SELECT id, slug, content, published FROM ${PostsGdocsTableName} WHERE content IS NOT NULL AND id IN (${idChunk.map(() => "?").join(",")}) ORDER BY id`,
                idChunk
            )) as ContentRow[]
            if (rows.length > 0) yield rows
        }
        return
    }

    let lastId: string | null = null
    while (true) {
        const rows = (
            lastId === null
                ? await queryRunner.query(
                      `SELECT id, slug, content, published FROM ${PostsGdocsTableName} WHERE content IS NOT NULL ORDER BY id LIMIT ?`,
                      [batchSize]
                  )
                : await queryRunner.query(
                      `SELECT id, slug, content, published FROM ${PostsGdocsTableName} WHERE content IS NOT NULL AND id > ? ORDER BY id LIMIT ?`,
                      [lastId, batchSize]
                  )
        ) as ContentRow[]
        if (rows.length === 0) break
        yield rows
        if (rows.length < batchSize) break
        lastId = rows[rows.length - 1].id
    }
}

async function scanAndTransformRows(
    queryRunner: ContentQueryRunner,
    migration: GdocMigration,
    options: DbPlanOptions,
    onChange: (change: DbRowChange, row: ContentRow) => void | Promise<void>
): Promise<number> {
    const direction = options.direction ?? "up"
    const batchSize = options.batchSize ?? DEFAULT_BATCH_SIZE

    // Validate before touching the DB so missing transforms fail fast
    if (migration.mode === "frontmatter") {
        const ops = direction === "up" ? migration.ops : migration.downOps
        if (!ops) {
            throw new Error(
                `migration "${migration.name}" has no downOps — its DB side is not reversible`
            )
        }
        let scanned = 0
        for await (const batch of iterateContentBatches(
            queryRunner,
            options.ids,
            batchSize
        )) {
            scanned += batch.length
            for (const { change, row } of planFrontmatterRows(batch, ops)) {
                await onChange(change, row)
            }
        }
        return scanned
    }

    const dbTransform =
        direction === "up" ? migration.dbTransform : migration.dbDownTransform
    if (!dbTransform) {
        throw new Error(
            direction === "up"
                ? `migration "${migration.name}" has no dbTransform — nothing to apply to posts_gdocs.content`
                : `migration "${migration.name}" has no dbDownTransform — its DB side is not reversible`
        )
    }
    const query: SqlQueryFn = (sql, parameters) =>
        queryRunner.query(sql, parameters)
    let scanned = 0
    for await (const batch of iterateContentBatches(
        queryRunner,
        options.ids,
        batchSize
    )) {
        scanned += batch.length
        for (const row of batch) {
            const content = JSON.parse(row.content) as unknown
            const context: MigrationContext = { gdocId: row.id, query }
            const result = await transformNode(
                content,
                migration,
                dbTransform,
                context
            )
            if (!result.changed) continue
            await onChange(
                {
                    id: row.id,
                    before: content,
                    after: result.node,
                },
                row
            )
        }
    }
    return scanned
}

function planFrontmatterRows(
    rows: ContentRow[],
    ops: FrontmatterOp[]
): Array<{ change: DbRowChange; row: ContentRow }> {
    const results: Array<{ change: DbRowChange; row: ContentRow }> = []
    for (const row of rows) {
        const parsed = JSON.parse(row.content) as unknown
        if (!_.isPlainObject(parsed)) continue
        const { content, changed } = applyFrontmatterOpsToContent(
            parsed as Record<string, unknown>,
            ops
        )
        if (!changed) continue

        results.push({
            change: {
                id: row.id,
                before: parsed,
                after: content,
            },
            row,
        })
    }
    return results
}

/** Mirrors the frontmatter parser's boolean coercion for stored values */
function coerceDbScalar(value: string | boolean | number): unknown {
    if (typeof value === "boolean") return value
    if (typeof value === "number") return String(value)
    if (value === "true") return true
    if (value === "false") return false
    return value
}

/**
 * Applies frontmatter ops to a parsed posts_gdocs.content object. Exported
 * for tests; pure.
 */
export function applyFrontmatterOpsToContent(
    original: Record<string, unknown>,
    ops: FrontmatterOp[]
): { content: Record<string, unknown>; changed: boolean } {
    return applyFrontmatterOps(original, ops, {
        coerceSetValue: (op) =>
            op.dbValue !== undefined ? op.dbValue : coerceDbScalar(op.value),
        coerceMappedValue: (mapped) => mapped,
    })
}

function isMatchingBlock(
    node: unknown,
    blockType: string
): node is EnrichedBlockJson {
    return (
        _.isPlainObject(node) &&
        (node as Record<string, unknown>).type === blockType
    )
}

interface TransformResult {
    node: unknown
    changed: boolean
    /** The node should be removed from its parent (only honored in arrays) */
    remove: boolean
}

async function transformNode(
    node: unknown,
    migration: ComponentGdocMigration,
    dbTransform: NonNullable<ComponentGdocMigration["dbTransform"]>,
    context: MigrationContext
): Promise<TransformResult> {
    // Transform matching blocks first, then recurse into the (possibly
    // transformed) block's children so nested matches are handled too
    let current = node
    let changed = false

    if (isMatchingBlock(current, migration.blockType)) {
        const transformed = await dbTransform(structuredClone(current), context)
        if (transformed === null)
            return { node: null, changed: true, remove: true }
        if (!_.isEqual(transformed, current)) {
            current = transformed
            changed = true
        }
    }

    if (Array.isArray(current)) {
        const items: unknown[] = []
        for (const item of current) {
            const result = await transformNode(
                item,
                migration,
                dbTransform,
                context
            )
            changed = changed || result.changed
            if (!result.remove) items.push(result.node)
        }
        return { node: changed ? items : current, changed, remove: false }
    }

    if (_.isPlainObject(current)) {
        const object = current as Record<string, unknown>
        let objectChanged = false
        const entries: Record<string, unknown> = {}
        for (const [key, value] of Object.entries(object)) {
            const result = await transformNode(
                value,
                migration,
                dbTransform,
                context
            )
            // Removal is only meaningful inside arrays; a block sitting
            // directly on an object field stays (setting the field to null
            // would lose its meaning) — exceedingly rare, so keep the field
            // as-is and log.
            if (result.remove) {
                console.warn(
                    `gdoc migration "${migration.name}": cannot remove block at object field "${key}" of ${context.gdocId}; leaving unchanged`
                )
                entries[key] = value
            } else {
                entries[key] = result.node
                objectChanged = objectChanged || result.changed
            }
        }
        return {
            node: changed || objectChanged ? entries : current,
            changed: changed || objectChanged,
            remove: false,
        }
    }

    return { node: current, changed, remove: false }
}
