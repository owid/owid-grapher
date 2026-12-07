import { describe, it, expect } from "vitest"
import {
    decodeCitations,
    decodeDescriptions,
    decodeMetadata,
    decodeStackOffsets,
    decodeValues,
    type LivingPlanetMetadataFile,
    type PopulationId,
    type StackOffsetsFile,
} from "./livingPlanetDataHelpers.js"

const FIELDS = [
    "id",
    "species",
    "group",
    "country",
    "region",
    "place",
    "detail",
    "lat",
    "lon",
    "annual",
    "n",
    "y0",
    "y1",
    "units",
    "unote",
    "sub",
]

const DICTS = {
    group: ["Amphibians", "Birds", "Fishes", "Mammals", "Reptiles"],
    country: ["Chile", "Kenya"],
    region: ["South America", "Africa"],
    place: ["Lake A", "Savanna B"],
    detail: ["", "adults only"],
    units: ["", "Individuals", "Individuals per km"],
    unote: ["", "Encounter rate"],
    species: [
        ["Abramis brama", "Freshwater bream", [170747213, "Someone", "pd"]],
        [
            "Agalychnis annae",
            "Blue-sided treefrog",
            ["c8079de2", "Charles", "cc-by-sa-4.0", "commons", "Frog.jpg"],
        ],
        ["Barbus ablabes", "", null],
    ],
}

const ROWS_IN_FIELDS_ORDER: unknown[][] = [
    [4, 0, 2, 0, 0, 0, 0, -4.5, 55.9, -5.1, 14, 1976, 2019, 1, 0, "x"],
    [9, 1, 0, 1, 1, 1, 1, 1.25, 36.8, null, 3, 1990, 1994, 2, 1, "y"],
    [12, 2, 3, 0, 0, 1, 0, -33, -70, 0.5, 8, 2001, 2001, 0, 0, "z"],
]

function buildFile(
    fields: string[] = FIELDS,
    rows: unknown[][] = ROWS_IN_FIELDS_ORDER
): LivingPlanetMetadataFile {
    const order = fields.map((name) => FIELDS.indexOf(name))
    return {
        fields,
        dicts: DICTS,
        rows: rows.map((row) => order.map((index) => row[index])),
    }
}

function buildFileWithSpecies(species: unknown[][]): LivingPlanetMetadataFile {
    const file = buildFile()
    return { ...file, dicts: { ...file.dicts, species } }
}

describe(decodeMetadata, () => {
    it("resolves dict indices to names", () => {
        const { populations } = decodeMetadata(buildFile())
        expect(populations[0]).toMatchObject({
            id: 4,
            group: "Fishes",
            country: "Chile",
            place: "Lake A",
            detail: "",
            units: "Individuals",
            unitNote: "",
            firstYear: 1976,
            lastYear: 2019,
        })
        expect(populations[1]).toMatchObject({
            group: "Amphibians",
            country: "Kenya",
            place: "Savanna B",
            detail: "adults only",
            units: "Individuals per km",
            unitNote: "Encounter rate",
        })
    })

    it("decodes the same populations when columns are reordered", () => {
        const reordered = [...FIELDS].reverse()
        expect(decodeMetadata(buildFile(reordered))).toEqual(
            decodeMetadata(buildFile())
        )
    })

    it("decodes iNaturalist, Commons and missing photos", () => {
        const { species } = decodeMetadata(buildFile())
        expect(species[0].photo).toEqual({
            source: "inaturalist",
            id: 170747213,
            photographer: "Someone",
            licence: "pd",
        })
        expect(species[1].photo).toEqual({
            source: "commons",
            id: "c8079de2",
            photographer: "Charles",
            licence: "cc-by-sa-4.0",
            fileName: "Frog.jpg",
        })
        expect(species[2].photo).toBeNull()
    })

    it("decodes Red List statuses, with and without a year, null or missing", () => {
        const file = buildFileWithSpecies([
            ["Abramis brama", "Freshwater bream", null, ["VU", 2020]],
            ["Agalychnis annae", "Blue-sided treefrog", null, ["LC", null]],
            ["Barbus ablabes", "", null, null],
        ])
        const { species } = decodeMetadata(file)
        expect(species.map((entry) => entry.redListStatus)).toEqual([
            { category: "VU", assessmentYear: 2020 },
            { category: "LC", assessmentYear: null },
            null,
        ])
    })

    it("decodes a species entry from before Red List statuses as having none", () => {
        const { species } = decodeMetadata(buildFile())
        expect(species.map((entry) => entry.redListStatus)).toEqual([
            null,
            null,
            null,
        ])
    })

    it.each([
        ["an unknown category", ["XX", 2020], /unknown category "XX"/],
        ["a non-numeric year", ["VU", "2020"], /assessment year/],
    ])("throws for a Red List status with %s", (_case, status, message) => {
        const file = buildFileWithSpecies([
            ["Abramis brama", "Freshwater bream", null, status],
            ["Agalychnis annae", "Blue-sided treefrog", null, null],
            ["Barbus ablabes", "", null, null],
        ])
        expect(() => decodeMetadata(file)).toThrow(message)
    })

    it("gives each species the group of its populations", () => {
        const { species } = decodeMetadata(buildFile())
        expect(species.map((entry) => entry.group)).toEqual([
            "Fishes",
            "Amphibians",
            "Mammals",
        ])
    })

    it("throws naming a species without populations", () => {
        const rows = ROWS_IN_FIELDS_ORDER.slice(0, 2)
        expect(() => decodeMetadata(buildFile(FIELDS, rows))).toThrow(
            /Barbus ablabes.*no populations/
        )
    })

    it("keeps a null trend null", () => {
        const { populations } = decodeMetadata(buildFile())
        expect(populations[1].annual).toBeNull()
        expect(populations[0].annual).toBe(-5.1)
    })

    it("throws naming a missing column", () => {
        const fields = FIELDS.filter((name) => name !== "lat")
        expect(() => decodeMetadata(buildFile(fields))).toThrow(
            'Missing column "lat"'
        )
    })

    it("throws when a dict index is out of range", () => {
        const rows = ROWS_IN_FIELDS_ORDER.map((row) => [...row])
        rows[0][3] = 99
        expect(() => decodeMetadata(buildFile(FIELDS, rows))).toThrow(
            /"country"/
        )
    })

    it("throws when a species index is out of range", () => {
        const rows = ROWS_IN_FIELDS_ORDER.map((row) => [...row])
        rows[0][1] = 3
        expect(() => decodeMetadata(buildFile(FIELDS, rows))).toThrow(
            /"species"/
        )
    })
})

describe(decodeValues, () => {
    it("returns arrays in row order so values[i] belongs to populations[i]", () => {
        const values = decodeValues({ v: [[1, null, 3], [null], [7, 8]] }, 3)
        expect(values).toEqual([[1, null, 3], [null], [7, 8]])
    })

    it("throws when the number of rows differs from the population count", () => {
        expect(() => decodeValues({ v: [[1], [2]] }, 3)).toThrow()
    })

    it("throws on a cell that is neither a number nor null", () => {
        expect(() => decodeValues({ v: [[1, "2"]] }, 1)).toThrow()
    })
})

describe(decodeCitations, () => {
    it("resolves each population's citation index, in row order", () => {
        const citations = decodeCitations(
            { cite: ["Smith (2001)", "TSX (2023)"], rows: [1, 0, 1] },
            3
        )
        expect(citations).toEqual(["TSX (2023)", "Smith (2001)", "TSX (2023)"])
    })

    it("throws when the number of rows differs from the population count", () => {
        expect(() =>
            decodeCitations({ cite: ["Smith (2001)"], rows: [0, 0] }, 3)
        ).toThrow()
    })

    it("throws on an index outside the citation list", () => {
        expect(() =>
            decodeCitations({ cite: ["Smith (2001)"], rows: [1] }, 1)
        ).toThrow("index out of range")
    })
})

describe(decodeDescriptions, () => {
    it("keys each paragraph and article title by scientific name", () => {
        const descriptions = decodeDescriptions({
            "Abramis brama": ["The common bream is a fish.", "Common bream"],
        })
        expect([...descriptions]).toEqual([
            [
                "Abramis brama",
                {
                    firstParagraph: "The common bream is a fish.",
                    articleTitle: "Common bream",
                },
            ],
        ])
    })

    it.each([
        ["not an array", "The common bream is a fish."],
        [
            "three elements",
            ["The common bream is a fish.", "Common bream", "Bream"],
        ],
        ["a non-string paragraph", [null, "Common bream"]],
        ["a non-string title", ["The common bream is a fish.", 7]],
    ])("throws naming the species for an entry with %s", (_case, entry) => {
        expect(() => decodeDescriptions({ "Abramis brama": entry })).toThrow(
            "Abramis brama"
        )
    })
})

describe(decodeStackOffsets, () => {
    const populations = [
        { id: 5 as PopulationId, lon: 10, lat: 0 },
        { id: 7 as PopulationId, lon: 10, lat: 0 },
    ]

    it("moves a population by its own offset, found by id", () => {
        const { lonByPopulationIndex, latByPopulationIndex } =
            decodeStackOffsets(
                { ids: [7], east: [100], north: [0] },
                populations
            )

        expect(lonByPopulationIndex[1]).toBeCloseTo(10 + 10 / 111.32, 9)
        expect(latByPopulationIndex[1]).toBe(0)
        expect([lonByPopulationIndex[0], latByPopulationIndex[0]]).toEqual([
            10, 0,
        ])
    })

    it("moves north by a tenth of a kilometre per unit", () => {
        const { lonByPopulationIndex, latByPopulationIndex } =
            decodeStackOffsets(
                { ids: [7], east: [0], north: [1113] },
                populations
            )

        expect(latByPopulationIndex[1]).toBeCloseTo(111.3 / 111.32, 9)
        expect(lonByPopulationIndex[1]).toBe(10)
    })

    it("widens an eastward step in degrees away from the equator", () => {
        const { lonByPopulationIndex } = decodeStackOffsets(
            { ids: [7], east: [100], north: [0] },
            [{ id: 7 as PopulationId, lon: 10, lat: 60 }]
        )

        expect(lonByPopulationIndex[0]).toBeCloseTo(10 + 10 / (111.32 * 0.5), 6)
    })

    it("ignores an id that matches no population", () => {
        const { lonByPopulationIndex, latByPopulationIndex } =
            decodeStackOffsets(
                { ids: [99], east: [100], north: [100] },
                populations
            )

        expect([...lonByPopulationIndex]).toEqual([10, 10])
        expect([...latByPopulationIndex]).toEqual([0, 0])
    })

    it("mirrors a longitude pushed past the antimeridian back into range", () => {
        const { lonByPopulationIndex } = decodeStackOffsets(
            { ids: [1], east: [200], north: [0] },
            [{ id: 1 as PopulationId, lon: 179.95, lat: 0 }]
        )

        expect(lonByPopulationIndex[0]).toBeCloseTo(
            360 - (179.95 + 20 / 111.32),
            9
        )
    })

    it.each([
        ["a column that is not a list", { ids: [7], east: 100, north: [0] }],
        ["a string value", { ids: [7], east: ["100"], north: [0] }],
        ["a NaN value", { ids: [7], east: [NaN], north: [0] }],
        [
            "columns of different lengths",
            { ids: [7, 5], east: [100], north: [0] },
        ],
    ])("throws on %s", (_, file) => {
        expect(() =>
            decodeStackOffsets(file as unknown as StackOffsetsFile, populations)
        ).toThrow()
    })
})
