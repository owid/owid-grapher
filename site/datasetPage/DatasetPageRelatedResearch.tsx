import { useState } from "react"
import { faMinus, faPlus } from "@fortawesome/free-solid-svg-icons"
import { Button } from "@ourworldindata/components"
import { DatasetPageData } from "@ourworldindata/types"

/** The related research shows this many of its most viewed items, and the rest on request */
const MAX_RELATED_RESEARCH = 6

export function DatasetPageRelatedResearch({
    dataset,
}: {
    dataset: DatasetPageData
}) {
    const [showAll, setShowAll] = useState(false)
    if (dataset.relatedResearch.length === 0) return null
    // The items come most viewed first
    const items = showAll
        ? dataset.relatedResearch
        : dataset.relatedResearch.slice(0, MAX_RELATED_RESEARCH)
    return (
        <section className="dataset-page__section dataset-page-related-research dataset-page__section--bordered col-start-2 span-cols-12">
            <h2 className="dataset-page__section-title">
                Related research and writing
            </h2>
            <div className="dataset-page-related-research__items grid span-cols-12">
                {items.map((item) => (
                    <a
                        key={item.url}
                        href={item.url}
                        className="dataset-page-related-research__item span-cols-4 span-md-cols-6 span-sm-cols-12"
                    >
                        <img src={item.imageUrl} alt="" loading="lazy" />
                        <span>
                            <span className="dataset-page-related-research__item-title">
                                {item.title}
                            </span>
                            <span className="dataset-page-related-research__item-description">
                                {item.description}
                            </span>
                        </span>
                    </a>
                ))}
            </div>
            {dataset.relatedResearch.length > MAX_RELATED_RESEARCH && (
                <Button
                    className="dataset-page__expand-button"
                    theme="solid-light-blue"
                    icon={showAll ? faMinus : faPlus}
                    iconPosition="left"
                    text={
                        showAll
                            ? "Show fewer articles"
                            : `Show all ${dataset.relatedResearch.length} articles`
                    }
                    onClick={() => setShowAll(!showAll)}
                />
            )}
        </section>
    )
}
