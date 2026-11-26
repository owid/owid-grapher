import { type ReactNode, type Ref } from "react"
import cx from "clsx"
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
 * The list of perspectives next to (or, in the strip layout, above) the
 * chart. Each entry is a toggle button: pressed while the chart shows its
 * view, and pressing it again goes back to the view the reader had before.
 *
 * The section is baked into the page with an empty list. The entries depend
 * on the visitor's draw, so they render in the browser only.
 */
export function PerspectivesPanel({
    slug,
    items,
    selectedId,
    labelledBy,
    onSelect,
    renderBelowItem,
    footer,
    className,
    ref,
}: {
    slug: string
    items: PanelItem[]
    selectedId: string | undefined
    /** Id of the heading that names the panel */
    labelledBy: string
    onSelect: (item: PanelItem, position: number) => void
    /** Content shown right below an entry, e.g. its next-step link */
    renderBelowItem?: (item: PanelItem) => ReactNode
    /** Content after the list: the back button, a next-step link */
    footer?: ReactNode
    className?: string
    ref?: Ref<HTMLElement>
}) {
    return (
        <section
            className={cx("perspectives-panel", className)}
            aria-labelledby={labelledBy}
            ref={ref}
        >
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
            <div className="perspectives-panel__footer" aria-live="polite">
                {footer}
            </div>
        </section>
    )
}
