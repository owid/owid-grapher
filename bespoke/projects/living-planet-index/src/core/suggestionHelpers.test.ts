import { describe, expect, it } from "vitest"

import { NO_FILTERS, type Filters, type Place } from "./filterHelpers.js"
import type {
    Group,
    Population,
    PopulationId,
    RedListCategory,
    Species,
} from "./livingPlanetDataHelpers.js"
import {
    buildSuggestionIndex,
    buildSuggestions,
    findExactSuggestion,
    type Suggestion,
    type SuggestionIndex,
} from "./suggestionHelpers.js"

interface SpeciesFixture {
    commonName: string
    scientificName?: string
    status?: RedListCategory
    populations: PopulationFixture[]
}

interface PopulationFixture {
    country: string
    region: string
    group?: Group
}

const ITALY = { country: "Italy", region: "Europe" }
const FRANCE = { country: "France", region: "Europe" }

describe(buildSuggestions, () => {
    it("ranks species exact, then a word starts with, then anywhere, ties by more populations", () => {
        const index = makeIndex([
            { commonName: "Bowling fish", populations: repeat(ITALY, 9) },
            { commonName: "Barn owl", populations: repeat(ITALY, 5) },
            { commonName: "Owlet nightjar", populations: repeat(ITALY, 3) },
            { commonName: "Owl", populations: repeat(ITALY, 1) },
        ])
        expect(labelsOf(buildSuggestions(index, "owl", NO_FILTERS))).toEqual([
            "Owl",
            "Barn owl",
            "Owlet nightjar",
            "Bowling fish",
        ])
    })

    it("matches a straight apostrophe to a curly one and back", () => {
        const index = makeIndex([
            { commonName: "Morelet’s crocodile", populations: [ITALY] },
            { commonName: "Rüppell's vulture", populations: [ITALY] },
        ])
        expect(
            labelsOf(buildSuggestions(index, "morelet's", NO_FILTERS))
        ).toEqual(["Morelet’s crocodile"])
        expect(
            labelsOf(buildSuggestions(index, "rüppell’s", NO_FILTERS))
        ).toEqual(["Rüppell's vulture"])
    })

    it("adds the scientific name only to species that share their name", () => {
        const index = makeIndex([
            {
                commonName: "Beluga",
                scientificName: "Delphinapterus leucas",
                populations: repeat(ITALY, 2),
            },
            {
                commonName: "Beluga",
                scientificName: "Huso huso",
                populations: [ITALY],
            },
            {
                commonName: "Beluga sturgeon hybrid",
                scientificName: "Huso hybrid",
                populations: [ITALY],
            },
        ])
        expect(
            buildSuggestions(index, "beluga", NO_FILTERS).map((suggestion) =>
                suggestion.kind === "species" ? suggestion.scientificName : null
            )
        ).toEqual(["Delphinapterus leucas", "Huso huso", null])
    })

    it("breaks ties within a tier by more populations, and caps species at 4", () => {
        const index = makeIndex([
            { commonName: "Owl parrot", populations: repeat(ITALY, 1) },
            { commonName: "Owlet moth", populations: repeat(ITALY, 4) },
            { commonName: "Owlfly", populations: repeat(ITALY, 2) },
            { commonName: "Owl monkey", populations: repeat(ITALY, 3) },
            { commonName: "Owl limpet", populations: repeat(ITALY, 5) },
        ])
        expect(labelsOf(buildSuggestions(index, "owl", NO_FILTERS))).toEqual([
            "Owl limpet",
            "Owlet moth",
            "Owl monkey",
            "Owlfly",
        ])
    })

    it("marks the matched characters of the label", () => {
        const index = makeIndex([
            { commonName: "Barn owl", populations: [ITALY] },
        ])
        expect(
            buildSuggestions(index, "OWL", NO_FILTERS)[0].matchedIndexes
        ).toEqual([5, 6, 7])
    })

    it("suggests a species without a common name by its scientific name", () => {
        const index = makeIndex([
            {
                commonName: "",
                scientificName: "Auchenipterus nuchalis",
                populations: [ITALY],
            },
        ])
        expect(labelsOf(buildSuggestions(index, "auchen", NO_FILTERS))).toEqual(
            ["Auchenipterus nuchalis"]
        )
    })

    it("suggests nothing under 2 typed characters", () => {
        const index = makeIndex([{ commonName: "Owl", populations: [ITALY] }])
        expect(buildSuggestions(index, "o", NO_FILTERS)).toEqual([])
        expect(buildSuggestions(index, "  o ", NO_FILTERS)).toEqual([])
    })

    it("offers species only from within the place chip, counting ties there", () => {
        const index = makeIndex([
            {
                commonName: "Alpine newt",
                populations: [ITALY, ...repeat(FRANCE, 5)],
            },
            { commonName: "Alpine ibex", populations: repeat(ITALY, 2) },
            { commonName: "Alpine marmot", populations: [FRANCE] },
        ])
        const inItaly = withPlace({ kind: "country", name: "Italy" })
        expect(labelsOf(buildSuggestions(index, "alpine", inItaly))).toEqual([
            "Alpine ibex",
            "Alpine newt",
        ])
    })

    it("offers species only from within the group and status pills", () => {
        const index = makeIndex([
            {
                commonName: "Alpine newt",
                status: "LC",
                populations: [{ ...ITALY, group: "Amphibians" }],
            },
            {
                commonName: "Alpine ibex",
                status: "NT",
                populations: [{ ...ITALY, group: "Mammals" }],
            },
        ])
        expect(
            labelsOf(
                buildSuggestions(index, "alpine", {
                    ...NO_FILTERS,
                    group: "Mammals",
                })
            )
        ).toEqual(["Alpine ibex"])
        expect(
            labelsOf(
                buildSuggestions(index, "alpine", {
                    ...NO_FILTERS,
                    status: "LC",
                })
            )
        ).toEqual(["Alpine newt"])
    })

    it("offers species outside the text pill", () => {
        const index = makeIndex([
            {
                commonName: "Alpine newt",
                populations: [{ ...ITALY, group: "Amphibians" }],
            },
        ])
        const filters: Filters = {
            text: "ibex",
            species: null,
            place: null,
            group: null,
            status: null,
        }
        expect(labelsOf(buildSuggestions(index, "alpine", filters))).toEqual([
            "Alpine newt",
        ])
    })

    it("offers conservation statuses in the data whose words start with the input, exact first", () => {
        const index = makeIndex([
            { commonName: "Saola", status: "CR", populations: [ITALY] },
            { commonName: "Red panda", status: "EN", populations: [ITALY] },
            { commonName: "Koala", status: "VU", populations: [ITALY] },
        ])
        expect(
            describeAll(buildSuggestions(index, "endangered", NO_FILTERS))
        ).toEqual(["status Endangered", "status Critically Endangered"])
        expect(
            describeAll(buildSuggestions(index, "crit", NO_FILTERS))
        ).toEqual(["status Critically Endangered"])
        expect(labelsOf(buildSuggestions(index, "near", NO_FILTERS))).toEqual(
            []
        )
        expect(labelsOf(buildSuggestions(index, "anger", NO_FILTERS))).toEqual(
            []
        )
    })

    it("never offers Data Deficient", () => {
        const index = makeIndex([
            { commonName: "Olm", status: "DD", populations: [ITALY] },
        ])
        expect(buildSuggestions(index, "data", NO_FILTERS)).toEqual([])
    })

    it("offers 'Threatened' only when the data has a Critically Endangered, Endangered or Vulnerable species", () => {
        const index = makeIndex([
            { commonName: "Koala", status: "VU", populations: [ITALY] },
            { commonName: "Robin", status: "LC", populations: [FRANCE] },
        ])
        expect(
            describeAll(buildSuggestions(index, "threat", NO_FILTERS))
        ).toEqual(["status Threatened"])
        const onlyRobin = makeIndex([
            { commonName: "Robin", status: "LC", populations: [FRANCE] },
        ])
        expect(buildSuggestions(onlyRobin, "threat", NO_FILTERS)).toEqual([])
    })

    it("offers statuses whatever the chosen place, and never the chosen status", () => {
        const index = makeIndex([
            { commonName: "Saola", status: "CR", populations: [FRANCE] },
            { commonName: "Red panda", status: "EN", populations: [ITALY] },
        ])
        const inItaly = withPlace({ kind: "country", name: "Italy" })
        expect(
            labelsOf(buildSuggestions(index, "endangered", inItaly))
        ).toEqual(["Endangered", "Critically Endangered"])
        expect(
            labelsOf(
                buildSuggestions(index, "endangered", {
                    ...NO_FILTERS,
                    status: "EN",
                })
            )
        ).toEqual(["Critically Endangered"])
    })

    it("lists species before places, and caps places at 2", () => {
        const index = makeIndex([
            {
                commonName: "Nigerian toad",
                populations: [{ country: "Niger", region: "Africa" }],
            },
            {
                commonName: "Grey heron",
                populations: [
                    { country: "Nigeria", region: "Africa" },
                    { country: "Nigeria", region: "Africa" },
                    { country: "Nigeria", region: "Africa" },
                    { country: "Niger", region: "Africa" },
                    { country: "Niue", region: "Oceania" },
                ],
            },
        ])
        expect(describeAll(buildSuggestions(index, "ni", NO_FILTERS))).toEqual([
            "species Nigerian toad",
            "country Nigeria",
            "country Niger",
        ])
    })

    it("matches places only at the start of a word", () => {
        const index = makeIndex([
            {
                commonName: "Kea",
                populations: [
                    { country: "New Zealand", region: "Oceania" },
                    { country: "Iceland", region: "Europe" },
                ],
            },
        ])
        expect(
            describeAll(buildSuggestions(index, "zeal", NO_FILTERS))
        ).toEqual(["country New Zealand"])
        expect(buildSuggestions(index, "land", NO_FILTERS)).toEqual([])
    })

    it("never offers the chosen place", () => {
        const index = makeIndex([{ commonName: "Kea", populations: [ITALY] }])
        const inItaly = withPlace({ kind: "country", name: "Italy" })
        expect(buildSuggestions(index, "ital", inItaly)).toEqual([])
    })

    it("never offers the chosen species", () => {
        const index = makeIndex([
            { commonName: "Bald eagle", populations: [ITALY] },
            { commonName: "Golden eagle", populations: [ITALY] },
        ])
        const baldEagleChosen = {
            ...NO_FILTERS,
            species: { speciesIndex: 0, name: "Bald eagle" },
        }
        expect(
            labelsOf(buildSuggestions(index, "eagle", baldEagleChosen))
        ).toEqual(["Golden eagle"])
    })

    it("offers places whatever the chosen group, ties by all their populations", () => {
        const index = makeIndex([
            {
                commonName: "Kea",
                populations: [
                    { country: "Mali", region: "Africa", group: "Birds" },
                    { country: "Malawi", region: "Africa", group: "Birds" },
                    { country: "Malawi", region: "Africa", group: "Birds" },
                    { country: "Malta", region: "Europe", group: "Fishes" },
                    { country: "Malta", region: "Europe", group: "Fishes" },
                    { country: "Malta", region: "Europe", group: "Fishes" },
                ],
            },
        ])
        const birds: Filters = { ...NO_FILTERS, group: "Birds" }
        expect(describeAll(buildSuggestions(index, "mal", birds))).toEqual([
            "country Malta",
            "country Malawi",
        ])
        expect(describeAll(buildSuggestions(index, "malt", birds))).toEqual([
            "country Malta",
        ])
    })

    it("offers a name that is both a country and a region once, as the region", () => {
        const waters = {
            country: "International Waters",
            region: "International Waters",
        }
        const index = makeIndex([{ commonName: "Kea", populations: [waters] }])
        expect(
            describeAll(buildSuggestions(index, "intern", NO_FILTERS))
        ).toEqual(["region International Waters"])
    })

    it("falls back to fuzzy species matches only when nothing matches literally", () => {
        const index = makeIndex([
            { commonName: "Bald eagle", populations: [ITALY] },
            { commonName: "Brown kiwi", populations: [ITALY] },
            { commonName: "Dybowski's twinspot", populations: [ITALY] },
        ])
        expect(
            labelsOf(buildSuggestions(index, "bld egl", NO_FILTERS))
        ).toEqual(["Bald eagle"])
        expect(labelsOf(buildSuggestions(index, "kiwi", NO_FILTERS))).toEqual([
            "Brown kiwi",
        ])
    })

    it("skips the fuzzy fallback when only a place matches literally", () => {
        const index = makeIndex([
            { commonName: "White trevally", populations: [ITALY] },
        ])
        expect(
            describeAll(buildSuggestions(index, "italy", NO_FILTERS))
        ).toEqual(["country Italy"])
    })

    it("falls back to fuzzy places and statuses too", () => {
        const index = makeIndex([
            { commonName: "Kea", status: "EN", populations: [ITALY] },
        ])
        expect(
            describeAll(buildSuggestions(index, "itly", NO_FILTERS))
        ).toEqual(["country Italy"])
        expect(
            describeAll(buildSuggestions(index, "endangerd", NO_FILTERS))
        ).toEqual(["status Endangered"])
    })

    it("never offers the chosen place or status as a fuzzy match", () => {
        const index = makeIndex([
            { commonName: "Kea", status: "EN", populations: [ITALY] },
            { commonName: "Saola", status: "CR", populations: [FRANCE] },
        ])
        expect(
            buildSuggestions(
                index,
                "itly",
                withPlace({ kind: "country", name: "Italy" })
            )
        ).toEqual([])
        expect(
            labelsOf(
                buildSuggestions(index, "endangerd", {
                    ...NO_FILTERS,
                    status: "EN",
                })
            )
        ).toEqual(["Critically Endangered"])
    })

    it("keeps fuzzy species within the place chip", () => {
        const index = makeIndex([
            { commonName: "Bald eagle", populations: [FRANCE] },
        ])
        const inItaly = withPlace({ kind: "country", name: "Italy" })
        expect(buildSuggestions(index, "bld egl", inItaly)).toEqual([])
    })
})

describe(findExactSuggestion, () => {
    const index = makeIndex([
        {
            commonName: "Kea",
            status: "EN",
            populations: [ITALY, { country: "Réunion", region: "Africa" }],
        },
        { commonName: "Robin", populations: [FRANCE] },
        {
            commonName: "Robin",
            scientificName: "Petroica",
            populations: [ITALY],
        },
    ])

    it("finds the place, species or status whose name is the typed text, ignoring case, accents and spaces", () => {
        expect(describeExact(" ITALY ")).toBe("country Italy")
        expect(describeExact("reunion")).toBe("country Réunion")
        expect(describeExact("europe")).toBe("region Europe")
        expect(describeExact("kea")).toBe("species Kea")
        expect(describeExact("Endangered")).toBe("status Endangered")
    })

    it("finds nothing for a partial name", () => {
        expect(findExactSuggestion(index, "ital", NO_FILTERS)).toBeNull()
        expect(findExactSuggestion(index, "", NO_FILTERS)).toBeNull()
    })

    it("finds no species from outside the place, group or status pills", () => {
        const inFrance = withPlace({ kind: "country", name: "France" })
        expect(findExactSuggestion(index, "kea", inFrance)).toBeNull()
        expect(
            findExactSuggestion(index, "kea", { ...NO_FILTERS, status: "LC" })
        ).toBeNull()
    })

    it("finds nothing when two species share the name", () => {
        expect(findExactSuggestion(index, "robin", NO_FILTERS)).toBeNull()
    })

    function describeExact(input: string): string | undefined {
        const suggestion = findExactSuggestion(index, input, NO_FILTERS)
        return suggestion ? describeAll([suggestion])[0] : undefined
    }
})

function makeIndex(fixtures: SpeciesFixture[]): SuggestionIndex {
    const species: Species[] = fixtures.map(
        ({ commonName, scientificName = commonName, status }) => ({
            commonName,
            scientificName,
            photo: null,
            redListStatus: status
                ? { category: status, assessmentYear: null }
                : null,
            group: "Mammals",
        })
    )
    const populations = fixtures.flatMap((fixture, speciesIndex) =>
        fixture.populations.map((population) =>
            makePopulation(speciesIndex, population)
        )
    )
    return buildSuggestionIndex({ species, populations })
}

function makePopulation(
    speciesIndex: number,
    { country, region, group = "Birds" }: PopulationFixture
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

function repeat(
    population: PopulationFixture,
    count: number
): PopulationFixture[] {
    return Array.from({ length: count }, () => population)
}

function withPlace(place: Place): Filters {
    return { ...NO_FILTERS, place }
}

function labelsOf(suggestions: Suggestion[]): string[] {
    return suggestions.map((suggestion) => suggestion.label)
}

function describeAll(suggestions: Suggestion[]): string[] {
    return suggestions.map((suggestion) => {
        if (suggestion.kind === "place")
            return `${suggestion.place.kind} ${suggestion.label}`
        return `${suggestion.kind} ${suggestion.label}`
    })
}
