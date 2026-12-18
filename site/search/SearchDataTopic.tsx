import { faArrowRight } from "@fortawesome/free-solid-svg-icons"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import type { SearchChartHit } from "@ourworldindata/types"
import type { SearchResults } from "./queries.js"
import { useSearchContext } from "./SearchContext.js"
import { useSelectedRegionNames } from "./searchHooks.js"
import { SearchChartHitComponent } from "./SearchChartHitComponent.js"
import { formatResultCount } from "./searchUtils.js"

export const SearchDataTopic = ({
    result: { title, charts },
}: {
    result: {
        title: string
        charts: SearchResults<SearchChartHit>
    }
}) => {
    const {
        actions: { setTopic },
        analytics,
    } = useSearchContext()

    const selectedRegionNames = useSelectedRegionNames()

    if (charts.nbHits === 0) return null
    const titleLabel = title.replaceAll(" and ", " & ")

    function handleAddTopicClick() {
        setTopic(title)
        window.scrollTo({
            top: 0,
        })
    }

    function handleHitClick(
        hit: SearchChartHit,
        position: number,
        vizType?: string | null
    ) {
        analytics.logSearchResultClick(hit, {
            position,
            source: "ribbon",
            ribbonTag: title,
            vizType,
        })
    }

    return (
        <div className="search-data-topic col-start-2 span-cols-12 col-sm-start-2 span-sm-cols-13">
            <button
                className="search-data-topic__header-button"
                type="button"
                aria-label={`Add topic ${title} to filters`}
                onClick={handleAddTopicClick}
            >
                <div className="search-data-topic__header">
                    <h2>{titleLabel}</h2>
                    <span className="search-data-topic__hit-count">
                        {formatResultCount(
                            charts.nbHits ?? 0,
                            !!charts.isLowerBound,
                            "chart"
                        )}
                        <FontAwesomeIcon icon={faArrowRight} />
                    </span>
                </div>
            </button>
            <div className="search-data-topic-hits">
                <ul className="search-data-topic-list">
                    {charts.hits.map((hit, hitIndex) => (
                        <li className="search-data-topic-hit" key={hit.url}>
                            <SearchChartHitComponent
                                hit={hit}
                                variant={hitIndex === 0 ? "medium" : "small"}
                                onClick={(vizType) =>
                                    handleHitClick(hit, hitIndex + 1, vizType)
                                }
                                selectedRegionNames={selectedRegionNames}
                            />
                        </li>
                    ))}
                </ul>
            </div>
            <button
                className="search-data-topic__see-all-button"
                type="button"
                aria-label={`Add ${title} to filters`}
                onClick={handleAddTopicClick}
            >
                <span>See all charts on {titleLabel}</span>
                <FontAwesomeIcon icon={faArrowRight} />
            </button>
        </div>
    )
}
