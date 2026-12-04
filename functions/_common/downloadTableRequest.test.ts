import { describe, expect, it, vi } from "vitest"
import {
    EntitySelectionMode,
    GRAPHER_CHART_TYPES,
    GRAPHER_TAB_CONFIG_OPTIONS,
} from "@ourworldindata/types"
import { GrapherState } from "@ourworldindata/grapher"
import {
    SampleColumnSlugs,
    SynthesizeGDPTable,
} from "@ourworldindata/core-table"
import { assembleCsv } from "./downloadFunctions.js"
import { constructReadme } from "./readmeTools.js"
import {
    getActiveDownloadFilters,
    parseDownloadTableRequest,
} from "./downloadTableRequest.js"

// The image renderer imports font binaries that Vite can't load in tests
vi.mock(import("./grapherRenderer.js"), () => ({}))

/**
 * A CSV download without `csvType` treats `country` and `time` as filters on
 * the full data: the named dimension is restricted, the other one stays
 * complete, and the chart's own state (default selection, time range, tab,
 * stack mode) has no effect. Explicit `csvType=full` and `csvType=filtered`
 * keep their meaning.
 *
 * The chart below is set up so that its view differs from the full data in
 * every dimension: it selects only France, starts in 2005 and opens on the
 * map tab, which shows a single year. Data covers six entities, 2000–2009.
 */

const ALL_ENTITIES = [
    "England and Wales",
    "France",
    "Germany",
    "Iceland",
    "Peru",
    "United States",
]
const ALL_YEARS = [2000, 2001, 2002, 2003, 2004, 2005, 2006, 2007, 2008, 2009]

function makeChart(
    queryStr: string,
    config: Partial<ConstructorParameters<typeof GrapherState>[0]> = {}
): GrapherState {
    // Built the way the worker builds it: query params first, data after
    const grapherState = new GrapherState({
        chartTypes: [GRAPHER_CHART_TYPES.LineChart],
        hasMapTab: true,
        tab: GRAPHER_TAB_CONFIG_OPTIONS.map,
        minTime: 2005,
        selectedEntityNames: ["France"],
        ySlugs: SampleColumnSlugs.GDP,
        queryStr,
        ...config,
    })
    grapherState.inputTable = SynthesizeGDPTable(
        { entityNames: ALL_ENTITIES, timeRange: [2000, 2010] },
        12 // seed
    )
    return grapherState
}

function downloadRows(queryStr: string, config = {}): string[][] {
    const csv = assembleCsv(
        makeChart(queryStr, config),
        new URLSearchParams(queryStr)
    )
    return csv
        .trim()
        .split("\n")
        .slice(1)
        .map((line) => line.split(","))
}

function entitiesAndYears(rows: string[][]): {
    entities: string[]
    years: number[]
} {
    return {
        entities: [...new Set(rows.map((row) => row[0]))],
        years: [...new Set(rows.map((row) => Number(row[2])))].sort(),
    }
}

describe("CSV download without csvType", () => {
    it("restricts both dimensions when both are named", () => {
        expect(
            entitiesAndYears(downloadRows("?country=ISL&time=2003..2005"))
        ).toEqual({ entities: ["Iceland"], years: [2003, 2004, 2005] })
    })

    it("keeps every year when only country is named", () => {
        // The chart view would start in 2005, and its map tab would ignore
        // the country and show a single year
        expect(entitiesAndYears(downloadRows("?country=~ISL"))).toEqual({
            entities: ["Iceland"],
            years: ALL_YEARS,
        })
    })

    it("keeps every entity when only time is named", () => {
        // The chart view would keep only the selected France
        expect(entitiesAndYears(downloadRows("?time=2003..2005"))).toEqual({
            entities: ALL_ENTITIES,
            years: [2003, 2004, 2005],
        })
    })

    it.each([
        ["2005", [2005]],
        ["latest", [2009]],
        ["earliest", [2000]],
        ["earliest..2001", [2000, 2001]],
        ["2008..latest", [2008, 2009]],
        // Legacy open-ended range
        ["2008..", [2008, 2009]],
    ])("reads time=%s like Grapher does", (time, years) => {
        expect(entitiesAndYears(downloadRows(`?time=${time}`))).toEqual({
            entities: ALL_ENTITIES,
            years,
        })
    })

    it.each([
        ["country=ISL", ["Iceland"]],
        ["country=~ISL~DEU", ["Germany", "Iceland"]],
        ["country=~Iceland", ["Iceland"]],
        // Legacy `+`-delimited form
        ["country=ISL+DEU", ["Germany", "Iceland"]],
    ])("reads %s like Grapher does", (country, entities) => {
        expect(entitiesAndYears(downloadRows(`?${country}`))).toEqual({
            entities,
            years: ALL_YEARS,
        })
    })

    it("resolves latest against the requested entities' data", () => {
        // Iceland's data ends in 2006, the other countries' in 2009
        const grapherState = makeChart("?country=~ISL&time=latest")
        grapherState.inputTable = grapherState.inputTable.rowFilter(
            (row) => !(row.entityName === "Iceland" && Number(row.year) > 2006),
            "Drop Iceland's recent years"
        )
        const csv = assembleCsv(
            grapherState,
            new URLSearchParams("?country=~ISL&time=latest")
        )
        expect(csv.trim().split("\n").slice(1)).toEqual([
            expect.stringMatching(/^Iceland,ISL,2006,/),
        ])
    })

    it("reads the legacy year param as time", () => {
        expect(entitiesAndYears(downloadRows("?year=2005")).years).toEqual([
            2005,
        ])
    })

    it("filters by country even if the chart doesn't let users change entities", () => {
        expect(
            entitiesAndYears(
                downloadRows("?country=~ISL", {
                    addCountryMode: EntitySelectionMode.Disabled,
                })
            ).entities
        ).toEqual(["Iceland"])
    })

    it("returns the full data's rows, untouched by other chart params", () => {
        // stackMode=relative and tab=table would change the chart view's values
        // and rows; here they must not, so the rows are exactly the full
        // download's Iceland rows, in the same order
        const fullIcelandRows = downloadRows("?csvType=full").filter(
            (row) => row[0] === "Iceland"
        )
        expect(
            downloadRows("?country=~ISL&tab=table&stackMode=relative")
        ).toEqual(fullIcelandRows)
    })

    it.each([
        // Without a `~`, Grapher would split these on spaces
        ["country=England%20and%20Wales", ["England and Wales"]],
        ["country=United+States", ["United States"]],
        ["country=USA", ["United States"]],
        // With a `~`, names are taken as given
        ["country=~England%20and%20Wales~FRA", ["England and Wales", "France"]],
    ])("reads %s as one entity when the chart has it", (country, entities) => {
        expect(entitiesAndYears(downloadRows(`?${country}`)).entities).toEqual(
            entities
        )
    })

    it("still splits a value without ~ on spaces when that names the chart's entities", () => {
        // Legacy `+`-delimited form, decoded to "ISL DEU"
        expect(
            entitiesAndYears(downloadRows("?country=ISL+DEU")).entities
        ).toEqual(["Germany", "Iceland"])
    })

    it.each(["?country=", "?time=foo", "?tab=chart&stackMode=relative", ""])(
        "returns the full data when there is no usable country or time filter (%s)",
        (queryStr) => {
            expect(entitiesAndYears(downloadRows(queryStr))).toEqual({
                entities: ALL_ENTITIES,
                years: ALL_YEARS,
            })
        }
    )

    it("ignores an invalid time but still applies the country", () => {
        expect(
            entitiesAndYears(downloadRows("?country=~ISL&time=foo"))
        ).toEqual({ entities: ["Iceland"], years: ALL_YEARS })
    })
})

describe("CSV download for a country the chart doesn't have", () => {
    // A header-only CSV reads as "this data doesn't exist", so a country that
    // matches nothing is a bad request, also when other countries match
    const expectBadRequest = (queryStr: string, message: string): void => {
        expect(() => downloadRows(queryStr)).toThrow(
            expect.objectContaining({ status: 400, message })
        )
    }
    const HINT =
        'Pass entity names as they appear in the chart, or ISO codes, joined with "~", e.g. country=~USA~FRA.'

    it.each([
        [
            "?country=~XYZ",
            `country=~XYZ: this chart has no data for "XYZ". ${HINT}`,
        ],
        [
            "?country=~XYZ&time=latest",
            `country=~XYZ: this chart has no data for "XYZ". ${HINT}`,
        ],
        [
            "?country=~ISL~Atlantis~XYZ&time=2003..2005",
            `country=~ISL~Atlantis~XYZ: this chart has no data for "Atlantis", "XYZ". ${HINT}`,
        ],
        // Neither the whole value nor its words are entities
        [
            "?country=Scotland%20and%20Wales",
            `country=Scotland and Wales: this chart has no data for "Scotland", "and", "Wales". ${HINT}`,
        ],
    ])("rejects %s", (queryStr, message) => {
        expectBadRequest(queryStr, message)
    })

    it("still ignores unknown countries with an explicit csvType", () => {
        expect(downloadRows("?csvType=full&country=~XYZ")).toHaveLength(
            ALL_ENTITIES.length * ALL_YEARS.length
        )
    })
})

describe("CSV download with an explicit csvType", () => {
    it("csvType=full ignores country and time", () => {
        expect(
            entitiesAndYears(
                downloadRows("?csvType=full&country=~ISL&time=2003..2005")
            )
        ).toEqual({ entities: ALL_ENTITIES, years: ALL_YEARS })
    })

    it("csvType=filtered still returns the chart's view", () => {
        // On the map tab: every country, but only the map's single year
        expect(
            entitiesAndYears(downloadRows("?csvType=filtered&country=~ISL"))
        ).toEqual({
            // England and Wales isn't on the map
            entities: ["France", "Germany", "Iceland", "Peru", "United States"],
            years: [2009],
        })
    })
})

describe(parseDownloadTableRequest, () => {
    it("reads country and time", () => {
        expect(
            parseDownloadTableRequest(
                new URLSearchParams("country=~ISL~FRA&time=2000..latest")
            )
        ).toEqual({
            type: "urlFilters",
            country: {
                raw: "~ISL~FRA",
                entityNames: ["Iceland", "France"],
                wholeValue: undefined,
            },
            time: { param: "2000..latest", bounds: [2000, Infinity] },
        })
    })
})

describe(getActiveDownloadFilters, () => {
    const filters = (queryStr: string, multiDimDimensions?: string[]) =>
        getActiveDownloadFilters(
            makeChart(""),
            new URLSearchParams(queryStr),
            multiDimDimensions
        )

    it("lists only country and time for an inferred filter", () => {
        expect(filters("country=~ISL&tab=map&stackMode=relative")).toEqual({
            country: "~ISL",
        })
    })

    it("lists every chart param for the chart's view", () => {
        expect(filters("csvType=filtered&country=~ISL&tab=map")).toEqual({
            country: "~ISL",
            tab: "map",
        })
    })

    it("lists no country or time for the full data", () => {
        expect(filters("csvType=full&country=~ISL&time=2005")).toEqual({})
    })

    it("lists multi-dim view params, which pick the downloaded data", () => {
        expect(filters("csvType=full&age=adults&tab=map", ["age"])).toEqual({
            age: "adults",
        })
        expect(filters("time=2005&age=adults", ["age"])).toEqual({
            age: "adults",
            time: "2005",
        })
    })
})

describe("readme of a download", () => {
    const readme = (queryStr: string): string => {
        const grapherState = makeChart(queryStr)
        return constructReadme(
            grapherState,
            grapherState.tableForDownload.getColumns([SampleColumnSlugs.GDP]),
            new URLSearchParams(queryStr)
        )
    }

    it("lists the inferred filters as active", () => {
        expect(readme("?country=~ISL~DEU&tab=map")).toContain(
            "The following filters were applied:\n- country: ISL, DEU\n\n"
        )
    })

    it("lists a country read from the whole value under its name", () => {
        expect(readme("?country=England%20and%20Wales")).toContain(
            "The following filters were applied:\n- country: England and Wales\n\n"
        )
    })

    it("doesn't claim a full download was filtered", () => {
        expect(
            readme("?v=1&csvType=full&useColumnShortNames=false")
        ).not.toContain("Active Filters")
        expect(readme("?csvType=full&country=~ISL")).not.toContain(
            "Active Filters"
        )
    })
})
