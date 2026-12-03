import * as _ from "lodash-es"
import { DataPageDataV2, IndicatorPaneData } from "@ourworldindata/types"

interface MarkdownBlock {
    type: "heading" | "listItem" | "paragraph"
    lines: string[]
}

export interface DescriptionKeySplit {
    /** Shown above the fold of the metadata box */
    preview: string
    /** Revealed when the box is expanded */
    remainder: string
}

const LIST_ITEM_START = /^\s*([-*+]|\d+[.)])\s/
const HEADING_START = /^#{1,6}\s/

const CODE_FENCE_START = /^\s*(```|~~~)/

// A rough line-based markdown block parser, just detailed enough to find safe
// places to split a descriptionKey into a preview and a remainder. Nested list
// items and lazy continuation lines stay attached to their parent block so a
// split never lands inside a list item.
function parseMarkdownBlocks(markdown: string): MarkdownBlock[] {
    const blocks: MarkdownBlock[] = []
    let current: MarkdownBlock | undefined
    let inCodeFence = false
    for (const line of markdown.split("\n")) {
        // Everything inside a code fence stays attached to the block that
        // opened it, so that a `# comment` inside the fence isn't mistaken
        // for a heading (which could make the split land inside the fence).
        if (inCodeFence) {
            current?.lines.push(line)
            if (CODE_FENCE_START.test(line)) inCodeFence = false
            continue
        }
        if (CODE_FENCE_START.test(line)) {
            inCodeFence = true
            if (!current) {
                current = { type: "paragraph", lines: [] }
                blocks.push(current)
            }
            current.lines.push(line)
            continue
        }
        if (!line.trim()) {
            current = undefined
        } else if (HEADING_START.test(line)) {
            current = undefined
            blocks.push({ type: "heading", lines: [line] })
        } else if (LIST_ITEM_START.test(line)) {
            const isNested = /^\s/.test(line)
            if (isNested && current?.type === "listItem") {
                current.lines.push(line)
            } else {
                current = { type: "listItem", lines: [line] }
                blocks.push(current)
            }
        } else if (current) {
            current.lines.push(line)
        } else {
            current = { type: "paragraph", lines: [line] }
            blocks.push(current)
        }
    }
    return blocks
}

export function countDescriptionKeyBullets(markdown: string): number {
    return parseMarkdownBlocks(markdown).filter(
        (block) => block.type === "listItem"
    ).length
}

const LEFT_COLUMN_TALLER_BULLET_COUNT = 5

/** Whether the description column is expected to be the shorter of the two. */
export function isDescriptionColumnShorter(descriptionKey?: string): boolean {
    const bulletCount = descriptionKey
        ? countDescriptionKeyBullets(descriptionKey)
        : 0
    return bulletCount < LEFT_COLUMN_TALLER_BULLET_COUNT
}

// Adjacent list items are always rejoined tightly, so a "loose" list (bullets
// separated by blank lines) comes out tight — a deliberate simplification.
function joinMarkdownBlocks(blocks: MarkdownBlock[]): string {
    return blocks
        .map((block, i) => {
            const previous = blocks[i - 1]
            const separator = !previous
                ? ""
                : block.type === "listItem" && previous.type === "listItem"
                  ? "\n"
                  : "\n\n"
            return separator + block.lines.join("\n")
        })
        .join("")
}

// Cap the preview by total length too: block-count rules alone don't keep the
// box compact when e.g. each of three bullets holds a whole paragraph
// ("Rationale: … / Definition: … / Method of estimation: …"-style texts).
// Roughly the amount of text that fit the previously used 220px-tall clamp.
const PREVIEW_CHARACTER_BUDGET = 1000

const MARKDOWN_LINK = /\[([^\]]*)\]\([^)]*\)/g

// Measure a block by its visible text — link targets take up no preview
// space, so `[text](url)` counts as just `text`.
function visibleLength(block: MarkdownBlock): number {
    return block.lines.join("\n").replace(MARKDOWN_LINK, "$1").length
}

// How many blocks of the descriptionKey to show in the preview:
// - if it has headings, the first heading's section (up to the next heading)
// - if it's a bulleted list, the first three bullets (plus any intro text)
// - if it's plain paragraphs, the first two
// …but never more than fits the character budget (and always at least one).
function findPreviewEnd(blocks: MarkdownBlock[]): number {
    let previewEnd: number
    const headingIndexes = blocks.flatMap((block, i) =>
        block.type === "heading" ? [i] : []
    )
    if (headingIndexes.length > 0) {
        previewEnd = headingIndexes[1] ?? blocks.length
    } else if (blocks.some((block) => block.type === "listItem")) {
        previewEnd = blocks.length
        let listItemCount = 0
        for (let i = 0; i < blocks.length; i++) {
            if (blocks[i].type === "listItem" && ++listItemCount === 3) {
                previewEnd = i + 1
                break
            }
        }
    } else {
        previewEnd = Math.min(2, blocks.length)
    }

    let budgetLeft = PREVIEW_CHARACTER_BUDGET
    for (let i = 0; i < previewEnd; i++) {
        budgetLeft -= visibleLength(blocks[i])
        if (budgetLeft < 0 && i > 0) return i
    }
    return previewEnd
}

function splitBlocksAt(
    blocks: MarkdownBlock[],
    previewEnd: number
): DescriptionKeySplit {
    return {
        preview: joinMarkdownBlocks(blocks.slice(0, previewEnd)),
        remainder: joinMarkdownBlocks(blocks.slice(previewEnd)),
    }
}

/** Split a descriptionKey markdown string by the shape of its blocks */
export function splitDescriptionKey(markdown: string): DescriptionKeySplit {
    const blocks = parseMarkdownBlocks(markdown)
    return splitBlocksAt(blocks, findPreviewEnd(blocks))
}

export function getProducerDocsLabel(
    datapageData: Pick<DataPageDataV2, "attributionShort" | "origins">
): string {
    if (datapageData.attributionShort) return datapageData.attributionShort
    const origins = datapageData.origins.filter((origin) => origin.producer)
    const [producer, ...otherProducers] = new Set(
        origins.map((origin) => origin.producer)
    )
    if (!producer || otherProducers.length > 0) return "Principal data source"
    const shortNames = new Set(origins.map((origin) => origin.attributionShort))
    const [shortName] = shortNames
    if (shortNames.size === 1 && shortName) return shortName
    return producer
}

/** "Title – variant", unless the title already says the variant. */
export function appendTitleVariant(
    title: string,
    titleVariant: string | undefined
): string {
    const variant = titleVariant?.trim()
    return variant && !title.includes(variant) ? `${title} – ${variant}` : title
}

const getIndicatorName = (datapageData: DataPageDataV2): string =>
    datapageData.chartDimensionName ?? datapageData.title.title

const withAuxiliaryRole = (
    name: string,
    { auxiliaryRole }: DataPageDataV2
): string => (auxiliaryRole ? `${name} (${auxiliaryRole})` : name)

/**
 * The chart's own name for each indicator where it has one, so that the menu
 * matches the chart's legend, and what a scatter plot uses it for:
 * "Population (size)". A title variant is added only to tell apart
 * indicators that would otherwise share a label, such as estimates next to
 * projections.
 */
export function getIndicatorLabels(panes: IndicatorPaneData[]): string[] {
    const labels = panes.map(({ datapageData }) =>
        withAuxiliaryRole(getIndicatorName(datapageData), datapageData)
    )
    const labelCounts = _.countBy(labels)
    return panes.map(({ datapageData }, i) =>
        labelCounts[labels[i]] > 1
            ? withAuxiliaryRole(
                  appendTitleVariant(
                      getIndicatorName(datapageData),
                      datapageData.titleVariant
                  ),
                  datapageData
              )
            : labels[i]
    )
}
