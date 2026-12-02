import { describe, expect, it } from "vitest"

import {
    describeEmptyResult,
    describeUnavailableGroup,
    formatHeaderLabel,
    NO_FILTERS,
    selectShownPopulationMask,
    selectAvailableGroups,
    type Filters,
} from "./filterHelpers.js"
import {
    GROUPS,
    type Group,
    type Population,
    type PopulationId,
    type RedListCategory,
    type Species,
} from "./livingPlanetDataHelpers.js"

const species: Species[] = [
    makeSpecies("Bald eagle", "Haliaeetus leucocephalus", "LC"),
    makeSpecies("White-tailed eagle", "Haliaeetus albicilla", "LC"),
    makeSpecies("Eurasian otter", "Lutra lutra", "NT"),
    makeSpecies("", "Aquila heliaca", "VU"),
    makeSpecies("Coquerel's giant mouse lémur", "Mirza coquereli", "EN"),
]

const populations: Population[] = [
    makePopulation(0, "Birds", "United States", "North America"),
    makePopulation(1, "Birds", "Germany", "Europe"),
    makePopulation(1, "Birds", "Niger", "Africa"),
    makePopulation(2, "Mammals", "Germany", "Europe"),
    makePopulation(2, "Mammals", "Nigeria", "Africa"),
    makePopulation(3, "Birds", "Germany", "Europe"),
    makePopulation(4, "Mammals", "Madagascar", "Africa"),
]

describe(selectShownPopulationMask, () => {
    it("shows every population without filters", () => {
        expect(getShownIndices(NO_FILTERS)).toEqual([0, 1, 2, 3, 4, 5, 6])
    })

    it("matches text when every word occurs anywhere in the common name", () => {
        expect(getShownIndices({ ...NO_FILTERS, text: "eagle" })).toEqual([
            0, 1, 2,
        ])
        expect(getShownIndices({ ...NO_FILTERS, text: "tail eag" })).toEqual([
            1, 2,
        ])
        expect(getShownIndices({ ...NO_FILTERS, text: "bald otter" })).toEqual(
            []
        )
    })

    it("ignores case in the common name", () => {
        expect(getShownIndices({ ...NO_FILTERS, text: "white" })).toEqual([
            1, 2,
        ])
    })

    it("ignores accents on either side", () => {
        expect(getShownIndices({ ...NO_FILTERS, text: "lemur" })).toEqual([6])
        expect(getShownIndices({ ...NO_FILTERS, text: "lémur" })).toEqual([6])
    })

    it("reads hyphens and apostrophes as word breaks or as nothing", () => {
        expect(
            getShownIndices({ ...NO_FILTERS, text: "white tailed" })
        ).toEqual([1, 2])
        expect(getShownIndices({ ...NO_FILTERS, text: "whitetailed" })).toEqual(
            [1, 2]
        )
        expect(
            getShownIndices({ ...NO_FILTERS, text: "white-tailed" })
        ).toEqual([1, 2])
        expect(getShownIndices({ ...NO_FILTERS, text: "coquerels" })).toEqual([
            6,
        ])
    })

    it("searches the shown name: the scientific name only when there is no common name", () => {
        expect(getShownIndices({ ...NO_FILTERS, text: "aquila" })).toEqual([5])
        expect(getShownIndices({ ...NO_FILTERS, text: "haliaeetus" })).toEqual(
            []
        )
    })

    it("matches a country exactly, not as a substring", () => {
        expect(
            getShownIndices({
                ...NO_FILTERS,
                place: { kind: "country", name: "Niger" },
            })
        ).toEqual([2])
    })

    it("matches a region against the region field only", () => {
        expect(
            getShownIndices({
                ...NO_FILTERS,
                place: { kind: "region", name: "Europe" },
            })
        ).toEqual([1, 3, 5])
        expect(
            getShownIndices({
                ...NO_FILTERS,
                place: { kind: "country", name: "Europe" },
            })
        ).toEqual([])
    })

    it("narrows to a group", () => {
        expect(getShownIndices({ ...NO_FILTERS, group: "Mammals" })).toEqual([
            3, 4, 6,
        ])
    })

    it("narrows to a conservation status, leaving out species without one", () => {
        expect(getShownIndices({ ...NO_FILTERS, status: "LC" })).toEqual([
            0, 1, 2,
        ])
        expect(getShownIndices({ ...NO_FILTERS, status: "CR" })).toEqual([])
    })

    it("narrows to one species, and to its populations in the place", () => {
        const whiteTailedEagle = { speciesIndex: 1, name: "White-tailed eagle" }
        expect(
            getShownIndices({ ...NO_FILTERS, species: whiteTailedEagle })
        ).toEqual([1, 2])
        expect(
            getShownIndices({
                ...NO_FILTERS,
                species: whiteTailedEagle,
                place: { kind: "region", name: "Africa" },
            })
        ).toEqual([2])
    })

    it("narrows 'threatened' to Critically Endangered, Endangered and Vulnerable species", () => {
        expect(
            getShownIndices({ ...NO_FILTERS, status: "threatened" })
        ).toEqual([5, 6])
    })

    it("combines text, place and group", () => {
        const filters: Filters = {
            text: "eagle",
            species: null,
            place: { kind: "region", name: "Europe" },
            group: "Birds",
            status: null,
        }
        expect(getShownIndices(filters)).toEqual([1])
        expect(getShownIndices({ ...filters, group: "Mammals" })).toEqual([])
    })
})

describe(selectAvailableGroups, () => {
    it("offers only the groups in the data without filters", () => {
        expect(getAvailableGroups(NO_FILTERS)).toEqual(["Mammals", "Birds"])
    })

    it("leaves out a group with nothing under the text and place", () => {
        expect(
            getAvailableGroups({
                ...NO_FILTERS,
                text: "eagle",
                place: { kind: "country", name: "Germany" },
            })
        ).toEqual(["Birds"])
    })

    it("judges the groups without the chosen species", () => {
        expect(
            getAvailableGroups({
                ...NO_FILTERS,
                species: { speciesIndex: 1, name: "White-tailed eagle" },
                place: { kind: "region", name: "Europe" },
            })
        ).toEqual(["Mammals", "Birds"])
    })

    it("always offers the chosen group, and judges the others without it", () => {
        expect(
            getAvailableGroups({
                ...NO_FILTERS,
                text: "otter",
                group: "Birds",
            })
        ).toEqual(["Mammals", "Birds"])
    })
})

describe(describeUnavailableGroup, () => {
    it.each([
        {
            text: "eagle",
            place: { kind: "country", name: "Italy" },
            expected: "No fishes match “eagle” in Italy",
        },
        {
            text: "eagle",
            place: null,
            expected: "No fishes match “eagle”",
        },
        {
            text: "",
            place: { kind: "region", name: "Europe" },
            expected: "No fishes in Europe",
        },
        {
            text: "",
            place: { kind: "country", name: "United Kingdom" },
            expected: "No fishes in the UK",
        },
    ] satisfies (Pick<Filters, "text" | "place"> & { expected: string })[])(
        "reads $expected",
        ({ expected, ...filters }) => {
            expect(
                describeUnavailableGroup("Fishes", { ...filters, status: null })
            ).toBe(expected)
        }
    )

    it("names the conservation status", () => {
        expect(
            describeUnavailableGroup("Fishes", {
                text: "",
                place: { kind: "region", name: "Europe" },
                status: "CR",
            })
        ).toBe("No critically endangered fishes in Europe")
    })
})

describe(formatHeaderLabel, () => {
    it.each([
        { filters: NO_FILTERS, expected: "Species" },
        { filters: { ...NO_FILTERS, group: "Birds" }, expected: "Birds" },
        {
            filters: { ...NO_FILTERS, text: "eagle" },
            expected: "Species matching “eagle”",
        },
        {
            filters: {
                text: "eagle",
                species: null,
                place: { kind: "country", name: "Germany" },
                group: "Birds",
                status: null,
            },
            expected: "Birds matching “eagle” in Germany",
        },
        {
            filters: {
                ...NO_FILTERS,
                place: { kind: "country", name: "United Kingdom" },
            },
            expected: "Species in the UK",
        },
        {
            filters: {
                ...NO_FILTERS,
                place: { kind: "region", name: "Europe" },
            },
            expected: "Species in Europe",
        },
        {
            filters: { ...NO_FILTERS, status: "EN" },
            expected: "Endangered species",
        },
        {
            filters: { ...NO_FILTERS, group: "Birds", status: "threatened" },
            expected: "Threatened birds",
        },
        {
            filters: { ...NO_FILTERS, status: "NT" },
            expected: "Near threatened species",
        },
        {
            filters: { ...NO_FILTERS, group: "Birds", status: "LC" },
            expected: "Birds of least concern",
        },
        {
            filters: { ...NO_FILTERS, text: "eagle", status: "LC" },
            expected: "Species of least concern matching “eagle”",
        },
        {
            filters: {
                text: "eagle",
                species: null,
                place: { kind: "region", name: "Europe" },
                group: "Birds",
                status: "VU",
            },
            expected: "Vulnerable birds matching “eagle” in Europe",
        },
        {
            filters: {
                ...NO_FILTERS,
                species: { speciesIndex: 0, name: "Bald eagle" },
            },
            expected: "Bald eagle",
        },
        {
            filters: {
                ...NO_FILTERS,
                species: { speciesIndex: 1, name: "White-tailed eagle" },
                place: { kind: "country", name: "Germany" },
                group: "Birds",
            },
            expected: "White-tailed eagle in Germany",
        },
    ] satisfies { filters: Filters; expected: string }[])(
        "reads $expected",
        ({ filters, expected }) => {
            expect(formatHeaderLabel(filters)).toBe(expected)
        }
    )
})

describe(describeEmptyResult, () => {
    it.each([
        {
            filters: {
                text: "eagle",
                species: null,
                place: { kind: "country", name: "Italy" },
                group: "Fishes",
                status: null,
            },
            expected:
                "No species names contain ‘eagle’ among fish species in Italy.",
        },
        {
            filters: { ...NO_FILTERS, text: "eagle" },
            expected: "No species names contain ‘eagle’.",
        },
        {
            filters: {
                ...NO_FILTERS,
                text: "eagle",
                place: { kind: "country", name: "United Kingdom" },
            },
            expected: "No species names contain ‘eagle’ in the United Kingdom.",
        },
        {
            filters: {
                text: "",
                species: null,
                place: { kind: "region", name: "Oceania" },
                group: "Birds",
                status: null,
            },
            expected: "No bird populations in Oceania.",
        },
        {
            filters: { ...NO_FILTERS, group: "Birds", status: "CR" },
            expected: "No critically endangered bird populations.",
        },
        {
            filters: { ...NO_FILTERS, status: "threatened" },
            expected: "No threatened populations.",
        },
        {
            filters: { ...NO_FILTERS, group: "Birds", status: "LC" },
            expected: "No bird populations of least concern.",
        },
        {
            filters: { ...NO_FILTERS, text: "eagle", status: "EN" },
            expected:
                "No species names contain ‘eagle’ among endangered species.",
        },
        {
            filters: {
                ...NO_FILTERS,
                place: { kind: "country", name: "United Kingdom" },
            },
            expected: "No populations in the United Kingdom.",
        },
    ] satisfies { filters: Filters; expected: string }[])(
        "reads $expected",
        ({ filters, expected }) => {
            expect(describeEmptyResult(filters)).toBe(expected)
        }
    )
})

function getAvailableGroups(filters: Filters): Group[] {
    const availableGroups = selectAvailableGroups(populations, species, filters)
    return GROUPS.filter((group) => availableGroups.has(group))
}

function getShownIndices(filters: Filters): number[] {
    return selectShownPopulationMask(populations, species, filters)
        .map((isShown, index) => (isShown ? index : -1))
        .filter((index) => index >= 0)
}

function makeSpecies(
    commonName: string,
    scientificName: string,
    category: RedListCategory | null = null
): Species {
    return {
        commonName,
        scientificName,
        photo: null,
        redListStatus: category ? { category, assessmentYear: null } : null,
        group: "Mammals",
    }
}

function makePopulation(
    speciesIndex: number,
    group: Group,
    country: string,
    region: string
): Population {
    return {
        id: 0 as PopulationId,
        speciesIndex,
        group,
        country,
        region,
        place: "",
        detail: "",
        lat: 0,
        lon: 0,
        annual: null,
        n: 2,
        firstYear: 2000,
        lastYear: 2010,
        units: "",
        unitNote: "",
    }
}
