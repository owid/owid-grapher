import { type ReactNode, type Ref } from "react"
import cx from "clsx"
import { faAnglesLeft } from "@fortawesome/free-solid-svg-icons"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { type TitleStyle } from "./drawPerspectives.js"
import {
    type PerspectiveArticle,
    type PerspectiveView,
} from "./perspectivePages.js"
import { getThumbnailUrl } from "./perspectiveViews.js"

/** One entry of the panel: a perspective as drawn for this visitor. */
export interface PanelItem {
    id: string
    title: string
    titleStyle: TitleStyle
    view: PerspectiveView
    article: PerspectiveArticle
}

/**
 * The panel of perspectives next to (or, in the strip layout, above) the
 * chart: a heading, the list of entries, and a footer that stays in place
 * while the list scrolls.
 *
 * Each entry is a toggle button: pressed while the chart shows its view,
 * and pressing it again goes back to the view the reader had before.
 *
 * The section is baked into the page with an empty list. The entries depend
 * on the visitor's draw, so they render in the browser only.
 */
export function PerspectivesPanel({
    slug,
    heading,
    headingId,
    headingExtra,
    items,
    selectedId,
    onSelect,
    onCollapse,
    renderBelowItem,
    afterList,
    footer,
    className,
    ref,
    collapseButtonRef,
}: {
    slug: string
    heading: string
    headingId: string
    /** Content next to the heading, e.g. the Beta flag */
    headingExtra?: ReactNode
    /** The entries on show */
    items: PanelItem[]
    selectedId: string | undefined
    onSelect: (item: PanelItem, position: number) => void
    onCollapse: () => void
    /** Content shown right below an entry, e.g. its next-step link */
    renderBelowItem?: (item: PanelItem) => ReactNode
    /** Content that scrolls with the list, after it: the "more" button */
    afterList?: ReactNode
    /** Content below the list that stays in place: the back button, links */
    footer?: ReactNode
    className?: string
    ref?: Ref<HTMLElement>
    collapseButtonRef?: Ref<HTMLButtonElement>
}) {
    return (
        <section
            className={cx("perspectives-panel", className)}
            aria-labelledby={headingId}
            ref={ref}
        >
            <div className="perspectives-panel__header">
                <h2 className="perspectives-panel__heading" id={headingId}>
                    {heading}
                </h2>
                {headingExtra}
                <button
                    type="button"
                    className="perspectives-panel__collapse"
                    onClick={onCollapse}
                    aria-label={`Hide ${heading.toLowerCase()}`}
                    title="Hide this panel"
                    ref={collapseButtonRef}
                >
                    <FontAwesomeIcon icon={faAnglesLeft} />
                </button>
            </div>
            <div className="perspectives-panel__scroller">
                <ul className="perspectives-panel__list">
                    {items.map((item, index) => (
                        <li
                            className={cx("perspectives-panel__item", {
                                "perspectives-panel__item--selected":
                                    item.id === selectedId,
                            })}
                            key={item.id}
                        >
                            <button
                                type="button"
                                className="perspectives-panel__button"
                                aria-pressed={item.id === selectedId}
                                onClick={() => onSelect(item, index + 1)}
                            >
                                <span className="perspectives-panel__title">
                                    {item.title}
                                </span>
                                <span className="perspectives-panel__thumbnail">
                                    <img
                                        src={getThumbnailUrl(slug, item.view)}
                                        alt=""
                                        width={300}
                                        height={160}
                                        loading="lazy"
                                    />
                                </span>
                            </button>
                            {renderBelowItem?.(item)}
                        </li>
                    ))}
                </ul>
                {afterList}
            </div>
            <div className="perspectives-panel__footer" aria-live="polite">
                {footer}
            </div>
        </section>
    )
}
