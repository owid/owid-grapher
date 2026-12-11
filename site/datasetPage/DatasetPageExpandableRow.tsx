import { ReactNode } from "react"
import cx from "clsx"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faMinus, faPlus } from "@fortawesome/free-solid-svg-icons"

export function DatasetPageExpandableRow({
    id,
    title,
    subtitle,
    isOpen,
    onToggle,
    children,
}: {
    id: string
    title: ReactNode
    subtitle?: ReactNode
    isOpen: boolean
    onToggle: (isOpen: boolean) => void
    children: ReactNode
}) {
    const contentId = `${id}-content`
    return (
        <li
            id={id}
            className={cx("dataset-page-expandable-row", {
                "dataset-page-expandable-row--open": isOpen,
            })}
        >
            <button
                type="button"
                className="dataset-page-expandable-row__header"
                aria-expanded={isOpen}
                aria-controls={contentId}
                onClick={() => onToggle(!isOpen)}
            >
                <span className="dataset-page-expandable-row__text">
                    <span className="dataset-page-expandable-row__title">
                        {title}
                    </span>
                    {subtitle && (
                        <span className="dataset-page-expandable-row__subtitle">
                            {subtitle}
                        </span>
                    )}
                </span>
                <FontAwesomeIcon
                    className="dataset-page-expandable-row__icon"
                    icon={isOpen ? faMinus : faPlus}
                />
            </button>
            {isOpen && (
                <div
                    id={contentId}
                    className="dataset-page-expandable-row__content"
                >
                    {children}
                </div>
            )}
        </li>
    )
}
