import type { Group, Population, Species } from "./livingPlanetDataHelpers.js"

export interface Place {
    kind: "country" | "region"
    name: string
}

export interface Filters {
    text: string
    place: Place | null
    group: Group | null
}

export type ChipKind = "text" | "place"

export const NO_FILTERS: Filters = { text: "", place: null, group: null }

export function matchesFilters(
    population: Pick<Population, "group" | "country" | "region">,
    species: Pick<Species, "commonName">,
    filters: Filters
): boolean {
    return (
        matchesText(species, filters.text) &&
        matchesPlace(population, filters.place) &&
        matchesGroup(population, filters.group)
    )
}

export function selectShownPopulationMask(
    populations: readonly Population[],
    species: readonly Species[],
    filters: Filters
): boolean[] {
    return populations.map((population) =>
        matchesFilters(population, species[population.speciesIndex], filters)
    )
}

function matchesText(
    species: Pick<Species, "commonName">,
    text: string
): boolean {
    const words = foldForSearch(text)
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean)
    if (words.length === 0) return true
    const commonName = foldForSearch(species.commonName)
    const nameWithSpaces = commonName.replace(/[^\p{L}\p{N}]+/gu, " ")
    const nameWithoutPunctuation = commonName.replace(/[^\p{L}\p{N}\s]+/gu, "")
    return words.every(
        (word) =>
            nameWithSpaces.includes(word) ||
            nameWithoutPunctuation.includes(word)
    )
}

/** Lowercased, without accents */
export function foldForSearch(text: string): string {
    return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
}

function matchesPlace(
    population: Pick<Population, "country" | "region">,
    place: Place | null
): boolean {
    if (!place) return true
    return population[place.kind] === place.name
}

function matchesGroup(
    population: Pick<Population, "group">,
    group: Group | null
): boolean {
    if (!group) return true
    return population.group === group
}
