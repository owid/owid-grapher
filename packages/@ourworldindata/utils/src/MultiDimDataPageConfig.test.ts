import { expect, it, describe } from "vitest"

import { v7 as uuidv7 } from "uuid"

import {
    Dimension,
    MultiDimDataPageConfigEnriched,
    ViewEnriched,
} from "@ourworldindata/types"
import {
    MultiDimDataPageConfig,
    MultiDimViewNotFoundError,
    resolveDimensionPresentationType,
    restorePreviousChoices,
    searchParamsToMultiDimView,
    updatePreviousChoices,
    validateMultiDimViewDimensions,
} from "./MultiDimDataPageConfig.js"
import { dimensionsToViewId } from "./Util.js"
import { multiDimDimensionsToViewQueryStr } from "./urls/UrlUtils.js"

it("fromObject", () => {
    const config = MultiDimDataPageConfig.fromObject({ title: "Test" } as any)
    expect(config.config.title).toBe("Test")
})

const CONFIG: MultiDimDataPageConfigEnriched = {
    title: {
        title: "Anything goes",
    },
    dimensions: [
        {
            slug: "view",
            name: "View",
            choices: [
                {
                    slug: "stunting",
                    name: "Stunting",
                },
                {
                    slug: "poverty",
                    name: "Poverty",
                },
            ],
        },
        {
            slug: "interval",
            name: "Time interval",
            choices: [
                {
                    slug: "yearly",
                    name: "Yearly",
                },
                {
                    slug: "weekly",
                    name: "Weekly",
                },
            ],
        },
    ],
    views: [
        {
            dimensions: {
                view: "stunting",
                interval: "yearly",
            },
            indicators: {
                y: [{ id: 111 }, { id: 222 }],
            },
            fullConfigId: uuidv7(),
        },
        {
            dimensions: {
                view: "poverty",
                interval: "yearly",
            },
            indicators: {
                y: [{ id: 819727 }],
            },
            fullConfigId: uuidv7(),
        },
    ],
}

describe("methods", () => {
    const config = MultiDimDataPageConfig.fromObject(CONFIG)

    it("dimensions", () => {
        expect(Object.keys(config.dimensions)).toEqual(["view", "interval"])
        expect(Object.keys(config.dimensions["view"].choicesBySlug)).toEqual([
            "stunting",
            "poverty",
        ])
    })

    it("filterViewsByDimensions", () => {
        const views = config.filterViewsByDimensions({
            view: "stunting",
        })
        expect(views).toHaveLength(1)
    })

    it("findViewByDimensions", () => {
        const view = config.findViewByDimensions({
            view: "stunting",
        })
        expect(view).toBeDefined()
    })
})

describe(resolveDimensionPresentationType, () => {
    const makeDimension = (
        choiceCount: number,
        overrides: Partial<Dimension> = {}
    ): Dimension => ({
        slug: "dim",
        name: "Dimension",
        choices: Array.from({ length: choiceCount }, (_, i) => ({
            slug: `choice-${i}`,
            name: `Choice ${i}`,
        })),
        ...overrides,
    })

    // Unless a test says otherwise, all of a dimension's choices are
    // available.
    const resolveWith = (
        dimension: Dimension,
        numberOfDimensions: number,
        availableChoiceCount = dimension.choices.length
    ): string =>
        resolveDimensionPresentationType({
            dimension,
            numberOfDimensions,
            availableChoiceCount,
        })

    describe("on a page with several dimensions", () => {
        const resolve = (
            dimension: Dimension,
            availableChoiceCount?: number
        ): string => resolveWith(dimension, 3, availableChoiceCount)

        it("defaults to toggle buttons for at most two choices", () => {
            expect(resolve(makeDimension(1))).toBe("toggle-buttons")
            expect(resolve(makeDimension(2))).toBe("toggle-buttons")
        })

        it("defaults to dropdown for more than two choices", () => {
            expect(resolve(makeDimension(3))).toBe("dropdown")
        })

        it("defaults to dropdown when choices are grouped", () => {
            const dimension = makeDimension(2)
            dimension.choices[0].group = "Group"
            expect(resolve(dimension)).toBe("dropdown")
        })

        it("adds a search field when at least ten choices are available", () => {
            expect(resolve(makeDimension(9))).toBe("dropdown")
            expect(resolve(makeDimension(10))).toBe("dropdown-with-search")
        })

        // The search field depends on how many options the menu lists right
        // now, not on how many the dimension has in total.
        it("skips the search field when few choices are available", () => {
            expect(resolve(makeDimension(30), 5)).toBe("dropdown")
            expect(resolve(makeDimension(30), 10)).toBe("dropdown-with-search")
        })

        // Toggle group or dropdown is decided on all choices, so the control
        // doesn't switch type as other selections change.
        it("ignores availability when choosing between toggle buttons and dropdown", () => {
            expect(resolve(makeDimension(2), 1)).toBe("toggle-buttons")
            expect(resolve(makeDimension(3), 2)).toBe("dropdown")
        })
    })

    // A lone dimension has the whole controls row to itself, so a toggle
    // group stays readable with a few more choices.
    describe("on a page with a single dimension", () => {
        const resolve = (dimension: Dimension): string =>
            resolveWith(dimension, 1)

        it("defaults to toggle buttons for at most four choices", () => {
            expect(resolve(makeDimension(3))).toBe("toggle-buttons")
            expect(resolve(makeDimension(4))).toBe("toggle-buttons")
        })

        it("defaults to dropdown for more than four choices", () => {
            expect(resolve(makeDimension(5))).toBe("dropdown")
        })

        it("defaults to dropdown when choices are grouped", () => {
            const dimension = makeDimension(3)
            dimension.choices[0].group = "Group"
            expect(resolve(dimension)).toBe("dropdown")
        })
    })

    it("respects an explicit presentation type", () => {
        expect(
            resolveWith(
                makeDimension(2, { presentation: { type: "dropdown" } }),
                3
            )
        ).toBe("dropdown")
        expect(
            resolveWith(
                makeDimension(4, { presentation: { type: "dropdown" } }),
                1
            )
        ).toBe("dropdown")
        expect(
            resolveWith(
                makeDimension(5, { presentation: { type: "toggle-buttons" } }),
                3
            )
        ).toBe("toggle-buttons")
        expect(
            resolveWith(
                makeDimension(3, {
                    presentation: { type: "dropdown-with-search" },
                }),
                3
            )
        ).toBe("dropdown-with-search")
        expect(
            resolveWith(
                makeDimension(30, { presentation: { type: "dropdown" } }),
                3
            )
        ).toBe("dropdown")
    })
})

describe(searchParamsToMultiDimView, () => {
    // Every view except asylum seekers broken down by age exists
    const view = (metric: string, age: string): ViewEnriched => ({
        dimensions: { metric, age },
        indicators: { y: [{ id: 1 }] },
        fullConfigId: `${metric}-${age}`,
    })
    const config: MultiDimDataPageConfigEnriched = {
        title: { title: "Refugees and asylum seekers" },
        dimensions: [
            {
                slug: "metric",
                name: "Metric",
                choices: [
                    { slug: "refugees", name: "Refugees" },
                    { slug: "asylum_seekers", name: "Asylum seekers" },
                ],
            },
            {
                slug: "age",
                name: "Age",
                choices: [
                    { slug: "all_ages", name: "All ages" },
                    { slug: "children", name: "Children" },
                ],
            },
        ],
        views: [
            view("refugees", "all_ages"),
            view("refugees", "children"),
            view("asylum_seekers", "all_ages"),
        ],
    }
    const resolve = (queryStr: string): string =>
        searchParamsToMultiDimView(config, new URLSearchParams(queryStr))
            .fullConfigId

    it("resolves to the default view without dimension params", () => {
        expect(resolve("")).toBe("refugees-all_ages")
        expect(resolve("tab=map")).toBe("refugees-all_ages")
    })

    it("resolves a fully specified view", () => {
        expect(resolve("metric=refugees&age=children")).toBe(
            "refugees-children"
        )
    })

    // E.g. a URL from before the age dimension was added, which used to
    // match several views and fail
    it("fills in dimensions missing from the URL", () => {
        expect(resolve("metric=refugees")).toBe("refugees-all_ages")
        expect(resolve("metric=asylum_seekers")).toBe("asylum_seekers-all_ages")
        expect(resolve("age=children")).toBe("refugees-children")
        expect(resolve("metric=refugees&age=")).toBe("refugees-all_ages")
    })

    it("rejects choices that don't select an existing view", () => {
        expect(() => resolve("metric=nonexistent")).toThrow(
            MultiDimViewNotFoundError
        )
        expect(() => resolve("metric=asylum_seekers&age=children")).toThrow(
            MultiDimViewNotFoundError
        )
    })
})

// Per capita doesn't apply to fur farming, which has no per capita variant
const NOT_APPLICABLE_DIMENSIONS: Dimension[] = [
    {
        slug: "metric",
        name: "Metric",
        choices: [
            { slug: "count", name: "Number of animals" },
            { slug: "fur_farming", name: "Fur farming status" },
        ],
    },
    {
        slug: "per_capita",
        name: "Per capita",
        choices: [
            { slug: "total", name: "Total" },
            { slug: "per_person", name: "Per person" },
        ],
    },
]
const notApplicableView = (
    metric: string,
    perCapita: string | null
): ViewEnriched => ({
    dimensions: { metric, per_capita: perCapita },
    indicators: { y: [{ id: 1 }] },
    fullConfigId: `${metric}-${perCapita}`,
})
const NOT_APPLICABLE_CONFIG: MultiDimDataPageConfigEnriched = {
    title: { title: "Animal welfare" },
    dimensions: NOT_APPLICABLE_DIMENSIONS,
    views: [
        notApplicableView("count", "total"),
        notApplicableView("count", "per_person"),
        notApplicableView("fur_farming", null),
    ],
}

describe("dimensions that don't apply to a view", () => {
    const config = MultiDimDataPageConfig.fromObject(NOT_APPLICABLE_CONFIG)
    const resolve = (queryStr: string): string =>
        searchParamsToMultiDimView(
            NOT_APPLICABLE_CONFIG,
            new URLSearchParams(queryStr)
        ).fullConfigId

    it("selects null when the choices to the left decide it", () => {
        expect(
            config.filterToAvailableChoices({
                metric: "fur_farming",
                per_capita: "per_person",
            }).selectedChoices
        ).toEqual({ metric: "fur_farming", per_capita: null })
    })

    it("falls back to the first choice when the dimension applies again", () => {
        expect(
            config.filterToAvailableChoices({
                metric: "count",
                per_capita: null,
            }).selectedChoices
        ).toEqual({ metric: "count", per_capita: "total" })
    })

    it("offers no choices for a dimension that doesn't apply", () => {
        const { dimensionsWithAvailableChoices } =
            config.filterToAvailableChoices({ metric: "fur_farming" })
        expect(dimensionsWithAvailableChoices.per_capita.choices).toEqual([])
    })

    it("resolves URLs that leave the dimension out", () => {
        expect(resolve("metric=fur_farming")).toBe("fur_farming-null")
        expect(resolve("metric=count")).toBe("count-total")
    })

    // E.g. a link from before the dimension's fake "not applicable" choice
    // was replaced with null
    it("ignores a URL value for a dimension that doesn't apply", () => {
        expect(resolve("metric=fur_farming&per_capita=total")).toBe(
            "fur_farming-null"
        )
        expect(resolve("metric=fur_farming&per_capita=not_applicable")).toBe(
            "fur_farming-null"
        )
    })

    it("still rejects an unknown choice for a dimension that applies", () => {
        expect(() => resolve("metric=count&per_capita=not_applicable")).toThrow(
            MultiDimViewNotFoundError
        )
    })
})

describe(restorePreviousChoices, () => {
    const config = MultiDimDataPageConfig.fromObject(NOT_APPLICABLE_CONFIG)

    // Replays the client: each change is requested on top of the current
    // selection, with the previous choices restored
    function select(
        changes: Record<string, string>[]
    ): Record<string, string | null> {
        let selected = config.getDefaultSelectedChoices()
        let previous = updatePreviousChoices({}, selected)
        for (const change of changes) {
            selected = config.filterToAvailableChoices(
                restorePreviousChoices({ ...selected, ...change }, previous)
            ).selectedChoices
            previous = updatePreviousChoices(previous, selected)
        }
        return selected
    }

    it("restores a choice once the dimension applies again", () => {
        expect(
            select([
                { per_capita: "per_person" },
                { metric: "fur_farming" },
                { metric: "count" },
            ])
        ).toEqual({ metric: "count", per_capita: "per_person" })
    })

    it("only fills in dimensions that don't apply", () => {
        expect(
            restorePreviousChoices(
                { metric: "count", per_capita: null },
                { metric: "fur_farming", per_capita: "per_person" }
            )
        ).toEqual({ metric: "count", per_capita: "per_person" })
    })
})

describe(validateMultiDimViewDimensions, () => {
    const validate = (
        views: Record<string, string | null>[],
        dimensions = NOT_APPLICABLE_DIMENSIONS
    ): string[] =>
        validateMultiDimViewDimensions({
            dimensions,
            views: views.map((dimensions) => ({ dimensions })),
        })

    it("accepts null decided by the dimensions to the left", () => {
        expect(
            validate(NOT_APPLICABLE_CONFIG.views.map((v) => v.dimensions))
        ).toEqual([])
    })

    it("rejects null decided by a dimension to the right", () => {
        const [metric, perCapita] = NOT_APPLICABLE_DIMENSIONS
        const errors = validate(
            [
                { per_capita: "total", metric: "count" },
                { per_capita: "per_person", metric: "count" },
                { per_capita: null, metric: "fur_farming" },
            ],
            [perCapita, metric]
        )
        expect(errors).toHaveLength(1)
        expect(errors[0]).toContain(
            'Dimension "per_capita" is null in only some'
        )
    })

    it("rejects a view that differs from a null view only in that dimension", () => {
        expect(
            validate([
                { metric: "count", per_capita: "total" },
                { metric: "fur_farming", per_capita: null },
                { metric: "fur_farming", per_capita: "total" },
            ])
        ).toEqual([
            expect.stringContaining(
                'Dimension "per_capita" is null in only some of the views with {"metric":"fur_farming"}'
            ),
        ])
    })

    it("rejects a dimension that is null in every view", () => {
        expect(
            validate([
                { metric: "count", per_capita: null },
                { metric: "fur_farming", per_capita: null },
            ])
        ).toEqual([
            'Dimension "per_capita" is null in every view. Remove it instead.',
        ])
    })

    it("rejects missing, unknown and duplicate dimensions and choices", () => {
        expect(validate([{ metric: "count" }])).toEqual([
            expect.stringContaining('no choice for dimension "per_capita"'),
        ])
        expect(
            validate([{ metric: "count", per_capita: "total", other: "x" }])
        ).toEqual([expect.stringContaining('unknown dimension "other"')])
        expect(validate([{ metric: "count", per_capita: "na" }])).toEqual([
            expect.stringContaining('unknown choice "na"'),
        ])
        expect(
            validate([
                { metric: "count", per_capita: "total" },
                { metric: "count", per_capita: "total" },
            ])
        ).toEqual([expect.stringContaining("more than one view")])
    })
})

describe("ids and URLs of views with dimensions that don't apply", () => {
    it("leave those dimensions out", () => {
        const dimensions = { metric: "fur_farming", per_capita: null }
        expect(dimensionsToViewId(dimensions)).toBe("metric=fur_farming")
        expect(multiDimDimensionsToViewQueryStr(dimensions)).toBe(
            "metric=fur_farming"
        )
    })
})
