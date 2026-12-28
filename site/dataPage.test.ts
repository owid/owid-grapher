import { describe, expect, it } from "vitest"
import { DataPageRelatedResearch } from "@ourworldindata/types"
import { processRelatedResearch } from "./dataPage.js"

// Candidates come ordered by page views, most viewed first
const article = (title: string, tags: string[]): DataPageRelatedResearch => ({
    title,
    url: `https://ourworldindata.org/${title}`,
    authors: [],
    imageUrl: "",
    tags,
})

const titles = (research: DataPageRelatedResearch[]): string[] =>
    research.map((r) => r.title)

describe(processRelatedResearch, () => {
    it("keeps three or fewer candidates as they are", () => {
        const candidates = [article("a", ["Other"]), article("b", ["Other"])]
        expect(titles(processRelatedResearch(candidates, ["Health"]))).toEqual([
            "a",
            "b",
        ])
    })

    it("keeps every candidate when the page has no topic tags", () => {
        const candidates = ["a", "b", "c", "d"].map((t) => article(t, ["X"]))
        expect(titles(processRelatedResearch(candidates, []))).toHaveLength(4)
    })

    it("narrows more than three candidates to those sharing a topic tag", () => {
        const candidates = [
            article("a", ["Other"]),
            article("b", ["Health"]),
            article("c", ["Health"]),
            article("d", ["Health", "Other"]),
            article("e", ["Other"]),
        ]
        expect(titles(processRelatedResearch(candidates, ["Health"]))).toEqual([
            "b",
            "c",
            "d",
        ])
    })

    it("tops up to three with the most viewed of the rest, in their order", () => {
        const candidates = [
            article("a", ["Other"]),
            article("b", ["Other"]),
            article("c", ["Health"]),
            article("d", ["Other"]),
            article("e", ["Other"]),
        ]
        expect(titles(processRelatedResearch(candidates, ["Health"]))).toEqual([
            "a",
            "b",
            "c",
        ])
    })

    it("shows the three most viewed when none shares a topic tag", () => {
        const candidates = ["a", "b", "c", "d"].map((t) =>
            article(t, ["Other"])
        )
        expect(titles(processRelatedResearch(candidates, ["Health"]))).toEqual([
            "a",
            "b",
            "c",
        ])
    })
})
