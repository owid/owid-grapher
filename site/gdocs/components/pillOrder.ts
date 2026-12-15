import {
    ContentGraphLinkType,
    EnrichedBlockPillRow,
    OwidGdocMinimalPostInterface,
} from "@ourworldindata/types"
import { getLinkType, getUrlTarget } from "@ourworldindata/components"
import { Url } from "@ourworldindata/utils"
import { getLinkedDocumentUrl } from "../utils.js"

type PillRowPill = EnrichedBlockPillRow["pills"][number]

/**
 * The path a pill links to, as the click log records it; undefined for a pill
 * that the published page doesn't render (no text, or a link to a gdoc that
 * isn't registered or published)
 */
export function getPillPath(
    pill: PillRowPill,
    linkedDocuments: Record<string, OwidGdocMinimalPostInterface> | undefined
): string | undefined {
    let { url } = pill
    let text = pill.text
    if (getLinkType(url) === ContentGraphLinkType.Gdoc) {
        const linkedDocument = linkedDocuments?.[getUrlTarget(url)]
        if (!linkedDocument?.published) return undefined
        url = getLinkedDocumentUrl(linkedDocument, url)
        text ??= linkedDocument.title
    }
    if (!text) return undefined
    return Url.fromURL(url).pathname
}

/**
 * The pills in the given order of paths. A path that matches no pill is
 * skipped. Pills that the order doesn't name (e.g. one an editor added after
 * the order was written) follow the ordered ones in their authored order, so
 * an edit to the gdoc never hides a pill. Returns undefined when no pill
 * matches, so the row keeps its authored order.
 */
export function orderPills(
    pills: PillRowPill[],
    paths: (string | undefined)[],
    order: string[]
): PillRowPill[] | undefined {
    const pillByPath = new Map<string, PillRowPill>()
    pills.forEach((pill, i) => {
        const path = paths[i]
        if (path && !pillByPath.has(path)) pillByPath.set(path, pill)
    })
    const ordered = order.flatMap((path) => pillByPath.get(path) ?? [])
    if (ordered.length === 0) return undefined
    const unordered = pills.filter((pill) => !ordered.includes(pill))
    return [...ordered, ...unordered]
}
