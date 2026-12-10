import { expect, it, describe } from "vitest"

import { ColumnTypeNames, CoreMatrix, Time } from "@ourworldindata/types"
import {
    emptyColumnsInFirstRowInDelimited,
    getDropIndexes,
    toleranceInterpolation,
    matrixToDelimited,
    parseDelimited,
    rowsToMatrix,
    sortColumnStore,
    trimArray,
    trimEmptyRows,
    trimMatrix,
    linearInterpolation,
    concatColumnStores,
    guessColumnDefFromSlugAndRow,
    standardizeSlugs,
    binarySearchSortedIndex,
} from "./CoreTableUtils.js"
import { ErrorValueTypes } from "./ErrorValues.js"
import { imemo } from "@ourworldindata/utils"

describe(toleranceInterpolation, () => {
    it("handles empty array", () => {
        const valArr: number[] = []
        const timesArr: Time[] = []
        toleranceInterpolation(valArr, timesArr, [], {
            timeToleranceBackwards: 2,
            timeToleranceForwards: 2,
        })
        expect(valArr).toEqual([])
        expect(timesArr).toEqual([])
    })
    it("handles undefined values with infinite tolerance", () => {
        // This is an edge case that can cause problems
        const valArr = [undefined]
        const timesArr = [0]
        toleranceInterpolation(valArr as any[], timesArr, [], {
            timeToleranceBackwards: Infinity,
            timeToleranceForwards: Infinity,
        })
        expect(valArr).toEqual([ErrorValueTypes.NoValueWithinTolerance])
        expect(timesArr).toEqual([0])
    })
    it("leaves array unchanged if tolerance = 0", () => {
        const valArr = [1, undefined, undefined, 3]
        const timesArr = [0, 1, 2, 3]
        const validIndices = valArr.flatMap((v, i) =>
            typeof v === "number" ? [i] : []
        )
        toleranceInterpolation(valArr as any[], timesArr, validIndices, {
            timeToleranceBackwards: 0,
            timeToleranceForwards: 0,
        })
        expect(valArr).toEqual([
            1,
            ErrorValueTypes.NoValueWithinTolerance,
            ErrorValueTypes.NoValueWithinTolerance,
            3,
        ])
    })
    it("fills in gaps in simple case", () => {
        const valArr = [1, undefined, undefined, 3]
        const timesArr = [0, 1, 2, 3]
        const validIndices = valArr.flatMap((v, i) =>
            typeof v === "number" ? [i] : []
        )
        toleranceInterpolation(valArr as any[], timesArr, validIndices, {
            timeToleranceBackwards: 2,
            timeToleranceForwards: 2,
        })
        expect(valArr).toEqual([1, 1, 3, 3])
        expect(timesArr).toEqual([0, 0, 3, 3])
    })
    it("fills in initial and trailing values", () => {
        const valArr = [
            undefined,
            ErrorValueTypes.NaNButShouldBeNumber,
            1,
            ErrorValueTypes.UndefinedButShouldBeNumber,
            undefined,
            undefined,
            3,
            undefined,
        ]
        const timesArr = [0, 1, 2, 3, 4, 5, 6, 7]
        const validIndices = valArr.flatMap((v, i) =>
            typeof v === "number" ? [i] : []
        )
        toleranceInterpolation(valArr as any[], timesArr, validIndices, {
            timeToleranceBackwards: 1,
            timeToleranceForwards: 1,
        })
        expect(valArr).toEqual([
            ErrorValueTypes.NoValueWithinTolerance,
            1,
            1,
            1,
            ErrorValueTypes.NoValueWithinTolerance,
            3,
            3,
            3,
        ])
        expect(timesArr).toEqual([0, 2, 2, 2, 4, 6, 6, 6])
    })
    it("handles infinity tolerance", () => {
        const valArr = [
            undefined,
            ErrorValueTypes.NaNButShouldBeNumber,
            1,
            undefined,
            undefined,
        ]
        const timesArr = [0, 1, 2, 3, 4]
        const validIndices = valArr.flatMap((v, i) =>
            typeof v === "number" ? [i] : []
        )
        toleranceInterpolation(valArr as any[], timesArr, validIndices, {
            timeToleranceBackwards: Infinity,
            timeToleranceForwards: Infinity,
        })
        expect(valArr).toEqual([1, 1, 1, 1, 1])
        expect(timesArr).toEqual([2, 2, 2, 2, 2])
    })

    it("doesn't interpolate values beyond end", () => {
        const valuesAsc = [
            1,
            ErrorValueTypes.MissingValuePlaceholder,
            ErrorValueTypes.MissingValuePlaceholder,
            2,
        ]
        const timesAsc = [0, 1, 2, 3]
        const validIndices = valuesAsc.flatMap((v, i) =>
            typeof v === "number" ? [i] : []
        )
        const tolerance = 1
        toleranceInterpolation(
            valuesAsc,
            timesAsc,
            validIndices,
            {
                timeToleranceForwards: tolerance,
                timeToleranceBackwards: tolerance,
            },
            0,
            3
        )
        expect(valuesAsc).toEqual([
            1,
            1,
            ErrorValueTypes.MissingValuePlaceholder,
            2,
        ])
    })

    it("interpolates values in both directions", () => {
        const valuesAsc = [
            ErrorValueTypes.MissingValuePlaceholder,
            1,
            ErrorValueTypes.MissingValuePlaceholder,
            ErrorValueTypes.MissingValuePlaceholder,
            2,
            ErrorValueTypes.MissingValuePlaceholder,
        ]
        const timesAsc = [0, 1, 2, 3, 4, 5]
        const validIndices = valuesAsc.flatMap((v, i) =>
            typeof v === "number" ? [i] : []
        )
        const tolerance = 1
        toleranceInterpolation(valuesAsc, timesAsc, validIndices, {
            timeToleranceForwards: tolerance,
            timeToleranceBackwards: tolerance,
        })
        expect(valuesAsc).toEqual([1, 1, 1, 2, 2, 2])
    })

    it("interpolates values in the backwards direction", () => {
        const valuesAsc = [
            ErrorValueTypes.MissingValuePlaceholder,
            1,
            ErrorValueTypes.MissingValuePlaceholder,
            ErrorValueTypes.MissingValuePlaceholder,
            2,
            ErrorValueTypes.MissingValuePlaceholder,
        ]
        const timesAsc = [0, 1, 2, 3, 4, 5]
        const validIndices = valuesAsc.flatMap((v, i) =>
            typeof v === "number" ? [i] : []
        )
        const tolerance = 1
        toleranceInterpolation(valuesAsc, timesAsc, validIndices, {
            timeToleranceForwards: 0,
            timeToleranceBackwards: tolerance,
        })
        expect(valuesAsc).toEqual([
            ErrorValueTypes.NoValueWithinTolerance,
            1,
            1,
            ErrorValueTypes.NoValueWithinTolerance,
            2,
            2,
        ])
    })

    it("interpolates values in the forwards direction", () => {
        const valuesAsc = [
            ErrorValueTypes.MissingValuePlaceholder,
            1,
            ErrorValueTypes.MissingValuePlaceholder,
            ErrorValueTypes.MissingValuePlaceholder,
            2,
            ErrorValueTypes.MissingValuePlaceholder,
        ]
        const timesAsc = [0, 1, 2, 3, 4, 5]
        const validIndices = valuesAsc.flatMap((v, i) =>
            typeof v === "number" ? [i] : []
        )
        const tolerance = 1
        toleranceInterpolation(valuesAsc, timesAsc, validIndices, {
            timeToleranceForwards: tolerance,
            timeToleranceBackwards: 0,
        })
        expect(valuesAsc).toEqual([
            1,
            1,
            ErrorValueTypes.NoValueWithinTolerance,
            2,
            2,
            ErrorValueTypes.NoValueWithinTolerance,
        ])
    })
})

describe(linearInterpolation, () => {
    it("interpolates, with extrapolation", () => {
        const values = [
            4,
            ErrorValueTypes.MissingValuePlaceholder,
            ErrorValueTypes.MissingValuePlaceholder,
            1,
            ErrorValueTypes.MissingValuePlaceholder,
        ]
        const timesAsc = [0, 1, 2, 3, 4]
        const validIndices = values.flatMap((v, i) =>
            typeof v === "number" ? [i] : []
        )
        linearInterpolation(values, timesAsc, validIndices, {
            extrapolateAtStart: true,
            extrapolateAtEnd: true,
        })
        expect(values).toEqual([4, 3, 2, 1, 1])
    })

    it("interpolates, without extrapolation", () => {
        const values = [
            4,
            ErrorValueTypes.MissingValuePlaceholder,
            ErrorValueTypes.MissingValuePlaceholder,
            1,
            ErrorValueTypes.MissingValuePlaceholder,
        ]
        const timesAsc = [0, 1, 2, 3, 4]
        const validIndices = values.flatMap((v, i) =>
            typeof v === "number" ? [i] : []
        )
        linearInterpolation(values, timesAsc, validIndices, {})
        expect(values).toEqual([
            4,
            3,
            2,
            1,
            ErrorValueTypes.NoValueForInterpolation,
        ])
    })

    it("interpolates with uneven time spacing", () => {
        const values = [4, ErrorValueTypes.MissingValuePlaceholder, 1]
        const timesAsc = [1900, 1919, 1920]
        const validIndices = values.flatMap((v, i) =>
            typeof v === "number" ? [i] : []
        )
        linearInterpolation(values, timesAsc, validIndices, {})
        // For 1919: should be 4 + (1-4) * (1919-1900)/(1920-1900) = 4 + (-3) * 19/20 = 4 - 2.85 = 1.15
        expect(values).toEqual([4, 1.15, 1])
    })
})

describe("immutable memoization", (): void => {
    class WeatherForecast {
        conditions = "rainy"

        @imemo get forecast(): string {
            return this.conditions
        }
    }

    it("runs getters once", () => {
        const forecast = new WeatherForecast()
        expect(forecast.forecast).toEqual("rainy")

        forecast.conditions = "sunny"
        expect(forecast.forecast).toEqual("rainy")

        const forecast2 = new WeatherForecast()
        forecast2.conditions = "sunny"
        expect(forecast2.forecast).toEqual("sunny")
    })
})

it("can get indexes of cell values to drop in an array", () => {
    const drops = getDropIndexes(3, 2, 1)
    expect(
        [1, 2, 3].map((value, index) => (drops.has(index) ? undefined : value))
    ).toEqual([undefined, undefined, 3])
})

describe("matrix methods", () => {
    it("turns an array of objects into arrays", () => {
        const str = `gdp,pop
1,2`
        expect(rowsToMatrix(parseDelimited(str))).toEqual([
            ["gdp", "pop"],
            ["1", "2"],
        ])

        expect(rowsToMatrix(parseDelimited(""))).toEqual(undefined)

        expect(
            matrixToDelimited(rowsToMatrix(parseDelimited(str))!, ",")
        ).toEqual(str)
    })

    it("handles extra blank cells", () => {
        const table = rowsToMatrix(
            parseDelimited(`gdp pop code
123 345 usa
`)
        )
        expect(matrixToDelimited(trimMatrix(table!), " ")).toEqual(`gdp pop code
123 345 usa`)
    })

    it("handles missing data for some cells", () => {
        const rows = parseDelimited(`gdp,pop
1
1,2`)
        expect(Object.keys(rows[0])).toEqual(["gdp", "pop"])
        expect(rows[0].pop).toEqual("")
    })

    it("can trim an array", () => {
        expect(trimArray([1, "2", "", null, undefined])).toEqual([1, "2"])
        const test = [1, "2", "", null, undefined, 1]
        expect(trimArray(test)).toEqual(test)
    })
})

describe(parseDelimited, () => {
    it("detects delimiter and parses delimited", () => {
        const str = `foo,bar
1,2`
        expect(parseDelimited(str)).toEqual(
            parseDelimited(str.replace(/,/g, "\t"))
        )
    })

    it("trims cells, skips blank lines and lists the columns", () => {
        const rows = parseDelimited("  foo , bar\r\n\r\n 1 , 2 \r\n\r\n")
        expect(rows.columns).toEqual(["foo", "bar"])
        expect([...rows]).toEqual([{ foo: "1", bar: "2" }])
    })

    it.each(["\n", "\r\n"])(
        "skips leading blank lines before selecting the header (%j)",
        (newline) => {
            const rows = parseDelimited(`${newline}${newline}a,b${newline}1,2`)
            expect(rows.columns).toEqual(["a", "b"])
            expect([...rows]).toEqual([{ a: "1", b: "2" }])
        }
    )

    it("returns no columns or rows for only blank lines", () => {
        const rows = parseDelimited("\r\n\r\n")
        expect(rows.columns).toEqual([])
        expect([...rows]).toEqual([])
    })

    it("strips a leading BOM before parsing quoted headers", () => {
        // A comma in the quoted header proves it was unquoted during parsing.
        const rows = parseDelimited('\uFEFF"a,b",c\n1,2')
        expect(rows.columns).toEqual(["a,b", "c"])
        expect([...rows]).toEqual([{ "a,b": "1", c: "2" }])
    })

    it("unquotes cells containing delimiters, quotes and newlines", () => {
        const rows = parseDelimited(`name,note
"Bonaire, Sint Eustatius and Saba","says ""hi""
twice"`)
        expect([...rows]).toEqual([
            {
                name: "Bonaire, Sint Eustatius and Saba",
                note: 'says "hi"\ntwice',
            },
        ])
    })

    it("keeps empty fields as empty strings", () => {
        const rows = parseDelimited("a,b,c\n1,,3\n,,")
        expect([...rows]).toEqual([
            { a: "1", b: "", c: "3" },
            { a: "", b: "", c: "" },
        ])
    })

    it("fills fields missing from short rows and drops extra fields", () => {
        const rows = parseDelimited("a,b,c\n1\n1,2\n1,2,3,4")
        expect([...rows]).toEqual([
            { a: "1", b: "", c: "" },
            { a: "1", b: "2", c: "" },
            { a: "1", b: "2", c: "3" },
        ])
    })

    it("skips empty lines anywhere in the body", () => {
        const rows = parseDelimited("a,b\n\n1,2\n\n\n3,4\n\n")
        expect([...rows]).toEqual([
            { a: "1", b: "2" },
            { a: "3", b: "4" },
        ])
    })

    it("keeps a row of empty fields, which is not an empty line", () => {
        expect([...parseDelimited("a,b\n,\n1,2")]).toEqual([
            { a: "", b: "" },
            { a: "1", b: "2" },
        ])
    })

    it("returns no rows for empty input or a header-only input", () => {
        const empty = parseDelimited("")
        expect([...empty]).toEqual([])
        expect(empty.columns).toEqual([])

        const headerOnly = parseDelimited("a,b\n")
        expect([...headerOnly]).toEqual([])
        expect(headerOnly.columns).toEqual(["a", "b"])
    })

    it("trims quoted cells too, after unquoting", () => {
        expect([...parseDelimited('a,b\n" x ","y "')]).toEqual([
            { a: "x", b: "y" },
        ])
    })

    it("uses an explicit delimiter over the detected one", () => {
        // Detection would pick the tab; the explicit comma keeps it in the cell.
        expect([...parseDelimited("a,b\nx\ty,z", ",")]).toEqual([
            { a: "x\ty", b: "z" },
        ])
    })

    it("detects space-delimited input when there are no tabs or commas", () => {
        expect([...parseDelimited("a b\n1 2")]).toEqual([{ a: "1", b: "2" }])
    })

    it("passes each filled, trimmed row to parseFn", () => {
        const seen: unknown[] = []
        const rows = parseDelimited("a,b\n 1 \n3,4", undefined, (row) => {
            seen.push(row)
            return { sum: Number(row!.a) + Number(row!.b || 0) }
        })
        expect(seen).toEqual([
            { a: "1", b: "" },
            { a: "3", b: "4" },
        ])
        expect([...rows]).toEqual([{ sum: 1 }, { sum: 7 }])
        expect(rows.columns).toEqual(["a", "b"])
    })
})

describe(matrixToDelimited, () => {
    it("writes null and undefined cells as empty fields", () => {
        expect(
            matrixToDelimited(
                [
                    ["a", "b", "c"],
                    [null, 1, undefined],
                    [undefined, null, null],
                ],
                ","
            )
        ).toEqual("a,b,c\n,1,\n,,")
    })

    it("keeps falsy values that aren't null or undefined", () => {
        expect(
            matrixToDelimited(
                [
                    ["zero", "false", "empty"],
                    [0, false, ""],
                ],
                ","
            )
        ).toEqual("zero,false,empty\n0,false,")
    })

    it("defaults to tab-delimited output", () => {
        expect(
            matrixToDelimited([
                ["a", "b"],
                [1, 2],
            ])
        ).toEqual("a\tb\n1\t2")
    })

    it("quotes only cells containing the delimiter, quotes or newlines", () => {
        expect(
            matrixToDelimited(
                [
                    ["delimiter", "quote", "newline", "other delimiter"],
                    ["x\ty", 'say "hi"', "two\nlines", "x,y"],
                ],
                "\t"
            )
        ).toEqual(
            'delimiter\tquote\tnewline\tother delimiter\n"x\ty"\t"say ""hi"""\t"two\nlines"\tx,y'
        )
    })

    it("round-trips tricky cells through parseDelimited", () => {
        const matrix = [
            ["name", "note"],
            ["Bonaire, Sint Eustatius and Saba", 'says "hi"\ntwice'],
            ["", "tab\tinside"],
        ]
        expect(
            rowsToMatrix(parseDelimited(matrixToDelimited(matrix, ","), ","))
        ).toEqual(matrix)
    })
})

describe(guessColumnDefFromSlugAndRow, () => {
    it("can guess column defs", () => {
        const tests = [{ slug: "Entity", example: "USA" }]
        tests.forEach((testCase) => {
            expect(
                guessColumnDefFromSlugAndRow(testCase.slug, testCase.example)
                    .type
            ).toEqual(ColumnTypeNames.EntityName)
        })
    })
})

describe(standardizeSlugs, () => {
    it("can handle empty rows", () => {
        expect(standardizeSlugs([])).toEqual(undefined)
    })
})

describe(emptyColumnsInFirstRowInDelimited, () => {
    it("detects slugs needing reparsing", () => {
        const str = `location,new_cases,new_tests
usa,,
canada,,`
        expect(emptyColumnsInFirstRowInDelimited(str)).toEqual([
            "new_cases",
            "new_tests",
        ])

        expect(emptyColumnsInFirstRowInDelimited("")).toEqual([])
    })
})

describe(trimEmptyRows, () => {
    it("trims rows", () => {
        const testCases: { input: CoreMatrix; length: number }[] = [
            {
                input: [["pop"], [123], [null], [""], [undefined]],
                length: 2,
            },
            {
                input: [[]],
                length: 0,
            },
            {
                input: [
                    ["pop", "gdp"],
                    [123, 345],
                    [undefined, 456],
                ],
                length: 3,
            },
        ]

        testCases.forEach((testCase) => {
            expect(trimEmptyRows(testCase.input).length).toEqual(
                testCase.length
            )
        })
    })
})

describe(sortColumnStore, () => {
    it("can sort", () => {
        const columnStore = {
            countries: ["usa", "can", "mex"],
            pops: [123, 21, 99],
        }
        const result = sortColumnStore(columnStore, ["pops"])
        expect(result["pops"]).toEqual([21, 99, 123])
        expect(result["countries"]).toEqual(["can", "mex", "usa"])
        expect(result).not.toBe(columnStore)
    })

    it("can sort", () => {
        const columnStore = {
            pops: [1, 2, 3, 1.5],
        }
        const result = sortColumnStore(columnStore, ["pops"])
        expect(result["pops"]).toEqual([1, 1.5, 2, 3])
        expect(result).not.toBe(columnStore)
    })

    it("can sort by multiple columns", () => {
        const columnStore = {
            countries: ["usa", "usa", "can", "mex"],
            pops: [123, 11, 21, 99],
            gdp: [1, 2, 3, 4],
        }
        const result = sortColumnStore(columnStore, ["countries", "pops"])
        expect(result["countries"]).toEqual(["can", "mex", "usa", "usa"])
        expect(result["pops"]).toEqual([21, 99, 11, 123])
        expect(result["gdp"]).toEqual([3, 4, 2, 1])
    })

    it("can detect a sorted array and leave it untouched", () => {
        const columnStore = {
            countries: ["usa", "can", "mex"],
            pops: [21, 99, 123],
        }
        const result = sortColumnStore(columnStore, ["pops"])
        expect(result["pops"]).toEqual([21, 99, 123])
        expect(result).toBe(columnStore)
    })

    it("handles empty stores and single-row stores", () => {
        expect(sortColumnStore({}, ["a"])).toEqual({})

        const emptyRows = { a: [], b: [] }
        expect(sortColumnStore(emptyRows, ["a"])).toBe(emptyRows)

        const oneRow = { a: [42], b: ["x"] }
        expect(sortColumnStore(oneRow, ["a"])).toBe(oneRow)
    })

    it("detects already-sorted two-column stores without copying", () => {
        const store = {
            a: ["can", "can", "mex", "usa", "usa"],
            b: [1, 2, 1, 1, 2],
        }
        expect(sortColumnStore(store, ["a", "b"])).toBe(store)
    })

    it("stably sorts bounded integers via counting sort (including negatives)", () => {
        const n = 200
        const years = Array.from({ length: n }, (_, i) => ((i * 7) % 15) - 5)
        const ids = Array.from({ length: n }, (_, i) => i)
        const result = sortColumnStore({ year: years, id: ids }, ["year"])

        for (let i = 1; i < n; i++) {
            const prevYear = result.year[i - 1] as number
            const currYear = result.year[i] as number
            expect(prevYear).toBeLessThanOrEqual(currYear)
            if (prevYear === currYear) {
                expect(result.id[i - 1] as number).toBeLessThan(
                    result.id[i] as number
                )
            }
        }
    })

    it("stably sorts wide-range integers and floats", () => {
        const n = 150
        const vals = Array.from({ length: n }, (_, i) => {
            if (i % 10 === 0) return -0
            if (i % 10 === 1) return 0
            if (i % 10 === 2) return -1e15 + i
            if (i % 10 === 3) return 1e15 - i
            return Math.sin(i) * 1000
        })
        const ids = Array.from({ length: n }, (_, i) => i)
        const result = sortColumnStore({ val: vals, id: ids }, ["val"])

        for (let i = 1; i < n; i++) {
            const prev = result.val[i - 1] as number
            const curr = result.val[i] as number
            expect(prev).toBeLessThanOrEqual(curr)
            if (prev === curr) {
                expect(result.id[i - 1] as number).toBeLessThan(
                    result.id[i] as number
                )
            }
        }
    })

    it("stably sorts low-cardinality and high-cardinality string columns", () => {
        const n = 200
        const entities = ["usa", "can", "mex", "deu", "fra", "jpn"]
        const lowCard = Array.from(
            { length: n },
            (_, i) => entities[(i * 5) % entities.length]
        )
        const highCard = Array.from(
            { length: n },
            (_, i) => `item_${String((i * 73) % n).padStart(3, "0")}`
        )
        const ids = Array.from({ length: n }, (_, i) => i)

        const resLow = sortColumnStore({ entity: lowCard, id: ids }, ["entity"])
        for (let i = 1; i < n; i++) {
            const prev = resLow.entity[i - 1] as string
            const curr = resLow.entity[i] as string
            expect(prev <= curr).toBe(true)
            if (prev === curr) {
                expect(resLow.id[i - 1] as number).toBeLessThan(
                    resLow.id[i] as number
                )
            }
        }

        const resHigh = sortColumnStore({ key: highCard, id: ids }, ["key"])
        for (let i = 1; i < n; i++) {
            expect(
                (resHigh.key[i - 1] as string) <= (resHigh.key[i] as string)
            ).toBe(true)
        }
    })

    it("stably sorts two columns above the small-array threshold", () => {
        const n = 200
        const entities = ["Zambia", "Belgium", "Japan", "France", "Kenya"]
        const store = {
            entity: Array.from(
                { length: n },
                (_, i) => entities[(i * 3) % entities.length]
            ),
            year: Array.from({ length: n }, (_, i) => 2020 - (i % 20)),
            id: Array.from({ length: n }, (_, i) => i),
        }

        const result = sortColumnStore(store, ["entity", "year"])

        for (let i = 1; i < n; i++) {
            const cmpEntity =
                (result.entity[i - 1] as string) < (result.entity[i] as string)
                    ? -1
                    : (result.entity[i - 1] as string) >
                        (result.entity[i] as string)
                      ? 1
                      : 0
            expect(cmpEntity).toBeLessThanOrEqual(0)
            if (cmpEntity !== 0) continue

            const prevYear = result.year[i - 1] as number
            const currYear = result.year[i] as number
            expect(prevYear).toBeLessThanOrEqual(currYear)
            if (prevYear === currYear) {
                expect(result.id[i - 1] as number).toBeLessThan(
                    result.id[i] as number
                )
            }
        }
    })

    it("throws when a sort column is missing from the store", () => {
        const store = { a: [2, 1], b: [1, 2] }
        expect(() => sortColumnStore(store, ["a", "missing"])).toThrow(
            /missing/
        )
        expect(() => sortColumnStore(store, ["missing"])).toThrow(/missing/)
    })

    it("falls back cleanly on Infinity and ErrorValues", () => {
        const n = 100
        const withInf = Array.from({ length: n }, (_, i) =>
            i === 10 ? Infinity : i === 20 ? -Infinity : n - i
        )
        const resInf = sortColumnStore({ val: withInf }, ["val"])
        expect(resInf.val[0]).toBe(-Infinity)
        expect(resInf.val[n - 1]).toBe(Infinity)

        const withErr = Array.from({ length: n }, (_, i) =>
            i % 10 === 0
                ? ErrorValueTypes.MissingValuePlaceholder
                : `str_${String(n - i).padStart(3, "0")}`
        )
        const resErr = sortColumnStore({ val: withErr }, ["val"])
        // ErrorValue.toString() is "", which sorts before non-empty strings
        expect(resErr.val[0]).toBe(ErrorValueTypes.MissingValuePlaceholder)
        expect(resErr.val[n - 1]).toBe("str_099")
    })
})

describe(concatColumnStores, () => {
    it("concats stores with matching columns", () => {
        expect(
            concatColumnStores([
                {
                    a: [1, 2],
                    b: [5, 6],
                },
                {
                    a: [3, 4],
                    b: [7, 8],
                },
            ])
        ).toEqual({
            a: [1, 2, 3, 4],
            b: [5, 6, 7, 8],
        })
    })

    it("concats column stores with missing columns", () => {
        expect(
            concatColumnStores([
                {
                    a: [1, 2],
                    b: [6, 7],
                },
                {
                    a: [3, 4],
                    c: [0, 0],
                },
                { a: [5], b: [8] },
            ])
        ).toEqual({
            a: [1, 2, 3, 4, 5],
            b: [
                6,
                7,
                ErrorValueTypes.MissingValuePlaceholder,
                ErrorValueTypes.MissingValuePlaceholder,
                8,
            ],
        })
    })

    it("fills empty values", () => {
        expect(
            concatColumnStores([
                {
                    a: [1],
                    b: [2],
                },
                { a: [3], b: [] },
            ])
        ).toEqual({
            a: [1, 3],
            b: [2, ErrorValueTypes.MissingValuePlaceholder],
        })
        expect(
            concatColumnStores([
                {
                    a: [1],
                    b: [2],
                },
                { a: [3] },
            ])
        ).toEqual({
            a: [1, 3],
            b: [2, ErrorValueTypes.MissingValuePlaceholder],
        })
        expect(
            concatColumnStores([
                {
                    a: [],
                    b: [2],
                },
                { a: [3] },
            ])
        ).toEqual({
            a: [ErrorValueTypes.MissingValuePlaceholder, 3],
            b: [2, ErrorValueTypes.MissingValuePlaceholder],
        })
    })

    it("respects slugsToKeep param", () => {
        expect(
            concatColumnStores(
                [
                    {
                        a: [1, 2],
                        b: [6, 7],
                    },
                    {
                        a: [3, 4],
                        c: [0, 0],
                    },
                    { a: [5], b: [8] },
                ],
                ["a", "c"]
            )
        ).toEqual({
            a: [1, 2, 3, 4, 5],
            c: [
                ErrorValueTypes.MissingValuePlaceholder,
                ErrorValueTypes.MissingValuePlaceholder,
                0,
                0,
                ErrorValueTypes.MissingValuePlaceholder,
            ],
        })
    })
})

describe(binarySearchSortedIndex, () => {
    const sorted = Int32Array.of(2, 4, 4, 4, 7, 9)

    it("returns the index of the first element >= value", () => {
        expect(binarySearchSortedIndex(sorted, 7)).toEqual(4)
        expect(binarySearchSortedIndex(sorted, 5)).toEqual(4)
    })

    it("returns the first of several equal elements", () => {
        expect(binarySearchSortedIndex(sorted, 4)).toEqual(1)
    })

    it("returns 0 for values at or below the first element", () => {
        expect(binarySearchSortedIndex(sorted, 2)).toEqual(0)
        expect(binarySearchSortedIndex(sorted, -100)).toEqual(0)
    })

    it("returns the length for values above the last element", () => {
        expect(binarySearchSortedIndex(sorted, 10)).toEqual(sorted.length)
    })

    it("returns 0 for an empty array", () => {
        expect(binarySearchSortedIndex(new Int32Array(0), 3)).toEqual(0)
        expect(binarySearchSortedIndex([], 3)).toEqual(0)
    })

    it("agrees with a linear scan for every value in and around a sorted array", () => {
        const arr = [0, 1, 1, 3, 5, 5, 5, 8, 13, 21, 21]
        const linearScan = (value: number): number => {
            const index = arr.findIndex((element) => element >= value)
            return index === -1 ? arr.length : index
        }
        for (let value = -1; value <= 23; value++) {
            expect(binarySearchSortedIndex(arr, value)).toEqual(
                linearScan(value)
            )
        }
    })
})
