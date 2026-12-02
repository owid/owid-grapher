import { FuzzySearch } from "@ourworldindata/utils"

import {
    foldForSearch,
    formatStatusLabel,
    getStatusCategories,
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
    speciesCount: number
    species: readonly IndexedSpecies[]
    speciesFuzzySearch: FuzzySearch<IndexedSpecies>
    places: readonly IndexedPlace[]
    statuses: readonly IndexedStatus[]
    speciesStatuses: readonly (RedListCategory | null)[]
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

    return {
        populations: metadata.populations,
        speciesCount: metadata.species.length,
        species,
        speciesFuzzySearch: FuzzySearch.withKey(
            species,
            (entry) => entry.foldedLabel
        ),
        places: [...placesByKey.values()],
        statuses: STATUS_FILTERS.map((status) => ({
            status,
            foldedLabel: foldQuery(formatStatusLabel(status)),
        })),
        speciesStatuses: metadata.species.map(
            (entry) => entry.redListStatus?.category ?? null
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
    const speciesPopulationCounts = countSpeciesPopulations(index, filters)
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
    return buildFuzzySpeciesSuggestions(index, query, speciesPopulationCounts)
}

export function findExactPlace(
    index: SuggestionIndex,
    input: string
): Place | null {
    const query = foldQuery(input)
    if (query === "") return null
    return (
        index.places.find((entry) => entry.foldedLabel === query)?.place ?? null
    )
}

function countSpeciesPopulations(
    index: SuggestionIndex,
    filters: Filters
): Int32Array {
    const counts = new Int32Array(index.speciesCount)
    for (const population of index.populations) {
        if (isInPlace(population, filters.place))
            counts[population.speciesIndex]++
    }
    // A count of zero keeps the chosen species out of the suggestions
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
    const suggestions: Suggestion[] = []
    for (const result of index.speciesFuzzySearch.searchResults(query)) {
        const entries = index.speciesFuzzySearch.datamap[result.target] ?? []
        for (const entry of entries) {
            if (populationCounts[entry.speciesIndex] === 0) continue
            suggestions.push(toSpeciesSuggestion(entry, result.indexes))
            if (suggestions.length === MAX_SPECIES_SUGGESTIONS)
                return suggestions
        }
    }
    return suggestions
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
        .map(({ entry, match }) => ({
            kind: "place",
            place: entry.place,
            label: entry.place.name,
            matchedIndexes: match.matchedIndexes,
        }))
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
    const categoriesInPlace = findCategoriesInPlace(index, filters.place)
    return matched
        .filter(({ entry }) =>
            getStatusCategories(entry.status).some((category) =>
                categoriesInPlace.has(category)
            )
        )
        .sort((a, b) => TIER_RANKS[a.match.tier] - TIER_RANKS[b.match.tier])
        .slice(0, MAX_STATUS_SUGGESTIONS)
        .map(({ entry, match }) => ({
            kind: "status",
            status: entry.status,
            label: formatStatusLabel(entry.status),
            matchedIndexes: match.matchedIndexes,
        }))
}

function findCategoriesInPlace(
    index: SuggestionIndex,
    place: Place | null
): Set<RedListCategory> {
    const categories = new Set<RedListCategory>()
    for (const population of index.populations) {
        const category = index.speciesStatuses[population.speciesIndex]
        if (category && isInPlace(population, place)) categories.add(category)
    }
    return categories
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
        if (/[^\p{L}\p{N}]/u.test(foldedLabel[firstIndex - 1]))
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

function range(start: number, length: number): number[] {
    return Array.from({ length }, (_, offset) => start + offset)
}
