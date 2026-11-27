import { faArrowRight } from "@fortawesome/free-solid-svg-icons"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { formatAuthors } from "@ourworldindata/utils"
import { isInlineNextStep, type NextStepDesign } from "./perspectivesArm.js"
import { type PerspectiveArticle } from "./perspectivePages.js"

const NEXT_STEP_LABEL = "Dig deeper"

/**
 * The next step after choosing a perspective: a link to an article that
 * goes deeper on it. It comes in several designs, which differ in where the
 * link sits (see DataPerspectives) and how much of the article it shows.
 */
export function PerspectivesNextStep({
    article,
    design,
    onClick,
}: {
    article: PerspectiveArticle
    design: NextStepDesign
    onClick: () => void
}) {
    const hasDetail = design === "in-dp-detail"
    return (
        <a
            className={`perspectives-next-step perspectives-next-step--${design}`}
            href={`/${article.slug}`}
            onClick={onClick}
        >
            {isInlineNextStep(design) && (
                // An arrow that turns down and right: the link follows from
                // the perspective above it
                <svg
                    className="perspectives-next-step__branch"
                    viewBox="0 0 16 16"
                    width={16}
                    height={16}
                    aria-hidden="true"
                >
                    <path
                        d="M3.5 1.5v7.5h9M9.5 6l3 3-3 3"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={1.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
            )}
            <span className="perspectives-next-step__text">
                <span className="perspectives-next-step__label">
                    {NEXT_STEP_LABEL}
                </span>
                <span className="perspectives-next-step__title">
                    {article.title}
                    <FontAwesomeIcon
                        className="perspectives-next-step__icon"
                        icon={faArrowRight}
                    />
                </span>
                {hasDetail && !!article.authors?.length && (
                    <span className="perspectives-next-step__byline">
                        By {formatAuthors(article.authors)}
                    </span>
                )}
                {hasDetail && article.excerpt && (
                    <span className="perspectives-next-step__excerpt">
                        {article.excerpt}
                    </span>
                )}
            </span>
        </a>
    )
}
