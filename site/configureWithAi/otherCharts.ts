import { useEffect, useState } from "react"
import {
    ChartRecordType,
    SearchIndexName,
    type SearchChartHit,
} from "@ourworldindata/types"
import {
    BAKED_BASE_URL,
    BAKED_GRAPHER_URL,
    EXPLORER_DYNAMIC_THUMBNAIL_URL,
    GRAPHER_DYNAMIC_THUMBNAIL_URL,
} from "../../settings/clientSettings.mjs"
import { getIndexName } from "../search/searchClient.js"
import { getAutocompleteSearchClient } from "../search/searchClients.js"

const MAX_OTHER_CHARTS = 3

/** A chart on another page, for when this one can't answer the request */
export interface OtherChart {
    title: string
    subtitle?: string
    url: string
    thumbnailUrl: string
}

const toOtherChart = (hit: SearchChartHit): OtherChart => {
    const isExplorerView = hit.type === ChartRecordType.ExplorerView
    const queryStr = "queryParams" in hit ? hit.queryParams : ""
    const params = new URLSearchParams(queryStr.replace(/^\?/, ""))
    const query = params.toString()
    params.set("imType", "thumbnail")
    const path = isExplorerView
        ? `${BAKED_BASE_URL}/explorers/${hit.slug}`
        : `${BAKED_GRAPHER_URL}/${hit.slug}`
    const thumbnailBase = isExplorerView
        ? EXPLORER_DYNAMIC_THUMBNAIL_URL
        : GRAPHER_DYNAMIC_THUMBNAIL_URL
    return {
        title: hit.title,
        subtitle: hit.variantName || undefined,
        url: query ? `${path}?${query}` : path,
        thumbnailUrl: `${thumbnailBase}/${hit.slug}.png?${params.toString()}`,
    }
}

/**
 * Up to three charts from other pages that match a search, found with the
 * site's own chart search (so every link is real), leaving out this chart.
 * Undefined while searching; an empty list when none match or search fails.
 */
export function useOtherCharts(
    query: string | undefined,
    currentSlug: string
): OtherChart[] | undefined {
    const [result, setResult] = useState<{
        query: string
        charts: OtherChart[]
    }>()

    useEffect(() => {
        if (!query) return
        let isCurrent = true
        const searchParams = {
            indexName: getIndexName(
                SearchIndexName.ExplorerViewsMdimViewsAndCharts
            ),
            query,
            hitsPerPage: MAX_OTHER_CHARTS + 2,
            attributesToRetrieve: [
                "title",
                "slug",
                "type",
                "queryParams",
                "variantName",
            ],
        }
        getAutocompleteSearchClient()
            .searchForHits<SearchChartHit>([searchParams])
            .then(({ results }) => {
                const charts = (results[0]?.hits ?? [])
                    .filter((hit) => hit.slug !== currentSlug)
                    .slice(0, MAX_OTHER_CHARTS)
                    .map(toOtherChart)
                if (isCurrent) setResult({ query, charts })
            })
            .catch(() => {
                if (isCurrent) setResult({ query, charts: [] })
            })
        return () => {
            isCurrent = false
        }
    }, [query, currentSlug])

    if (!query) return []
    return result?.query === query ? result.charts : undefined
}
