import cx from "clsx"
import { MinimalTag } from "@ourworldindata/utils"

/** The "Related topic pages:" chips in a standalone page's footer. */
export default function RelatedTopicsList({
    tags,
    className,
}: {
    tags?: MinimalTag[]
    className?: string
}) {
    // A tag without a slug has no topic page to link to.
    const topicTags = tags?.filter((tag) => tag.slug) ?? []
    if (!topicTags.length) return null
    return (
        <div className={cx(className, "related-topics")}>
            <p className="body-3-regular">Related topic pages:</p>
            <ul>
                {topicTags.map((tag) => (
                    <li key={tag.name}>
                        <a href={`/${tag.slug}`}>{tag.name}</a>
                    </li>
                ))}
            </ul>
        </div>
    )
}
