import { ReactNode, useState } from "react"
import cx from "clsx"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faMinus, faPlus } from "@fortawesome/free-solid-svg-icons"

export function DatasetPageExpandableRow({
    id,
    contentId,
    title,
    subtitle,
    isOpen: isOpenControlled,
    onToggle,
    children,
}: {
    id?: string
    /** Must be stable between server and client render (not `useId`, since the
     * server renders the page shell around this tree but the client doesn't) */
    contentId: string
    title: ReactNode
    subtitle?: ReactNode
    /** Pass together with `onToggle` to control the row from outside */
    isOpen?: boolean
    onToggle?: (isOpen: boolean) => void
    children: ReactNode
}) {
    const [isOpenInternal, setIsOpenInternal] = useState(false)
    const isOpen = isOpenControlled ?? isOpenInternal
    const setIsOpen = (open: boolean): void => {
        if (onToggle) onToggle(open)
        else setIsOpenInternal(open)
    }
    return (
        <li
            id={id}
            className={cx("dataset-page-expandable-row", {
                "dataset-page-expandable-row--open": isOpen,
            })}
        >
            <div className="dataset-page-expandable-row__header-wrapper">
                <button
                    type="button"
                    className="dataset-page-expandable-row__header"
                    aria-expanded={isOpen}
                    aria-controls={contentId}
                    onClick={() => setIsOpen(!isOpen)}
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
            </div>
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
