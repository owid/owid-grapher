import { ReactNode } from "react"
import cx from "clsx"

/** Lists longer than this scroll inside their card */
const MAX_UNSCROLLED_ITEMS = 10

/** A list in a white card. Long lists scroll inside the card. */
export function DatasetPageCardList({
    items,
    className,
}: {
    items: ReactNode[]
    className?: string
}) {
    const isScrollable = items.length > MAX_UNSCROLLED_ITEMS
    return (
        <div
            className={cx("dataset-page-card-list", className, {
                "dataset-page-card-list--scrollable": isScrollable,
            })}
        >
            <div
                className={cx({
                    "dataset-page-card-list__scroll-box": isScrollable,
                })}
            >
                <ul className="dataset-page-card-list__rows">{items}</ul>
            </div>
        </div>
    )
}
