import type { Suggestion } from "../core/suggestionHelpers.js"
import { GroupIcon } from "./GroupIcon.js"
import { PlaceFlag, StatusCodes } from "./SearchIcons.js"

export function getSuggestionOptionId(listId: string, index: number): string {
    return `${listId}-option-${index}`
}

export function SuggestionList({
    id,
    suggestions,
    highlightedIndex,
    onHighlight,
    onChoose,
}: {
    id: string
    suggestions: readonly Suggestion[]
    highlightedIndex: number | null
    onHighlight: (index: number) => void
    onChoose: (suggestion: Suggestion) => void
}): React.ReactElement {
    return (
        <ul
            id={id}
            role="listbox"
            aria-label="Suggestions"
            className="living-planet-index-search__suggestions"
        >
            {suggestions.map((suggestion, index) => (
                <li
                    key={getSuggestionKey(suggestion)}
                    id={getSuggestionOptionId(id, index)}
                    role="option"
                    aria-selected={index === highlightedIndex}
                    className="living-planet-index-search__suggestion"
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => onHighlight(index)}
                    onClick={() => onChoose(suggestion)}
                >
                    <span className="living-planet-index-search__suggestion-label">
                        <span className="living-planet-index-search__suggestion-name">
                            {renderLabel(suggestion)}
                        </span>
                        <SuggestionIcon suggestion={suggestion} />
                        {suggestion.kind === "species" &&
                            suggestion.scientificName && (
                                <span className="living-planet-index-search__suggestion-scientific-name">
                                    {suggestion.scientificName}
                                </span>
                            )}
                    </span>
                    <span className="living-planet-index-search__suggestion-kind">
                        {getKindLabel(suggestion)}
                    </span>
                </li>
            ))}
        </ul>
    )
}

function SuggestionIcon({
    suggestion,
}: {
    suggestion: Suggestion
}): React.ReactElement | null {
    switch (suggestion.kind) {
        case "species":
            return (
                <span className="living-planet-index-search__suggestion-group">
                    <GroupIcon group={suggestion.group} />
                </span>
            )
        case "place":
            return <PlaceFlag place={suggestion.place} />
        case "status":
            return <StatusCodes status={suggestion.status} />
    }
}

function getSuggestionKey(suggestion: Suggestion): string {
    switch (suggestion.kind) {
        case "species":
            return `species-${suggestion.speciesIndex}`
        case "place":
            return `${suggestion.place.kind}-${suggestion.place.name}`
        case "status":
            return `status-${suggestion.status}`
    }
}

function getKindLabel(suggestion: Suggestion): string {
    switch (suggestion.kind) {
        case "species":
            return "Species"
        case "place":
            return suggestion.place.kind === "country" ? "Country" : "Region"
        case "status":
            return "Conservation status"
    }
}

function renderLabel({
    label,
    matchedIndexes,
}: Suggestion): React.ReactElement[] {
    const matched = new Set(matchedIndexes)
    const runs: { text: string; isMatched: boolean }[] = []
    for (let index = 0; index < label.length; index++) {
        const isMatched = matched.has(index)
        const lastRun = runs[runs.length - 1]
        if (lastRun?.isMatched === isMatched) lastRun.text += label[index]
        else runs.push({ text: label[index], isMatched })
    }
    return runs.map((run, index) =>
        run.isMatched ? (
            <strong key={index}>{run.text}</strong>
        ) : (
            <span key={index}>{run.text}</span>
        )
    )
}
