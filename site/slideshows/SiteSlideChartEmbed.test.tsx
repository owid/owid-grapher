/**
 * @vitest-environment happy-dom
 */

import { render, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { GuidedChartContext } from "@ourworldindata/grapher"
import type { GrapherState } from "@ourworldindata/grapher"
import { BAKED_GRAPHER_URL } from "../../settings/clientSettings.mjs"
import { SiteSlideChartEmbed } from "./SiteSlideChartEmbed.js"

function renderSlideChart(
    props: React.ComponentProps<typeof SiteSlideChartEmbed>
): GrapherState {
    let grapherState: GrapherState | undefined
    render(
        <GuidedChartContext.Provider
            value={{
                registerGrapherState: (state) => {
                    grapherState = state
                    return (): void => undefined
                },
            }}
        >
            <SiteSlideChartEmbed {...props} />
        </GuidedChartContext.Provider>
    )
    if (!grapherState) throw new Error("No grapher state registered")
    return grapherState
}

function mockFetchedConfig(config: { slug?: string; title: string }): void {
    vi.stubGlobal(
        "fetch",
        vi.fn(async () => new Response(JSON.stringify(config)))
    )
}

describe("SiteSlideChartEmbed's chart page URL", () => {
    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it("links a multi-dim view to the multi-dim page with its dimension choices", async () => {
        mockFetchedConfig({ title: "Per capita emissions of black carbon" })

        const grapherState = renderSlideChart({
            url: "https://ourworldindata.org/grapher/air-pollution?pollutant=bc&sector=all_sectors",
            resolvedInfo: { type: "multi-dim", configId: "view-uuid" },
            interactiveCharts: true,
        })

        await waitFor(() => expect(grapherState.isConfigReady).toBe(true))
        expect(grapherState.canonicalUrl).toBe(
            `${BAKED_GRAPHER_URL}/air-pollution?pollutant=bc&sector=all_sectors`
        )
    })

    it("links a grapher to the page of its fetched slug", async () => {
        mockFetchedConfig({ slug: "life-expectancy", title: "Life expectancy" })

        const grapherState = renderSlideChart({
            url: "https://ourworldindata.org/grapher/old-slug",
            interactiveCharts: true,
        })

        await waitFor(() => expect(grapherState.isConfigReady).toBe(true))
        expect(grapherState.canonicalUrl).toBe(
            `${BAKED_GRAPHER_URL}/life-expectancy`
        )
    })
})
