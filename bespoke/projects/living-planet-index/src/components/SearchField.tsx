import { useRef } from "react"
import {
    faCircleXmark,
    faMagnifyingGlass,
    faXmark,
} from "@fortawesome/free-solid-svg-icons"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"

import {
    formatStatusLabel,
    getStatusCategories,
    type ChipKind,
    type Place,
    type StatusFilter,
} from "../core/filterHelpers.js"
import { getFlagUrl, type Chip } from "../core/searchFieldHelpers.js"

export function SearchField({
    chips,
    input,
    onInputChange,
    onEnter,
    onArrowDown,
    onArrowUp,
    onFocus,
    onChipRemove,
    onClear,
    suggestionListId,
    isSuggestionListOpen,
    activeSuggestionId,
}: {
    chips: readonly Chip[]
    input: string
    onInputChange: (input: string) => void
    onEnter: () => void
    onArrowDown: () => void
    onArrowUp: () => void
    onFocus: () => void
    onChipRemove: (kind: ChipKind) => void
    onClear: () => void
    suggestionListId: string
    isSuggestionListOpen: boolean
    activeSuggestionId: string | undefined
}): React.ReactElement {
    const inputRef = useRef<HTMLInputElement>(null)
    const hasChips = chips.length > 0

    function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>): void {
        if (event.nativeEvent.isComposing) return
        if (event.key === "Enter") {
            onEnter()
        } else if (event.key === "ArrowDown") {
            event.preventDefault()
            onArrowDown()
        } else if (event.key === "ArrowUp") {
            event.preventDefault()
            onArrowUp()
        } else if (event.key === "Backspace" && input === "" && hasChips) {
            event.preventDefault()
            onChipRemove(chips[chips.length - 1].kind)
        } else if (event.key === "Escape" && (input !== "" || hasChips)) {
            event.stopPropagation()
            onClear()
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
                        <span className="living-planet-index-search__chip-name">
                            {chip.kind === "place" && (
                                <ChipFlag place={chip.place} />
                            )}
                            {chip.kind === "status" && (
                                <ChipStatusCodes status={chip.status} />
                            )}
                            <span className="living-planet-index-search__chip-label">
                                {label}
                            </span>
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
                role="combobox"
                aria-expanded={isSuggestionListOpen}
                aria-controls={suggestionListId}
                aria-autocomplete="list"
                aria-activedescendant={activeSuggestionId}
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
                onFocus={onFocus}
            />
            {(input !== "" || hasChips) && (
                <button
                    type="button"
                    className="living-planet-index-search__clear"
                    aria-label="Clear search"
                    title="Clear search"
                    onClick={() => {
                        onClear()
                        inputRef.current?.focus()
                    }}
                >
                    <FontAwesomeIcon icon={faCircleXmark} aria-hidden />
                </button>
            )}
        </div>
    )
}

function ChipFlag({ place }: { place: Place }): React.ReactElement | null {
    const flagUrl = getFlagUrl(place)
    if (!flagUrl) return null
    return (
        <img
            src={flagUrl}
            alt=""
            className="living-planet-index-search__chip-flag"
        />
    )
}

function ChipStatusCodes({
    status,
}: {
    status: StatusFilter
}): React.ReactElement {
    return (
        <span className="living-planet-index-search__chip-codes" aria-hidden>
            {getStatusCategories(status).map((category) => (
                <span
                    key={category}
                    className="red-list-badge"
                    data-category={category}
                >
                    <span className="red-list-badge__code">{category}</span>
                </span>
            ))}
        </span>
    )
}

function getChipLabel(chip: Chip): string {
    switch (chip.kind) {
        case "text":
            return `“${chip.text}”`
        case "place":
            return chip.place.name
        case "status":
            return formatStatusLabel(chip.status)
        case "species":
            return chip.name
    }
}
