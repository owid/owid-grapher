import {
    FilterType,
    PublicTagGraphArea,
    SearchFacetFilters,
    SearchState,
} from "@ourworldindata/types"
import { type SearchResponse } from "algoliasearch"
import { type LiteClient } from "algoliasearch/lite"
import {
    buildChartsFacetFilters,
    formatDisjunctiveFacetFilters,
    formatTopicFacetFilters,
    getFilterNamesOfType,
} from "./searchFacetFilters.js"
import { searchSingleForHits } from "./searchClosestMatches.js"
import { getPrefixedGdocPath } from "../urls/gdocPaths.js"
import {
    rankTopicsOfChartHits,
    TOPIC_PAGE_TYPES,
    TOPIC_VOTING_CHART_HITS,
} from "./topicRecommendations.js"

// Shared by the site's search page and /api/search — see ./README.md.

/** An Algolia `filters` expression for both layouts of topic page. */
export const TOPIC_PAGE_TYPE_FILTER = TOPIC_PAGE_TYPES.map(
    (type) => `type:${type}`
).join(" OR ")

/**
 * The topic pages behind the charts matching a query, most common topic
 * first, or undefined when no chart matches (see recommendTopicPages for the
 * fallback). `chartsFacetFilters` are the filters of the chart search proper,
 * so country and topic filters carry over.
 */
export async function searchTopicPagesOfMatchingCharts<
    THit extends { slug: string },
>(
    liteSearchClient: LiteClient,
    params: {
        chartsIndexName: string
        pagesIndexName: string
        query: string
        chartsFacetFilters: SearchFacetFilters
        /** Only called once a chart has matched. */
        loadTagGraph: () => Promise<PublicTagGraphArea[]>
        attributesToRetrieve: string[]
        offset: number
        length: number
    }
): Promise<SearchResponse<THit> | undefined> {
    const searchCharts = (
        queryType: "prefixNone" | "prefixLast"
    ): Promise<SearchResponse<{ tags?: string[] }>> =>
        searchSingleForHits<{ tags?: string[] }>(liteSearchClient, {
            indexName: params.chartsIndexName,
            query: params.query,
            facetFilters: params.chartsFacetFilters,
            attributesToRetrieve: ["tags"],
            hitsPerPage: TOPIC_VOTING_CHART_HITS,
            queryType,
        })

    // The words of a submitted search are whole words: "ai" means AI, not
    // the beginning of "air" or "aid". Algolia's default (prefixLast) treats
    // the last word as a prefix, which lets the many charts about air
    // pollution and foreign aid outvote the AI charts. So match whole words
    // first (Algolia's synonyms, e.g. ai → artificial intelligence, still
    // apply) and only fall back to prefix matching when that finds nothing,
    // i.e. when the word really is unfinished ("popul").
    let chartsResponse = await searchCharts("prefixNone")
    if (chartsResponse.hits.length === 0)
        chartsResponse = await searchCharts("prefixLast")
    if (chartsResponse.hits.length === 0) return undefined
    const rankedTopics = rankTopicsOfChartHits(
        chartsResponse.hits,
        await params.loadTagGraph()
    )
    if (rankedTopics.length === 0) return undefined

    // The topic list is short (a few dozen at most), so fetch every page in
    // one request and paginate locally. Algolia returns them in its own
    // order; the ranking is what we want. Both layouts of topic page are
    // always returned: which one a topic uses is a presentation detail.
    // The paths are sorted because this request goes through the search
    // cache (api/search/cached-queries), whose key would otherwise depend on
    // the order of the topics.
    const paths = rankedTopics.flatMap((topic) =>
        TOPIC_PAGE_TYPES.map((type) =>
            getPrefixedGdocPath("", { slug: topic.slug, content: { type } })
        )
    )
    const pagesResponse = await searchSingleForHits<THit>(liteSearchClient, {
        indexName: params.pagesIndexName,
        query: "",
        filters: TOPIC_PAGE_TYPE_FILTER,
        facetFilters: formatDisjunctiveFacetFilters(
            new Set(paths.sort()),
            "path"
        ),
        attributesToRetrieve: params.attributesToRetrieve,
        hitsPerPage: rankedTopics.length,
    })
    const hitBySlug = new Map(pagesResponse.hits.map((hit) => [hit.slug, hit]))
    const orderedHits = rankedTopics.flatMap(
        (topic) => hitBySlug.get(topic.slug) ?? []
    )

    return {
        ...pagesResponse,
        hits: orderedHits.slice(params.offset, params.offset + params.length),
        nbHits: orderedHits.length,
        offset: params.offset,
        length: params.length,
    }
}

/**
 * The topic pages to recommend for a search. With a query, they come from the
 * charts matching it (searchTopicPagesOfMatchingCharts), with the search's
 * country and topic filters. Without a query, or when no chart matches, the
 * topic pages are searched by their own text, so a query that only matches
 * prose (an author's name, say) still finds pages; the topic filter applies
 * there too. The text search has no closest-matches fallback.
 */
export async function recommendTopicPages<THit extends { slug: string }>(
    liteSearchClient: LiteClient,
    params: {
        chartsIndexName: string
        pagesIndexName: string
        state: Pick<SearchState, "query" | "filters" | "requireAllCountries">
        /** Only called once a chart has matched the query. */
        loadTagGraph: () => Promise<PublicTagGraphArea[]>
        attributesToRetrieve: string[]
        offset: number
        length: number
    }
): Promise<SearchResponse<THit>> {
    const { state, ...rest } = params
    if (state.query.trim()) {
        const response = await searchTopicPagesOfMatchingCharts<THit>(
            liteSearchClient,
            {
                ...rest,
                query: state.query,
                chartsFacetFilters: buildChartsFacetFilters(state),
            }
        )
        if (response) return response
    }
    return searchSingleForHits<THit>(liteSearchClient, {
        indexName: params.pagesIndexName,
        query: state.query,
        filters: TOPIC_PAGE_TYPE_FILTER,
        facetFilters: formatTopicFacetFilters(
            getFilterNamesOfType(state.filters, FilterType.TOPIC)
        ),
        attributesToRetrieve: params.attributesToRetrieve,
        highlightPreTag: "<mark>",
        highlightPostTag: "</mark>",
        offset: params.offset,
        length: params.length,
    })
}
