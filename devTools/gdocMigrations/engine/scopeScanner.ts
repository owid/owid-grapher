import { load } from "archieml"
import { RawBlockJson, SourceLine } from "../types.js"

export interface PropertyLine {
    key: string
    lineIndex: number
    /**
     * Index of the last line of this property's value: equal to lineIndex
     * for single-line values, the index of the ":end" line for multiline ones
     */
    extentEndLineIndex: number
    multiline: boolean
    /** Offset of the key's first character within the line's raw doc text */
    keyOffsetInRaw: number | null
    /** Offset of the character immediately after the ":" within raw doc text */
    colonEndOffsetInRaw: number | null
}

export interface BlockMatch {
    type: string
    openLineIndex: number
    closeLineIndex: number
    /** Direct-child properties only — nothing inside nested blocks/arrays */
    properties: PropertyLine[]
}

export interface ScanImbalance {
    lineIndex: number
    detail: string
}

export interface ScanResult {
    /** Every {.type} block in the doc, in document order, at any nesting depth */
    blocks: BlockMatch[]
    /** Top-level key: value lines outside any scope */
    frontmatter: PropertyLine[]
    /** Scope open/close markers that didn't pair up cleanly, with locations */
    imbalances: ScanImbalance[]
}

// ArchieML tolerates whitespace inside tag braces ("{ .sticky-right }" is
// common in real docs), so all tag patterns must too. Top-level arrays and
// objects (e.g. `[refs]`, `[sticky-nav]`, `{foo}`) need no leading `.` or `+`.
const BLOCK_OPEN = /^\{\s*([.+]*)\s*([A-Za-z0-9-_.]+)\s*\}$/
// `{ref}` is inline footnote syntax stripped before archieml.load, not a block.
const REF_OPENER = /^\{\s*ref\s*\}$/i
const BLOCK_CLOSE = /^\{\s*\}$/
const ARRAY_OPEN = /^\[\s*([.+]*)\s*([A-Za-z0-9-_.]+)\s*\]$/
const ARRAY_CLOSE = /^\[\s*\]$/
// Match archieml.js and stripIgnoredArchieml: optional space after ":" and
// optional trailing notes/comments on directive lines.
const END_MARKER = /^:[ \t]*end\b/i
const IGNORE_MARKER = /^:[ \t]*ignore\b/i
const SKIP_MARKER = /^:[ \t]*skip\b/i
const ENDSKIP_MARKER = /^:[ \t]*endskip\b/i
const KEY_LINE = /^([A-Za-z0-9-_.]+)[ \t]*:/
const RAW_KEY_LINE = /^([ \t]*)([A-Za-z0-9-_.]+)[ \t]*:/

/**
 * The formatting tags gdocToArchie emits for styled doc text. Anything else
 * (e.g. <div> inside a multiline html value) is literal typed content and
 * must NOT be treated as styling.
 */
const FORMATTING_MARKUP = /<\/?(?:b|i|u|s|q|a|br|sub|sup)(?:\s[^>]*)?>/gi
const INVISIBLE_CHARS =
    /(?:\u200B|\u200C|\u200D|\u200E|\u200F|\u2060|\uFEFF|\u00AD)/g

/**
 * Normalizes a line for structural matching. Authors routinely leave
 * formatting or invisible characters on tag lines (a bolded "{}", a
 * zero-width space) — the doc's underlying plain text, which the patcher
 * computes edit offsets from, never contains the markup, so recognizing the
 * intended structure here is safe.
 */
export function structuralLineText(text: string): string {
    return text
        .replace(FORMATTING_MARKUP, "")
        .replace(INVISIBLE_CHARS, "")
        .trim()
}

type Scope =
    | {
          kind: "block"
          type: string
          /** Component blocks ({.type}) are emitted into scan.blocks; plain top-level {name} scopes only isolate keys */
          isComponent: boolean
          openLineIndex: number
          properties: PropertyLine[]
      }
    | { kind: "array"; name: string }

/**
 * Tracks ArchieML scope over source-mapped lines and yields every component
 * block with its direct properties, plus top-level frontmatter properties.
 *
 * This is a structural scanner, not a full ArchieML parser: it understands
 * exactly enough (block/array tags, key lines, :end multiline markers) to
 * locate edit targets. Matched blocks are parsed with ArchieML before
 * planning, scope imbalances fail closed, and post-apply verification checks
 * both exact untouched lines and a re-plan no-op.
 */
export function scanScopes(lines: SourceLine[]): ScanResult {
    const blocks: BlockMatch[] = []
    const frontmatter: PropertyLine[] = []
    const stack: Scope[] = []
    const imbalances: ScanImbalance[] = []
    // The property a subsequent ":end" would attach to. Reset on any scope
    // change, mirroring how ArchieML flushes its buffer.
    let pendingProperty: PropertyLine | null = null
    let skipping = false

    const recordUnclosedBlocks = (): void => {
        for (const scope of stack) {
            if (scope.kind === "block") {
                imbalances.push({
                    lineIndex: scope.openLineIndex,
                    detail: `"${describeScope(scope)}" opened at line ${scope.openLineIndex} is never closed`,
                })
            }
        }
    }

    // In ArchieML, any scope without a "." flag resets to the global scope.
    // Record imbalances for any unclosed blocks on the stack before clearing.
    const resetStackForTopLevelScope = (): void => {
        recordUnclosedBlocks()
        stack.length = 0
    }

    for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
        const line = lines[lineIndex]
        const text = structuralLineText(line.text)
        const top = stack[stack.length - 1]

        // Mirror stripIgnoredArchieml: the parser never sees content after
        // :ignore or inside :skip…:endskip, so neither should the scanner
        if (IGNORE_MARKER.test(text)) break
        if (SKIP_MARKER.test(text)) {
            skipping = true
            pendingProperty = null
            continue
        }
        if (ENDSKIP_MARKER.test(text)) {
            skipping = false
            continue
        }
        if (skipping) continue

        const blockOpen = REF_OPENER.test(text) ? null : text.match(BLOCK_OPEN)
        if (blockOpen) {
            const flags = blockOpen[1]
            const type = blockOpen[2]
            const hasDot = flags.includes(".")
            if (!hasDot) resetStackForTopLevelScope()
            stack.push({
                kind: "block",
                type,
                isComponent: hasDot || flags.includes("+"),
                openLineIndex: lineIndex,
                properties: [],
            })
            pendingProperty = null
            continue
        }

        if (BLOCK_CLOSE.test(text)) {
            if (top?.kind === "block") {
                stack.pop()
                if (top.isComponent) {
                    blocks.push({
                        type: top.type,
                        openLineIndex: top.openLineIndex,
                        closeLineIndex: lineIndex,
                        properties: top.properties,
                    })
                }
            } else {
                imbalances.push({
                    lineIndex,
                    detail: `"{}" at line ${lineIndex} has no open block to close (enclosing scope: ${describeScope(top)})`,
                })
            }
            pendingProperty = null
            continue
        }

        const arrayOpen = text.match(ARRAY_OPEN)
        if (arrayOpen) {
            const flags = arrayOpen[1]
            const name = arrayOpen[2]
            if (!flags.includes(".")) resetStackForTopLevelScope()
            stack.push({ kind: "array", name })
            pendingProperty = null
            continue
        }

        if (ARRAY_CLOSE.test(text)) {
            if (top?.kind === "array") {
                stack.pop()
            } else {
                imbalances.push({
                    lineIndex,
                    detail: `"[]" at line ${lineIndex} has no open array to close (enclosing scope: ${describeScope(top)})`,
                })
            }
            pendingProperty = null
            continue
        }

        if (END_MARKER.test(text)) {
            if (pendingProperty) {
                pendingProperty.multiline = true
                pendingProperty.extentEndLineIndex = lineIndex
                pendingProperty = null
            }
            continue
        }

        const keyMatch = text.match(KEY_LINE)
        if (keyMatch) {
            const property = parsePropertyLine(keyMatch[1], line, lineIndex)
            if (top === undefined) {
                frontmatter.push(property)
                pendingProperty = property
            } else if (top.kind === "block") {
                top.properties.push(property)
                pendingProperty = property
            }
            // Key lines inside arrays are array-item content, not block
            // properties — ignored, and they don't accept an :end either.
            else pendingProperty = null
        }
    }

    // Unclosed blocks endanger line attribution and get reported. Unclosed
    // arrays at EOF are tolerated, as ArchieML tolerates them (and
    // gdocToArchie itself leaves a trailing bullet list's [.list] unclosed).
    recordUnclosedBlocks()

    return { blocks, frontmatter, imbalances }
}

/**
 * Parses a matched block's ArchieML lines into a RawBlockJson — the value a
 * migration transform receives. Returns null when the block doesn't parse to
 * an object (e.g. an empty or malformed block), which callers treat as
 * "no match here".
 */
export function extractRawBlock(
    lines: SourceLine[],
    match: BlockMatch
): RawBlockJson | null {
    const text = lines
        .slice(match.openLineIndex, match.closeLineIndex + 1)
        .map((line) => line.text)
        .join("\n")
    const parsed = load(text) as Record<string, unknown>
    const value = parsed?.[match.type]
    if (!value || typeof value !== "object" || Array.isArray(value)) return null
    return { type: match.type, value: value as Record<string, unknown> }
}

function describeScope(scope: Scope | undefined): string {
    if (!scope) return "document root"
    return scope.kind === "block"
        ? `{${scope.isComponent ? "." : ""}${scope.type}}`
        : `[${scope.name}]`
}

export function rawLineText(line: SourceLine): string {
    const text = line.runs.map((run) => run.content).join("")
    return text.endsWith("\n") ? text.slice(0, -1) : text
}

function parsePropertyLine(
    key: string,
    line: SourceLine,
    lineIndex: number
): PropertyLine {
    const property: PropertyLine = {
        key,
        lineIndex,
        extentEndLineIndex: lineIndex,
        multiline: false,
        keyOffsetInRaw: null,
        colonEndOffsetInRaw: null,
    }
    // Only paragraph lines can be edited, so only they need raw offsets. The
    // key must appear verbatim in the doc's plain text (styled values are
    // fine; the key portion itself is always plain if ArchieML parsed it).
    if (line.kind === "paragraph") {
        const rawMatch = rawLineText(line).match(RAW_KEY_LINE)
        if (rawMatch && rawMatch[2] === key) {
            property.keyOffsetInRaw = rawMatch[1].length
            property.colonEndOffsetInRaw = rawMatch[0].length
        }
    }
    return property
}
