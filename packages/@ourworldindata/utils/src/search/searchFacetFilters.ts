import { Filter, FilterType, SearchFacetFilters } from "@ourworldindata/types"

// Algolia facet filters for the site's search page and /latest — see ./README.md.

export type SearchFacetAttribute =
    | "tags" // also used on /latest
    | "latestType" // used on /latest only
    | "path" // pages index only, filterOnly: look up specific pages
    | "availableEntities"
    | "datasetProducts"
    | "datasetNamespaces"
    | "datasetVersions"
    | "datasetProducers"

export function getFilterNamesOfType(
    filters: Filter[],
    type: FilterType
): Set<string> {
    return new Set(
        filters
            .filter((filter) => filter.type === type)
            .map((filter) => filter.name)
    )
}

function setToFacetFilters(
    facetSet: Set<string>,
    attribute: SearchFacetAttribute
): string[] {
    return Array.from(facetSet).map((facet) => `${attribute}:${facet}`)
}

export const formatDisjunctiveFacetFilters = (
    facets: Set<string>,
    attribute: SearchFacetAttribute
): SearchFacetFilters => {
    // disjunction mode (A OR B): [[attribute:"A", attribute:"B"]]
    return [setToFacetFilters(facets, attribute)]
}

export const formatTopicFacetFilters = (
    topics: Set<string>
): SearchFacetFilters => {
    return formatDisjunctiveFacetFilters(topics, "tags")
}
