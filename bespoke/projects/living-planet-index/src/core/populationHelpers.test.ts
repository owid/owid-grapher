import { describe, it, expect } from "vitest"
import {
    computeTrendShares,
    formatIntroShare,
    formatPlaceInSentence,
    formatRate,
    getLocation,
    getShortCountryName,
    getTrendClass,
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
        { annual: -9.2, expected: "−9.2%" },
        { annual: 100, expected: "+100.0%" },
        { annual: 18900, expected: ">+100%" },
        { annual: 0, expected: "0.0%" },
        { annual: null, expected: "—" },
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

describe(formatPlaceInSentence, () => {
    it.each([
        { place: "United States", form: "short", expected: "the US" },
        { place: "United States", form: "full", expected: "the United States" },
        { place: "Italy", form: "short", expected: "Italy" },
        { place: "Antarctic", form: "full", expected: "the Antarctic" },
        {
            place: "Democratic Republic of Congo",
            form: "short",
            expected: "DR Congo",
        },
        {
            place: "Democratic Republic of Congo",
            form: "full",
            expected: "the Democratic Republic of Congo",
        },
    ] satisfies {
        place: string
        form: "short" | "full"
        expected: string
    }[])("reads $expected for $place", ({ place, form, expected }) => {
        expect(formatPlaceInSentence(place, form)).toBe(expected)
    })
})

describe(computeTrendShares, () => {
    function populationsWithRates(
        annuals: (number | null)[]
    ): { annual: number | null }[] {
        return annuals.map((annual) => ({ annual }))
    }

    it("counts only populations declining by more than 1% a year as declined", () => {
        expect(
            computeTrendShares(populationsWithRates([-1.5, -1, null, 0.5, 2]))
        ).toEqual({ declinedPercent: 20, increasedOrConstantPercent: 80 })
    })

    it("rounds the declined share and gives the rest what makes 100", () => {
        expect(
            computeTrendShares(populationsWithRates([-2, 0, 0, 0, 0, 0, 0, 0]))
        ).toEqual({ declinedPercent: 13, increasedOrConstantPercent: 87 })
    })

    it("rounds the 2026 report's 15,002 of 30,154 declined to half", () => {
        const populations = populationsWithRates([
            ...Array<number>(15_002).fill(-2),
            ...Array<number>(30_154 - 15_002).fill(2),
        ])
        expect(computeTrendShares(populations)).toEqual({
            declinedPercent: 50,
            increasedOrConstantPercent: 50,
        })
    })
})

describe(formatIntroShare, () => {
    it.each([
        { percent: 50, expected: "half" },
        { percent: 49, expected: "49%" },
        { percent: 51, expected: "51%" },
    ])("writes $percent as $expected", ({ percent, expected }) => {
        expect(formatIntroShare(percent)).toBe(expected)
    })
})
