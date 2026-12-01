import { useState } from "react"

import type { ChipKind, Filters } from "../core/filterHelpers.js"
import type { LivingPlanetAction } from "../core/livingPlanetReducer.js"
import { addChipKind, selectChips } from "../core/searchFieldHelpers.js"
import { SearchField } from "./SearchField.js"

export function SearchPanel({
    filters,
    dispatch,
}: {
    filters: Filters
    dispatch: React.Dispatch<LivingPlanetAction>
}): React.ReactElement {
    const [chipOrder, setChipOrder] = useState<ChipKind[]>([])
    const [input, setInput] = useState("")
    const chips = selectChips(filters, chipOrder)
    const chipKinds = chips.map((chip) => chip.kind)

    function commitText(): void {
        if (input.trim() === "") return
        dispatch({ type: "setTextFilter", text: input })
        setChipOrder(addChipKind(chipKinds, "text"))
        setInput("")
    }

    function removeChip(kind: ChipKind): void {
        dispatch({ type: "removeChip", kind })
        setChipOrder(chipKinds.filter((other) => other !== kind))
    }

    function clearSearchField(): void {
        dispatch({ type: "clearSearchField" })
        setChipOrder([])
        setInput("")
    }

    function reset(): void {
        dispatch({ type: "reset" })
        setChipOrder([])
        setInput("")
    }

    return (
        <div className="living-planet-index-search">
            <SearchField
                chips={chips}
                input={input}
                onInputChange={setInput}
                onTextCommit={commitText}
                onChipRemove={removeChip}
                onEscape={clearSearchField}
                onReset={reset}
            />
        </div>
    )
}
