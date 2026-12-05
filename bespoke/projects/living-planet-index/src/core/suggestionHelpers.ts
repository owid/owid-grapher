import { FuzzySearch } from "@ourworldindata/utils"

import {
    foldForSearch,
    formatStatusLabel,
    getStatusCategories,
    matchesStatus,
    type Filters,
    type Place,
    type StatusFilter,
} from "./filterHelpers.js"
import { getSpeciesName } from "./populationHelpers.js"
import {
    RED_LIST_CATEGORIES,
    type Group,
    type LivingPlanetMetadata,
    type Population,
    type RedListCategory,
    type Species,
} from "./livingPlanetDataHelpers.js"

export type Suggestion = (
    | {
          kind: "species"
          speciesIndex: number
          scientificName: string | null
          group: Group
      }
    | { kind: "place"; place: Place }
    | { kind: "status"; status: StatusFilter }
) & {
    label: string
    matchedIndexes: readonly number[]
}

type MatchTier = "exact" | "wordStartsWith" | "anywhere"

interface Match {
    tier: MatchTier
    matchedIndexes: readonly number[]
}

interface IndexedSpecies {
    speciesIndex: number
    label: string
    foldedLabel: string
    scientificName: string | null
    group: Group
}

interface IndexedPlace {
    place: Place
    foldedLabel: string
    populationCount: number
}

interface IndexedStatus {
    status: StatusFilter
    foldedLabel: string
}

export interface SuggestionIndex {
    populations: readonly Population[]
    sourceSpecies: readonly Species[]
    species: readonly IndexedSpecies[]
    speciesFuzzySearch: FuzzySearch<IndexedSpecies>
    places: readonly IndexedPlace[]
    placeFuzzySearch: FuzzySearch<IndexedPlace>
    statuses: readonly IndexedStatus[]
    statusFuzzySearch: FuzzySearch<IndexedStatus>
    categoriesInData: ReadonlySet<RedListCategory>
}

const MAX_SPECIES_SUGGESTIONS = 4
const MAX_PLACE_SUGGESTIONS = 2
const MAX_STATUS_SUGGESTIONS = 2

const STATUS_FILTERS: readonly StatusFilter[] = [
    "threatened",
    ...RED_LIST_CATEGORIES.filter((category) => category !== "DD"),
]
const MIN_INPUT_LENGTH = 2

const TIER_RANKS: Record<MatchTier, number> = {
    exact: 0,
    wordStartsWith: 1,
    anywhere: 2,
}

export function buildSuggestionIndex(
    metadata: LivingPlanetMetadata
): SuggestionIndex {
    const foldedLabels = metadata.species.map((entry) =>
        foldQuery(getSpeciesName(entry))
    )
    const labelCounts = new Map<string, number>()
    for (const foldedLabel of foldedLabels)
        labelCounts.set(foldedLabel, (labelCounts.get(foldedLabel) ?? 0) + 1)
    const species = metadata.species
        .map((entry, speciesIndex) => {
            const foldedLabel = foldedLabels[speciesIndex]
            const isLabelShared = (labelCounts.get(foldedLabel) ?? 0) > 1
            return {
                speciesIndex,
                label: getSpeciesName(entry),
                foldedLabel,
                scientificName: isLabelShared ? entry.scientificName : null,
                group: entry.group,
            }
        })
        .filter((entry) => entry.foldedLabel !== "")

    const regionNames = new Set(
        metadata.populations.map((population) => population.region)
    )
    const placesByKey = new Map<string, IndexedPlace>()
    for (const population of metadata.populations) {
        for (const kind of ["country", "region"] as const) {
            const name = population[kind]
            if (kind === "country" && regionNames.has(name)) continue
            const key = getPlaceKey({ kind, name })
            let entry = placesByKey.get(key)
            if (!entry) {
                entry = {
                    place: { kind, name },
                    foldedLabel: foldQuery(name),
                    populationCount: 0,
                }
                placesByKey.set(key, entry)
            }
            entry.populationCount++
        }
    }

    const places = [...placesByKey.values()]
    const statuses = STATUS_FILTERS.map((status) => ({
        status,
        foldedLabel: foldQuery(formatStatusLabel(status)),
    }))
    return {
        populations: metadata.populations,
        sourceSpecies: metadata.species,
        species,
        speciesFuzzySearch: FuzzySearch.withKey(
            species,
            (entry) => entry.foldedLabel
        ),
        places,
        placeFuzzySearch: FuzzySearch.withKey(
            places,
            (entry) => entry.foldedLabel
        ),
        statuses,
        statusFuzzySearch: FuzzySearch.withKey(
            statuses,
            (entry) => entry.foldedLabel
        ),
        categoriesInData: new Set(
            metadata.species
                .map((entry) => entry.redListStatus?.category)
                .filter((category) => category !== undefined)
        ),
    }
}

export function buildSuggestions(
    index: SuggestionIndex,
    input: string,
    filters: Filters
): Suggestion[] {
    if (input.trim().length < MIN_INPUT_LENGTH) return []
    const query = foldQuery(input)
    const speciesPopulationCounts = countSpeciesPopulationsInScope(
        index,
        filters
    )
    const suggestions = [
        ...buildLiteralSpeciesSuggestions(
            index,
            query,
            speciesPopulationCounts
        ),
        ...buildPlaceSuggestions(index, query, filters),
        ...buildStatusSuggestions(index, query, filters),
    ]
    if (suggestions.length > 0) return suggestions
    return [
        ...buildFuzzySpeciesSuggestions(index, query, speciesPopulationCounts),
        ...buildFuzzyPlaceSuggestions(index, query, filters),
        ...buildFuzzyStatusSuggestions(index, query, filters),
    ]
}

/** The one species, place or status whose name is the typed text, if exactly one is; species only from under the pills */
export function findExactSuggestion(
    index: SuggestionIndex,
    input: string,
    filters: Filters
): Suggestion | null {
    const query = foldQuery(input)
    if (query === "") return null
    const speciesPopulationCounts = countSpeciesPopulationsInScope(
        index,
        filters
    )
    const isExact = (entry: { foldedLabel: string }): boolean =>
        entry.foldedLabel === query
    const fullMatch = range(0, query.length)
    const matches = [
        ...index.species
            .filter(
                (entry) =>
                    isExact(entry) &&
                    speciesPopulationCounts[entry.speciesIndex] > 0
            )
            .map((entry) => toSpeciesSuggestion(entry, fullMatch)),
        ...index.places
            .filter(isExact)
            .map((entry) => toPlaceSuggestion(entry, fullMatch)),
        ...index.statuses
            .filter(isExact)
            .map((entry) => toStatusSuggestion(entry, fullMatch)),
    ]
    return matches.length === 1 ? matches[0] : null
}

/** Populations per species under the place, group and status pills, and zero for the pinned species */
function countSpeciesPopulationsInScope(
    index: SuggestionIndex,
    filters: Filters
): Int32Array {
    const counts = new Int32Array(index.sourceSpecies.length)
    for (const population of index.populations) {
        if (
            isInPlace(population, filters.place) &&
            (filters.group === null || population.group === filters.group) &&
            matchesStatus(
                index.sourceSpecies[population.speciesIndex],
                filters.status
            )
        )
            counts[population.speciesIndex]++
    }
    if (filters.species) counts[filters.species.speciesIndex] = 0
    return counts
}

function buildLiteralSpeciesSuggestions(
    index: SuggestionIndex,
    query: string,
    populationCounts: Int32Array
): Suggestion[] {
    const ranked: { entry: IndexedSpecies; match: Match }[] = []
    for (const entry of index.species) {
        if (populationCounts[entry.speciesIndex] === 0) continue
        const match = rankFoldedMatch(entry.foldedLabel, query)
        if (match) ranked.push({ entry, match })
    }
    return ranked
        .sort(
            (a, b) =>
                TIER_RANKS[a.match.tier] - TIER_RANKS[b.match.tier] ||
                populationCounts[b.entry.speciesIndex] -
                    populationCounts[a.entry.speciesIndex] ||
                a.entry.label.localeCompare(b.entry.label)
        )
        .slice(0, MAX_SPECIES_SUGGESTIONS)
        .map(({ entry, match }) =>
            toSpeciesSuggestion(entry, match.matchedIndexes)
        )
}

function buildFuzzySpeciesSuggestions(
    index: SuggestionIndex,
    query: string,
    populationCounts: Int32Array
): Suggestion[] {
    return findFuzzyMatches(
        index.speciesFuzzySearch,
        query,
        (entry) => populationCounts[entry.speciesIndex] > 0,
        MAX_SPECIES_SUGGESTIONS
    ).map(({ entry, matchedIndexes }) =>
        toSpeciesSuggestion(entry, matchedIndexes)
    )
}

function buildFuzzyPlaceSuggestions(
    index: SuggestionIndex,
    query: string,
    filters: Filters
): Suggestion[] {
    return findFuzzyMatches(
        index.placeFuzzySearch,
        query,
        (entry, matchedIndexes) =>
            entry.place.name !== filters.place?.name &&
            startsAtWord(entry.foldedLabel, matchedIndexes),
        MAX_PLACE_SUGGESTIONS
    ).map(({ entry, matchedIndexes }) =>
        toPlaceSuggestion(entry, matchedIndexes)
    )
}

function buildFuzzyStatusSuggestions(
    index: SuggestionIndex,
    query: string,
    filters: Filters
): Suggestion[] {
    return findFuzzyMatches(
        index.statusFuzzySearch,
        query,
        (entry, matchedIndexes) =>
            entry.status !== filters.status &&
            hasCategoryIn(entry.status, index.categoriesInData) &&
            startsAtWord(entry.foldedLabel, matchedIndexes),
        MAX_STATUS_SUGGESTIONS
    ).map(({ entry, matchedIndexes }) =>
        toStatusSuggestion(entry, matchedIndexes)
    )
}

function findFuzzyMatches<Entry>(
    fuzzySearch: FuzzySearch<Entry>,
    query: string,
    isOffered: (entry: Entry, matchedIndexes: readonly number[]) => boolean,
    maxCount: number
): { entry: Entry; matchedIndexes: readonly number[] }[] {
    const matches: { entry: Entry; matchedIndexes: readonly number[] }[] = []
    for (const result of fuzzySearch.searchResults(query)) {
        for (const entry of fuzzySearch.datamap[result.target] ?? []) {
            if (!isOffered(entry, result.indexes)) continue
            matches.push({ entry, matchedIndexes: result.indexes })
            if (matches.length === maxCount) return matches
        }
    }
    return matches
}

function buildPlaceSuggestions(
    index: SuggestionIndex,
    query: string,
    filters: Filters
): Suggestion[] {
    const matched: { entry: IndexedPlace; match: Match }[] = []
    for (const entry of index.places) {
        if (entry.place.name === filters.place?.name) continue
        const match = rankFoldedMatch(entry.foldedLabel, query)
        if (match && match.tier !== "anywhere") matched.push({ entry, match })
    }
    return matched
        .sort(
            (a, b) =>
                TIER_RANKS[a.match.tier] - TIER_RANKS[b.match.tier] ||
                b.entry.populationCount - a.entry.populationCount ||
                a.entry.place.name.localeCompare(b.entry.place.name)
        )
        .slice(0, MAX_PLACE_SUGGESTIONS)
        .map(({ entry, match }) =>
            toPlaceSuggestion(entry, match.matchedIndexes)
        )
}

function buildStatusSuggestions(
    index: SuggestionIndex,
    query: string,
    filters: Filters
): Suggestion[] {
    const matched: { entry: IndexedStatus; match: Match }[] = []
    for (const entry of index.statuses) {
        if (entry.status === filters.status) continue
        const match = rankFoldedMatch(entry.foldedLabel, query)
        if (match && match.tier !== "anywhere") matched.push({ entry, match })
    }
    if (matched.length === 0) return []
    return matched
        .filter(({ entry }) =>
            hasCategoryIn(entry.status, index.categoriesInData)
        )
        .sort((a, b) => TIER_RANKS[a.match.tier] - TIER_RANKS[b.match.tier])
        .slice(0, MAX_STATUS_SUGGESTIONS)
        .map(({ entry, match }) =>
            toStatusSuggestion(entry, match.matchedIndexes)
        )
}

function startsAtWord(
    foldedLabel: string,
    matchedIndexes: readonly number[]
): boolean {
    const firstIndex = Math.min(...matchedIndexes)
    return firstIndex === 0 || isWordBreak(foldedLabel[firstIndex - 1])
}

function hasCategoryIn(
    status: StatusFilter,
    categories: ReadonlySet<RedListCategory>
): boolean {
    return getStatusCategories(status).some((category) =>
        categories.has(category)
    )
}

function toSpeciesSuggestion(
    entry: IndexedSpecies,
    matchedIndexes: readonly number[]
): Suggestion {
    return {
        kind: "species",
        speciesIndex: entry.speciesIndex,
        scientificName: entry.scientificName,
        group: entry.group,
        label: entry.label,
        matchedIndexes,
    }
}

function toPlaceSuggestion(
    entry: IndexedPlace,
    matchedIndexes: readonly number[]
): Suggestion {
    return {
        kind: "place",
        place: entry.place,
        label: entry.place.name,
        matchedIndexes,
    }
}

function toStatusSuggestion(
    entry: IndexedStatus,
    matchedIndexes: readonly number[]
): Suggestion {
    return {
        kind: "status",
        status: entry.status,
        label: formatStatusLabel(entry.status),
        matchedIndexes,
    }
}

function getPlaceKey(place: Place): string {
    return `${place.kind}:${place.name}`
}

function isInPlace(population: Population, place: Place | null): boolean {
    return place === null || population[place.kind] === place.name
}

function foldQuery(text: string): string {
    return foldForSearch(text).replace(/\s+/g, " ").trim()
}

function rankFoldedMatch(
    foldedLabel: string,
    foldedQuery: string
): Match | null {
    if (foldedQuery === "") return null
    if (foldedLabel === foldedQuery)
        return { tier: "exact", matchedIndexes: range(0, foldedQuery.length) }
    if (foldedLabel.startsWith(foldedQuery))
        return {
            tier: "wordStartsWith",
            matchedIndexes: range(0, foldedQuery.length),
        }

    let firstIndex = foldedLabel.indexOf(foldedQuery)
    if (firstIndex === -1) return null
    const anywhereIndex = firstIndex
    while (firstIndex !== -1) {
        if (isWordBreak(foldedLabel[firstIndex - 1]))
            return {
                tier: "wordStartsWith",
                matchedIndexes: range(firstIndex, foldedQuery.length),
            }
        firstIndex = foldedLabel.indexOf(foldedQuery, firstIndex + 1)
    }
    return {
        tier: "anywhere",
        matchedIndexes: range(anywhereIndex, foldedQuery.length),
    }
}

function isWordBreak(character: string): boolean {
    return /[^\p{L}\p{N}]/u.test(character)
}

function range(start: number, length: number): number[] {
    return Array.from({ length }, (_, offset) => start + offset)
}
