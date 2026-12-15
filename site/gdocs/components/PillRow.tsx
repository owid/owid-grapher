import { useContext, type MouseEvent } from "react"
import { EnrichedBlockPillRow, OwidGdocType } from "@ourworldindata/types"
import { useLinkedDocument } from "../utils.js"
import { getPillPath, orderPills } from "./pillOrder.js"
import { useDocumentContext } from "../DocumentContext.js"
import { AttachmentsContext } from "../AttachmentsContext.js"
import { SiteAnalytics } from "../../SiteAnalytics.js"

const analytics = new SiteAnalytics()

/** Names the order authored in the gdoc, in the click log */
const EDITORIAL_ORDER = "editorial"

/**
 * Logs a click on a homepage pill as `<slot>:<pathname>`, where slot is the
 * pill's 1-based visible position, so clicks can be compared by position.
 * The context names the ordering that produced the row.
 */
function logHomepagePillClick(
    event: MouseEvent<HTMLUListElement>,
    orderVersion: string
): void {
    const target = event.target as Element
    const link = target.closest("a")
    const item = target.closest("li")
    if (!link || !item || item.parentElement !== event.currentTarget) return
    const slot = Array.from(event.currentTarget.children).indexOf(item) + 1
    analytics.logSiteClick(
        "homepage-pills",
        `${slot}:${link.pathname}`,
        orderVersion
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
    const { linkedDocuments, homepageMetadata } = useContext(AttachmentsContext)
    const isPublishedHomepage =
        gdocType === OwidGdocType.Homepage && !isPreviewing

    // The homepage shows today's order of its pills when one was set at bake
    // time; the preview always shows the authored order. Rows of an editorial
    // day only record the authored order, which the gdoc has more recently
    const todaysOrder = homepageMetadata?.pillOrder
    const pillOrder =
        isPublishedHomepage && todaysOrder?.version !== EDITORIAL_ORDER
            ? todaysOrder
            : undefined
    const orderedPills =
        pillOrder &&
        orderPills(
            props.pills,
            props.pills.map((pill) => getPillPath(pill, linkedDocuments)),
            pillOrder.items
        )
    const pills = orderedPills ?? props.pills
    // Clicks name the day whose order was rendered, since a baked page keeps
    // it until the next bake, past midnight
    const orderVersion =
        orderedPills && pillOrder
            ? `${pillOrder.version}@${pillOrder.day}`
            : EDITORIAL_ORDER

    return (
        <div className={props.className}>
            <div className="article-block__pill-row-interior span-cols-12 col-start-2">
                <p className="h5-black-caps">{props.title}</p>
                <ul
                    onClick={
                        isPublishedHomepage
                            ? (event) =>
                                  logHomepagePillClick(event, orderVersion)
                            : undefined
                    }
                >
                    {pills.map((pill, i) => (
                        <Pill key={i} {...pill} />
                    ))}
                </ul>
            </div>
        </div>
    )
}
