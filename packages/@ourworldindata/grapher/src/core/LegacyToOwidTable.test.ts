import { expect, it, describe } from "vitest"

import {
    GRAPHER_CHART_TYPES,
    IndicatorAnnotation,
    OwidTableSlugs,
    StandardOwidColumnDefs,
    LegacyGrapherInterface,
    OwidVariableDisplayConfigInterface,
    TimeInterval,
} from "@ourworldindata/types"
import {
    ColumnTypeMap,
    ErrorValueTypes,
    OwidTable,
} from "@ourworldindata/core-table"
import {
    hasEntityRunsWithIncreasingTimes,
    hasUniqueIndexValues,
    legacyToOwidTableAndDimensions,
} from "./LegacyToOwidTable"
import {
    MultipleOwidVariableDataDimensionsMap,
    OwidVariableDataMetadataDimensions,
    DimensionProperty,
    convertDateToDaysSinceEpoch,
    dayjs,
} from "@ourworldindata/utils"

describe(legacyToOwidTableAndDimensions, () => {
    const legacyVariableEntry: OwidVariableDataMetadataDimensions = {
        data: { entities: [1], values: [8], years: [2020] },
        metadata: {
            id: 2,
            display: { conversionFactor: 100 },

            dimensions: {
                years: { values: [{ id: 2020 }] },
                entities: {
                    values: [{ name: "World", code: "OWID_WRL", id: 1 }],
                },
            },
        },
    }
    const legacyVariableConfig: MultipleOwidVariableDataDimensionsMap = new Map(
        [[2, legacyVariableEntry]]
    )
    const legacyGrapherConfig: Partial<LegacyGrapherInterface> = {
        dimensions: [
            {
                variableId: 2,
                property: DimensionProperty.y,
            },
        ],
    }

    it("contains the standard entity columns", () => {
        const table = legacyToOwidTableAndDimensions(
            legacyVariableConfig,
            legacyGrapherConfig.dimensions ?? [],
            legacyGrapherConfig.selectedEntityColors
        )
        expect(table.columnSlugs).toEqual(
            expect.arrayContaining(
                StandardOwidColumnDefs.map((def) => def.slug)
            )
        )
        expect(table.entityNameColumn.valuesIncludingErrorValues).toEqual([
            "World",
        ])
    })

    it("adds the config's selected entity colors as a color column", () => {
        const table = legacyToOwidTableAndDimensions(
            legacyVariableConfig,
            legacyGrapherConfig.dimensions ?? [],
            { World: "#123456" }
        )
        expect(table.get(OwidTableSlugs.EntityColor).values).toEqual([
            "#123456",
        ])
    })

    describe("conversionFactor", () => {
        it("applies the more specific chart-level conversionFactor", () => {
            const table = legacyToOwidTableAndDimensions(
                legacyVariableConfig,
                [
                    {
                        variableId: 2,
                        display: { conversionFactor: 10 },
                        property: DimensionProperty.y,
                    },
                ],
                legacyGrapherConfig.selectedEntityColors
            )

            // Apply the chart-level conversionFactor (10)
            expect(table.rows[0]["2"]).toEqual(80)
            expect(table.get("2").def.display?.conversionFactor).toEqual(10)
        })

        it("applies the more variable-level conversionFactor if a chart-level one is not present", () => {
            const table = legacyToOwidTableAndDimensions(
                legacyVariableConfig,
                legacyGrapherConfig.dimensions ?? [],
                legacyGrapherConfig.selectedEntityColors
            )

            // Apply the variable-level conversionFactor (100)
            expect(table.rows[0]["2"]).toEqual(800)
            expect(table.get("2").def.display?.conversionFactor).toEqual(100)
        })

        it("keeps the indicator's conversionFactor when the slot's display leaves it undefined", () => {
            const variableConfig: MultipleOwidVariableDataDimensionsMap =
                new Map([
                    [
                        2,
                        {
                            ...legacyVariableEntry,
                            metadata: {
                                ...legacyVariableEntry.metadata,
                                display: {
                                    conversionFactor: 100,
                                    name: "Indicator name",
                                    unit: "kg",
                                },
                            },
                        },
                    ],
                ])
            const table = legacyToOwidTableAndDimensions(
                variableConfig,
                [
                    {
                        variableId: 2,
                        display: { conversionFactor: undefined },
                        property: DimensionProperty.y,
                    },
                ],
                undefined
            )

            expect(table.rows[0]["2"]).toEqual(800)
            expect(table.get("2").def.display).toMatchObject({
                conversionFactor: 100,
                name: "Indicator name",
                unit: "kg",
            })
        })
    })

    describe("annotations", () => {
        const getAnnotations = (
            metadata: Partial<OwidVariableDataMetadataDimensions["metadata"]>
        ): IndicatorAnnotation[] | undefined =>
            legacyToOwidTableAndDimensions(
                new Map([
                    [
                        2,
                        {
                            ...legacyVariableEntry,
                            metadata: {
                                ...legacyVariableEntry.metadata,
                                ...metadata,
                            },
                        },
                    ],
                ]),
                [{ variableId: 2, property: DimensionProperty.y }],
                undefined
            ).get("2").def.annotations

        it("maps the annotations field to time scopes", () => {
            const annotations = getAnnotations({
                annotations: [
                    {
                        text: "Range",
                        entities: ["World"],
                        time: 2000,
                        timeEnd: 2010,
                    },
                    {
                        text: "Point",
                        entities: ["France", "Spain"],
                        time: 2005,
                    },
                    { text: "Always" },
                ],
            })

            expect(annotations).toEqual([
                {
                    text: "Range",
                    entityNames: ["World"],
                    timeScope: "range",
                    startTime: 2000,
                    endTime: 2010,
                },
                {
                    text: "Point",
                    entityNames: ["France", "Spain"],
                    timeScope: "point",
                    time: 2005,
                },
                { text: "Always", timeScope: "all" },
            ])
        })

        it("drops the final full stop of an all-time annotation but not of a point annotation or an ellipsis", () => {
            const annotations = getAnnotations({
                annotations: [
                    { text: "Always." },
                    { text: "Point.", entities: ["France"], time: 2005 },
                    { text: "Up to..." },
                ],
            })

            expect(annotations).toEqual([
                { text: "Always", timeScope: "all" },
                {
                    text: "Point.",
                    entityNames: ["France"],
                    timeScope: "point",
                    time: 2005,
                },
                { text: "Up to...", timeScope: "all" },
            ])
        })

        it("treats an empty entity list as no entity scope", () => {
            const annotations = getAnnotations({
                annotations: [{ text: "Note", entities: [] }],
            })

            expect(annotations).toEqual([{ text: "Note", timeScope: "all" }])
        })

        it("drops the final full stop of a legacy entityAnnotationsMap line", () => {
            const annotations = getAnnotations({
                display: { entityAnnotationsMap: "France: Note A." },
            })

            expect(annotations).toEqual([
                { text: "Note A", entityNames: ["France"], timeScope: "all" },
            ])
        })

        it("turns each legacy entityAnnotationsMap line into an all-time note for one entity", () => {
            const annotations = getAnnotations({
                display: {
                    entityAnnotationsMap: "France: Note A\nSpain: Note B",
                },
            })

            expect(annotations).toEqual([
                { text: "Note A", entityNames: ["France"], timeScope: "all" },
                { text: "Note B", entityNames: ["Spain"], timeScope: "all" },
            ])
        })

        it("keeps the last legacy line for a repeated entity and skips lines with an empty entity or text", () => {
            const annotations = getAnnotations({
                display: {
                    entityAnnotationsMap:
                        "France: First\nFrance: Second\nSpain\n: No entity\nItaly:",
                },
            })

            expect(annotations).toEqual([
                { text: "Second", entityNames: ["France"], timeScope: "all" },
            ])
        })

        it("drops a lone timeEnd, turns equal-end ranges into points and drops backwards ranges", () => {
            expect(
                getAnnotations({
                    annotations: [
                        { text: "End only", timeEnd: 2010 },
                        { text: "Same", time: 2005, timeEnd: 2005 },
                        { text: "Backwards", time: 2010, timeEnd: 2000 },
                    ],
                })
            ).toEqual([{ text: "Same", timeScope: "point", time: 2005 }])
        })

        describe("on sub-yearly data", () => {
            const toDay = (date: string): number =>
                convertDateToDaysSinceEpoch(dayjs.utc(date))

            it("converts dates to days since the epoch, whatever the zeroDay", () => {
                expect(
                    getAnnotations({
                        display: {
                            timeInterval: TimeInterval.Day,
                            zeroDay: "2000-01-01",
                        },
                        annotations: [{ text: "Point", time: "2020-03-15" }],
                    })
                ).toEqual([
                    {
                        text: "Point",
                        timeScope: "point",
                        time: toDay("2020-03-15"),
                    },
                ])
            })

            it("snaps dates to the start of their period", () => {
                expect(
                    getAnnotations({
                        display: { timeInterval: TimeInterval.Month },
                        annotations: [
                            {
                                text: "Range",
                                time: "2020-03-15",
                                timeEnd: "2020-06-30",
                            },
                            {
                                text: "Same month",
                                time: "2020-03-01",
                                timeEnd: "2020-03-31",
                            },
                        ],
                    })
                ).toEqual([
                    {
                        text: "Range",
                        timeScope: "range",
                        startTime: toDay("2020-03-01"),
                        endTime: toDay("2020-06-01"),
                    },
                    {
                        text: "Same month",
                        timeScope: "point",
                        time: toDay("2020-03-01"),
                    },
                ])
            })

            it("drops years and invalid dates", () => {
                expect(
                    getAnnotations({
                        display: { timeInterval: TimeInterval.Day },
                        annotations: [
                            { text: "Year", time: 2020 },
                            { text: "Invalid", time: "2020-02-30" },
                            {
                                text: "Invalid end",
                                time: "2020-02-01",
                                timeEnd: "2020-3-1",
                            },
                        ],
                    })
                ).toEqual([])
            })
        })

        it("drops dates on yearly data", () => {
            expect(
                getAnnotations({
                    annotations: [{ text: "Date", time: "2020-03-15" }],
                })
            ).toEqual([])
        })
    })

    describe("slot display", () => {
        it("copies the slot's color onto the column def", () => {
            const table = legacyToOwidTableAndDimensions(
                legacyVariableConfig,
                [
                    {
                        variableId: 2,
                        display: { color: "#c15065" },
                        property: DimensionProperty.y,
                    },
                ],
                undefined
            )

            expect(table.get("2").def.color).toBe("#c15065")
        })

        it("builds columns for indicator slots only", () => {
            const table = legacyToOwidTableAndDimensions(
                legacyVariableConfig,
                [
                    { variableId: 2, property: DimensionProperty.y },
                    {
                        slug: "rent_index",
                        property: DimensionProperty.x,
                        display: { conversionFactor: 10 },
                    },
                ],
                undefined
            )

            expect(table.columnSlugs).toContain("2")
            expect(table.columnSlugs).not.toContain("rent_index")
            expect(table.columnSlugs).not.toContain("undefined")
            expect(table.rows[0]["2"]).toEqual(800)
        })

        it("filters to the target year with the slot's tolerance", () => {
            const variableConfig: MultipleOwidVariableDataDimensionsMap =
                new Map([
                    [2, legacyVariableEntry],
                    [
                        3,
                        {
                            data: {
                                entities: [1],
                                values: [30],
                                years: [2019],
                            },
                            metadata: {
                                id: 3,
                                display: { tolerance: 0 },
                                dimensions: {
                                    years: { values: [{ id: 2019 }] },
                                    entities: {
                                        values: [
                                            {
                                                name: "World",
                                                code: "OWID_WRL",
                                                id: 1,
                                            },
                                        ],
                                    },
                                },
                            },
                        },
                    ],
                ])
            const valuesAtTargetYear = (
                slotDisplay?: OwidVariableDisplayConfigInterface
            ): unknown[] =>
                legacyToOwidTableAndDimensions(
                    variableConfig,
                    [
                        { variableId: 2, property: DimensionProperty.y },
                        {
                            variableId: 3,
                            property: DimensionProperty.x,
                            targetYear: 2020,
                            display: slotDisplay,
                        },
                    ],
                    undefined
                ).get("3-2020").valuesIncludingErrorValues

            expect(valuesAtTargetYear()).not.toContain(30)
            expect(valuesAtTargetYear({ tolerance: 1 })).toEqual([30])
        })
    })

    describe("variables with years", () => {
        const legacyVariableConfig: MultipleOwidVariableDataDimensionsMap =
            new Map([
                [
                    2,
                    {
                        data: {
                            entities: [1, 1, 1, 2],
                            values: [8, 9, 10, 11],
                            years: [2020, 2021, 2022, 2022],
                        },
                        metadata: {
                            id: 2,
                            dimensions: {
                                entities: {
                                    values: [
                                        {
                                            name: "World",
                                            code: "OWID_WRL",
                                            id: 1,
                                        },
                                        {
                                            name: "High-income",
                                            id: 2,
                                        },
                                    ],
                                },
                                years: {
                                    values: [
                                        { id: 2020 },
                                        { id: 2021 },
                                        { id: 2022 },
                                    ],
                                },
                            },
                        },
                    },
                ],
                [
                    3,
                    {
                        data: {
                            entities: [1, 2, 1],
                            values: [20, 21, 22],
                            years: [2022, 2022, 2024],
                        },
                        metadata: {
                            id: 3,
                            dimensions: {
                                entities: {
                                    values: [
                                        {
                                            name: "World",
                                            code: "OWID_WRL",
                                            id: 1,
                                        },
                                        {
                                            name: "High-income",
                                            id: 2,
                                        },
                                    ],
                                },
                                years: { values: [{ id: 2022 }, { id: 2024 }] },
                            },
                        },
                    },
                ],
            ])

        const legacyGrapherConfig: Partial<LegacyGrapherInterface> = {
            dimensions: [
                {
                    variableId: 2,
                    property: DimensionProperty.y,
                },
                {
                    variableId: 3,
                    property: DimensionProperty.y,
                },
            ],
        }

        const table = legacyToOwidTableAndDimensions(
            legacyVariableConfig,
            legacyGrapherConfig.dimensions ?? [],
            legacyGrapherConfig.selectedEntityColors
        )

        it("leaves ErrorValues when there were no values to join to", () => {
            // Currently joins may just be partial and have many blank values. CoreTable will fill those in with the
            // appropriate ErrorValue type. It may make sense to change that and normalize keys in this method.
            const worldRows = table.rows.filter(
                (row) => row.entityName === "World"
            )
            expect(table.rows.length).toEqual(5)
            expect(worldRows.length).toEqual(4)
            expect(worldRows[0]["3"]).toEqual(
                ErrorValueTypes.NoMatchingValueAfterJoin
            )
            expect(worldRows[3]["2"]).toEqual(
                ErrorValueTypes.NoMatchingValueAfterJoin
            )
        })

        it("duplicates 'year' column into 'time'", () => {
            expect(table.columnSlugs).toEqual(
                expect.arrayContaining([
                    OwidTableSlugs.Year,
                    OwidTableSlugs.Time,
                ])
            )
            expect(
                table.get(OwidTableSlugs.Time) instanceof ColumnTypeMap.Year
            ).toBeTruthy()
            expect(table.columnSlugs).not.toContain(OwidTableSlugs.Day)
            expect(table.get(OwidTableSlugs.Time).valuesAscending).toEqual([
                2020, 2021, 2022, 2022, 2024,
            ])
        })

        it("handles `null` in country codes", () => {
            const highIncomeRows = table.rows.filter(
                (row) => row.entityName === "High-income"
            )
            expect(table.rows.length).toEqual(5)
            expect(highIncomeRows.length).toEqual(1)
        })
    })

    describe("variables with the same entity-years", () => {
        const makeVariable = (
            id: number,
            data: { entities: number[]; years: number[]; values: number[] }
        ): OwidVariableDataMetadataDimensions => ({
            data,
            metadata: {
                id,
                dimensions: {
                    entities: {
                        values: [
                            { name: "World", code: "OWID_WRL", id: 1 },
                            { name: "High-income", id: 2 },
                        ],
                    },
                    years: {
                        values: [...new Set(data.years)].map((year) => ({
                            id: year,
                        })),
                    },
                },
            },
        })
        const joinVariables = (
            ...variables: OwidVariableDataMetadataDimensions[]
        ): OwidTable =>
            legacyToOwidTableAndDimensions(
                new Map(variables.map((v) => [v.metadata.id, v])),
                variables.map((v) => ({
                    variableId: v.metadata.id,
                    property: DimensionProperty.y,
                })),
                undefined
            )
        const pickValues = (table: OwidTable): unknown[][] =>
            table.rows.map((row) => [
                row.entityName,
                row.year,
                row["2"],
                row["3"],
            ])

        it("puts the values of each entity-year on one row", () => {
            const entities = [1, 1, 2]
            const years = [2020, 2021, 2020]
            const table = joinVariables(
                makeVariable(2, { entities, years, values: [8, 9, 10] }),
                makeVariable(3, { entities, years, values: [20, 21, 22] })
            )
            expect(pickValues(table)).toEqual([
                ["World", 2020, 8, 20],
                ["World", 2021, 9, 21],
                ["High-income", 2020, 10, 22],
            ])
        })

        it("keeps the row order when an entity's rows aren't contiguous", () => {
            const entities = [1, 2, 1]
            const years = [2020, 2020, 2021]
            const table = joinVariables(
                makeVariable(2, { entities, years, values: [8, 9, 10] }),
                makeVariable(3, { entities, years, values: [20, 21, 22] })
            )
            expect(pickValues(table)).toEqual([
                ["World", 2020, 8, 20],
                ["High-income", 2020, 9, 21],
                ["World", 2021, 10, 22],
            ])
        })

        it("keeps only the first row of an entity-year repeated further down", () => {
            const entities = [1, 2, 1]
            const years = [2020, 2020, 2020]
            const table = joinVariables(
                makeVariable(2, { entities, years, values: [8, 9, 10] }),
                makeVariable(3, { entities, years, values: [20, 21, 22] })
            )
            expect(pickValues(table)).toEqual([
                ["World", 2020, 8, 20],
                ["High-income", 2020, 9, 21],
            ])
        })

        it("keeps only the first row of a repeated entity-year", () => {
            // Both variables list World 2020 twice. Joining keys rows by
            // entity-year, so only the first of the two rows is kept
            const entities = [1, 1, 2]
            const years = [2020, 2020, 2020]
            const table = joinVariables(
                makeVariable(2, { entities, years, values: [8, 9, 10] }),
                makeVariable(3, { entities, years, values: [20, 21, 22] })
            )
            expect(pickValues(table)).toEqual([
                ["World", 2020, 8, 20],
                ["High-income", 2020, 10, 22],
            ])
        })
    })

    describe("variables with days", () => {
        const legacyVariableConfig: MultipleOwidVariableDataDimensionsMap =
            new Map([
                [
                    2,
                    {
                        data: {
                            entities: [1, 1, 1],
                            values: [8, 9, 10],
                            years: [-5, 0, 1],
                        },
                        metadata: {
                            id: 2,
                            display: {
                                timeInterval: TimeInterval.Day,
                                zeroDay: "2020-01-21",
                            },
                            dimensions: {
                                entities: {
                                    values: [
                                        {
                                            name: "World",
                                            code: "OWID_WRL",
                                            id: 1,
                                        },
                                    ],
                                },
                                years: {
                                    values: [
                                        {
                                            id: -5,
                                        },
                                        {
                                            id: 0,
                                        },
                                        {
                                            id: 1,
                                        },
                                    ],
                                },
                            },
                        },
                    },
                ],
                [
                    3,
                    {
                        data: {
                            entities: [1, 1],
                            values: [20, 21],
                            years: [-4, -3],
                        },
                        metadata: {
                            id: 3,
                            display: {
                                timeInterval: TimeInterval.Day,
                                zeroDay: "2020-01-19",
                            },
                            dimensions: {
                                entities: {
                                    values: [
                                        {
                                            name: "World",
                                            code: "OWID_WRL",
                                            id: 1,
                                        },
                                    ],
                                },
                                years: {
                                    values: [
                                        {
                                            id: -4,
                                        },
                                        {
                                            id: -3,
                                        },
                                    ],
                                },
                            },
                        },
                    },
                ],
            ])

        const legacyGrapherConfig = {
            dimensions: [
                {
                    variableId: 2,
                    property: DimensionProperty.y,
                },
                {
                    variableId: 3,
                    property: DimensionProperty.y,
                },
            ],
        }

        const table = legacyToOwidTableAndDimensions(
            legacyVariableConfig,
            legacyGrapherConfig.dimensions ?? [],
            {}
        )

        it("shifts values in days array when zeroDay is is not EPOCH_DATE", () => {
            expect(table.get("2").uniqTimesAsc).toEqual([-5, 0, 1])
            expect(table.get("3").uniqTimesAsc).toEqual([-6, -5])
        })

        it("duplicates 'day' column into 'time'", () => {
            expect(table.columnSlugs).toEqual(
                expect.arrayContaining([
                    OwidTableSlugs.Day,
                    OwidTableSlugs.Time,
                ])
            )
            expect(
                table.get(OwidTableSlugs.Time) instanceof ColumnTypeMap.Day
            ).toBeTruthy()
            expect(table.columnSlugs).not.toContain(OwidTableSlugs.Year)
            expect(table.get(OwidTableSlugs.Time).valuesAscending).toEqual([
                -6, -5, 0, 1,
            ])
        })
    })

    describe("timeInterval resolution", () => {
        const buildTable = (
            display: OwidVariableDisplayConfigInterface
        ): OwidTable => {
            const config: MultipleOwidVariableDataDimensionsMap = new Map([
                [
                    2,
                    {
                        data: {
                            entities: [1, 1],
                            values: [8, 9],
                            years: [0, 1],
                        },
                        metadata: {
                            id: 2,
                            display,
                            dimensions: {
                                entities: {
                                    values: [
                                        {
                                            name: "World",
                                            code: "OWID_WRL",
                                            id: 1,
                                        },
                                    ],
                                },
                                years: {
                                    values: [{ id: 0 }, { id: 1 }],
                                },
                            },
                        },
                    },
                ],
            ])
            return legacyToOwidTableAndDimensions(
                config,
                [{ variableId: 2, property: DimensionProperty.y }],
                {}
            )
        }

        it("routes timeInterval 'day' to a Day time column", () => {
            const table = buildTable({ timeInterval: TimeInterval.Day })
            expect(table.columnSlugs).toContain(OwidTableSlugs.Day)
            expect(table.columnSlugs).not.toContain(OwidTableSlugs.Year)
            expect(
                table.get(OwidTableSlugs.Time) instanceof ColumnTypeMap.Day
            ).toBeTruthy()
        })

        it("routes timeInterval 'year' to a Year time column", () => {
            const table = buildTable({ timeInterval: TimeInterval.Year })
            expect(table.columnSlugs).toContain(OwidTableSlugs.Year)
            expect(table.columnSlugs).not.toContain(OwidTableSlugs.Day)
            expect(
                table.get(OwidTableSlugs.Time) instanceof ColumnTypeMap.Year
            ).toBeTruthy()
        })

        it("routes sub-yearly intervals to the day bucket with their own column type", () => {
            const cases = [
                [TimeInterval.Week, ColumnTypeMap.Week],
                [TimeInterval.Month, ColumnTypeMap.Month],
                [TimeInterval.Quarter, ColumnTypeMap.Quarter],
            ] as const
            for (const [interval, ColumnType] of cases) {
                const table = buildTable({ timeInterval: interval })
                expect(table.columnSlugs).toContain(OwidTableSlugs.Day)
                expect(table.columnSlugs).not.toContain(OwidTableSlugs.Year)
                const timeColumn = table.get(OwidTableSlugs.Time)
                expect(timeColumn instanceof ColumnType).toBeTruthy()
                // Sub-yearly columns are day-encoded
                expect(timeColumn instanceof ColumnTypeMap.Day).toBeTruthy()
            }
        })

        it("routes timeInterval 'decade' to the year bucket with a Decade column type", () => {
            const table = buildTable({ timeInterval: TimeInterval.Decade })
            expect(table.columnSlugs).toContain(OwidTableSlugs.Year)
            expect(table.columnSlugs).not.toContain(OwidTableSlugs.Day)
            const timeColumn = table.get(OwidTableSlugs.Time)
            expect(timeColumn instanceof ColumnTypeMap.Decade).toBeTruthy()
            // Decade columns are year-encoded
            expect(timeColumn instanceof ColumnTypeMap.Year).toBeTruthy()
        })
    })

    describe("monthly variables with different representative days", () => {
        // Two monthly variables covering the same month (January 2020) but using
        // different representative days (day 0 = 2020-01-21, day 10 = 2020-01-31).
        // Normalization must align them onto a single time point so they join
        // into one row rather than being treated as separate months.
        const config: MultipleOwidVariableDataDimensionsMap = new Map([
            [
                2,
                {
                    data: { entities: [1], values: [8], years: [0] },
                    metadata: {
                        id: 2,
                        display: { timeInterval: TimeInterval.Month },
                        dimensions: {
                            entities: {
                                values: [
                                    { name: "World", code: "OWID_WRL", id: 1 },
                                ],
                            },
                            years: { values: [{ id: 0 }] },
                        },
                    },
                },
            ],
            [
                3,
                {
                    data: { entities: [1], values: [9], years: [10] },
                    metadata: {
                        id: 3,
                        display: { timeInterval: TimeInterval.Month },
                        dimensions: {
                            entities: {
                                values: [
                                    { name: "World", code: "OWID_WRL", id: 1 },
                                ],
                            },
                            years: { values: [{ id: 10 }] },
                        },
                    },
                },
            ],
        ])

        const table = legacyToOwidTableAndDimensions(
            config,
            [
                { variableId: 2, property: DimensionProperty.y },
                { variableId: 3, property: DimensionProperty.y },
            ],
            {}
        )

        it("aligns both indicators on a single monthly time point", () => {
            expect(table.get("2").uniqTimesAsc).toEqual(
                table.get("3").uniqTimesAsc
            )
            expect(table.get("2").uniqTimesAsc.length).toEqual(1)
        })

        it("keeps both values on the same row (neither is dropped)", () => {
            const worldRows = table.rows.filter((r) => r.entityName === "World")
            expect(worldRows.length).toEqual(1)
            expect(worldRows[0]["2"]).toEqual(8)
            expect(worldRows[0]["3"]).toEqual(9)
        })
    })

    describe("variables with mixed intervals in the same bucket", () => {
        const makeVariable = (
            id: number,
            interval: TimeInterval,
            years: number[]
        ): OwidVariableDataMetadataDimensions => ({
            data: {
                entities: years.map(() => 1),
                values: years.map((_, index) => index),
                years,
            },
            metadata: {
                id,
                display: { timeInterval: interval },
                dimensions: {
                    entities: {
                        values: [{ name: "World", code: "OWID_WRL", id: 1 }],
                    },
                    years: { values: years.map((year) => ({ id: year })) },
                },
            },
        })

        const buildTable = (
            variables: OwidVariableDataMetadataDimensions[]
        ): OwidTable =>
            legacyToOwidTableAndDimensions(
                new Map(variables.map((v) => [v.metadata.id, v])),
                variables.map((v) => ({
                    variableId: v.metadata.id,
                    property: DimensionProperty.y,
                })),
                {}
            )

        // day 0 is EPOCH_DATE (2020-01-21), so day -6 is 2020-01-15 (snapped to
        // Jan 1) and day 25 is 2020-02-15 (snapped to Feb 1)
        const daily = makeVariable(2, TimeInterval.Day, [0, 1, 2])
        const monthly = makeVariable(3, TimeInterval.Month, [-6, 25])

        it("labels the joined time column with the finest interval, whatever the dimension order", () => {
            for (const variables of [
                [daily, monthly],
                [monthly, daily],
            ]) {
                const timeColumn = buildTable(variables).timeColumn
                expect(timeColumn instanceof ColumnTypeMap.Day).toBeTruthy()
                expect(timeColumn instanceof ColumnTypeMap.Month).toBeFalsy()
            }
        })

        it("labels the joined time column with 'year' when years and decades are mixed", () => {
            const annual = makeVariable(4, TimeInterval.Year, [2020, 2021])
            const decadal = makeVariable(5, TimeInterval.Decade, [2020])
            const table = buildTable([decadal, annual])
            expect(table.timeColumn instanceof ColumnTypeMap.Year).toBeTruthy()
            expect(table.timeColumn instanceof ColumnTypeMap.Decade).toBeFalsy()
        })

        it("falls back to 'day' when weeks and months are mixed, since neither grid contains the other", () => {
            const weekly = makeVariable(6, TimeInterval.Week, [0, 7])
            const table = buildTable([weekly, monthly])
            expect(table.timeColumn instanceof ColumnTypeMap.Week).toBeFalsy()
            expect(table.timeColumn instanceof ColumnTypeMap.Month).toBeFalsy()
            // Every time stays addressable, so no two points share a label
            const times = table.timeColumn.uniqValues as number[]
            const labels = times.map((time) =>
                table.timeColumn.formatValue(time)
            )
            expect(new Set(labels).size).toEqual(times.length)
        })
    })

    describe("variables with mixed days & years", () => {
        const legacyVariableConfig: MultipleOwidVariableDataDimensionsMap =
            new Map([
                [
                    2,
                    {
                        data: {
                            entities: [1, 1, 1],
                            values: [8, 9, 10],
                            years: [-5, 0, 1],
                        },
                        metadata: {
                            id: 2,
                            display: {
                                timeInterval: TimeInterval.Day,
                                zeroDay: "2020-01-21",
                            },
                            dimensions: {
                                entities: {
                                    values: [
                                        {
                                            name: "World",
                                            code: "OWID_WRL",
                                            id: 1,
                                        },
                                    ],
                                },
                                years: {
                                    values: [
                                        {
                                            id: -5,
                                        },
                                        {
                                            id: 0,
                                        },
                                        {
                                            id: 1,
                                        },
                                    ],
                                },
                            },
                        },
                    },
                ],
                [
                    3,
                    {
                        data: {
                            entities: [1, 1],
                            values: [20, 21],
                            years: [2020, 2021],
                        },
                        metadata: {
                            id: 3,
                            dimensions: {
                                entities: {
                                    values: [
                                        {
                                            name: "World",
                                            code: "OWID_WRL",
                                            id: 1,
                                        },
                                    ],
                                },
                                years: {
                                    values: [
                                        {
                                            id: 2020,
                                        },
                                        {
                                            id: 2021,
                                        },
                                    ],
                                },
                            },
                        },
                    },
                ],
            ])
        const legacyGrapherConfig: Partial<LegacyGrapherInterface> = {
            dimensions: [
                {
                    variableId: 2,
                    property: DimensionProperty.y,
                },
                {
                    variableId: 3,
                    property: DimensionProperty.y,
                    targetYear: 2022,
                    display: {
                        tolerance: 1,
                    },
                },
            ],
        }

        const table = legacyToOwidTableAndDimensions(
            legacyVariableConfig,
            legacyGrapherConfig.dimensions ?? [],
            legacyGrapherConfig.selectedEntityColors
        )

        it("duplicates 'day' column into 'time'", () => {
            expect(table.columnSlugs).toEqual(
                expect.arrayContaining([
                    OwidTableSlugs.Day,
                    OwidTableSlugs.Time,
                ])
            )
            expect(
                table.get(OwidTableSlugs.Time) instanceof ColumnTypeMap.Day
            ).toBeTruthy()
            expect(table.get(OwidTableSlugs.Time).uniqValues).toEqual([
                -5, 0, 1,
            ])
        })

        describe("scatter-specific behavior", () => {
            it("only joins targetTime on Scatters", () => {
                expect(table.rows.length).toEqual(3) // used to be 4 but IMHO that was wrong legacy behaviour (from combining left and right join and then dropping duplicates)
            })

            it("joins targetTime", () => {
                const scatterLegacyGrapherConfig = {
                    ...legacyGrapherConfig,
                    chartTypes: [GRAPHER_CHART_TYPES.ScatterPlot],
                }

                const table = legacyToOwidTableAndDimensions(
                    legacyVariableConfig,
                    scatterLegacyGrapherConfig.dimensions ?? [],
                    legacyGrapherConfig.selectedEntityColors
                )

                expect(table.rows.length).toEqual(3)
                expect(table.columnSlugs.includes("3-2022")).toBeTruthy()
                const column = table.get("3-2022")
                expect(column.valuesIncludingErrorValues).toEqual([21, 21, 21])
                expect(column.originalTimes).toEqual([2021, 2021, 2021])
                expect(column.def.targetTime).toEqual(2022)
            })
        })
    })
})
describe("variables with mixed days & years with missing overlap and multiple potential join targets", () => {
    const legacyVariableConfig: MultipleOwidVariableDataDimensionsMap = new Map(
        [
            [
                2,
                {
                    data: {
                        entities: [1, 1, 1, 1, 1],
                        values: [10, 11, 12, 410, 810],
                        years: [1, 2, 3, 400, 800], // use days that fall into 2021 and 2022
                    },
                    metadata: {
                        id: 2,
                        display: {
                            timeInterval: TimeInterval.Day,
                            zeroDay: "2020-01-21",
                        },
                        dimensions: {
                            entities: {
                                values: [
                                    {
                                        name: "World",
                                        code: "OWID_WRL",
                                        id: 1,
                                    },
                                ],
                            },
                            years: {
                                values: [
                                    {
                                        id: 1,
                                    },
                                    {
                                        id: 2,
                                    },
                                    {
                                        id: 3,
                                    },
                                    {
                                        id: 400,
                                    },
                                    {
                                        id: 800,
                                    },
                                ],
                            },
                        },
                    },
                },
            ],
            [
                3,
                {
                    data: {
                        entities: [1, 1, 1],
                        values: [20, 21, 22],
                        years: [2020, 2021, 2022],
                    },
                    metadata: {
                        id: 3,
                        dimensions: {
                            entities: {
                                values: [
                                    {
                                        name: "World",
                                        code: "OWID_WRL",
                                        id: 1,
                                    },
                                ],
                            },
                            years: {
                                values: [
                                    {
                                        id: 2020,
                                    },
                                    {
                                        id: 2021,
                                    },
                                    {
                                        id: 2022,
                                    },
                                ],
                            },
                        },
                    },
                },
            ],
            [
                4,
                {
                    data: {
                        entities: [1, 1, 1],
                        values: [1000, 2000, 3000],
                        years: [1800, 1900, 2000],
                    },
                    metadata: {
                        id: 3,
                        dimensions: {
                            entities: {
                                values: [
                                    {
                                        name: "World",
                                        code: "OWID_WRL",
                                        id: 1,
                                    },
                                ],
                            },
                            years: {
                                values: [
                                    {
                                        id: 1800,
                                    },
                                    {
                                        id: 1900,
                                    },
                                    {
                                        id: 2000,
                                    },
                                ],
                            },
                        },
                    },
                },
            ],
        ]
    )
    const legacyGrapherConfig: Partial<LegacyGrapherInterface> = {
        dimensions: [
            {
                variableId: 2,
                property: DimensionProperty.y,
            },
            {
                variableId: 3,
                property: DimensionProperty.y,
            },
            {
                variableId: 4,
                property: DimensionProperty.y,
            },
        ],
    }

    const table = legacyToOwidTableAndDimensions(
        legacyVariableConfig,
        legacyGrapherConfig.dimensions ?? [],
        legacyGrapherConfig.selectedEntityColors
    )

    it("duplicates 'day' column into 'time'", () => {
        expect(table.columnSlugs).toEqual(
            expect.arrayContaining([OwidTableSlugs.Day, OwidTableSlugs.Time])
        )
        expect(
            table.get(OwidTableSlugs.Time) instanceof ColumnTypeMap.Day
        ).toBeTruthy()
        expect(table.get(OwidTableSlugs.Time).uniqValues).toEqual([
            1, 2, 3, 400, 800,
        ])
    })

    describe("join behaviour without target times is sane", () => {
        it("creates a sane table join", () => {
            const table = legacyToOwidTableAndDimensions(
                legacyVariableConfig,
                legacyGrapherConfig.dimensions ?? [],
                legacyGrapherConfig.selectedEntityColors
            )

            // A sane join between years and days would create 5 days for the given input
            // data and join them with the other variables by year based on the year of the day
            // This is what we see below.
            // Note that variable 4 that does not have any values for years matching the days
            // it is merged on the last year even though no tolerance is given. This mirrors
            // the old behaviour and is unfortunately necessary until we pull tolerance into
            // the this join that constructs the table

            expect(table.rows.length).toEqual(5)
            expect(table.columnSlugs.includes("2")).toBeTruthy()
            expect(table.columnSlugs.includes("3")).toBeTruthy()
            expect(table.columnSlugs.includes("4")).toBeTruthy()
            expect(table.columnSlugs.includes("year")).toBeTruthy()
            expect(table.columnSlugs.includes("time")).toBeTruthy()
            let column = table.get("2")
            expect(column.valuesIncludingErrorValues).toEqual([
                10, 11, 12, 410, 810,
            ])
            column = table.get("3")
            expect(column.valuesIncludingErrorValues).toEqual([
                20, 20, 20, 21, 22,
            ])
            // Note that this here shows that even though variable 4 has no tolerance
            // we pick the last matching row as a workaround
            column = table.get("4")
            expect(column.valuesIncludingErrorValues).toEqual([
                3000, 3000, 3000, 3000, 3000,
            ])
            column = table.get("year")
            expect(column.valuesIncludingErrorValues).toEqual([
                2020, 2020, 2020, 2021, 2022,
            ])
            column = table.get("time")
            expect(column.valuesIncludingErrorValues).toEqual([
                1, 2, 3, 400, 800,
            ])
        })
    })
})

const getOwidVarSet = (): MultipleOwidVariableDataDimensionsMap => {
    return new Map([
        [
            3512,
            {
                data: {
                    entities: [99, 45, 204],
                    values: [5.5, 4.2, 12.6],
                    years: [1983, 1985, 1985],
                },
                metadata: {
                    id: 3512,
                    name: "Prevalence of wasting, weight for height (% of children under 5)",
                    unit: "% of children under 5",
                    description: "Prevalence of...",
                    shortUnit: "%",
                    display: {
                        name: "Some Display Name",
                    },
                    source: {
                        id: 2174,
                        name: "World Bank - WDI: Prevalence of wasting, weight for height (% of children under 5)",
                        link: "http://data.worldbank.org/data-catalog/world-development-indicators",
                    },
                    dimensions: {
                        entities: {
                            values: [
                                {
                                    name: "Cape Verde",
                                    code: "CPV",
                                    id: 45,
                                },
                                {
                                    name: "Papua New Guinea",
                                    code: "PNG",
                                    id: 99,
                                },
                                {
                                    name: "Kiribati",
                                    code: "KIR",
                                    id: 204,
                                },
                            ],
                        },
                        years: {
                            values: [
                                {
                                    id: 1983,
                                },
                                {
                                    id: 1985,
                                },
                            ],
                        },
                    },
                },
            },
        ],
    ])
}

const getLegacyGrapherConfig = (): Partial<LegacyGrapherInterface> => {
    return {
        dimensions: [
            {
                property: DimensionProperty.y,
                variableId: 3512,
            },
        ],
    }
}

describe("creating a table from legacy", () => {
    const config = {
        ...getLegacyGrapherConfig(),
        selectedEntityColors: { "Cape Verde": "blue" },
    }
    const table = legacyToOwidTableAndDimensions(
        getOwidVarSet(),
        config.dimensions ?? [],
        config.selectedEntityColors
    )

    const name =
        "Prevalence of wasting, weight for height (% of children under 5)"

    it("can create a table and detect columns from legacy", () => {
        expect(table.numRows).toEqual(3)
        expect(table.columnSlugs).toEqual([
            "entityName",
            "entityId",
            "year",
            "3512",
            "time", // todo: what is the best design here?
            "entityColor",
        ])

        expect(table.columnNames).toEqual([
            "Entity",
            "entityId",
            "Year",
            name,
            "time",
            "entityColor",
        ])

        expect(table.get("3512").displayName).toBe("Some Display Name")
    })

    it("can apply legacy unit conversion factors", () => {
        const varSet = getOwidVarSet()
        varSet.get(3512)!.metadata.display!.conversionFactor = 100
        expect(
            legacyToOwidTableAndDimensions(
                varSet,
                getLegacyGrapherConfig().dimensions ?? [],
                config.selectedEntityColors
            ).get("3512").values
        ).toEqual([550, 420, 1260])
    })

    it("can apply legacy selection colors", () => {
        expect(table.getColorForEntityName("Cape Verde")).toBe("blue")
        expect(table.getColorForEntityName("Kiribati")).toBe(undefined)
    })

    it("can export legacy to CSV", () => {
        const expected = `Entity,Year,Some Display Name,Year,entityColor
Cape Verde,1985,4.2,1985,blue
Kiribati,1985,12.6,1985,
Papua New Guinea,1983,5.5,1983,`
        expect(table.toPrettyCsv()).toEqual(expected)
    })

    it("passes on the non-redistributable flag", () => {
        const varSet = getOwidVarSet()
        varSet.get(3512)!.metadata.nonRedistributable = true
        const columnDef = legacyToOwidTableAndDimensions(
            varSet,
            getLegacyGrapherConfig().dimensions ?? [],
            config.selectedEntityColors
        ).get("3512").def
        expect(columnDef.nonRedistributable).toEqual(true)
    })
})

// The join's fast path for tables with identical indices may only run when the
// index values are unique, because the general join keeps just the first row of
// a repeated index value. hasUniqueIndexValues decides that, and tries the
// cheaper hasEntityRunsWithIncreasingTimes first: a "true" from it must imply
// uniqueness, while a "false" only means "couldn't tell this way".
describe(hasEntityRunsWithIncreasingTimes, () => {
    const HAITI = 10
    const ARUBA = 20

    it.each([
        {
            name: "each entity in one run with increasing times",
            entities: [HAITI, HAITI, ARUBA, ARUBA],
            times: [2022, 2024, 2020, 2021],
        },
        { name: "a single row", entities: [HAITI], times: [2020] },
        { name: "no rows", entities: [], times: [] },
        {
            name: "negative times, e.g. days before the epoch",
            entities: [HAITI, HAITI],
            times: [-30, -1],
        },
    ])("accepts $name", ({ entities, times }) => {
        expect(
            hasEntityRunsWithIncreasingTimes(entities, times, entities.length)
        ).toBe(true)
    })

    it.each([
        {
            name: "an entity that comes back after another one, even with unique times",
            entities: [HAITI, ARUBA, HAITI],
            times: [2020, 2020, 2021],
        },
        {
            name: "a repeated time within a run",
            entities: [HAITI, HAITI],
            times: [2020, 2020],
        },
        {
            name: "decreasing times within a run",
            entities: [HAITI, HAITI],
            times: [2021, 2020],
        },
        {
            name: "a non-numeric entity, whose string key could match a number's",
            entities: [HAITI, "10"],
            times: [2020, 2021],
        },
        {
            name: "a non-numeric time",
            entities: [HAITI, HAITI],
            times: [2020, "2021"],
        },
        {
            name: "a missing time",
            entities: [HAITI, HAITI],
            times: [2020, undefined],
        },
        {
            name: "a NaN time",
            entities: [HAITI, HAITI],
            times: [2020, NaN],
        },
    ])("refuses $name", ({ entities, times }) => {
        expect(
            hasEntityRunsWithIncreasingTimes(entities, times, entities.length)
        ).toBe(false)
    })
})

describe(hasUniqueIndexValues, () => {
    const makeTable = (entityId: number[], year: number[]): OwidTable =>
        new OwidTable({ entityId, year })
    const YEAR_ENTITY = [OwidTableSlugs.Year, OwidTableSlugs.EntityId]

    it("accepts entity runs with increasing years", () => {
        const table = makeTable([1, 1, 2], [2020, 2021, 2020])
        expect(hasUniqueIndexValues(table, YEAR_ENTITY)).toBe(true)
    })

    it("accepts the index columns in either order", () => {
        const table = makeTable([1, 1, 2], [2020, 2021, 2020])
        expect(
            hasUniqueIndexValues(table, [
                OwidTableSlugs.EntityId,
                OwidTableSlugs.Year,
            ])
        ).toBe(true)
    })

    it("accepts unique values that don't form entity runs", () => {
        // Entity 1 comes back after entity 2, so only the full check can tell
        const table = makeTable([1, 2, 1], [2020, 2020, 2021])
        expect(hasUniqueIndexValues(table, YEAR_ENTITY)).toBe(true)
    })

    it("rejects an entity-year repeated in adjacent rows", () => {
        const table = makeTable([1, 1, 2], [2020, 2020, 2020])
        expect(hasUniqueIndexValues(table, YEAR_ENTITY)).toBe(false)
    })

    it("rejects an entity-year repeated further down", () => {
        const table = makeTable([1, 2, 1], [2020, 2020, 2020])
        expect(hasUniqueIndexValues(table, YEAR_ENTITY)).toBe(false)
    })

    it("checks an index without an entity column by its values alone", () => {
        const table = makeTable([1, 2, 3], [2020, 2021, 2020])
        expect(hasUniqueIndexValues(table, [OwidTableSlugs.Year])).toBe(false)
        expect(hasUniqueIndexValues(table, [OwidTableSlugs.EntityId])).toBe(
            true
        )
    })
})
