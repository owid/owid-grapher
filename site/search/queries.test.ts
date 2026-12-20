/**
 * The search page's sections mount together, and /api/search ranks charts
 * once for the charts and topic pages sections, and pages once for the data
 * insights, articles and profiles sections. Requests sent at the same moment
 * would all miss its cache and all pay for the rerank, so the first request
 * for a rerank goes out alone and the others follow once it has answered.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { SearchResultType, type SearchState } from "@ourworldindata/types"
import {
    queryArticles,
    queryCharts,
    queryDataInsights,
    queryProfiles,
    queryTopicPages,
} from "./queries.js"

const state = (query: string): SearchState => ({
    query,
    filters: [],
    requireAllCountries: false,
    resultType: SearchResultType.ALL,
})

/** Each request's type, and whether an earlier one was still unanswered when it went out */
let sent: { type: string | null; whileOthersPending: boolean }[]
let pending: number

beforeEach(() => {
    sent = []
    pending = 0
    vi.stubGlobal("fetch", async (url: URL) => {
        sent.push({
            type: url.searchParams.get("type"),
            whileOthersPending: pending > 0,
        })
        pending++
        await new Promise((resolve) => setTimeout(resolve, 5))
        pending--
        return new Response(JSON.stringify({ results: [], nbHits: 0 }))
    })
})

afterEach(() => {
    vi.unstubAllGlobals()
})

describe("sections that share a rerank", () => {
    it("send the first request alone and the rest after it answers", async () => {
        await Promise.all([
            queryCharts(state("gdp")),
            queryTopicPages(state("gdp"), 0, 6),
        ])
        expect(sent).toEqual([
            { type: "charts", whileOthersPending: false },
            { type: "topics", whileOthersPending: false },
        ])

        sent = []
        await Promise.all([
            queryDataInsights(state("gdp")),
            queryArticles(state("gdp"), 0, 4),
            queryProfiles(state("gdp"), 0, 2),
        ])
        expect(sent.map((request) => request.whileOthersPending)).toEqual([
            false,
            false,
            true,
        ])
    })

    it("don't wait for a different rerank, or without a query", async () => {
        await Promise.all([
            queryCharts(state("gdp")),
            queryArticles(state("gdp"), 0, 4),
            queryCharts(state("")),
            queryTopicPages(state(""), 0, 6),
        ])
        expect(
            sent.filter((request) => request.whileOthersPending)
        ).toHaveLength(3)
    })
})
