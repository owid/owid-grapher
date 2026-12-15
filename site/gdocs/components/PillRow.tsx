import type { MouseEvent } from "react"
import { EnrichedBlockPillRow, OwidGdocType } from "@ourworldindata/types"
import { useLinkedDocument } from "../utils.js"
import { useDocumentContext } from "../DocumentContext.js"
import { SiteAnalytics } from "../../SiteAnalytics.js"

const analytics = new SiteAnalytics()

/**
 * Logs a click on a homepage pill as `<slot>:<pathname>`, where slot is the
 * pill's 1-based visible position, so clicks can be compared by position.
 * The context names the ordering that produced the row.
 */
function logHomepagePillClick(event: MouseEvent<HTMLUListElement>): void {
    const target = event.target as Element
    const link = target.closest("a")
    const item = target.closest("li")
    if (!link || !item || item.parentElement !== event.currentTarget) return
    const slot = Array.from(event.currentTarget.children).indexOf(item) + 1
    analytics.logSiteClick(
        "homepage-pills",
        `${slot}:${link.pathname}`,
        "editorial"
    )
}

function Pill(props: { text?: string; url: string }) {
    const { linkedDocument, errorMessage } = useLinkedDocument(props.url)
    const { isPreviewing } = useDocumentContext()
    const url = linkedDocument?.url ?? props.url
    const text = props.text ?? linkedDocument?.title

    if (isPreviewing) {
        if (errorMessage || !text || !url) {
            return (
                <li className="article-block__pill article-block__pill--error">
                    {errorMessage}
                </li>
            )
        }
    }

    if (!text || !url) return null

    return (
        <li className="article-block__pill">
            <a className="body-3-medium" href={url}>
                {text}
            </a>
        </li>
    )
}

export function PillRow(props: EnrichedBlockPillRow & { className?: string }) {
    const { gdocType, isPreviewing } = useDocumentContext()
    const isLogged = gdocType === OwidGdocType.Homepage && !isPreviewing
    return (
        <div className={props.className}>
            <div className="article-block__pill-row-interior span-cols-12 col-start-2">
                <p className="h5-black-caps">{props.title}</p>
                <ul onClick={isLogged ? logHomepagePillClick : undefined}>
                    {props.pills.map((pill, i) => (
                        <Pill key={i} {...pill} />
                    ))}
                </ul>
            </div>
        </div>
    )
}
