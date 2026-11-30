import { describe, it, expect } from "vitest"
import {
    formatRate,
    getLocation,
    getShortCountryName,
    getTrendClass,
    getYearRange,
} from "./populationHelpers.js"

describe(getTrendClass, () => {
    it.each([
        { annual: -1.01, expected: "declining" },
        { annual: -1, expected: "littleChange" },
        { annual: 1, expected: "littleChange" },
        { annual: 1.01, expected: "increasing" },
        { annual: null, expected: "littleChange" },
    ])("classes $annual as $expected", ({ annual, expected }) => {
        expect(getTrendClass(annual)).toBe(expected)
    })
})

describe(getLocation, () => {
    it("appends the country when the place doesn't name it", () => {
        expect(
            getLocation({
                place: "Lake Constance",
                detail: "",
                country: "Germany",
            })
        ).toEqual({ placeLabel: "Lake Constance", country: "Germany" })
    })

    it("appends the country's short name", () => {
        expect(
            getLocation({
                place: "Yellowstone",
                detail: "",
                country: "United States",
            })
        ).toEqual({ placeLabel: "Yellowstone", country: "US" })
    })

    it("leaves the country out when the place names it", () => {
        expect(
            getLocation({
                place: "Northern Kenya",
                detail: "",
                country: "Kenya",
            })
        ).toEqual({ placeLabel: "Northern Kenya", country: null })
    })

    it("leaves the country out when the place uses its short name", () => {
        expect(
            getLocation({
                place: "Yellowstone, US",
                detail: "",
                country: "United States",
            })
        ).toEqual({ placeLabel: "Yellowstone, US", country: null })
    })

    it("leaves the country out when only the detail names it", () => {
        expect(
            getLocation({
                place: "Lake Victoria",
                detail: "Uganda side",
                country: "Uganda",
            })
        ).toEqual({ placeLabel: "Lake Victoria (Uganda side)", country: null })
    })

    it("appends the country when its name only occurs inside a longer word", () => {
        expect(
            getLocation({
                place: "Nigeria border",
                detail: "",
                country: "Niger",
            })
        ).toEqual({ placeLabel: "Nigeria border", country: "Niger" })
        expect(
            getLocation({
                place: "Paraguayan Chaco",
                detail: "",
                country: "Paraguay",
            })
        ).toEqual({ placeLabel: "Paraguayan Chaco", country: "Paraguay" })
        expect(
            getLocation({ place: "Roman fort", detail: "", country: "Oman" })
        ).toEqual({ placeLabel: "Roman fort", country: "Oman" })
    })
})

describe(formatRate, () => {
    it.each([
        { annual: 1.7, expected: "+1.7%" },
        { annual: -9.2, expected: "-9.2%" },
        { annual: 18900, expected: "+18,900.0%" },
        { annual: 0, expected: "0.0%" },
        { annual: null, expected: "No trend" },
    ])("formats $annual as $expected", ({ annual, expected }) => {
        expect(formatRate(annual)).toBe(expected)
    })
})

describe(getShortCountryName, () => {
    it("shortens a listed country and leaves others unchanged", () => {
        expect(getShortCountryName("United States")).toBe("US")
        expect(getShortCountryName("Kenya")).toBe("Kenya")
    })

    it("uses the short name from the region data", () => {
        expect(getShortCountryName("Bosnia and Herzegovina")).toBe(
            "Bosnia and Herz."
        )
    })
})

describe(getYearRange, () => {
    it("ends at the year of the last value", () => {
        expect(getYearRange({ firstYear: 1985 }, [10, null, 12])).toEqual({
            start: 1985,
            end: 1987,
        })
    })
})
