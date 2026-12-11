import { ReactNode, useState } from "react"
import cx from "clsx"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
    faMagnifyingGlass,
    faMinus,
    faPlus,
} from "@fortawesome/free-solid-svg-icons"

/** Lists longer than this scroll inside their card */
const MAX_UNSCROLLED_ITEMS = 10

export function SearchInput({
    value,
    onChange,
    placeholder,
    className,
}: {
    value: string
    onChange: (value: string) => void
    placeholder: string
    className?: string
}) {
    return (
        <label className={cx("dataset-page__search", className)}>
            <FontAwesomeIcon
                className="dataset-page__search-icon"
                icon={faMagnifyingGlass}
            />
            <input
                className="dataset-page__search-input"
                type="search"
                value={value}
                placeholder={placeholder}
                aria-label={placeholder}
                onChange={(e) => onChange(e.target.value)}
            />
        </label>
    )
}

export function ExpandableRow({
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
            className={cx("dataset-page__row", {
                "dataset-page__row--open": isOpen,
            })}
        >
            <div className="dataset-page__row-header-wrapper">
                <button
                    type="button"
                    className="dataset-page__row-header"
                    aria-expanded={isOpen}
                    aria-controls={contentId}
                    onClick={() => setIsOpen(!isOpen)}
                >
                    <span className="dataset-page__row-text">
                        <span className="dataset-page__row-title">{title}</span>
                        {subtitle && (
                            <span className="dataset-page__row-subtitle">
                                {subtitle}
                            </span>
                        )}
                    </span>
                    <FontAwesomeIcon
                        className="dataset-page__row-icon"
                        icon={isOpen ? faMinus : faPlus}
                    />
                </button>
            </div>
            {isOpen && (
                <div id={contentId} className="dataset-page__row-content">
                    {children}
                </div>
            )}
        </li>
    )
}

/** A list in a white card. Long lists scroll inside the card. */
export function CardList({
    items,
    className,
}: {
    items: ReactNode[]
    className?: string
}) {
    const isScrollable = items.length > MAX_UNSCROLLED_ITEMS
    return (
        <div
            className={cx("dataset-page__card", className, {
                "dataset-page__card--scrollable": isScrollable,
            })}
        >
            <div
                className={cx({
                    "dataset-page__scroll-box": isScrollable,
                })}
            >
                <ul className="dataset-page__rows">{items}</ul>
            </div>
        </div>
    )
}

export function SectionWithSideHeading({
    heading,
    headingLevel = 3,
    id,
    isWide = false,
    children,
}: {
    heading: string
    headingLevel?: 2 | 3
    id?: string
    /** Lets the body take up two more columns, e.g. for a list of cards */
    isWide?: boolean
    children: ReactNode
}) {
    const Heading = headingLevel === 2 ? "h2" : "h3"
    return (
        <div className="dataset-page__side-section grid span-cols-12" id={id}>
            <Heading
                className={cx(
                    "dataset-page__side-heading span-cols-3 span-md-cols-12",
                    {
                        "dataset-page__side-heading--large": headingLevel === 2,
                    }
                )}
            >
                {heading}
            </Heading>
            <div
                className={cx(
                    "dataset-page__side-body col-start-4 col-md-start-1 span-md-cols-12",
                    isWide ? "span-cols-8" : "span-cols-6"
                )}
            >
                {children}
            </div>
        </div>
    )
}
