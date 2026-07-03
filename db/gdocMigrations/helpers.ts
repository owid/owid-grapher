import * as _ from "lodash-es"
import {
    BlockTransformFn,
    EnrichedBlockJson,
    EnrichedTransformFn,
    FrontmatterOp,
    RawBlockJson,
} from "./types.js"

export class RenameCollisionError extends Error {
    constructor(from: string, to: string) {
        super(`cannot rename "${from}" → "${to}": "${to}" already exists`)
        this.name = "RenameCollisionError"
    }
}

export function renameObjectKey(
    object: Record<string, unknown>,
    from: string,
    to: string
): Record<string, unknown> {
    if (from !== to && to in object) {
        throw new RenameCollisionError(from, to)
    }
    const renamed: Record<string, unknown> = {}
    // preserve key order so diffs stay minimal
    for (const [key, value] of Object.entries(object)) {
        renamed[key === from ? to : key] = value
    }
    return renamed
}

/** Renames a property on the block's value, preserving its value untouched */
export function renameProperty(from: string, to: string): BlockTransformFn {
    return (block) => {
        if (!(from in block.value)) return block
        return { ...block, value: renameObjectKey(block.value, from, to) }
    }
}

export function removeProperty(key: string): BlockTransformFn {
    return (block) => {
        if (!(key in block.value)) return block
        const value = { ...block.value }
        delete value[key]
        return { ...block, value }
    }
}

export function rewriteProperty(
    key: string,
    rewrite: (value: unknown) => unknown
): BlockTransformFn {
    return (block) => {
        if (!(key in block.value)) return block
        return {
            ...block,
            value: { ...block.value, [key]: rewrite(block.value[key]) },
        }
    }
}

export function renameBlockType(newType: string): BlockTransformFn {
    return (block) => ({ ...block, type: newType })
}

/** Applies transforms left to right, stopping if one deletes the block */
export function composeTransforms(
    ...transforms: BlockTransformFn[]
): BlockTransformFn {
    return async (block, context) => {
        let current: RawBlockJson | null = block
        for (const transform of transforms) {
            if (current === null) return null
            current = await transform(current, context)
        }
        return current
    }
}

// ---------------------------------------------------------------------------
// Enriched-side (posts_gdocs.content) counterparts, for dbTransform. Enriched
// blocks hold properties directly on the block object, so renames/removals
// work the same way — the values themselves (span arrays etc.) move untouched.
// ---------------------------------------------------------------------------

export function renameEnrichedProperty(
    from: string,
    to: string
): EnrichedTransformFn {
    return (block) => {
        if (!(from in block)) return block
        return renameObjectKey(block, from, to) as EnrichedBlockJson
    }
}

export function removeEnrichedProperty(key: string): EnrichedTransformFn {
    return (block) => {
        if (!(key in block)) return block
        const result = { ...block }
        delete result[key]
        return result
    }
}

export function rewriteEnrichedProperty(
    key: string,
    rewrite: (value: unknown) => unknown
): EnrichedTransformFn {
    return (block) => {
        if (!(key in block)) return block
        return { ...block, [key]: rewrite(block[key]) }
    }
}

export function renameEnrichedBlockType(newType: string): EnrichedTransformFn {
    return (block) => ({ ...block, type: newType })
}

export function composeEnrichedTransforms(
    ...transforms: EnrichedTransformFn[]
): EnrichedTransformFn {
    return async (block, context) => {
        let current: EnrichedBlockJson | null = block
        for (const transform of transforms) {
            if (current === null) return null
            current = await transform(current, context)
        }
        return current
    }
}

// ---------------------------------------------------------------------------
// Frontmatter op constructors (see FrontmatterOp in types.ts). Keys are
// matched case-insensitively in the doc (the parser lowercases them anyway).
// ---------------------------------------------------------------------------

export function renameKey(from: string, to: string): FrontmatterOp {
    return { kind: "rename-key", from, to }
}

export function removeKey(key: string): FrontmatterOp {
    return { kind: "remove-key", key }
}

export function setValue(
    key: string,
    value: string | boolean | number,
    dbValue?: unknown
): FrontmatterOp {
    return { kind: "set-value", key, value, dbValue }
}

export function mapValue(
    key: string,
    map: (value: unknown) => unknown
): FrontmatterOp {
    return { kind: "map-value", key, map }
}

function escapeHtml(text: string): string {
    return text
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
}

/**
 * Formats a URL as clickable ArchieML anchor markup (`<a href="...">Label</a>`)
 * for gdoc-side transforms, so authors see a readable title instead of an
 * opaque document ID. Falls back to the plain URL when no label is available.
 * Use the plain URL (not this markup) in `dbTransform`.
 */
export function formatArchieLink(url: string, label?: string | null): string {
    const cleaned = label?.replace(/\s+/g, " ").trim()
    if (!cleaned) return url
    return `<a href="${escapeHtml(url)}">${escapeHtml(cleaned)}</a>`
}

function findKeyCaseInsensitive(
    object: Record<string, unknown>,
    key: string
): string | undefined {
    const lower = key.toLowerCase()
    return Object.keys(object).find((k) => k.toLowerCase() === lower)
}

export interface ApplyFrontmatterOpsOptions<T> {
    coerceSetValue: (op: Extract<FrontmatterOp, { kind: "set-value" }>) => T
    coerceMappedValue: (mapped: unknown) => T
    /**
     * Called when rename-key's target already exists on a different key.
     * Return true to skip the rename (e.g. after flagging); otherwise the
     * rename proceeds.
     */
    onRenameCollision?: (from: string, to: string) => boolean
}

/**
 * Applies declarative frontmatter ops sequentially to a key-value record,
 * matching keys case-insensitively. Shared between the DB applier and the
 * gdoc-side planner so both sides compose ops identically.
 */
export function applyFrontmatterOps<T>(
    original: Record<string, T>,
    ops: FrontmatterOp[],
    options: ApplyFrontmatterOpsOptions<T>
): {
    content: Record<string, T>
    changed: boolean
    /** Maps original key → final key for keys renamed by rename-key ops */
    renames: Map<string, string>
} {
    let content = original
    let changed = false
    // Tracks original key name for any key currently in `content` that came
    // from a rename-key op (handles chained renames like a → b → c).
    const originOf = new Map<string, string>()

    for (const op of ops) {
        switch (op.kind) {
            case "rename-key": {
                const actual = findKeyCaseInsensitive(content, op.from)
                if (actual === undefined || actual === op.to) break
                const existingTarget = findKeyCaseInsensitive(content, op.to)
                if (existingTarget !== undefined && existingTarget !== actual) {
                    if (options.onRenameCollision?.(op.from, op.to)) break
                    throw new RenameCollisionError(op.from, existingTarget)
                }
                const origin = originOf.get(actual) ?? actual
                originOf.delete(actual)
                originOf.set(op.to, origin)
                content = renameObjectKey(content, actual, op.to) as Record<
                    string,
                    T
                >
                changed = true
                break
            }
            case "remove-key": {
                const actual = findKeyCaseInsensitive(content, op.key)
                if (actual === undefined) break
                originOf.delete(actual)
                content = { ...content }
                delete content[actual]
                changed = true
                break
            }
            case "set-value": {
                const nextValue = options.coerceSetValue(op)
                const actual = findKeyCaseInsensitive(content, op.key) ?? op.key
                if (_.isEqual(content[actual], nextValue)) break
                content = { ...content, [actual]: nextValue }
                changed = true
                break
            }
            case "map-value": {
                const actual = findKeyCaseInsensitive(content, op.key)
                if (actual === undefined) break
                const mapped = op.map(content[actual])
                if (mapped === null || mapped === undefined) {
                    originOf.delete(actual)
                    content = { ...content }
                    delete content[actual]
                    changed = true
                } else {
                    const nextValue = options.coerceMappedValue(mapped)
                    if (!_.isEqual(nextValue, content[actual])) {
                        content = { ...content, [actual]: nextValue }
                        changed = true
                    }
                }
                break
            }
        }
    }

    const renames = new Map<string, string>()
    for (const [finalKey, originalKey] of originOf) {
        if (originalKey !== finalKey) renames.set(originalKey, finalKey)
    }
    return { content, changed, renames }
}
