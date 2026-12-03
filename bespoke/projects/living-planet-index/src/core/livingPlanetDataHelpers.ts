export type PopulationId = number & { readonly __brand: "PopulationId" }

export const GROUPS = [
    "Mammals",
    "Birds",
    "Reptiles",
    "Amphibians",
    "Fishes",
] as const
export type Group = (typeof GROUPS)[number]

export type Photo =
    | {
          source: "inaturalist"
          id: number
          photographer: string
          licence: string
      }
    | {
          source: "commons"
          id: string
          photographer: string
          licence: string
          fileName: string
      }

export const RED_LIST_CATEGORIES = [
    "EX",
    "EW",
    "CR",
    "EN",
    "VU",
    "NT",
    "LC",
    "DD",
] as const

export type RedListCategory = (typeof RED_LIST_CATEGORIES)[number]

export interface RedListStatus {
    category: RedListCategory
    assessmentYear: number | null
}

export interface Species {
    scientificName: string
    commonName: string
    photo: Photo | null
    redListStatus: RedListStatus | null
    group: Group
}

export interface Population {
    id: PopulationId
    speciesIndex: number
    group: Group
    country: string
    region: string
    place: string
    detail: string
    lat: number
    lon: number
    annual: number | null
    n: number
    firstYear: number
    lastYear: number
    /** Empty when the source doesn't record them */
    units: string
    unitNote: string
}

export interface SpeciesDescription {
    firstParagraph: string
    articleTitle: string
}

export type DescriptionsByScientificName = Map<string, SpeciesDescription>

export type ValuesByYearOffset = readonly (number | null)[]

export interface LivingPlanetMetadata {
    populations: Population[]
    species: Species[]
}

export interface LivingPlanetMetadataFile {
    fields: readonly string[]
    dicts: Readonly<Record<string, readonly unknown[]>>
    rows: readonly (readonly unknown[])[]
}

export interface StackOffsetsFile {
    ids: readonly unknown[]
    east: readonly unknown[]
    north: readonly unknown[]
}

export interface SpreadPositions {
    lonByPopulationIndex: Float64Array
    latByPopulationIndex: Float64Array
}

export interface LivingPlanetValuesFile {
    v: readonly (readonly unknown[])[]
}

export interface LivingPlanetCitationsFile {
    cite: readonly unknown[]
    rows: readonly unknown[]
}

export type LivingPlanetDescriptionsFile = Readonly<Record<string, unknown>>

const KM_PER_LATITUDE_DEGREE = 111.32
const OFFSET_UNITS_PER_KM = 10

const REQUIRED_COLUMNS = [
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
] as const

export function decodeMetadata(
    file: LivingPlanetMetadataFile
): LivingPlanetMetadata {
    const columns = locateColumns(file.fields)
    const speciesEntries = readList(file.dicts, "species").map(decodeSpecies)

    const populations = file.rows.map((row): Population => {
        const speciesIndex = readNumber(row, columns, "species")
        if (!Number.isInteger(speciesIndex) || !speciesEntries[speciesIndex]) {
            throw new Error(
                `Column "species": index ${speciesIndex} out of range`
            )
        }
        return {
            id: toPopulationId(readNumber(row, columns, "id")),
            speciesIndex,
            group: readGroup(file.dicts, row, columns),
            country: readDictString(file.dicts, row, columns, "country"),
            region: readDictString(file.dicts, row, columns, "region"),
            place: readDictString(file.dicts, row, columns, "place"),
            detail: readDictString(file.dicts, row, columns, "detail"),
            lat: readNumber(row, columns, "lat"),
            lon: readNumber(row, columns, "lon"),
            annual: readNullableNumber(row, columns, "annual"),
            n: readNumber(row, columns, "n"),
            firstYear: readNumber(row, columns, "y0"),
            lastYear: readNumber(row, columns, "y1"),
            units: readDictString(file.dicts, row, columns, "units"),
            unitNote: readDictString(file.dicts, row, columns, "unote"),
        }
    })

    const groupBySpeciesIndex = new Map<number, Group>()
    for (const population of populations) {
        if (groupBySpeciesIndex.has(population.speciesIndex)) continue
        groupBySpeciesIndex.set(population.speciesIndex, population.group)
    }

    const species = speciesEntries.map((entry, index): Species => {
        const group = groupBySpeciesIndex.get(index)
        if (!group) {
            throw new Error(
                `Species "${entry.scientificName}" has no populations`
            )
        }
        return { ...entry, group }
    })

    return { populations, species }
}

export function decodeValues(
    file: LivingPlanetValuesFile,
    populationCount: number
): ValuesByYearOffset[] {
    if (file.v.length !== populationCount) {
        throw new Error(
            `Expected values for ${populationCount} populations, got ${file.v.length}`
        )
    }
    return file.v.map((cells, rowIndex) =>
        cells.map((cell) => {
            if (cell === null || typeof cell === "number") return cell
            throw new Error(
                `Values row ${rowIndex}: cell is not a number or null`
            )
        })
    )
}

/** One citation per population, in population order */
export function decodeCitations(
    file: LivingPlanetCitationsFile,
    populationCount: number
): string[] {
    if (file.rows.length !== populationCount) {
        throw new Error(
            `Expected citations for ${populationCount} populations, got ${file.rows.length}`
        )
    }
    return file.rows.map((index, rowIndex) => {
        if (typeof index !== "number") {
            throw new Error(`Citations row ${rowIndex}: expected an index`)
        }
        const citation = file.cite[index]
        if (typeof citation === "string") return citation
        throw new Error(`Citations row ${rowIndex}: index out of range`)
    })
}

export function decodeDescriptions(
    file: LivingPlanetDescriptionsFile
): DescriptionsByScientificName {
    const descriptions: DescriptionsByScientificName = new Map()
    for (const [scientificName, entry] of Object.entries(file)) {
        if (!isDescriptionEntry(entry)) {
            throw new Error(
                `Description for "${scientificName}": expected [firstParagraph, articleTitle]`
            )
        }
        const [firstParagraph, articleTitle] = entry
        descriptions.set(scientificName, { firstParagraph, articleTitle })
    }
    return descriptions
}

type ColumnName = (typeof REQUIRED_COLUMNS)[number]
type Columns = Readonly<Record<ColumnName, number>>

export function createUnspreadPositions(
    populations: readonly Pick<Population, "lon" | "lat">[]
): SpreadPositions {
    return {
        lonByPopulationIndex: Float64Array.from(
            populations,
            (population) => population.lon
        ),
        latByPopulationIndex: Float64Array.from(
            populations,
            (population) => population.lat
        ),
    }
}

export function decodeStackOffsets(
    file: StackOffsetsFile,
    populations: readonly Pick<Population, "id" | "lon" | "lat">[]
): SpreadPositions {
    const ids = readNumberColumn(file, "ids")
    const east = readNumberColumn(file, "east")
    const north = readNumberColumn(file, "north")
    if (ids.length !== east.length || ids.length !== north.length) {
        throw new Error("Stack offsets: columns differ in length")
    }

    const indexById = new Map<number, number>(
        populations.map((population, index) => [population.id, index])
    )
    const { lonByPopulationIndex, latByPopulationIndex } =
        createUnspreadPositions(populations)
    ids.forEach((id, position) => {
        const index = indexById.get(id)
        if (index === undefined) return
        const { lon, lat } = populations[index]
        const eastKm = east[position] / OFFSET_UNITS_PER_KM
        const northKm = north[position] / OFFSET_UNITS_PER_KM
        latByPopulationIndex[index] = lat + northKm / KM_PER_LATITUDE_DEGREE
        lonByPopulationIndex[index] = mirrorAtAntimeridian(
            lon +
                eastKm /
                    (KM_PER_LATITUDE_DEGREE * Math.cos((lat * Math.PI) / 180))
        )
    })
    return { lonByPopulationIndex, latByPopulationIndex }
}

function readNumberColumn(
    file: StackOffsetsFile,
    name: keyof StackOffsetsFile
): number[] {
    const column: unknown = file[name]
    if (!Array.isArray(column)) {
        throw new Error(`Stack offsets: "${name}" is not a list`)
    }
    return column.map((value: unknown) => {
        if (typeof value !== "number" || !Number.isFinite(value)) {
            throw new Error(`Stack offsets: "${name}" holds ${String(value)}`)
        }
        return value
    })
}

function mirrorAtAntimeridian(lon: number): number {
    if (lon > 180) return 360 - lon
    if (lon < -180) return -360 - lon
    return lon
}

function locateColumns(fields: readonly string[]): Columns {
    return Object.fromEntries(
        REQUIRED_COLUMNS.map((name) => {
            const index = fields.indexOf(name)
            if (index === -1) throw new Error(`Missing column "${name}"`)
            return [name, index]
        })
    ) as Columns
}

function readCell(
    row: readonly unknown[],
    columns: Columns,
    name: ColumnName
): unknown {
    return row[columns[name]]
}

function readNumber(
    row: readonly unknown[],
    columns: Columns,
    name: ColumnName
): number {
    const cell = readCell(row, columns, name)
    if (typeof cell === "number") return cell
    throw new Error(`Column "${name}": expected a number`)
}

function readNullableNumber(
    row: readonly unknown[],
    columns: Columns,
    name: ColumnName
): number | null {
    const cell = readCell(row, columns, name)
    if (cell === null || typeof cell === "number") return cell
    throw new Error(`Column "${name}": expected a number or null`)
}

function readList(
    dicts: LivingPlanetMetadataFile["dicts"],
    name: string
): readonly unknown[] {
    const list = dicts[name]
    if (!list) throw new Error(`Missing dictionary "${name}"`)
    return list
}

function readDictString(
    dicts: LivingPlanetMetadataFile["dicts"],
    row: readonly unknown[],
    columns: Columns,
    name: ColumnName
): string {
    const index = readNumber(row, columns, name)
    const entry = readList(dicts, name)[index]
    if (typeof entry === "string") return entry
    throw new Error(`Column "${name}": index ${index} out of range`)
}

function readGroup(
    dicts: LivingPlanetMetadataFile["dicts"],
    row: readonly unknown[],
    columns: Columns
): Group {
    const group = readDictString(dicts, row, columns, "group")
    if (isGroup(group)) return group
    throw new Error(`Column "group": unknown group "${group}"`)
}

function isGroup(value: string): value is Group {
    return GROUPS.some((group) => group === value)
}

function toPopulationId(id: number): PopulationId {
    return id as PopulationId
}

function decodeSpecies(entry: unknown): Omit<Species, "group"> {
    if (!Array.isArray(entry)) throw new Error("Species entry is not an array")
    const [scientificName, commonName, photo, redListStatus] = entry
    if (typeof scientificName !== "string" || typeof commonName !== "string") {
        throw new Error("Species entry: names must be strings")
    }
    return {
        scientificName,
        commonName,
        photo: decodePhoto(photo),
        redListStatus: decodeRedListStatus(redListStatus),
    }
}

function decodePhoto(photo: unknown): Photo | null {
    if (photo === null) return null
    if (!Array.isArray(photo)) throw new Error("Species photo is not an array")
    const [id, photographer, licence, source, fileName] = photo
    if (typeof photographer !== "string" || typeof licence !== "string") {
        throw new Error(
            "Species photo: photographer and licence must be strings"
        )
    }
    if (source === "commons") {
        if (typeof id !== "string" || typeof fileName !== "string") {
            throw new Error("Species photo: invalid Commons entry")
        }
        return { source: "commons", id, photographer, licence, fileName }
    }
    if (typeof id !== "number") {
        throw new Error("Species photo: invalid iNaturalist entry")
    }
    return { source: "inaturalist", id, photographer, licence }
}

function decodeRedListStatus(status: unknown): RedListStatus | null {
    if (status === undefined || status === null) return null
    if (!Array.isArray(status)) {
        throw new Error("Species Red List status: not an array")
    }
    const [category, assessmentYear] = status
    if (!isRedListCategory(category)) {
        throw new Error(
            `Species Red List status: unknown category "${String(category)}"`
        )
    }
    if (assessmentYear !== null && typeof assessmentYear !== "number") {
        throw new Error(
            "Species Red List status: assessment year must be a number or null"
        )
    }
    return { category, assessmentYear }
}

function isRedListCategory(value: unknown): value is RedListCategory {
    return RED_LIST_CATEGORIES.some((category) => category === value)
}

function isDescriptionEntry(entry: unknown): entry is [string, string] {
    return (
        Array.isArray(entry) &&
        entry.length === 2 &&
        entry.every((item) => typeof item === "string")
    )
}
