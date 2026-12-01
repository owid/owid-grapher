import { useRef } from "react"
import {
    faCircleXmark,
    faMagnifyingGlass,
    faXmark,
} from "@fortawesome/free-solid-svg-icons"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"

import type { ChipKind } from "../core/filterHelpers.js"
import type { Chip } from "../core/searchFieldHelpers.js"

export function SearchField({
    chips,
    input,
    onInputChange,
    onTextCommit,
    onChipRemove,
    onEscape,
    onReset,
}: {
    chips: readonly Chip[]
    input: string
    onInputChange: (input: string) => void
    onTextCommit: () => void
    onChipRemove: (kind: ChipKind) => void
    onEscape: () => void
    onReset: () => void
}): React.ReactElement {
    const inputRef = useRef<HTMLInputElement>(null)
    const hasChips = chips.length > 0

    function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>): void {
        if (event.key === "Enter") {
            onTextCommit()
        } else if (event.key === "Backspace" && input === "" && hasChips) {
            event.preventDefault()
            onChipRemove(chips[chips.length - 1].kind)
        } else if (event.key === "Escape" && (input !== "" || hasChips)) {
            event.stopPropagation()
            onEscape()
        }
    }

    return (
        <div className="living-planet-index-search__field">
            <FontAwesomeIcon
                icon={faMagnifyingGlass}
                className="living-planet-index-search__search-icon"
                aria-hidden
            />
            {chips.map((chip) => {
                const label = getChipLabel(chip)
                return (
                    <button
                        key={chip.kind}
                        type="button"
                        className="living-planet-index-search__chip"
                        aria-label={`Remove ${label}`}
                        onClick={() => {
                            onChipRemove(chip.kind)
                            inputRef.current?.focus()
                        }}
                    >
                        <span className="living-planet-index-search__chip-label">
                            {label}
                        </span>
                        <FontAwesomeIcon
                            icon={faXmark}
                            className="living-planet-index-search__chip-icon"
                            aria-hidden
                        />
                    </button>
                )
            })}
            <input
                ref={inputRef}
                type="search"
                autoComplete="off"
                className="living-planet-index-search__input"
                placeholder={
                    hasChips
                        ? "Search"
                        : "Search for a species, country or continent"
                }
                aria-label="Search"
                value={input}
                onChange={(event) => onInputChange(event.target.value)}
                onKeyDown={onKeyDown}
            />
            {(input !== "" || hasChips) && (
                <button
                    type="button"
                    className="living-planet-index-search__clear"
                    aria-label="Clear search"
                    title="Clear search"
                    onClick={() => {
                        onReset()
                        inputRef.current?.focus()
                    }}
                >
                    <FontAwesomeIcon icon={faCircleXmark} aria-hidden />
                </button>
            )}
        </div>
    )
}

function getChipLabel(chip: Chip): string {
    switch (chip.kind) {
        case "text":
            return `“${chip.text}”`
        case "place":
            return chip.place.name
    }
}
