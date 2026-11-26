import { describe, expect, it } from "vitest"
import { type PerspectivePage } from "./perspectivePages.js"
import {
    getLeadQueryStr,
    getThumbnailUrl,
    hasChartSettings,
} from "./perspectiveViews.js"

const page: PerspectivePage = {
    slug: "test-page",
    leadPerspectiveId: "lead",
    article: { slug: "an-article", title: "An article" },
    perspectives: [
        {
            id: "other",
            questionTitle: "Other?",
            claimTitle: "Other",
            config: { tab: "line" },
        },
        {
            id: "lead",
            questionTitle: "Lead?",
            claimTitle: "Lead",
            config: { tab: "map", time: "1950", country: "~SWE" },
        },
    ],
}

describe(hasChartSettings, () => {
    it("is false for no query string or unrelated parameters", () => {
        expect(hasChartSettings(undefined)).toBe(false)
        expect(hasChartSettings("")).toBe(false)
        expect(hasChartSettings("?utm_source=newsletter")).toBe(false)
        expect(hasChartSettings("?perspectivesArm=panel")).toBe(false)
    })

    it("is true as soon as one Grapher parameter is set", () => {
        expect(hasChartSettings("?tab=map")).toBe(true)
        expect(hasChartSettings("?utm_source=x&country=~FRA")).toBe(true)
        // legacy parameter
        expect(hasChartSettings("?year=2000")).toBe(true)
    })
})

describe(getLeadQueryStr, () => {
    it("sets the lead perspective's view", () => {
        const params = new URLSearchParams(getLeadQueryStr(page, ""))
        expect(Object.fromEntries(params)).toEqual({
            tab: "map",
            time: "1950",
            country: "~SWE",
        })
    })

    it("keeps parameters Grapher doesn't own", () => {
        const params = new URLSearchParams(
            getLeadQueryStr(page, "?utm_source=newsletter")
        )
        expect(params.get("utm_source")).toBe("newsletter")
        expect(params.get("tab")).toBe("map")
    })
})

describe(getThumbnailUrl, () => {
    it("requests a minimal thumbnail of the view", () => {
        const url = new URL(getThumbnailUrl("test-page", { tab: "map" }))
        expect(url.pathname).toMatch(/\/grapher\/test-page\.png$/)
        expect(Object.fromEntries(url.searchParams)).toEqual({
            tab: "map",
            imType: "thumbnail",
            imMinimal: "1",
        })
    })
})
