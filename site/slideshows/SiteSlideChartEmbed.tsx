import React from "react"
import { ResolvedSlideChartInfo } from "@ourworldindata/types"
import { parseSlideChartUrl } from "./slideshowUtils.js"
import {
    BAKED_GRAPHER_URL,
    GRAPHER_DYNAMIC_CONFIG_URL,
} from "../../settings/clientSettings.mjs"
import { SiteSlideGrapher } from "./SiteSlideGrapher.js"

/**
 * Chart embed for the baked site / preview.
 * Picks the chart config based on URL and bake-time resolution info. No interactivity hooks or admin callbacks.
 */
export function SiteSlideChartEmbed(props: {
    url: string
    resolvedInfo?: ResolvedSlideChartInfo
    interactiveCharts?: boolean
}): React.ReactElement {
    const { url, resolvedInfo, interactiveCharts } = props
    const parsed = parseSlideChartUrl(url)

    // For multi-dim with bake-time resolution, use the pre-resolved config UUID.
    // For regular graphers, use the slug-based config URL.
    const configUrl =
        resolvedInfo?.type === "multi-dim"
            ? `${GRAPHER_DYNAMIC_CONFIG_URL}/by-uuid/${resolvedInfo.configId}.config.json`
            : `${GRAPHER_DYNAMIC_CONFIG_URL}/${parsed.slug}.config.json`

    return (
        <SiteSlideGrapher
            configUrl={configUrl}
            chartPageUrl={`${BAKED_GRAPHER_URL}/${parsed.slug}`}
            queryStr={parsed.queryString}
            interactiveCharts={interactiveCharts}
        />
    )
}
