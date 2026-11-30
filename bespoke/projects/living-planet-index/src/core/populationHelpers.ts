import { formatValue, getRegionByName } from "@ourworldindata/utils"
import type {
    Population,
    ValuesByYearOffset,
} from "./livingPlanetDataHelpers.js"

export type TrendClass = "declining" | "littleChange" | "increasing"

export interface PopulationLocation {
    placeLabel: string
    country: string | null
}

export interface YearRange {
    start: number
    end: number
}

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

export function getTrendClass(annual: number | null): TrendClass {
    if (annual === null) return "littleChange"
    if (annual < -1) return "declining"
    if (annual > 1) return "increasing"
    return "littleChange"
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

export function formatRate(annual: number | null): string {
    if (annual === null) return "No trend"
    return formatValue(annual, {
        unit: "%",
        numDecimalPlaces: 1,
        trailingZeroes: true,
        showPlus: annual !== 0,
    })
}

export function getYearRange(
    population: Pick<Population, "firstYear">,
    values: ValuesByYearOffset
): YearRange {
    return {
        start: population.firstYear,
        end: population.firstYear + values.length - 1,
    }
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
