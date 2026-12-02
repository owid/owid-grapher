import type { Suggestion } from "../core/suggestionHelpers.js"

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
                        {renderLabel(suggestion)}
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

function getSuggestionKey(suggestion: Suggestion): string {
    return suggestion.kind === "species"
        ? `species-${suggestion.speciesIndex}`
        : `${suggestion.place.kind}-${suggestion.place.name}`
}

function getKindLabel(suggestion: Suggestion): string {
    if (suggestion.kind === "species") return "Species"
    return suggestion.place.kind === "country" ? "Country" : "Region"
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
