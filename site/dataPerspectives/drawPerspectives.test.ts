import { describe, expect, it } from "vitest"
import { drawPerspectives, MAX_PERSPECTIVES_SHOWN } from "./drawPerspectives.js"
import { type PerspectivePage } from "./perspectivePages.js"

function makePage(count: number): PerspectivePage {
    return {
        slug: "test-page",
        leadPerspectiveId: "p3",
        article: { slug: "an-article", title: "An article" },
        perspectives: Array.from({ length: count }, (_, i) => ({
            id: `p${i + 1}`,
            questionTitle: `Question ${i + 1}?`,
            claimTitle: `Claim ${i + 1}`,
            config: { time: `${1900 + i}` },
        })),
    }
}

const seeds = Array.from({ length: 200 }, (_, i) => i * 7919 + 1)
const ids = (draw: ReturnType<typeof drawPerspectives>): string[] =>
    draw.map((shown) => shown.perspective.id)

describe(drawPerspectives, () => {
    it("gives the same draw for the same seed", () => {
        const page = makePage(5)
        for (const seed of seeds.slice(0, 20)) {
            expect(drawPerspectives({ page, seed, pinLead: false })).toEqual(
                drawPerspectives({ page, seed, pinLead: false })
            )
        }
    })

    it("shows every perspective once when they all fit", () => {
        const page = makePage(5)
        for (const seed of seeds) {
            const draw = drawPerspectives({ page, seed, pinLead: false })
            expect(ids(draw).toSorted()).toEqual(["p1", "p2", "p3", "p4", "p5"])
        }
    })

    it("varies the order between visitors", () => {
        const page = makePage(5)
        const firsts = new Set(
            seeds.map(
                (seed) =>
                    ids(drawPerspectives({ page, seed, pinLead: false }))[0]
            )
        )
        expect(firsts.size).toBe(5)
    })

    it("draws independently on different pages", () => {
        const page = makePage(5)
        const other = { ...page, slug: "another-page" }
        const sameOrder = seeds.filter(
            (seed) =>
                ids(drawPerspectives({ page, seed, pinLead: false })).join() ===
                ids(
                    drawPerspectives({ page: other, seed, pinLead: false })
                ).join()
        )
        expect(sameOrder.length).toBeLessThan(seeds.length / 10)
    })

    it("pins the lead first when asked to", () => {
        const page = makePage(8)
        for (const seed of seeds) {
            const draw = drawPerspectives({ page, seed, pinLead: true })
            expect(draw[0].perspective.id).toBe("p3")
            expect(new Set(ids(draw)).size).toBe(draw.length)
        }
    })

    it("draws a subset when a page has more perspectives than are shown", () => {
        const page = makePage(8)
        const everShown = new Set<string>()
        for (const seed of seeds) {
            const draw = drawPerspectives({
                page,
                seed,
                pinLead: false,
                maxShown: 5,
            })
            expect(draw).toHaveLength(5)
            ids(draw).forEach((id) => everShown.add(id))
        }
        expect(everShown.size).toBe(8)
    })

    it("uses each perspective's own title in the drawn style", () => {
        const page = makePage(5)
        for (const seed of seeds.slice(0, 20)) {
            for (const shown of drawPerspectives({
                page,
                seed,
                pinLead: false,
            })) {
                expect(shown.title).toBe(
                    shown.titleStyle === "question"
                        ? shown.perspective.questionTitle
                        : shown.perspective.claimTitle
                )
            }
        }
    })

    it("always mixes question and claim titles in a panel of two or more", () => {
        for (const count of [2, 3, 5]) {
            const page = makePage(count)
            for (const seed of seeds) {
                const styles = new Set(
                    drawPerspectives({ page, seed, pinLead: false }).map(
                        (shown) => shown.titleStyle
                    )
                )
                expect(styles.size).toBe(2)
            }
        }
    })

    it("draws up to the limit, and mixes the title styles in each batch of five", () => {
        const page = makePage(MAX_PERSPECTIVES_SHOWN + 3)
        for (const seed of seeds) {
            const draw = drawPerspectives({ page, seed, pinLead: false })
            expect(draw).toHaveLength(MAX_PERSPECTIVES_SHOWN)
            for (let start = 0; start < draw.length; start += 5)
                expect(
                    new Set(
                        draw
                            .slice(start, start + 5)
                            .map((shown) => shown.titleStyle)
                    ).size
                ).toBe(2)
        }
    })

    it("uses both styles about equally often for a given perspective", () => {
        const page = makePage(5)
        const questions = seeds.filter(
            (seed) =>
                drawPerspectives({ page, seed, pinLead: false }).find(
                    (shown) => shown.perspective.id === "p1"
                )?.titleStyle === "question"
        )
        expect(questions.length).toBeGreaterThan(seeds.length * 0.35)
        expect(questions.length).toBeLessThan(seeds.length * 0.65)
    })
})
