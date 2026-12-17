import { expect, test } from "vitest"
import { relatedChartClickContext } from "./relatedChartClickContext.js"

test("click context names the tier, and the ranking version when there is one", () => {
    expect(relatedChartClickContext({ tier: "coviews" })).toBe("coviews")
    expect(
        relatedChartClickContext({ tier: "coviews", rankingVersion: null })
    ).toBe("coviews")
    expect(
        relatedChartClickContext({
            tier: "coviews",
            rankingVersion: "clogit-20261216",
        })
    ).toBe("coviews:clogit-20261216")
    expect(relatedChartClickContext({})).toBeUndefined()
})

test("click context lists the shown cards in order, after an empty version slot when there is no version", () => {
    expect(
        relatedChartClickContext(
            { tier: "coviews", rankingVersion: "shuffle-20261216" },
            [5321, 88, 7012, 4, 6100]
        )
    ).toBe("coviews:shuffle-20261216:5321,88,7012,4,6100")
    expect(
        relatedChartClickContext(
            { tier: "primary-topic", rankingVersion: null },
            [12, 34]
        )
    ).toBe("primary-topic::12,34")
    expect(relatedChartClickContext({}, [12, 34])).toBeUndefined()
})

test("click context drops the ids rather than send a value GA4 would cut", () => {
    const ids = Array.from({ length: 20 }, (_, i) => 100000 + i)
    expect(
        relatedChartClickContext(
            { tier: "coviews", rankingVersion: "shuffle-20261216" },
            ids
        )
    ).toBe("coviews:shuffle-20261216")
})

test("five cards with long ids and the longest tier and version fit in 100 characters", () => {
    const context = relatedChartClickContext(
        { tier: "primary-topic", rankingVersion: "shuffle-20261216-12" },
        [999999, 999998, 999997, 999996, 999995]
    )
    expect(context).toContain("999995")
    expect(context!.length).toBeLessThanOrEqual(100)
})
