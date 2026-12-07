import type { RedListCategory } from "../core/livingPlanetDataHelpers.js"
import { RED_LIST_CATEGORY_LABELS } from "../core/populationHelpers.js"

export function RedListBadge({
    category,
}: {
    category: RedListCategory
}): React.ReactElement {
    return (
        <span className="red-list-badge" data-category={category}>
            <span className="red-list-badge__code" aria-hidden="true">
                {category}
            </span>
            <span className="red-list-badge__label">
                {RED_LIST_CATEGORY_LABELS[category]}
            </span>
        </span>
    )
}
