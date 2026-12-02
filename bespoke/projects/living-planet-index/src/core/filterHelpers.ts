import {
    GROUPS,
    type Group,
    type Population,
    type Species,
} from "./livingPlanetDataHelpers.js"
import { formatPlaceInSentence, getSpeciesName } from "./populationHelpers.js"

const GROUP_ADJECTIVES: Record<Group, string> = {
    Mammals: "mammal",
    Birds: "bird",
    Reptiles: "reptile",
    Amphibians: "amphibian",
    Fishes: "fish",
}

export interface Place {
    kind: "country" | "region"
    name: string
}

export interface Filters {
    text: string
    place: Place | null
    group: Group | null
}

export type ChipKind = "text" | "place" | "species"

export const NO_FILTERS: Filters = { text: "", place: null, group: null }

export function matchesFilters(
    population: Pick<Population, "group" | "country" | "region">,
    species: Pick<Species, "commonName" | "scientificName">,
    filters: Filters
): boolean {
    return (
        matchesSpeciesText(species, filters.text) &&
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

export function selectShownSpeciesIndexes(
    populations: readonly Population[],
    species: readonly Species[],
    filters: Filters
): Set<number> {
    const shownSpeciesIndexes = new Set<number>()
    for (const population of populations) {
        if (shownSpeciesIndexes.has(population.speciesIndex)) continue
        if (
            matchesFilters(
                population,
                species[population.speciesIndex],
                filters
            )
        )
            shownSpeciesIndexes.add(population.speciesIndex)
    }
    return shownSpeciesIndexes
}

export function selectAvailableGroups(
    populations: readonly Population[],
    species: readonly Species[],
    filters: Filters
): ReadonlySet<Group> {
    const ungroupedFilters = { ...filters, group: null }
    const availableGroups = new Set<Group>(filters.group ? [filters.group] : [])
    for (const population of populations) {
        if (availableGroups.has(population.group)) continue
        if (
            matchesFilters(
                population,
                species[population.speciesIndex],
                ungroupedFilters
            )
        ) {
            availableGroups.add(population.group)
            if (availableGroups.size === GROUPS.length) break
        }
    }
    return availableGroups
}

export function describeUnavailableGroup(
    group: Group,
    filters: Pick<Filters, "text" | "place">
): string {
    let description = `No ${group.toLowerCase()}`
    if (filters.text !== "") description += ` match “${filters.text}”`
    if (filters.place)
        description += ` in ${formatPlaceInSentence(filters.place.name, "short")}`
    return description
}

export function formatHeaderLabel(filters: Filters): string {
    let label = filters.group ?? "Species"
    if (filters.text !== "") label += ` matching “${filters.text}”`
    if (filters.place)
        label += ` in ${formatPlaceInSentence(filters.place.name, "short")}`
    return label
}

export function describeEmptyResult(filters: Filters): string {
    const { text, place, group } = filters
    const adjective = group ? GROUP_ADJECTIVES[group] : null
    if (text !== "") {
        let description = `No species names contain ‘${text}’`
        if (adjective) description += ` among ${adjective} species`
        if (place)
            description += ` in ${formatPlaceInSentence(place.name, "full")}`
        return `${description}.`
    }
    let description = `No ${adjective ? `${adjective} ` : ""}populations`
    if (place) description += ` in ${formatPlaceInSentence(place.name, "full")}`
    return `${description}.`
}

/** Trimmed, lowercased, single-spaced and without surrounding double quotes */
export function normalizeSearchText(text: string): string {
    return text
        .replace(/^[\s"“”„]+|[\s"“”„]+$/g, "")
        .toLowerCase()
        .replace(/\s+/g, " ")
}

export function matchesSpeciesText(
    species: Pick<Species, "commonName" | "scientificName">,
    text: string
): boolean {
    const words = foldForSearch(text)
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean)
    if (words.length === 0) return true
    const name = foldForSearch(getSpeciesName(species))
    const nameWithSpaces = name.replace(/[^\p{L}\p{N}]+/gu, " ")
    const nameWithoutPunctuation = name.replace(/[^\p{L}\p{N}\s]+/gu, "")
    return words.every(
        (word) =>
            nameWithSpaces.includes(word) ||
            nameWithoutPunctuation.includes(word)
    )
}

/** Lowercased, without accents, with curly apostrophes made straight */
export function foldForSearch(text: string): string {
    return text
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .replace(/[‘’]/g, "'")
        .toLowerCase()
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
