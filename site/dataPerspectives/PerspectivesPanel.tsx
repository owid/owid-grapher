import { type ReactNode, type Ref } from "react"
import cx from "clsx"
import { type TitleStyle } from "./drawPerspectives.js"
import { type PerspectiveView } from "./perspectivePages.js"
import { getThumbnailUrl } from "./perspectiveViews.js"

// A page has one panel, so a fixed id is safe (and, unlike useId, the same
// on the server and in the browser)
const HEADING_ID = "perspectives-panel-heading"

/** One entry of the panel: a perspective as drawn for this visitor, or the default view. */
export interface PanelItem {
    id: string
    title: string
    /** Undefined for the default view, which has one title only. */
    titleStyle?: TitleStyle
    view: PerspectiveView
}

/**
 * The list of perspectives next to (or, in the strip layout, above) the
 * chart. Each entry is a toggle button: pressed while the chart shows its
 * view.
 *
 * The section is baked into the page with an empty list. The entries depend
 * on the visitor's draw, so they render in the browser only.
 */
export function PerspectivesPanel({
    slug,
    items,
    selectedId,
    isDraft,
    onSelect,
    renderBelowItem,
    footer,
    className,
    ref,
}: {
    slug: string
    items: PanelItem[]
    selectedId: string | undefined
    isDraft: boolean
    onSelect: (item: PanelItem, position: number) => void
    /** Content shown right below an entry, e.g. the inline article link */
    renderBelowItem?: (item: PanelItem) => ReactNode
    footer?: ReactNode
    className?: string
    ref?: Ref<HTMLElement>
}) {
    return (
        <section
            className={cx("perspectives-panel", className)}
            aria-labelledby={HEADING_ID}
            ref={ref}
        >
            <h2 className="perspectives-panel__heading" id={HEADING_ID}>
                Interesting views of this chart{" "}
                {isDraft && (
                    <span className="perspectives-panel__draft-tag">
                        Draft text
                    </span>
                )}
            </h2>
            <div className="perspectives-panel__content">
                <ul className="perspectives-panel__list">
                    {items.map((item, index) => (
                        <li className="perspectives-panel__item" key={item.id}>
                            <button
                                type="button"
                                className="perspectives-panel__button"
                                aria-pressed={item.id === selectedId}
                                onClick={() => onSelect(item, index + 1)}
                            >
                                <span className="perspectives-panel__thumbnail">
                                    <img
                                        src={getThumbnailUrl(slug, item.view)}
                                        alt=""
                                        width={300}
                                        height={160}
                                        loading="lazy"
                                    />
                                </span>
                                <span className="perspectives-panel__title">
                                    {item.title}
                                </span>
                            </button>
                            {renderBelowItem?.(item)}
                        </li>
                    ))}
                </ul>
                <div className="perspectives-panel__footer" aria-live="polite">
                    {footer}
                </div>
            </div>
        </section>
    )
}
