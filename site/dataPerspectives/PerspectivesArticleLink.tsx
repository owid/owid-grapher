import { faArrowRight } from "@fortawesome/free-solid-svg-icons"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { type ArticleLinkDesign } from "./perspectivesArm.js"
import { type PerspectivePage } from "./perspectivePages.js"

/**
 * The next step after choosing a perspective: a link to an article that
 * discusses the chart. It comes in three designs, which differ in where the
 * link sits (see DataPerspectives) and how it is styled.
 */
export function PerspectivesArticleLink({
    article,
    design,
    onClick,
}: {
    article: PerspectivePage["article"]
    design: ArticleLinkDesign
    onClick: () => void
}) {
    return (
        <a
            className={`perspectives-article-link perspectives-article-link--${design}`}
            href={`/${article.slug}`}
            onClick={onClick}
        >
            <span className="perspectives-article-link__label">
                Read the full story
            </span>
            <span className="perspectives-article-link__title">
                {article.title}
                <FontAwesomeIcon
                    className="perspectives-article-link__icon"
                    icon={faArrowRight}
                />
            </span>
        </a>
    )
}
