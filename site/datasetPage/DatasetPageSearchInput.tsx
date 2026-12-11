import cx from "clsx"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faMagnifyingGlass } from "@fortawesome/free-solid-svg-icons"

export function DatasetPageSearchInput({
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
        <label className={cx("dataset-page-search-input", className)}>
            <FontAwesomeIcon
                className="dataset-page-search-input__icon"
                icon={faMagnifyingGlass}
            />
            <input
                className="dataset-page-search-input__input"
                type="search"
                value={value}
                placeholder={placeholder}
                aria-label={placeholder}
                onChange={(e) => onChange(e.target.value)}
            />
        </label>
    )
}
