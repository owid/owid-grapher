import {
    checkHasDefiniteArticle,
    formatValue,
    getRegionByName,
} from "@ourworldindata/utils"
import type {
    Population,
    RedListCategory,
    Species,
} from "./livingPlanetDataHelpers.js"

export type TrendClass = "declining" | "littleChange" | "increasing"

export interface TrendShares {
    declinedPercent: number
    increasedOrConstantPercent: number
}

export interface PopulationLocation {
    placeLabel: string
    country: string | null
}

export const RED_LIST_CATEGORY_LABELS: Record<RedListCategory, string> = {
    EX: "Extinct",
    EW: "Extinct in the Wild",
    CR: "Critically Endangered",
    EN: "Endangered",
    VU: "Vulnerable",
    NT: "Near Threatened",
    LC: "Least Concern",
    DD: "Data Deficient",
}

const MAX_FORMATTED_RATE = 100

// TODO: Double-check the short country names
const SHORT_COUNTRY_NAMES: Record<string, string> = {
    "United States": "US",
    "United Kingdom": "UK",
    "United Arab Emirates": "UAE",
    "United States Virgin Islands": "US Virgin Islands",
    "United States Minor Outlying Islands": "US Minor Outlying Islands",
    "South Georgia and the South Sandwich Islands": "South Georgia",
    "Heard Island and McDonald Islands": "Heard Island",
    "Bonaire Sint Eustatius and Saba": "Caribbean Netherlands",
    "Northern Mariana Islands": "N. Mariana Islands",
    "Svalbard and Jan Mayen": "Svalbard",
    "Central African Republic": "Central African Rep.",
    "British Indian Ocean Territory": "British Indian Ocean Terr.",
    "French Southern Territories": "French Southern Terr.",
}

/** Feed places missing from Grapher's list of names that take "the" */
const PLACES_WITH_ARTICLES = new Set([
    "Antarctic",
    "United States Minor Outlying Islands",
])

/** Short names that drop the "the" their full name takes */
const SHORT_NAMES_WITHOUT_ARTICLES = new Set([
    "DR Congo",
    "Heard Island",
    "South Georgia",
])

export function getTrendClass(annual: number | null): TrendClass {
    if (annual === null) return "littleChange"
    if (annual < -1) return "declining"
    if (annual > 1) return "increasing"
    return "littleChange"
}

export function computeTrendShares(
    populations: readonly Pick<Population, "annual">[]
): TrendShares {
    const declinedCount = populations.filter(
        (population) => getTrendClass(population.annual) === "declining"
    ).length
    const declinedPercent = Math.round(
        (100 * declinedCount) / populations.length
    )
    return {
        declinedPercent,
        increasedOrConstantPercent: 100 - declinedPercent,
    }
}

export function formatIntroShare(percent: number): string {
    return percent === 50 ? "half" : `${percent}%`
}

export function getSpeciesName(
    species: Pick<Species, "commonName" | "scientificName">
): string {
    return species.commonName || species.scientificName
}

export function formatPlaceLabel(
    population: Pick<Population, "place" | "detail">
): string {
    if (!population.detail) return population.place
    return `${population.place} (${population.detail})`
}

export function getLocation(
    population: Pick<Population, "place" | "detail" | "country">
): PopulationLocation {
    const placeLabel = formatPlaceLabel(population)
    const shortCountry = getShortCountryName(population.country)
    const namesCountry = [population.country, shortCountry].some((name) =>
        containsWords(placeLabel, name)
    )
    if (namesCountry) return { placeLabel, country: null }
    return { placeLabel, country: shortCountry }
}

export function getShortCountryName(country: string): string {
    return (
        getRegionByName(country)?.shortName ??
        SHORT_COUNTRY_NAMES[country] ??
        country
    )
}

export function formatPlaceInSentence(
    place: string,
    form: "short" | "full"
): string {
    const name = form === "short" ? getShortCountryName(place) : place
    const takesArticle =
        (checkHasDefiniteArticle(place) || PLACES_WITH_ARTICLES.has(place)) &&
        !SHORT_NAMES_WITHOUT_ARTICLES.has(name)
    return takesArticle ? `the ${name}` : name
}

export function formatRate(annual: number | null): string {
    if (annual === null) return "—"
    if (annual > MAX_FORMATTED_RATE) return `>+${MAX_FORMATTED_RATE}%`
    return formatValue(annual, {
        unit: "%",
        numDecimalPlaces: 1,
        trailingZeroes: true,
        showPlus: annual !== 0,
    }).replace("-", "−")
}

function containsWords(text: string, phrase: string): boolean {
    return ` ${toWords(text)} `.includes(` ${toWords(phrase)} `)
}

function toWords(text: string): string {
    return text
        .toLowerCase()
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean)
        .join(" ")
}
