import {
    getStatusCategories,
    type Place,
    type StatusFilter,
} from "../core/filterHelpers.js"
import { getFlagUrl } from "../core/searchFieldHelpers.js"

export function PlaceFlag({
    place,
}: {
    place: Place
}): React.ReactElement | null {
    const flagUrl = getFlagUrl(place)
    if (!flagUrl) return null
    return (
        <img
            src={flagUrl}
            alt=""
            className="living-planet-index-search__flag"
        />
    )
}

export function StatusCodes({
    status,
}: {
    status: StatusFilter
}): React.ReactElement {
    return (
        <span className="living-planet-index-search__codes" aria-hidden>
            {getStatusCategories(status).map((category) => (
                <span
                    key={category}
                    className="red-list-badge"
                    data-category={category}
                >
                    <span className="red-list-badge__code">{category}</span>
                </span>
            ))}
        </span>
    )
}
