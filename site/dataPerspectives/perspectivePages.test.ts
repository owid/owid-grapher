import { describe, expect, it } from "vitest"
import { GRAPHER_QUERY_PARAM_KEYS } from "@ourworldindata/types"
import {
    DATA_PERSPECTIVES_BETA_IS_LIVE,
    DATA_PERSPECTIVES_BETA_SLUGS,
} from "@ourworldindata/utils"
import { MAX_PERSPECTIVES_SHOWN } from "./drawPerspectives.js"
import {
    getAllPerspectivePages,
    getLeadPerspective,
    getPerspectivePage,
    getPerspectiveView,
} from "./perspectivePages.js"

const pages = getAllPerspectivePages()

describe("perspective pages", () => {
    it("only has pages that are in the beta", () => {
        for (const page of pages) {
            expect(DATA_PERSPECTIVES_BETA_SLUGS).toContain(page.slug)
            expect(getPerspectivePage(page.slug)).toBe(page)
        }
    })

    it("has each page once", () => {
        const slugs = pages.map((page) => page.slug)
        expect(new Set(slugs).size).toBe(slugs.length)
    })

    it.each(pages)("$slug is well-formed", (page) => {
        const ids = page.perspectives.map((perspective) => perspective.id)
        expect(new Set(ids).size).toBe(ids.length)
        // "default" is the panel's entry for the chart as authored
        expect(ids).not.toContain("default")
        expect(getLeadPerspective(page).id).toBe(page.leadPerspectiveId)
        expect(page.article.slug).not.toMatch(/^\/|^https?:/)

        for (const perspective of page.perspectives) {
            // Ids are packed into one analytics field of at most 100
            // characters: "default:-|" plus "<id>:<style>|" per shown entry
            expect(perspective.id).toMatch(/^[a-z0-9-]{1,12}$/)
            expect(perspective.questionTitle.trim()).toMatch(/\?$/)
            expect(perspective.claimTitle.trim()).not.toMatch(/\?$/)

            const view = getPerspectiveView(perspective)
            expect(Object.keys(view).length).toBeGreaterThan(0)
            for (const key of Object.keys(view)) {
                expect(GRAPHER_QUERY_PARAM_KEYS).toContain(key)
            }
        }
    })

    it("keeps a panel's ids within one analytics field", () => {
        const longest = "default:-|".length + MAX_PERSPECTIVES_SHOWN * (12 + 3)
        expect(longest).toBeLessThanOrEqual(100)
    })

    // Launch guard: the beta can't go live with stand-in text or with a
    // listed page that would render no panel
    it.runIf(DATA_PERSPECTIVES_BETA_IS_LIVE)(
        "has signed-off perspectives for every beta page before launch",
        () => {
            for (const slug of DATA_PERSPECTIVES_BETA_SLUGS) {
                const page = getPerspectivePage(slug)
                expect(page, `no perspectives for ${slug}`).toBeDefined()
                expect(
                    page?.isPlaceholder,
                    `${slug} still has placeholder text`
                ).toBeFalsy()
            }
        }
    )
})
