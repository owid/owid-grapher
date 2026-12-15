import {
    ContentGraphLinkType,
    EnrichedBlockPillRow,
    OwidGdocMinimalPostInterface,
} from "@ourworldindata/types"
import { getLinkType, getUrlTarget } from "@ourworldindata/components"
import { Url } from "@ourworldindata/utils"
import { getLinkedDocumentUrl } from "../utils.js"

type PillRowPill = EnrichedBlockPillRow["pills"][number]

/** The path a pill links to, as the click log records it */
export function getPillPath(
    url: string,
    linkedDocuments: Record<string, OwidGdocMinimalPostInterface> | undefined
): string | undefined {
    if (getLinkType(url) === ContentGraphLinkType.Gdoc) {
        const linkedDocument = linkedDocuments?.[getUrlTarget(url)]
        if (!linkedDocument) return undefined
        url = getLinkedDocumentUrl(linkedDocument, url)
    }
    return Url.fromURL(url).pathname
}

/**
 * The pills in the given order of paths. The authored row is the pool: a
 * path that matches no pill is skipped, and a pill whose path isn't in the
 * order isn't shown. Returns undefined when no pill matches, so the row falls
 * back to its authored order.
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
    return ordered.length > 0 ? ordered : undefined
}
