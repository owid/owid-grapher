import React, { useState } from "react"
import { PublicTagGraphArea } from "@ourworldindata/types"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faArrowRight } from "@fortawesome/free-solid-svg-icons"
import classnames from "clsx"
import { SiteNavigationTopic } from "./SiteNavigationTopic.js"

export const SiteNavigationTopics = ({
    tagGraph,
    onClose,
    className,
}: {
    tagGraph?: PublicTagGraphArea[]
    onClose: () => void
    className?: string
}) => {
    const [activeArea, setActiveArea] = useState<PublicTagGraphArea | null>(
        tagGraph?.[0] || null
    )

    const activeTopics = activeArea
        ? activeArea.topics.filter((topic) => topic.slug !== null)
        : []

    // calculate the number of 10 topic columns we need based on the number of topics
    const numTopicColumns = activeArea ? Math.ceil(activeTopics.length / 10) : 1

    const stopPropagation = (e: React.MouseEvent) => {
        e.stopPropagation()
    }

    return tagGraph ? (
        <div
            className={classnames("SiteNavigationTopics", className)}
            // hack: this is to make sure the overlay is closed when clicking
            // the - visually - empty space to the right of the topics menu. A
            // click on the overlay in this area looks like a click on the
            // overlay but is actually a click on the remaining grid columns of
            // the menu. We then need to use stopPropagation to prevent clicks
            // within the visible portion of the menu to bubble up and close the
            // menu (and the overlay).
            onClick={onClose}
        >
            <div className="categories" onClick={stopPropagation}>
                <div className="heading">Browse by topic</div>
                <ul>
                    {tagGraph.map((area) => (
                        <li key={area.id}>
                            <button
                                aria-label={`Toggle ${area.name} sub-menu`}
                                onClick={() => {
                                    setActiveArea(area)
                                }}
                                className={classnames({
                                    active: area === activeArea,
                                })}
                            >
                                <span>{area.name}</span>
                                <FontAwesomeIcon icon={faArrowRight} />
                            </button>
                        </li>
                    ))}
                </ul>
            </div>
            {activeArea && (
                <ul
                    className={classnames("topics", {
                        "columns-medium": numTopicColumns === 2,
                        "columns-large": numTopicColumns > 2,
                    })}
                    onClick={stopPropagation}
                >
                    {activeTopics.map((topic) => (
                        <SiteNavigationTopic key={topic.id} topic={topic} />
                    ))}
                </ul>
            )}
        </div>
    ) : null
}
