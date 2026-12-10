import { createHash } from "node:crypto"
import * as _ from "lodash-es"
import {
    NotFoundError,
    type AttributeSchema,
    type Namespace,
} from "@turbopuffer/turbopuffer"

// Incremental indexing: upsert new or changed rows, patch volatile attributes,
// delete what's gone. See readme.md, "Incremental runs".

const PAGE_SIZE = 10_000

/** The namespace attributes the indexer reads back for each row */
export type ExistingRow = { content_hash?: string } & Record<string, unknown>

export type HashedRow<T> = T & { content_hash: string }

const stableStringify = (value: unknown): string =>
    JSON.stringify(value, (_key, v) =>
        v && typeof v === "object" && !Array.isArray(v)
            ? Object.fromEntries(
                  Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))
              )
            : v
    )

/** Hash of the row minus its volatile attributes, plus the schema, so a schema change rewrites every row */
export function contentHash(
    row: Record<string, unknown>,
    schema: Record<string, AttributeSchema>,
    volatile: readonly string[]
): string {
    const stable = _.omit(row, [...volatile, "indexed_at", "content_hash"])
    return createHash("sha256")
        .update(stableStringify({ row: stable, schema }))
        .digest("hex")
        .slice(0, 32)
}

export function withContentHash<T extends Record<string, unknown>>(
    rows: T[],
    schema: Record<string, AttributeSchema>,
    volatile: readonly string[]
): HashedRow<T>[] {
    return rows.map((row) => ({
        ...row,
        content_hash: contentHash(row, schema, volatile),
    }))
}

export interface WritePlan<T> {
    /** New rows and rows whose content changed */
    upserts: T[]
    /** Unchanged rows whose volatile attributes moved: id, those attributes and `indexed_at` */
    patches: ({ id: string } & Record<string, unknown>)[]
    /** Ids in the namespace that this run didn't build */
    deletes: string[]
    unchanged: number
}

export function planWrites<
    T extends { id: string; content_hash: string; indexed_at: number },
>(
    rows: T[],
    existing: ReadonlyMap<string, ExistingRow>,
    volatile: readonly string[],
    { full = false }: { full?: boolean } = {}
): WritePlan<T> {
    const plan: WritePlan<T> = {
        upserts: [],
        patches: [],
        deletes: [],
        unchanged: 0,
    }
    const built = new Set<string>()
    for (const row of rows) {
        built.add(row.id)
        const current = existing.get(row.id)
        if (full || current?.content_hash !== row.content_hash) {
            plan.upserts.push(row)
            continue
        }
        const record = row as Record<string, unknown>
        const changed = volatile.filter(
            (attribute) => !_.isEqual(current[attribute], record[attribute])
        )
        if (changed.length === 0) {
            plan.unchanged++
            continue
        }
        plan.patches.push({
            id: row.id,
            ..._.pick(record, changed),
            indexed_at: row.indexed_at,
        })
    }
    for (const id of existing.keys()) if (!built.has(id)) plan.deletes.push(id)
    return plan
}

/**
 * Every row's id, hash and volatile attributes, paged by id. Attributes the
 * namespace lacks read as missing (so its rows get upserted); a missing
 * namespace reads as empty.
 */
export async function readExistingRows(
    ns: Namespace,
    volatile: readonly string[]
): Promise<Map<string, ExistingRow>> {
    const existing = new Map<string, ExistingRow>()
    let schema: Record<string, unknown>
    try {
        schema = await ns.schema()
    } catch (error) {
        if (error instanceof NotFoundError) return existing
        throw error
    }
    const attributes = ["content_hash", ...volatile].filter((attribute) =>
        Object.hasOwn(schema, attribute)
    )
    let lastId: string | undefined
    for (;;) {
        const response = await ns.query({
            rank_by: ["id", "asc"],
            top_k: PAGE_SIZE,
            include_attributes: attributes.length > 0 ? attributes : false,
            ...(lastId !== undefined && { filters: ["id", "Gt", lastId] }),
        })
        const rows = response.rows ?? []
        for (const { id, ...attributes } of rows)
            existing.set(String(id), attributes)
        if (rows.length < PAGE_SIZE) return existing
        lastId = String(rows[rows.length - 1].id)
    }
}

// Deleting more than this share (and count) of a namespace more likely means
// a build that came back short than content that went away
const MAX_DELETE_SHARE = 0.1
const MIN_DELETES_TO_CHECK = 500

export function isMassDelete(deletes: number, existing: number): boolean {
    return (
        deletes > MIN_DELETES_TO_CHECK && deletes > existing * MAX_DELETE_SHARE
    )
}

/** Counts which attributes changed on a sample of upserted rows that already exist, to spot unstable attributes */
export async function countChangedAttributes(
    ns: Namespace,
    upserts: Record<string, unknown>[],
    existing: ReadonlyMap<string, ExistingRow>,
    sampleSize = 500
): Promise<{ sampled: number; changed: Record<string, number> }> {
    const sample = upserts
        .filter((row) => existing.has(String(row.id)))
        .slice(0, sampleSize)
    const changed: Record<string, number> = {}
    if (sample.length === 0) return { sampled: 0, changed }
    const schema = await ns.schema()
    const attributes = Object.keys(sample[0]).filter(
        (key) =>
            Object.hasOwn(schema, key) &&
            key !== "indexed_at" &&
            key !== "content_hash"
    )
    const response = await ns.query({
        rank_by: ["id", "asc"],
        top_k: sample.length,
        filters: ["id", "In", sample.map((row) => String(row.id))],
        include_attributes: attributes,
    })
    const stored = new Map(
        (response.rows ?? []).map((row) => [String(row.id), row])
    )
    for (const row of sample) {
        const current = stored.get(String(row.id))
        if (!current) continue
        for (const attribute of attributes)
            if (!_.isEqual(current[attribute] ?? null, row[attribute] ?? null))
                changed[attribute] = (changed[attribute] ?? 0) + 1
    }
    return { sampled: sample.length, changed }
}
