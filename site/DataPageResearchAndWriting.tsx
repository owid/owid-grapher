import { useState } from "react"
import cx from "clsx"
import { faMinus, faPlus } from "@fortawesome/free-solid-svg-icons"
import { Button } from "@ourworldindata/components"
import {
    DataPageRelatedResearch,
    DEFAULT_THUMBNAIL_FILENAME,
} from "@ourworldindata/types"
import { formatAuthors } from "@ourworldindata/utils"
import { BAKED_BASE_URL } from "../settings/clientSettings.mjs"
import Image from "./gdocs/components/Image.js"
import { useImage } from "./gdocs/utils.js"

/** The section shows this many articles, and the rest on request */
const MAX_COLLAPSED_ITEMS = 6

/**
 * The "Related research and writing" section of data pages and dataset pages.
 * The articles come most viewed first.
 */
export default function DataPageResearchAndWriting({
    relatedResearch,
    showExcerpt = false,
    className,
    headingClassName,
}: {
    relatedResearch: Omit<DataPageRelatedResearch, "tags">[]
    showExcerpt?: boolean
    className?: string
    headingClassName?: string
}) {
    const [showAll, setShowAll] = useState(false)
    const items = showAll
        ? relatedResearch
        : relatedResearch.slice(0, MAX_COLLAPSED_ITEMS)
    return (
        <section className={cx("data-page-research-and-writing", className)}>
            <h2
                className={cx(
                    "data-page-research-and-writing__title",
                    headingClassName
                )}
                id="research-and-writing"
            >
                Related research and writing
            </h2>
            <div className="data-page-research-and-writing__items grid">
                {items.map((item) => (
                    <a
                        key={item.url}
                        href={item.url}
                        className="data-page-research-and-writing__item span-cols-4 span-lg-cols-6 span-sm-cols-12"
                    >
                        <Thumbnail filename={item.imageUrl} />
                        <div className="data-page-research-and-writing__item-text">
                            <h3 className="data-page-research-and-writing__item-title">
                                {item.title}
                            </h3>
                            {showExcerpt && item.excerpt && (
                                <p className="data-page-research-and-writing__item-excerpt">
                                    {item.excerpt}
                                </p>
                            )}
                            {item.authors.length > 0 && (
                                <p className="data-page-research-and-writing__item-authors">
                                    {formatAuthors(item.authors)}
                                </p>
                            )}
                        </div>
                    </a>
                ))}
            </div>
            {relatedResearch.length > MAX_COLLAPSED_ITEMS && (
                <Button
                    className="data-page-research-and-writing__expand-button"
                    theme="solid-light-blue"
                    icon={showAll ? faMinus : faPlus}
                    iconPosition="left"
                    text={
                        showAll
                            ? "Show fewer articles"
                            : `Show all ${relatedResearch.length} articles`
                    }
                    onClick={() => setShowAll(!showAll)}
                />
            )}
        </section>
    )
}

function Thumbnail({ filename }: { filename: string }) {
    // <Image> renders nothing for an image it can't serve
    const image = useImage(filename)
    if (!image?.cloudflareId) {
        return (
            <div className="data-page-research-and-writing__thumbnail">
                <img
                    src={`${BAKED_BASE_URL}/${DEFAULT_THUMBNAIL_FILENAME}`}
                    alt=""
                    loading="lazy"
                />
            </div>
        )
    }
    return (
        <Image
            className="data-page-research-and-writing__thumbnail"
            containerType="thumbnail"
            filename={filename}
            // Decorative: the card's title already names the link
            alt=""
            shouldLightbox={false}
        />
    )
}
