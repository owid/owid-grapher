import * as _ from "lodash-es"
import { type docs_v1 } from "@googleapis/docs"
import {
    ComponentGdocMigration,
    FrontmatterGdocMigration,
    frontmatterOpKeys,
    GdocMigration,
    MigrationContext,
    PatchFlag,
    SourceLine,
    SourceRange,
    SqlQueryFn,
} from "../types.js"
import {
    applyFrontmatterOps,
    RenameCollisionError,
} from "../../../db/gdocMigrations/helpers.js"
import { gdocToSourceMappedLines } from "./sourceMap.js"
import {
    BlockMatch,
    PropertyLine,
    ScanResult,
    scanScopes,
    structuralLineText,
} from "./scopeScanner.js"
import { extractRawBlock } from "./extractBlock.js"
import {
    buildPatches,
    diffBlockValues,
    PropertyEdit,
} from "./propertyPatcher.js"
import { collectSuggestedRanges, rangesIntersect } from "./suggestions.js"

export interface BlockEditPlan {
    match: BlockMatch
    edits: PropertyEdit[]
}

export interface DocPlan {
    gdocId: string
    revisionId: string | null
    /** Empty whenever flags are present — a flagged doc is never patched */
    requests: docs_v1.Schema$Request[]
    flags: PatchFlag[]
    blockEdits: BlockEditPlan[]
    /** Human-readable edit descriptions, used for reporting and grouping */
    editSummaries: string[]
    /** Source-mapped lines of the fetched doc, kept for post-apply verification */
    lines: SourceLine[]
}

interface ModePlan {
    flags: PatchFlag[]
    blockEdits: BlockEditPlan[]
    editSummaries: string[]
    /** Doc ranges that must not overlap pending suggestions */
    suggestionSensitiveRanges: SourceRange[]
}

/**
 * Used when no query function is provided (unit tests, transforms that don't
 * query the DB) — calling context.query then fails loudly instead of silently
 * misplanning.
 */
export const NO_DB_QUERY: SqlQueryFn = () => {
    throw new Error(
        "context.query needs DB access — run via the CLI, which injects a DB-backed query function"
    )
}

/**
 * Computes everything the engine wants to do to one document: pure given the
 * fetched document JSON and the injected query function, no API access. Fails
 * closed — any doubt anywhere surfaces as a flag and an empty request list.
 */
export async function planDocumentPatch(
    gdocId: string,
    document: docs_v1.Schema$Document,
    migration: GdocMigration,
    query: SqlQueryFn = NO_DB_QUERY
): Promise<DocPlan> {
    const lines = gdocToSourceMappedLines(document)
    const scan = scanScopes(lines)

    const modePlan =
        migration.mode === "frontmatter"
            ? planFrontmatterMode(lines, scan, migration)
            : await planComponentMode(gdocId, lines, scan, migration, query)

    const flags = [...modePlan.flags]

    // Pending suggestions overlapping an edit target: skip and flag. Scoped
    // to the targets — suggestions elsewhere in the doc are fine, since
    // SUGGESTIONS_INLINE indexes match what batchUpdate operates on.
    if (modePlan.blockEdits.length > 0) {
        const suggestedRanges = collectSuggestedRanges(document)
        for (const range of modePlan.suggestionSensitiveRanges) {
            if (suggestedRanges.some((s) => rangesIntersect(s, range))) {
                flags.push({
                    reason: "pending-suggestions-in-target",
                    detail: `a pending suggestion overlaps an edit target (doc indexes ${range.startIndex}–${range.endIndex})`,
                })
            }
        }
    }

    const docEndIndex =
        document.body?.content?.[document.body.content.length - 1]?.endIndex ??
        undefined
    const patch = buildPatches(lines, modePlan.blockEdits, docEndIndex)
    const allFlags = [...flags, ...patch.flags]

    return {
        gdocId,
        revisionId: document.revisionId ?? null,
        requests: allFlags.length > 0 ? [] : patch.requests,
        flags: allFlags,
        blockEdits: modePlan.blockEdits,
        editSummaries: modePlan.editSummaries,
        lines,
    }
}

// ---------------------------------------------------------------------------
// Component mode
// ---------------------------------------------------------------------------

async function planComponentMode(
    gdocId: string,
    lines: SourceLine[],
    scan: ScanResult,
    migration: ComponentGdocMigration,
    query: SqlQueryFn
): Promise<ModePlan> {
    const context: MigrationContext = { gdocId, query }
    const matches = scan.blocks.filter(
        (block) => block.type === migration.blockType
    )

    const flags: PatchFlag[] = []
    const blockEdits: BlockEditPlan[] = []
    const editSummaries: string[] = []
    const suggestionSensitiveRanges: SourceRange[] = []

    if (matches.length > 0) {
        for (const imbalance of scan.imbalances.slice(0, 5)) {
            flags.push({
                reason: "unbalanced-scopes",
                detail: imbalance.detail,
            })
        }
    }

    for (const match of matches) {
        const block = extractRawBlock(lines, match)
        if (!block) {
            flags.push({
                reason: "unparseable-block",
                detail: `could not parse {.${match.type}} block at line ${match.openLineIndex} with ArchieML`,
            })
            continue
        }

        let transformed: Awaited<ReturnType<typeof migration.transform>>
        try {
            transformed = await migration.transform(
                structuredClone(block),
                context
            )
        } catch (error) {
            if (error instanceof RenameCollisionError) {
                flags.push({
                    reason: "duplicate-property-key",
                    detail: `${error.message} in {.${match.type}} block at line ${match.openLineIndex}`,
                })
                continue
            }
            throw error
        }
        const diff = diffBlockValues(block, transformed)
        flags.push(...diff.flags)
        if (diff.edits.length === 0) continue

        // The post-apply verification re-runs the transform and expects a
        // no-op, so transforms must be idempotent. Catch violations at plan
        // time, before anything is written.
        if (transformed !== null) {
            const twice = await migration.transform(
                structuredClone(transformed),
                context
            )
            if (!_.isEqual(twice, transformed)) {
                flags.push({
                    reason: "non-idempotent-transform",
                    detail: `transform({.${block.type}}) keeps changing when re-applied to its own output`,
                })
            }
        }

        blockEdits.push({ match, edits: diff.edits })
        editSummaries.push(
            ...diff.edits.map((edit) => describeEdit(`{.${match.type}}`, edit))
        )
        const blockRange = blockDocRange(lines, match)
        if (blockRange) suggestionSensitiveRanges.push(blockRange)
    }

    return {
        flags,
        blockEdits,
        editSummaries,
        suggestionSensitiveRanges,
    }
}

function blockDocRange(
    lines: SourceLine[],
    match: BlockMatch
): SourceRange | null {
    const open = lines[match.openLineIndex].range
    const close = lines[match.closeLineIndex].range
    if (!open || !close) return null
    return { startIndex: open.startIndex, endIndex: close.endIndex }
}

// ---------------------------------------------------------------------------
// Frontmatter mode
// ---------------------------------------------------------------------------

const RAW_FRONTMATTER_VALUE = /^[ \t]*[A-Za-z0-9-_.]+[ \t]*:(.*)$/
const STRUCTURAL_FRONTMATTER_VALUE = /^[A-Za-z0-9-_.]+[ \t]*:(.*)$/

function extractFrontmatterValue(
    lines: SourceLine[],
    property: PropertyLine
): string {
    const firstLineText = lines[property.lineIndex].text
    const firstMatch =
        firstLineText.match(RAW_FRONTMATTER_VALUE) ??
        structuralLineText(firstLineText).match(STRUCTURAL_FRONTMATTER_VALUE)
    const firstValue = (firstMatch?.[1] ?? "").trim()
    if (!property.multiline) return firstValue
    const continuation = lines
        .slice(property.lineIndex + 1, property.extentEndLineIndex)
        .map((line) => line.text)
    return [firstValue, ...continuation].join("\n")
}

function applyRawFrontmatterOps(
    original: Record<string, string>,
    ops: FrontmatterGdocMigration["ops"],
    flags: PatchFlag[]
): { content: Record<string, string>; renames: Map<string, string> } {
    return applyFrontmatterOps(original, ops, {
        coerceSetValue: (op) => String(op.value),
        coerceMappedValue: (mapped) => String(mapped),
        onRenameCollision: (from, to) => {
            flags.push({
                reason: "duplicate-frontmatter-key",
                detail: `renaming "${from}" → "${to}" but "${to}" already exists`,
            })
            return true
        },
    })
}

/**
 * Extracts the doc's top-level frontmatter lines into a plain record,
 * applies the declarative ops sequentially in memory, and feeds the before/
 * after records through the same diffBlockValues + buildPatches pipeline as
 * component mode.
 */
function planFrontmatterMode(
    lines: SourceLine[],
    scan: ScanResult,
    migration: FrontmatterGdocMigration
): ModePlan {
    const properties = scan.frontmatter
    const flags: PatchFlag[] = []
    const touchedKeys = new Set(
        migration.ops.flatMap(frontmatterOpKeys).map((key) => key.toLowerCase())
    )

    // Catch duplicate top-level keys for any key this migration touches
    const seenCounts = new Map<string, number>()
    for (const property of properties) {
        const lower = property.key.toLowerCase()
        if (!touchedKeys.has(lower)) continue
        seenCounts.set(lower, (seenCounts.get(lower) ?? 0) + 1)
    }
    for (const [key, count] of seenCounts) {
        if (count > 1) {
            flags.push({
                reason: "duplicate-frontmatter-key",
                detail: `the key "${key}" appears ${count} times at the top level`,
            })
        }
    }
    if (flags.length > 0) {
        return {
            flags,
            blockEdits: [],
            editSummaries: [],
            suggestionSensitiveRanges: [],
        }
    }

    const before: Record<string, string> = {}
    for (const property of properties) {
        before[property.key] = extractFrontmatterValue(lines, property)
    }

    const { content: after, renames } = applyRawFrontmatterOps(
        before,
        migration.ops,
        flags
    )
    const diff = diffBlockValues(
        { type: "frontmatter", value: before },
        { type: "frontmatter", value: after },
        renames
    )
    flags.push(...diff.flags)

    if (diff.edits.length > 0) {
        for (const imbalance of scan.imbalances.slice(0, 5)) {
            flags.push({
                reason: "unbalanced-scopes",
                detail: imbalance.detail,
            })
        }
        const { content: twice } = applyRawFrontmatterOps(
            after,
            migration.ops,
            []
        )
        if (!_.isEqual(twice, after)) {
            flags.push({
                reason: "non-idempotent-transform",
                detail: "frontmatter ops keep changing when re-applied to their own output",
            })
        }
    }

    const suggestionSensitiveRanges: SourceRange[] = []
    const lastProperty = properties[properties.length - 1]
    const anchorLineIndex = lastProperty
        ? lastProperty.extentEndLineIndex + 1
        : 0
    const needsInsertAnchor = diff.edits.some(
        (edit) => edit.kind === "insert-property"
    )

    for (const edit of diff.edits) {
        if (edit.kind === "insert-property") {
            const anchorRange = lines[anchorLineIndex]?.range
            if (anchorRange) suggestionSensitiveRanges.push(anchorRange)
            continue
        }
        const key =
            edit.kind === "rename-key"
                ? edit.oldKey
                : edit.kind === "set-value" || edit.kind === "delete-property"
                  ? edit.key
                  : null
        if (!key) continue
        const property = properties.find((p) => p.key === key)
        if (!property) continue
        const first = lines[property.lineIndex].range
        const last = lines[property.extentEndLineIndex].range
        if (first && last) {
            suggestionSensitiveRanges.push({
                startIndex: first.startIndex,
                endIndex: last.endIndex,
            })
        }
    }

    const blockEdits: BlockEditPlan[] = []
    if (diff.edits.length > 0) {
        if (needsInsertAnchor && anchorLineIndex >= lines.length) {
            flags.push({
                reason: "block-open-or-close-line-not-patchable",
                detail: "no line after the last frontmatter key to anchor inserts against",
            })
        } else {
            blockEdits.push({
                match: {
                    type: "frontmatter",
                    openLineIndex: properties[0]?.lineIndex ?? 0,
                    closeLineIndex: Math.min(anchorLineIndex, lines.length - 1),
                    properties,
                },
                edits: diff.edits,
            })
        }
    }

    return {
        flags,
        blockEdits,
        editSummaries: diff.edits.map((edit) =>
            describeEdit("frontmatter", edit)
        ),
        suggestionSensitiveRanges,
    }
}

// ---------------------------------------------------------------------------

const TRUNCATE_AT = 80

function truncate(value: string): string {
    return value.length > TRUNCATE_AT
        ? `${value.slice(0, TRUNCATE_AT)}…`
        : value
}

export function describeEdit(label: string, edit: PropertyEdit): string {
    switch (edit.kind) {
        case "rename-key":
            return `${label}: rename "${edit.oldKey}" → "${edit.newKey}"`
        case "set-value":
            return `${label}: set "${edit.key}" = "${truncate(edit.value)}"`
        case "delete-property":
            return `${label}: remove "${edit.key}"`
        case "insert-property":
            return `${label}: add "${edit.key}" = "${truncate(edit.value)}"`
        case "rename-block-type":
            return `{.${edit.oldType}} → {.${edit.newType}}`
        case "delete-block":
            return `${label}: delete block`
    }
}
