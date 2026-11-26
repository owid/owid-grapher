import { faArrowRight } from "@fortawesome/free-solid-svg-icons"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { type NextStepDesign } from "./perspectivesArm.js"
import { type PerspectiveArticle } from "./perspectivePages.js"

/**
 * The next step after choosing a perspective: a link to an article that
 * goes deeper on it. It comes in several designs, which differ in where the
 * link sits (see DataPerspectives) and how it is styled.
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
    return (
        <a
            className={`perspectives-next-step perspectives-next-step--${design}`}
            href={`/${article.slug}`}
            onClick={onClick}
        >
            <span className="perspectives-next-step__label">
                Read the full story
            </span>
            <span className="perspectives-next-step__title">
                {article.title}
                <FontAwesomeIcon
                    className="perspectives-next-step__icon"
                    icon={faArrowRight}
                />
            </span>
        </a>
    )
}
