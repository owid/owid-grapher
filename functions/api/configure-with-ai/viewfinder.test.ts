import { describe, it, expect } from "vitest"
import {
    buildPrompt,
    combinationKey,
    combinationsToRank,
    coverageLine,
    ChartContext,
    requestSchema,
    MdimContext,
    parseJsonReply,
    rankEntities,
    sourceRow,
    isNamedInRequest,
    extraKeysFor,
    sanitizePrompts,
    sanitizeSuggestions,
    sanitizeViews,
    tablePreview,
} from "./viewfinder.js"

const data = {
    entities: [
        {
            name: "Canada",
            code: "CAN",
            continent: "North America",
            type: "country" as const,
        },
        {
            name: "India",
            code: "IND",
            continent: "Asia",
            type: "country" as const,
        },
        { name: "World", code: "OWID_WRL", type: "region" as const },
    ],
    series: new Map<string, [number, number][]>([
        [
            "Canada",
            [
                [1990, 0.2],
                [2022, 0.3],
            ],
        ],
        [
            "India",
            [
                [1989, 50.123456],
                [2000, 40],
                [2010, 30],
                [2022, 12],
            ],
        ],
        [
            "World",
            [
                [1990, 38],
                [2022, 9],
            ],
        ],
    ]),
    minYear: 1989,
    maxYear: 2022,
}

const singleChart: ChartContext = {
    title: "Share of population living in extreme poverty",
    subtitle: "Living below the [poverty line](#dod:poverty-line).",
    indicatorName: "Share below $3 a day",
    unit: "%",
    seriesName: "Poverty rate",
    tolerance: 2,
    tabs: ["table", "map", "line", "discrete-bar"],
    currentTab: "line",
    selected: ["India"],
    currentTime: null,
    mapTolerance: 5,
    columnTolerance: 0,
    canSelectEntities: true,
    data,
}

const mdim: MdimContext = {
    title: "Incomes across the distribution",
    dimensions: [
        {
            slug: "indicator",
            name: "Indicator",
            choices: [
                { slug: "mean", name: "Mean" },
                { slug: "thr", name: "Threshold" },
            ],
        },
        {
            slug: "decile",
            name: "Group",
            choices: [
                { slug: "_1", name: "Poorest" },
                { slug: "nan", name: "" },
            ],
        },
    ],
    views: [
        {
            dims: { indicator: "mean", decile: "nan" },
            title: "Mean income",
            seriesNames: ["Mean"],
            tabs: ["table", "map", "line"],
        },
        {
            dims: { indicator: "thr", decile: "_1" },
            title: "Poorest decile threshold",
            seriesNames: ["P10"],
            tabs: ["table", "line"],
        },
    ],
    current: { indicator: "mean", decile: "nan" },
}
const mdimChart: ChartContext = { ...singleChart, mdim }

describe("request validation", () => {
    it("fills in the defaults and caps the query at 100 characters", () => {
        expect(
            requestSchema.parse({
                slug: "life-expectancy",
                query: " add Canada ",
            })
        ).toEqual({
            slug: "life-expectancy",
            query: "add Canada",
            queryStr: "",
            model: "claude-opus-5-5",
            tableSort: null,
            thread: [],
        })
        expect(
            requestSchema.safeParse({
                slug: "life-expectancy",
                query: "x".repeat(101),
            }).success
        ).toBe(false)
    })

    it("rejects models outside the allow-list and slugs that aren't slugs", () => {
        expect(
            requestSchema.safeParse({
                slug: "life-expectancy",
                query: "q",
                model: "claude-fable-5-1",
            }).success
        ).toBe(false)
        expect(
            requestSchema.safeParse({ slug: "../config", query: "q" }).success
        ).toBe(false)
    })
})

describe(tablePreview, () => {
    it("shows every row by value, highest first, like the table's default", () => {
        expect(
            tablePreview(
                data,
                {
                    entities: [],
                    time: null,
                    tableSort: null,
                    tableFilter: null,
                },
                0
            )
        ).toEqual({
            year: 2022,
            total: 3,
            rows: [
                { entity: "India", value: 12 },
                { entity: "World", value: 9 },
                { entity: "Canada", value: 0.3 },
            ],
        })
    })

    it("keeps to the selection and its sort, and finds values within the tolerance", () => {
        const preview = tablePreview(
            data,
            {
                entities: ["India", "Canada"],
                time: "1990..2022",
                tableSort: { column: "relativeChange", order: "asc" },
                tableFilter: "selection",
            },
            1
        )
        expect(preview.rows.map((r) => r.entity)).toEqual(["India", "Canada"])
        expect(preview.rows[0].value).toBeCloseTo(-76.06)
    })
})

describe(sanitizeViews, () => {
    it("keeps valid fields, resolves entity codes and case, and reports what it dropped", () => {
        const result = sanitizeViews(
            {
                interpretation: "Poverty in India",
                views: [
                    {
                        label: "Line chart since 1990",
                        note: "  Since 1990.  ",
                        tab: "line",
                        entities: ["IND", "canada", "Atlantis"],
                        time: "1990..2022",
                        mapRegion: "Mars",
                        tableSort: { column: "change", order: "asc" },
                        tableFilter: "selection",
                        closestMatch: true,
                    },
                    { label: "Scatter", tab: "scatter", entities: [] },
                    // Tables back the views instead of being views
                    { label: "Table", tab: "table", entities: [] },
                ],
            },
            singleChart
        )
        expect(result.views).toEqual([
            {
                label: "Line chart since 1990",
                note: "Since 1990.",
                tab: "line",
                entities: ["India", "Canada"],
                time: "1990..2022",
                mapRegion: null,
                tableSort: { column: "change", order: "asc" },
                tableFilter: "selection",
                closestMatch: true,
                facts: null,
                checkTable: null,
                tablePreview: null,
            },
        ])
        expect(result.dropped).toEqual([
            'entity "Atlantis"',
            'tab "scatter"',
            "table view",
        ])
    })

    it("rejects malformed time and table sort, and keeps at most four views", () => {
        const view = {
            tab: "line",
            time: "2000; drop table",
            tableSort: { column: "population" },
        }
        const result = sanitizeViews(
            { views: Array.from({ length: 6 }, () => view) },
            singleChart
        )
        expect(result.views).toHaveLength(4)
        expect(result.views[0]).toMatchObject({
            label: "Line chart",
            time: null,
            tableSort: null,
        })
    })

    it("survives a reply that isn't the expected shape", () => {
        expect(sanitizeViews("nonsense", singleChart)).toEqual({
            interpretation: "",
            searchQuery: null,
            followUp: null,
            control: null,
            views: [],
            dropped: [],
        })
    })

    it("keeps a suggested follow-up only with an exact view that passes the checks", () => {
        const view = { label: "Line chart", tab: "line", entities: [] }
        const since2000 = {
            label: "Since 2000",
            tab: "line",
            entities: ["India"],
            time: "2000..2022",
        }
        const followUp = (raw: unknown) =>
            sanitizeViews({ views: [view], followUp: raw }, singleChart)
                .followUp

        expect(
            followUp({ text: "  Only since 2000 ", view: since2000 })
        ).toMatchObject({
            text: "Only since 2000",
            view: {
                label: "Since 2000",
                entities: ["India"],
                time: "2000..2022",
            },
        })
        // Unchecked text, a view that stands in for something else, or one
        // the chart can't show isn't suggested
        expect(followUp("Only since 2000")).toBeNull()
        expect(
            followUp({
                text: "Share of world deaths",
                view: { ...since2000, closestMatch: true },
            })
        ).toBeNull()
        expect(
            followUp({
                text: "As a scatter",
                view: { ...since2000, tab: "scatter" },
            })
        ).toBeNull()
        expect(
            sanitizeViews(
                { views: [], followUp: { text: "Add India", view: since2000 } },
                singleChart
            ).followUp
        ).toBeNull()
    })

    it("keeps what a direct edit did only when it returns a single view", () => {
        const view = { label: "Line chart", tab: "line", entities: [] }
        expect(
            sanitizeViews(
                { views: [view], control: " Added China " },
                singleChart
            ).control
        ).toBe("Added China")
        // Two views means there was a choice to make, so it isn't an edit
        expect(
            sanitizeViews(
                {
                    views: [view, { ...view, tab: "map" }],
                    control: "Added China",
                },
                singleChart
            ).control
        ).toBeNull()
    })

    it("keeps a short search query for data this chart doesn't have", () => {
        expect(
            sanitizeViews(
                { views: [], searchQuery: "  cumulative CO2 emissions " },
                singleChart
            ).searchQuery
        ).toBe("cumulative CO2 emissions")
    })

    it("on an MDim, requires a listed option combination and checks the tab against it", () => {
        const result = sanitizeViews(
            {
                views: [
                    {
                        options: { indicator: "thr", decile: "_1" },
                        tab: "line",
                    },
                    // "map" exists for the mean, but not for the threshold view
                    { options: { indicator: "thr", decile: "_1" }, tab: "map" },
                    { options: { indicator: "thr" }, tab: "line" },
                    { options: { indicator: "mean" }, tab: "map" },
                ],
            },
            mdimChart
        )
        expect(result.views.map((v) => [v.options, v.tab])).toEqual([
            [{ indicator: "thr", decile: "_1" }, "line"],
            [{ indicator: "mean", decile: "nan" }, "map"],
        ])
        expect(result.dropped).toEqual([
            'tab "map"',
            'options {"indicator":"thr"}',
        ])
    })
})

describe(buildPrompt, () => {
    it("keeps the per-request parts out of the cached prefix", () => {
        const a = buildPrompt(singleChart, "highest poverty")
        const b = buildPrompt(
            {
                ...singleChart,
                selected: ["Canada"],
                currentTab: "table",
                currentTime: "2000..2022",
                currentTableSort: { column: "change", order: "asc" },
            },
            "add <Canada>"
        )
        expect(a.cached).toBe(b.cached)
        expect(b.request).toContain(
            'Tab: table, selected: ["Canada"], time: 2000..2022, table sort: change asc'
        )
        expect(a.request).toContain(
            "time: the chart's default, table sort: none"
        )
        expect(b.request).toContain("<request>add Canada</request>")
    })

    it("gives the earlier requests in the thread, outside the cached prefix", () => {
        const plain = buildPrompt(singleChart, "add China")
        const withThread = buildPrompt(singleChart, "add China", [
            {
                query: "fallen fastest since 2000",
                view: "Largest falls, 2000–2022",
                control: null,
            },
            { query: "add India", view: null, control: "Added India" },
        ])
        expect(withThread.cached).toBe(plain.cached)
        expect(withThread.request).toContain(
            '- "fallen fastest since 2000" → "Largest falls, 2000–2022"\n- "add India" → Added India'
        )
        expect(plain.request).not.toContain("Earlier in this thread")
    })

    it("inlines the data as CSV with values near the decade marks", () => {
        const { cached } = buildPrompt(singleChart, "q")
        expect(cached).toContain(
            "entity,type,continent,v1990,v2000,v2010,latestYear,latestValue"
        )
        expect(cached).toContain("India,country,Asia,50.12,40,30,2022,12")
        expect(cached).toContain("Subtitle: Living below the poverty line.")
    })

    it("counts the countries with a value in the last years that have data", () => {
        // Sparse years (as in 5-yearly data) are listed by their own years
        expect(coverageLine(singleChart.data, 3)).toBe(
            "2000: 1, 2010: 1, 2022: 2"
        )
        expect(buildPrompt(singleChart, "q").cached).toContain(
            "Countries with a value in each year: "
        )
    })

    it("lists the MDim's combinations without dimensions that don't apply", () => {
        const { cached, request } = buildPrompt(mdimChart, "q")
        expect(cached).toContain(
            '- {"indicator":"mean"} → "Mean income" [1 series; tabs: map, line]'
        )
        expect(request).toContain('Options: {"indicator":"mean"}')
    })
})

describe(parseJsonReply, () => {
    it("tolerates a code fence around the JSON", () => {
        expect(parseJsonReply('```json\n{"views": []}\n```')).toEqual({
            views: [],
        })
        expect(() => parseJsonReply("Sorry, I can't.")).toThrow()
    })
})

describe(sanitizeSuggestions, () => {
    it("keeps up to three distinct suggestions that fit the input", () => {
        expect(
            sanitizeSuggestions({
                suggestions: [
                    " Compare Kenya and Uganda ",
                    "Compare Kenya and Uganda",
                    "",
                    42,
                    "x".repeat(101),
                    "Which countries are highest?",
                    "Since 1990",
                    "One too many",
                ],
            })
        ).toEqual([
            "Compare Kenya and Uganda",
            "Which countries are highest?",
            "Since 1990",
        ])
        expect(sanitizeSuggestions({ views: [] })).toEqual([])
    })
})

describe(rankEntities, () => {
    it("ranks countries by their value in the year, leaving out regions", () => {
        expect(
            rankEntities(
                data,
                {
                    order: "highest",
                    by: "value",
                    from: null,
                    n: 5,
                    year: 2022,
                    continent: null,
                    filters: [],
                },
                0
            )
        ).toMatchObject({
            entities: ["India", "Canada"],
            facts: "Picked from the 2 countries with data",
        })
    })

    it("filters by continent and uses the closest year within the tolerance", () => {
        expect(
            rankEntities(
                data,
                {
                    order: "lowest",
                    by: "value",
                    from: null,
                    n: 1,
                    year: 1990,
                    continent: "Asia",
                    filters: [],
                },
                1
            )
        ).toMatchObject({
            entities: ["India"],
            facts: "Picked from the 1 country in Asia with data",
        })
    })
})

describe("ranked changes", () => {
    it("ranks by the change between two years and keeps only the direction asked for", () => {
        expect(
            rankEntities(
                data,
                {
                    order: "lowest",
                    by: "change",
                    from: 1990,
                    n: 10,
                    year: 2022,
                    continent: null,
                    filters: [],
                },
                1
            )
        ).toMatchObject({
            // Canada rose (0.2 to 0.3), so it isn't among the falls
            entities: ["India"],
            facts: "Picked from the 2 countries with data for both years",
        })
    })

    it("lists the steps it took and the table that shows them", () => {
        const ranked = rankEntities(
            data,
            {
                order: "lowest",
                by: "change",
                from: 1990,
                n: 10,
                year: 2022,
                continent: "Asia",
                filters: [],
            },
            1
        )
        expect(ranked.steps).toEqual([
            {
                label: "Countries",
                text: "1 country in Asia with data for 1990 and 2022 (or within 1 year)",
            },
            {
                label: "Ranked by",
                text: "absolute change, 1990–2022; the largest fall shown",
            },
        ])
        // Every country in the table, filtered and sorted as the ranking
        // was, so its first rows are the ones the view shows
        expect(ranked.checkTable).toEqual({
            time: "1990..2022",
            tableSort: { column: "change", order: "asc" },
            extraColumns: [],
            tableFilter: "countries",
            columnFilters: [
                { kind: "continent", continent: "Asia" },
                { kind: "threshold", column: "change", op: "lt", value: 0 },
            ],
            n: 1,
            // The table's first rows, for the peek under the view
            rows: [{ entity: "India", value: expect.closeTo(-38.12, 2) }],
            column: "Change, 1990–2022",
        })
    })

    it("links a ranked chart to the table it was picked from", () => {
        const { views } = sanitizeViews(
            {
                views: [
                    {
                        tab: "line",
                        entities: [],
                        rank: {
                            order: "lowest",
                            by: "change",
                            from: 1990,
                            n: 5,
                            year: 2022,
                            continent: null,
                        },
                    },
                ],
            },
            { ...singleChart, columnTolerance: 1 }
        )
        expect(views[0]).toMatchObject({
            entities: ["India"],
            checkTable: {
                time: "1990..2022",
                tableSort: { column: "change", order: "asc" },
                rows: [{ entity: "India" }],
            },
        })
    })
})

describe("a single view that changes one control", () => {
    it("is answered as a control, even when the model didn't say so", () => {
        const ctx = {
            ...singleChart,
            tabs: [...singleChart.tabs, "slope"],
            currentTab: "slope",
            currentTime: "1990..2022",
            selected: ["Canada", "India"],
        }
        const view = (tab: string, entities: string[]) =>
            sanitizeViews(
                { views: [{ tab, entities, time: "1990..2022" }] },
                ctx
            )
        expect(view("line", ["Canada", "India"]).control).toBe(
            "Switched to the line chart"
        )
        expect(view("slope", ["Canada"]).control).toBe("Removed India")
        // Two changes at once are a new view, not a control
        expect(view("line", ["Canada"]).control).toBeNull()
    })
})

describe("the note under a ranked view", () => {
    const rank = {
        order: "lowest",
        by: "relativeChange",
        from: 1990,
        n: 5,
        year: 2022,
        continent: null,
    }

    it("is dropped, since the title and the table say how it was picked", () => {
        const { views } = sanitizeViews(
            {
                views: [
                    {
                        tab: "line",
                        entities: [],
                        note: "Relative falls favour countries that started low.",
                        rank,
                    },
                ],
            },
            { ...singleChart, columnTolerance: 1 }
        )
        expect(views[0].note).toBeNull()
    })

    it("stays when it explains a stand-in", () => {
        const { views } = sanitizeViews(
            {
                views: [
                    {
                        tab: "line",
                        entities: [],
                        note: "High-income countries stand in for the OECD.",
                        closestMatch: true,
                        rank,
                    },
                ],
            },
            { ...singleChart, columnTolerance: 1 }
        )
        expect(views[0].note).toBe(
            "High-income countries stand in for the OECD."
        )
    })
})

describe("rankings on population and GDP", () => {
    // Canada: 38m people, $50k per person; India: 1.4bn people, $8k
    const extras = {
        population: new Map([
            ["Canada", [[2020, 38e6]] as [number, number][]],
            ["India", [[2020, 1.4e9]] as [number, number][]],
        ]),
        gdpPerCapita: new Map([
            ["Canada", [[2021, 50000]] as [number, number][]],
            ["India", [[2021, 8000]] as [number, number][]],
        ]),
    }
    const rule = {
        order: "highest" as const,
        by: "gdp" as const,
        from: null,
        n: 10,
        year: 2022,
        continent: null,
        filters: [
            {
                column: "gdpPerCapita" as const,
                op: "gt" as const,
                value: 30000,
            },
        ],
    }

    it("filters and ranks on them, using the nearest year the catalog has", () => {
        const ranked = rankEntities(data, rule, 0, extras)
        expect(ranked.entities).toEqual(["Canada"])
        // The table behind the view: sorted by GDP, filtered on GDP per
        // capita, with both columns shown
        expect(ranked.checkTable).toMatchObject({
            time: "2022",
            tableSort: { column: "gdp", order: "desc" },
            extraColumns: ["region", "gdp", "gdpPerCapita"],
            columnFilters: [
                {
                    kind: "extra",
                    column: "gdpPerCapita",
                    op: "gt",
                    value: 30000,
                },
            ],
            rows: [{ entity: "Canada", value: 38e6 * 50000 }],
            column: "GDP, 2022",
        })
    })

    it("names the catalog data a ranking needs", () => {
        expect(extraKeysFor(rule)).toEqual(["population", "gdpPerCapita"])
        expect(
            extraKeysFor({ ...rule, by: "population", filters: [] })
        ).toEqual(["population"])
        expect(extraKeysFor({ ...rule, by: "value", filters: [] })).toEqual([])
    })

    it("drops a ranking on them when that data didn't load", () => {
        const { views, dropped } = sanitizeViews(
            { views: [{ tab: "line", entities: [], rank: rule }] },
            singleChart
        )
        expect(views).toEqual([])
        expect(dropped).toEqual([
            "rank on population and gdpPerCapita without that data",
        ])
    })
})

describe("ranked views", () => {
    it("lets code pick the countries and set the year", () => {
        const { views } = sanitizeViews(
            {
                views: [
                    {
                        label: "Lowest rates",
                        tab: "discrete-bar",
                        entities: [],
                        time: null,
                        rank: {
                            order: "lowest",
                            n: 10,
                            year: 2022,
                            continent: "Mars",
                        },
                    },
                ],
            },
            singleChart
        )
        expect(views[0]).toMatchObject({
            entities: ["Canada", "India"],
            time: "2022",
            facts: "Picked from the 2 countries with data",
        })
    })

    it("keeps a country next to a ranking only when the request names it, and says so in the title", () => {
        const reply = {
            views: [
                {
                    label: "Highest rates, 2022",
                    tab: "line",
                    // Canada was on the chart before, so the model kept it
                    entities: ["Canada"],
                    rank: {
                        order: "highest",
                        n: 1,
                        year: 2022,
                        continent: "Asia",
                    },
                },
            ],
        }
        const carried = sanitizeViews(
            reply,
            singleChart,
            new Map(),
            "the highest in Asia"
        )
        expect(carried.views[0]).toMatchObject({
            entities: ["India"],
            label: "Highest rates, 2022",
        })
        expect(carried.dropped).toEqual([
            "Canada next to a ranking it doesn't name",
        ])

        const asked = sanitizeViews(
            reply,
            singleChart,
            new Map(),
            "the highest in Asia, and canada"
        )
        expect(asked.views[0]).toMatchObject({
            entities: ["India", "Canada"],
            label: "Highest rates, and Canada, 2022",
        })
    })

    it("says how many countries shown lack data for a single year", () => {
        const { views } = sanitizeViews(
            {
                views: [
                    {
                        tab: "discrete-bar",
                        entities: ["Canada", "India"],
                        time: "2000",
                    },
                ],
            },
            singleChart
        )
        expect(views[0].facts).toBe("1 of 2 have no data for this year")
    })
})

describe("ranked views on another MDim combination", () => {
    const rank = { order: "highest", n: 1, year: 2022, continent: null }
    const options = { indicator: "thr", decile: "_1" }

    it("asks for that combination's data, once per combination", () => {
        const reply = {
            views: [
                { tab: "line", options, rank },
                { tab: "table", options, rank },
                // The combination shown and a view without a ranking need nothing
                { tab: "line", options: mdim.current, rank },
                { tab: "line", options },
            ],
        }
        expect(combinationsToRank(reply, mdimChart)).toEqual([options])
    })

    it("ranks with that combination's data, keeping the countries the model named", () => {
        // On this combination India is highest, unlike on the one shown
        const thrData = {
            ...data,
            series: new Map<string, [number, number][]>([
                ["Canada", [[2022, 1]]],
                ["India", [[2022, 2]]],
            ]),
        }
        const { views, dropped } = sanitizeViews(
            {
                views: [{ tab: "line", entities: ["World"], options, rank }],
            },
            mdimChart,
            new Map([
                [
                    combinationKey(options),
                    { data: thrData, mapTolerance: 0, columnTolerance: 0 },
                ],
            ])
        )
        expect(dropped).toEqual([])
        expect(views[0]).toMatchObject({
            entities: ["India", "World"],
            facts: "Picked from the 2 countries with data, plus World",
        })
    })

    it("without that data, keeps a map at the ranking's year but drops a line chart that has no countries", () => {
        const rank = { order: "highest", n: 10, year: 2022, continent: null }
        const options = { indicator: "thr", decile: "_1" }
        const { views, dropped } = sanitizeViews(
            {
                views: [
                    { tab: "map", entities: [], options, rank },
                    { tab: "line", entities: [], options, rank },
                ],
            },
            // Both combinations have a map here
            {
                ...mdimChart,
                mdim: {
                    ...mdim,
                    views: mdim.views.map((v) => ({
                        ...v,
                        tabs: ["table", "map", "line"],
                    })),
                },
            }
        )
        expect(views).toHaveLength(1)
        expect(views[0]).toMatchObject({ tab: "map", time: "2022" })
        expect(dropped).toEqual(["rank on another combination (line)"])
    })
})

describe("charts whose countries are fixed", () => {
    it("drops a view that selects countries the chart can't change", () => {
        const { views, dropped, interpretation } = sanitizeViews(
            {
                views: [
                    {
                        tab: "map",
                        entities: ["India"],
                        rank: {
                            order: "highest",
                            n: 5,
                            year: 2022,
                            continent: null,
                        },
                    },
                ],
            },
            { ...singleChart, canSelectEntities: false }
        )
        expect(views).toEqual([])
        expect(interpretation).toMatch(/always shows the same countries/)
        expect(dropped).toEqual([
            "view selecting countries on a fixed chart (map)",
        ])
    })
})

describe(sanitizePrompts, () => {
    it("keeps up to four distinct, short links", () => {
        expect(
            sanitizePrompts({
                links: [
                    "Show data for countries in Africa",
                    "Show data for countries in Africa",
                    "",
                    42,
                    "x".repeat(71),
                    "The 10 highest rates today",
                    "Where has extreme poverty fallen fastest since 2000?",
                    "How does India compare with its neighbours?",
                    "A fifth link",
                ],
            })
        ).toEqual({
            links: [
                "Show data for countries in Africa",
                "The 10 highest rates today",
                "Where has extreme poverty fallen fastest since 2000?",
                "How does India compare with its neighbours?",
            ],
        })
    })

    it("gives null when no link is usable", () => {
        expect(sanitizePrompts({ links: [] })).toBeNull()
        expect(sanitizePrompts("not an object")).toBeNull()
    })
})

describe(isNamedInRequest, () => {
    const entity = (name: string, code?: string) => ({
        name,
        code,
        type: "country" as const,
    })

    it("finds a country by its name, a common variant or its code", () => {
        expect(isNamedInRequest("add world average", entity("World"))).toBe(
            true
        )
        expect(
            isNamedInRequest("and the US", entity("United States", "USA"))
        ).toBe(true)
        expect(
            isNamedInRequest("compare with KEN", entity("Kenya", "KEN"))
        ).toBe(true)
    })

    it("doesn't mistake ordinary words for codes", () => {
        expect(
            isNamedInRequest("can you show the top 10", entity("Canada", "CAN"))
        ).toBe(false)
        expect(
            isNamedInRequest("the 10 highest in Africa", entity("Kenya", "KEN"))
        ).toBe(false)
    })
})

describe(sourceRow, () => {
    const view = (indicator: string, source: string) => ({
        dims: { indicator, source },
        title: "",
        seriesNames: [],
        tabs: ["map"],
    })
    const mdim: MdimContext = {
        title: "Global health",
        dimensions: [
            {
                slug: "indicator",
                name: "Indicator",
                choices: [
                    { slug: "child_mortality", name: "Child mortality" },
                    { slug: "stunting", name: "Stunting" },
                ],
            },
            {
                slug: "source",
                name: "Source",
                choices: [
                    { slug: "un_igme", name: "UN IGME" },
                    { slug: "ihme", name: "IHME" },
                    { slug: "who", name: "WHO" },
                ],
            },
        ],
        views: [
            view("child_mortality", "un_igme"),
            view("child_mortality", "ihme"),
            view("stunting", "who"),
        ],
        current: { indicator: "child_mortality", source: "un_igme" },
    }

    it("names the source when the same measure has others", () => {
        expect(
            sourceRow(mdim, { indicator: "child_mortality", source: "un_igme" })
        ).toEqual({ label: "Source", text: "UN IGME; also from IHME" })
    })

    it("says nothing when the measure has a single source", () => {
        expect(
            sourceRow(mdim, { indicator: "stunting", source: "who" })
        ).toBeUndefined()
    })
})
