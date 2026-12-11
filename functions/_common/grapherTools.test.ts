import { expect, it, describe, DeeplyAllowMatchers } from "vitest"

import {
    SampleColumnSlugs,
    SynthesizeGDPTable,
} from "@ourworldindata/core-table"
import { GrapherState } from "@ourworldindata/grapher"
import { OwidTableSlugs } from "@ourworldindata/types"
import {
    resolveMultiDimViewFromCompanion,
    resolveMultiDimViewQueryStr,
    rewriteJsonLdText,
} from "./grapherTools.js"

describe("download", () => {
    const originalTable = SynthesizeGDPTable()
    const originalYColumns: string[] = [
        SampleColumnSlugs.GDP,
        SampleColumnSlugs.Population,
        SampleColumnSlugs.LifeExpectancy,
    ]
    // The download drops the entity id and adds entity codes (looked up
    // from the regions list) right after the entity name
    const downloadOtherColumns = originalTable.columnSlugs
        .filter(
            (slug) =>
                !originalYColumns.includes(slug) &&
                slug !== OwidTableSlugs.EntityId
        )
        .flatMap((slug) =>
            slug === OwidTableSlugs.EntityName
                ? [slug, OwidTableSlugs.EntityCode]
                : [slug]
        )

    it("doesn't include any y-columns when none are specified", () => {
        const grapherState = new GrapherState({ table: SynthesizeGDPTable() })
        const slugs = grapherState.tableForDownload.columnSlugs
        expect(slugs).toEqual(downloadOtherColumns)
    })

    it("only includes the chart's y-columns", () => {
        const ySlugCombinations = [
            SampleColumnSlugs.GDP,
            `${SampleColumnSlugs.GDP} ${SampleColumnSlugs.LifeExpectancy}`,
            `${SampleColumnSlugs.Population} ${SampleColumnSlugs.LifeExpectancy}`,
            `${SampleColumnSlugs.GDP} ${SampleColumnSlugs.LifeExpectancy} ${SampleColumnSlugs.Population}`,
        ]

        for (const ySlugs of ySlugCombinations) {
            const grapherState = new GrapherState({
                table: SynthesizeGDPTable(),
                ySlugs,
            })
            const slugs = grapherState.tableForDownload.columnSlugs
            const expectedSlugs = [
                ...downloadOtherColumns,
                ...ySlugs.split(" "),
            ]
            expectUnorderedEqual(slugs, expectedSlugs)
        }
    })
})

describe(rewriteJsonLdText, () => {
    it("preserves literal ampersands in rewritten contentUrl query params", () => {
        const jsonLdText = JSON.stringify({
            image: {
                contentUrl:
                    "https://ourworldindata.org/grapher/example.png?tab=chart",
            },
        })

        const rewritten = rewriteJsonLdText(
            jsonLdText,
            new URL(
                "https://ourworldindata.org/grapher/example?country=CZE~OWID_EUR&time=latest"
            )
        )

        expect(rewritten).toContain(
            '"contentUrl":"https://ourworldindata.org/grapher/example.png?tab=chart&country=CZE%7EOWID_EUR&time=latest"'
        )
        expect(rewritten).not.toContain("&amp;")
    })

    it("escapes inline-script breaking content in rewritten JSON-LD", () => {
        const rewritten = rewriteJsonLdText(
            JSON.stringify({
                description: "</script><script>alert(1)</script>",
            }),
            new URL("https://ourworldindata.org/grapher/example")
        )

        expect(rewritten).toBe(
            '{"description":"\\u003c/script>\\u003cscript>alert(1)\\u003c/script>"}'
        )
    })
})

describe(resolveMultiDimViewQueryStr, () => {
    const defaultDimensions = { metric: "coverage", antigen: "dtp3" }

    it("sorts dimension params and drops non-dimension params", () => {
        expect(
            resolveMultiDimViewQueryStr(
                new URLSearchParams(
                    "metric=vaccinated&antigen=hepb_bd&tab=map"
                ),
                defaultDimensions
            )
        ).toBe("antigen=hepb_bd&metric=vaccinated")
    })

    it("falls back to default choices for missing dimensions", () => {
        expect(
            resolveMultiDimViewQueryStr(
                new URLSearchParams("metric=vaccinated"),
                defaultDimensions
            )
        ).toBe("antigen=dtp3&metric=vaccinated")
        expect(
            resolveMultiDimViewQueryStr(
                new URLSearchParams(),
                defaultDimensions
            )
        ).toBe("antigen=dtp3&metric=coverage")
    })

    it("falls back to default choices for empty dimension params", () => {
        expect(
            resolveMultiDimViewQueryStr(
                new URLSearchParams("antigen=&metric=vaccinated"),
                defaultDimensions
            )
        ).toBe("antigen=dtp3&metric=vaccinated")
    })

    it("leaves out dimensions that don't apply to the default view", () => {
        expect(
            resolveMultiDimViewQueryStr(new URLSearchParams(""), {
                metric: "fur_farming",
                per_capita: null,
            })
        ).toBe("metric=fur_farming")
    })
})

describe(resolveMultiDimViewFromCompanion, () => {
    const defaultDimensions = { metric: "coverage", antigen: "dtp3" }
    const companion = {
        title: "Childhood vaccination coverage",
        views: {
            "antigen=dtp3&metric=coverage": { title: "Coverage of DTP" },
            "antigen=hepb_bd&metric=vaccinated": { title: "Newborns given" },
        },
    }

    it("prefers the combination of specified params and default choices", () => {
        expect(
            resolveMultiDimViewFromCompanion(
                companion,
                new URLSearchParams("metric=coverage"),
                defaultDimensions
            )
        ).toEqual({
            viewQueryStr: "antigen=dtp3&metric=coverage",
            view: { title: "Coverage of DTP" },
        })
    })

    it("falls back to an existing view when the default fill doesn't exist", () => {
        // metric=vaccinated only exists in combination with antigen=hepb_bd
        expect(
            resolveMultiDimViewFromCompanion(
                companion,
                new URLSearchParams("metric=vaccinated"),
                defaultDimensions
            )
        ).toEqual({
            viewQueryStr: "antigen=hepb_bd&metric=vaccinated",
            view: { title: "Newborns given" },
        })
    })

    it("ignores a param for a dimension that doesn't apply to the view", () => {
        // Per capita doesn't apply to fur farming, so its key leaves it out
        const companionWithNotApplicable = {
            title: "Animal welfare",
            views: {
                "metric=count&per_capita=total": { title: "Animals" },
                "metric=fur_farming": { title: "Fur farming" },
            },
        }
        const defaults = { metric: "count", per_capita: "total" }
        const resolve = (queryStr: string) =>
            resolveMultiDimViewFromCompanion(
                companionWithNotApplicable,
                new URLSearchParams(queryStr),
                defaults
            )?.viewQueryStr
        expect(resolve("metric=fur_farming")).toBe("metric=fur_farming")
        expect(resolve("metric=fur_farming&per_capita=total")).toBe(
            "metric=fur_farming"
        )
        expect(resolve("metric=count&per_capita=bogus")).toBeUndefined()
        expect(resolve("per_capita=bogus")).toBeUndefined()
    })

    it("resolves omitted left dimensions before testing stale params for a null default dimension", () => {
        const companionWithNullDefault = {
            title: "Animal welfare",
            views: {
                "metric=count&per_capita=total": { title: "Animals" },
                "metric=fur_farming": { title: "Fur farming" },
            },
        }
        const defaults = { metric: "fur_farming", per_capita: null }
        const resolve = (queryStr: string) =>
            resolveMultiDimViewFromCompanion(
                companionWithNullDefault,
                new URLSearchParams(queryStr),
                defaults
            )?.viewQueryStr
        // Omitted `metric` defaults to `fur_farming`, where `per_capita`
        // doesn't apply, so stale `per_capita=total` is ignored instead of
        // jumping to `metric=count`.
        expect(resolve("per_capita=total")).toBe("metric=fur_farming")
        expect(resolve("per_capita=bogus")).toBe("metric=fur_farming")
        expect(resolve("metric=count")).toBe("metric=count&per_capita=total")
    })

    it("returns undefined when no existing view matches the specified params", () => {
        expect(
            resolveMultiDimViewFromCompanion(
                companion,
                new URLSearchParams("antigen=nonexistent"),
                defaultDimensions
            )
        ).toBeUndefined()
    })
})

/**
 * Helper function to assert that an array contains exactly the expected elements
 * (no more, no less, but order doesn't matter)
 */
function expectUnorderedEqual<T>(
    actual: T[],
    expected: DeeplyAllowMatchers<T>[]
) {
    expect(actual).toEqual(expect.arrayContaining(expected))
    expect(actual).toHaveLength(expected.length)
}
