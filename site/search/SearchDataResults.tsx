import { useQuery } from "@tanstack/react-query"
import {
    getFeaturedVizKey,
    queryCharts,
    queryFeaturedViz,
    searchQueryKeys,
} from "./queries.js"
import { useSelectedRegionNames, useInfiniteSearch } from "./searchHooks.js"
import { SearchResultHeader } from "./SearchResultHeader.js"
import { SearchChartHit } from "@ourworldindata/types"
import { SearchDataResultsSkeleton } from "./SearchDataResultsSkeleton.js"
import { SearchChartHitComponent } from "./SearchChartHitComponent.js"
import { SearchHorizontalDivider } from "./SearchHorizontalDivider.js"
import { useSearchContext } from "./SearchContext.js"
import { SearchFeaturedVizHit } from "./SearchFeaturedVizHit.js"

export const SearchDataResults = ({
    isFirstChartLarge,
}: {
    isFirstChartLarge: boolean
}) => {
    const { analytics, state } = useSearchContext()
    const selectedRegionNames = useSelectedRegionNames()

    const query = useInfiniteSearch({
        queryKey: (state) => searchQueryKeys.charts(state),
        queryFn: queryCharts,
    })

    const featuredVizQuery = useQuery({
        queryKey: searchQueryKeys.featuredViz(state),
        queryFn: () => queryFeaturedViz(state),
        enabled: getFeaturedVizKey(state) !== null,
    })
    const featuredVizHit = featuredVizQuery.data

    const { hits } = query
    const isLoading = query.isLoading || featuredVizQuery.isLoading
    const totalResults = query.totalResults + (featuredVizHit ? 1 : 0)

    function handleClick(
        hit: SearchChartHit,
        position: number,
        vizType: string | null
    ) {
        analytics.logSearchResultClick(hit, {
            position,
            source: "search",
            vizType,
        })
    }

    if (!isLoading && totalResults === 0) return null

    return (
        <>
            <section>
                {isLoading ? (
                    <SearchDataResultsSkeleton />
                ) : (
                    <>
                        <SearchResultHeader
                            count={totalResults}
                            isLowerBound={query.isTotalLowerBound}
                        >
                            Data
                        </SearchResultHeader>
                        {featuredVizHit && (
                            <SearchFeaturedVizHit
                                hit={featuredVizHit}
                                onClick={() =>
                                    analytics.logSearchResultClick(
                                        featuredVizHit,
                                        { position: 1, source: "search" }
                                    )
                                }
                            />
                        )}
                        <ul className="search-data-results__list">
                            {hits.map((hit, hitIndex) => {
                                const variant = isFirstChartLarge
                                    ? hitIndex === 0
                                        ? "large"
                                        : hitIndex <= 3
                                          ? "medium"
                                          : "small"
                                    : hitIndex < 4
                                      ? "medium"
                                      : "small"

                                return (
                                    <li
                                        className="search-data-results__hit"
                                        key={hit.url}
                                    >
                                        <SearchChartHitComponent
                                            hit={hit}
                                            variant={variant}
                                            selectedRegionNames={
                                                selectedRegionNames
                                            }
                                            onClick={(vizType) =>
                                                handleClick(
                                                    hit,
                                                    hitIndex + 1,
                                                    vizType
                                                )
                                            }
                                        />
                                    </li>
                                )
                            })}
                        </ul>
                    </>
                )}
            </section>
            <SearchHorizontalDivider
                hasButton={!isLoading && query.hasNextPage}
                isLoading={query.isFetchingNextPage}
                onClick={query.fetchNextPage}
            />
        </>
    )
}
