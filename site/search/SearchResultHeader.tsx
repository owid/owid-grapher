import { formatResultCount } from "./searchUtils.js"

export const SearchResultHeader = ({
    count,
    isLowerBound = false,
    children,
}: {
    count: number
    /** Shows "98+ results" when more likely exist */
    isLowerBound?: boolean
    children: React.ReactNode
}) => {
    return (
        <div className="search-result-header">
            <h2 className="search-result-header__title">{children}</h2>
            <span className="search-result-header__count">
                ({formatResultCount(count, isLowerBound, "result")})
            </span>
        </div>
    )
}
