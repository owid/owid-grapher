import {
    GROUPS,
    type Group,
    type Population,
    type RedListCategory,
    type Species,
} from "./livingPlanetDataHelpers.js"
import {
    formatPlaceInSentence,
    getSpeciesName,
    RED_LIST_CATEGORY_LABELS,
} from "./populationHelpers.js"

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

/** A Red List category, or the IUCN's "threatened" group of CR, EN and VU */
export type StatusFilter = RedListCategory | "threatened"

export const THREATENED_CATEGORIES: readonly RedListCategory[] = [
    "CR",
    "EN",
    "VU",
]

export interface SpeciesFilter {
    speciesIndex: number
    name: string
}

export interface Filters {
    text: string
    species: SpeciesFilter | null
    place: Place | null
    group: Group | null
    status: StatusFilter | null
}

export type ChipKind = "text" | "species" | "place" | "status"

export const NO_FILTERS: Filters = {
    text: "",
    species: null,
    place: null,
    group: null,
    status: null,
}

export function matchesFilters(
    population: Pick<
        Population,
        "speciesIndex" | "group" | "country" | "region"
    >,
    species: Pick<Species, "commonName" | "scientificName" | "redListStatus">,
    filters: Filters
): boolean {
    return (
        matchesSpecies(population, filters.species) &&
        matchesSpeciesText(species, filters.text) &&
        matchesStatus(species, filters.status) &&
        matchesPlace(population, filters.place) &&
        matchesGroup(population, filters.group)
    )
}

export function matchesStatus(
    species: Pick<Species, "redListStatus">,
    status: StatusFilter | null
): boolean {
    if (!status) return true
    const category = species.redListStatus?.category
    if (!category) return false
    return getStatusCategories(status).includes(category)
}

export function getStatusCategories(
    status: StatusFilter
): readonly RedListCategory[] {
    return status === "threatened" ? THREATENED_CATEGORIES : [status]
}

export function formatStatusLabel(status: StatusFilter): string {
    return status === "threatened"
        ? "Threatened"
        : RED_LIST_CATEGORY_LABELS[status]
}

export function selectShownPopulationMask(
    populations: readonly Population[],
    species: readonly Species[],
    filters: Filters
): boolean[] {
    const isShown = createPopulationMatcher(species, filters)
    return populations.map(isShown)
}

export function selectShownSpeciesIndexes(
    populations: readonly Population[],
    species: readonly Species[],
    filters: Filters
): Set<number> {
    const isShown = createPopulationMatcher(species, filters)
    const shownSpeciesIndexes = new Set<number>()
    for (const population of populations) {
        if (shownSpeciesIndexes.has(population.speciesIndex)) continue
        if (isShown(population))
            shownSpeciesIndexes.add(population.speciesIndex)
    }
    return shownSpeciesIndexes
}

export function selectAvailableGroups(
    populations: readonly Population[],
    species: readonly Species[],
    filters: Filters
): ReadonlySet<Group> {
    const isShownInAnyGroup = createPopulationMatcher(species, {
        ...filters,
        group: null,
    })
    const availableGroups = new Set<Group>(filters.group ? [filters.group] : [])
    for (const population of populations) {
        if (availableGroups.has(population.group)) continue
        if (isShownInAnyGroup(population)) {
            availableGroups.add(population.group)
            if (availableGroups.size === GROUPS.length) break
        }
    }
    return availableGroups
}

export function describeUnavailableGroup(
    group: Group,
    filters: Pick<Filters, "text" | "species" | "place" | "status">
): string {
    if (filters.species) {
        const adjective = GROUP_ADJECTIVES[group]
        const article = /^[aeiou]/.test(adjective) ? "an" : "a"
        return `${filters.species.name} isn’t ${article} ${adjective}`
    }
    let description = `No ${formatGroupWithStatus(group.toLowerCase(), filters.status)}`
    if (filters.text !== "") description += ` match “${filters.text}”`
    if (filters.place)
        description += ` in ${formatPlaceInSentence(filters.place.name, "short")}`
    return description
}

export function formatHeaderLabel(filters: Filters): string {
    if (filters.species) {
        const { name } = filters.species
        if (!filters.place) return name
        return `${name} in ${formatPlaceInSentence(filters.place.name, "short")}`
    }
    let label = filters.status
        ? capitalizeFirst(
              formatGroupWithStatus(
                  filters.group?.toLowerCase() ?? "species",
                  filters.status
              )
          )
        : (filters.group ?? "Species")
    if (filters.text !== "") label += ` matching “${filters.text}”`
    if (filters.place)
        label += ` in ${formatPlaceInSentence(filters.place.name, "short")}`
    return label
}

export function describeEmptyResult(filters: Filters): string {
    const { text, place, group, status } = filters
    const adjective = group ? GROUP_ADJECTIVES[group] : null
    if (text !== "") {
        let description = `No species names contain ‘${text}’`
        if (adjective || status)
            description += ` among ${formatGroupWithStatus(adjective ? `${adjective} species` : "species", status)}`
        if (place)
            description += ` in ${formatPlaceInSentence(place.name, "full")}`
        return `${description}.`
    }
    let description = `No ${formatGroupWithStatus(adjective ? `${adjective} populations` : "populations", status)}`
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
    return matchesSpeciesWords(species, splitSearchWords(text))
}

function splitSearchWords(text: string): string[] {
    return foldForSearch(text)
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean)
}

function matchesSpeciesWords(
    species: Pick<Species, "commonName" | "scientificName">,
    words: readonly string[]
): boolean {
    if (words.length === 0) return true
    const { nameWithSpaces, nameWithoutPunctuation } =
        getSearchableName(species)
    return words.every(
        (word) =>
            nameWithSpaces.includes(word) ||
            nameWithoutPunctuation.includes(word)
    )
}

interface SearchableName {
    nameWithSpaces: string
    nameWithoutPunctuation: string
}

const SEARCHABLE_NAME_BY_SPECIES = new WeakMap<object, SearchableName>()

function getSearchableName(
    species: Pick<Species, "commonName" | "scientificName">
): SearchableName {
    const cached = SEARCHABLE_NAME_BY_SPECIES.get(species)
    if (cached) return cached
    const name = foldForSearch(getSpeciesName(species))
    const searchableName = {
        nameWithSpaces: name.replace(/[^\p{L}\p{N}]+/gu, " "),
        nameWithoutPunctuation: name.replace(/[^\p{L}\p{N}\s]+/gu, ""),
    }
    SEARCHABLE_NAME_BY_SPECIES.set(species, searchableName)
    return searchableName
}

/** Lowercased, without accents, with curly apostrophes made straight */
export function foldForSearch(text: string): string {
    return text
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .replace(/[‘’]/g, "'")
        .toLowerCase()
}

function createPopulationMatcher(
    species: readonly Species[],
    filters: Filters
): (population: Population) => boolean {
    const words = splitSearchWords(filters.text)
    const isSpeciesMatchBySpeciesIndex = new Map<number, boolean>()
    return (population) => {
        if (
            !matchesSpecies(population, filters.species) ||
            !matchesPlace(population, filters.place) ||
            !matchesGroup(population, filters.group)
        )
            return false
        const { speciesIndex } = population
        let isSpeciesMatch = isSpeciesMatchBySpeciesIndex.get(speciesIndex)
        if (isSpeciesMatch === undefined) {
            isSpeciesMatch =
                matchesStatus(species[speciesIndex], filters.status) &&
                matchesSpeciesWords(species[speciesIndex], words)
            isSpeciesMatchBySpeciesIndex.set(speciesIndex, isSpeciesMatch)
        }
        return isSpeciesMatch
    }
}

function formatGroupWithStatus(
    group: string,
    status: StatusFilter | null
): string {
    if (!status) return group
    const statusInSentence =
        status === "threatened"
            ? "threatened"
            : RED_LIST_CATEGORY_LABELS[status]
    return `${statusInSentence} ${group}`
}

function capitalizeFirst(text: string): string {
    return text.charAt(0).toUpperCase() + text.slice(1)
}

function matchesSpecies(
    population: Pick<Population, "speciesIndex">,
    species: SpeciesFilter | null
): boolean {
    if (!species) return true
    return population.speciesIndex === species.speciesIndex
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
