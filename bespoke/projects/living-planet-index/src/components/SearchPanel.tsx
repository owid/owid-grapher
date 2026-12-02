import { memo, useId, useMemo, useState } from "react"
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

export const SearchPanel = memo(function SearchPanel({
    filters,
    openSpeciesName,
    input,
    availableGroups,
    suggestionIndex,
    dispatch,
}: {
    filters: Filters
    openSpeciesName: string | null
    input: string
    availableGroups: ReadonlySet<Group>
    suggestionIndex: SuggestionIndex
    dispatch: React.Dispatch<LivingPlanetAction>
}): React.ReactElement {
    const [chipOrder, setChipOrder] = useState<ChipKind[]>([])
    const [highlightedIndex, setHighlightedIndex] = useState<number | null>(
        null
    )
    const [isListOpen, setIsListOpen] = useState(false)
    const suggestionListId = useId()
    const chips = selectChips(filters, openSpeciesName, chipOrder)
    const chipKinds = chips.map((chip) => chip.kind)
    const suggestions = useMemo(
        () => buildSuggestions(suggestionIndex, input, filters),
        [suggestionIndex, input, filters]
    )
    const isSuggestionListOpen = isListOpen && suggestions.length > 0

    function changeInput(nextInput: string): void {
        dispatch({ type: "setSearchInput", searchInput: nextInput })
        setHighlightedIndex(null)
        setIsListOpen(true)
    }

    function commitText(): void {
        if (input.trim() === "") return
        dispatch({ type: "setTextFilter", text: input })
        setChipOrder(addChipKind(chipKinds, "text"))
    }

    function choosePlace(place: Place): void {
        dispatch({ type: "setPlaceFilter", place })
        setChipOrder(addChipKind(chipKinds, "place"))
    }

    function chooseSuggestion(suggestion: Suggestion): void {
        dispatchSuggestion(suggestion)
        setHighlightedIndex(null)
        setIsListOpen(false)
    }

    function dispatchSuggestion(suggestion: Suggestion): void {
        switch (suggestion.kind) {
            case "place":
                choosePlace(suggestion.place)
                return
            case "status":
                dispatch({ type: "setStatusFilter", status: suggestion.status })
                setChipOrder(addChipKind(chipKinds, "status"))
                return
            case "species":
                dispatch({
                    type: "chooseSpeciesSuggestion",
                    speciesIndex: suggestion.speciesIndex,
                })
                setChipOrder(addChipKind(chipKinds, "species"))
                return
        }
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
        setIsListOpen(false)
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
                onClear={clearSearchField}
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
})
