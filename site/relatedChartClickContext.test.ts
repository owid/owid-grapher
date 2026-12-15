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
