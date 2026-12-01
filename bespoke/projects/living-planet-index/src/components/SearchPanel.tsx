import { useId, useMemo, useState } from "react"
import cx from "clsx"

import type { ChipKind, Filters, Place } from "../core/filterHelpers.js"
import type { Group } from "../core/livingPlanetDataHelpers.js"
import type { LivingPlanetAction } from "../core/livingPlanetReducer.js"
import { addChipKind, selectChips } from "../core/searchFieldHelpers.js"
import {
    buildSuggestions,
    findExactPlace,
    type Suggestion,
    type SuggestionIndex,
} from "../core/suggestionHelpers.js"
import { GroupButtons } from "./GroupButtons.js"
import { SearchField } from "./SearchField.js"
import { getSuggestionOptionId, SuggestionList } from "./SuggestionList.js"

export function SearchPanel({
    filters,
    availableGroups,
    suggestionIndex,
    dispatch,
}: {
    filters: Filters
    availableGroups: ReadonlySet<Group>
    suggestionIndex: SuggestionIndex
    dispatch: React.Dispatch<LivingPlanetAction>
}): React.ReactElement {
    const [chipOrder, setChipOrder] = useState<ChipKind[]>([])
    const [input, setInput] = useState("")
    const [highlightedIndex, setHighlightedIndex] = useState<number | null>(
        null
    )
    const [isListOpen, setIsListOpen] = useState(false)
    const suggestionListId = useId()
    const chips = selectChips(filters, chipOrder)
    const chipKinds = chips.map((chip) => chip.kind)
    const suggestions = useMemo(
        () => buildSuggestions(suggestionIndex, input, filters),
        [suggestionIndex, input, filters]
    )
    const isSuggestionListOpen = isListOpen && suggestions.length > 0

    function changeInput(nextInput: string): void {
        setInput(nextInput)
        setHighlightedIndex(null)
        setIsListOpen(true)
    }

    function commitText(): void {
        if (input.trim() === "") return
        dispatch({ type: "setTextFilter", text: input })
        setChipOrder(addChipKind(chipKinds, "text"))
        setInput("")
    }

    function choosePlace(place: Place): void {
        dispatch({ type: "setPlaceFilter", place })
        setChipOrder(addChipKind(chipKinds, "place"))
        setInput("")
    }

    function chooseSuggestion(suggestion: Suggestion): void {
        if (suggestion.kind === "place") choosePlace(suggestion.place)
        else setInput("")
        setHighlightedIndex(null)
        setIsListOpen(false)
    }

    function onEnter(): void {
        if (isSuggestionListOpen && highlightedIndex !== null) {
            chooseSuggestion(suggestions[highlightedIndex])
            return
        }
        const exactPlace = findExactPlace(suggestionIndex, input)
        if (exactPlace) choosePlace(exactPlace)
        else commitText()
    }

    function onArrowDown(): void {
        if (!isSuggestionListOpen) return
        setHighlightedIndex(
            highlightedIndex === null
                ? 0
                : Math.min(highlightedIndex + 1, suggestions.length - 1)
        )
    }

    function onArrowUp(): void {
        if (!isSuggestionListOpen || highlightedIndex === null) return
        setHighlightedIndex(
            highlightedIndex === 0 ? null : highlightedIndex - 1
        )
    }

    function removeChip(kind: ChipKind): void {
        dispatch({ type: "removeChip", kind })
        setChipOrder(chipKinds.filter((other) => other !== kind))
    }

    function clearSearchField(): void {
        dispatch({ type: "clearSearchField" })
        setChipOrder([])
        setInput("")
        setIsListOpen(false)
    }

    function reset(): void {
        dispatch({ type: "reset" })
        setChipOrder([])
        setInput("")
    }

    return (
        <div
            className={cx("living-planet-index-search", {
                "living-planet-index-search--open": isSuggestionListOpen,
            })}
            onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget))
                    setIsListOpen(false)
            }}
        >
            <SearchField
                chips={chips}
                input={input}
                onInputChange={changeInput}
                onEnter={onEnter}
                onArrowDown={onArrowDown}
                onArrowUp={onArrowUp}
                onFocus={() => setIsListOpen(true)}
                onChipRemove={removeChip}
                onEscape={clearSearchField}
                onReset={reset}
                suggestionListId={suggestionListId}
                isSuggestionListOpen={isSuggestionListOpen}
                activeSuggestionId={
                    isSuggestionListOpen && highlightedIndex !== null
                        ? getSuggestionOptionId(
                              suggestionListId,
                              highlightedIndex
                          )
                        : undefined
                }
            />
            {isSuggestionListOpen ? (
                <SuggestionList
                    id={suggestionListId}
                    suggestions={suggestions}
                    highlightedIndex={highlightedIndex}
                    onHighlight={setHighlightedIndex}
                    onChoose={chooseSuggestion}
                />
            ) : (
                <GroupButtons
                    filters={filters}
                    availableGroups={availableGroups}
                    onGroupSelect={(group) =>
                        dispatch({ type: "setGroupFilter", group })
                    }
                />
            )}
        </div>
    )
}
