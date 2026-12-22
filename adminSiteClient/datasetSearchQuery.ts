import * as _ from "lodash-es"
import { ApiDatasetOverview } from "../adminShared/AdminTypes.js"
import {
    formatSearchTerm,
    parseSearchQuery,
    SearchTerm,
} from "../adminShared/variableSearch.js"
import { SearchWord, textSearchWords } from "../adminShared/search.js"
import { DateFilter, formatDateFilter, parseDateFilter } from "./dateFilter.js"

/**
 * The datasets list's filters, kept as terms in the search text (and so in
 * the URL), the way the charts list keeps `is:draft` or `tag:Energy`:
 *
 * - `is:public`, `is:private`, `is:non-redistributable`, and
 *   `used:charts`, `used:multi-dims`, `used:drafts-only`, `used:none`;
 *   several of a field match
 *   datasets with any of them, and `-is:private` leaves those out
 * - `updated:4m`: last updated in the last 4 months (`d` days, `m` months,
 *   `y` years); `created:` works the same
 * - `updated:2026-01-01..2026-03-31`, or open-ended `updated:2026-01-01..`
 *   and `updated:..2026-03-31`
 */

/** What the filters look at in a dataset */
type FilterableDataset = Pick<
    ApiDatasetOverview,
    | "isPrivate"
    | "nonRedistributable"
    | "numCharts"
    | "numDraftCharts"
    | "numMultiDimViews"
    | "numDraftMultiDimViews"
>

/** Charts, drafts included, with each view of a multi-dim counted as one */
export const chartCount = (dataset: FilterableDataset): number =>
    dataset.numCharts +
    dataset.numDraftCharts +
    dataset.numMultiDimViews +
    dataset.numDraftMultiDimViews

export type Facet = "is" | "used"

interface FacetOption {
    value: string
    label: string
    test: (dataset: FilterableDataset) => boolean
}

/** Each field's values, in the order its column's filter lists them */
export const DATASET_FACETS: Record<Facet, readonly FacetOption[]> = {
    is: [
        { value: "public", label: "Public", test: (d) => !d.isPrivate },
        { value: "private", label: "Private", test: (d) => d.isPrivate },
        {
            value: "non-redistributable",
            label: "Non-redistributable",
            test: (d) => d.nonRedistributable,
        },
    ],
    // As the list counts them, drafts included. "Only in drafts" is a dataset
    // nothing published uses, kept apart from "Unused" since deleting it
    // would break the drafts.
    used: [
        {
            value: "charts",
            label: "In charts",
            test: (d) => d.numCharts + d.numDraftCharts > 0,
        },
        {
            value: "multi-dims",
            label: "In multi-dims",
            test: (d) => d.numMultiDimViews + d.numDraftMultiDimViews > 0,
        },
        {
            value: "drafts-only",
            label: "Only in drafts",
            test: (d) =>
                chartCount(d) > 0 && d.numCharts + d.numMultiDimViews === 0,
        },
        { value: "none", label: "Unused", test: (d) => chartCount(d) === 0 },
    ],
}

export interface FacetFilter {
    included: string[]
    excluded: string[]
}

export type DateField = "updated" | "created"

export interface DatasetQuery {
    /** The words matched against each dataset's text */
    words: SearchWord[]
    facets: Record<Facet, FacetFilter>
    dates: Partial<Record<DateField, DateFilter>>
}

function isFacet(field: string | undefined): field is Facet {
    return field !== undefined && Object.hasOwn(DATASET_FACETS, field)
}

type Filter =
    | { facet: Facet; value: string }
    | { field: DateField; date: DateFilter }

/**
 * The filter a term sets, if it's one of this list's. Any other term, an
 * unknown field or a malformed date included, is searched as text.
 */
function filterOfTerm(term: SearchTerm): Filter | undefined {
    const value = term.value.toLowerCase()
    if (
        isFacet(term.field) &&
        DATASET_FACETS[term.field].some((option) => option.value === value)
    )
        return { facet: term.field, value }
    // Leaving out a date range would rarely be meant
    if (
        (term.field === "updated" || term.field === "created") &&
        !term.negate
    ) {
        const date = parseDateFilter(value)
        if (date) return { field: term.field, date }
    }
    return undefined
}

export function parseDatasetQuery(query: string): DatasetQuery {
    const parsed: DatasetQuery = {
        words: [],
        facets: {
            is: { included: [], excluded: [] },
            used: { included: [], excluded: [] },
        },
        dates: {},
    }
    for (const term of parseSearchQuery(query)) {
        const filter = filterOfTerm(term)
        if (!filter) parsed.words.push(...textSearchWords(term))
        else if ("date" in filter) parsed.dates[filter.field] = filter.date
        else
            parsed.facets[filter.facet][
                term.negate ? "excluded" : "included"
            ].push(filter.value)
    }
    return parsed
}

/**
 * The query with the filters `replaced` picks swapped for `added`, the rest
 * of it kept as typed
 */
function rewrite(
    query: string,
    replaced: (filter: Filter, negate: boolean) => boolean,
    added: string[]
): string {
    const kept = parseSearchQuery(query)
        .filter((term) => {
            const filter = filterOfTerm(term)
            return !filter || !replaced(filter, term.negate)
        })
        // The quotes a phrase was typed with are gone; put them back
        .map(formatSearchTerm)
    return [...kept, ...added].join(" ")
}

/**
 * The query with a field's values set to these. An exclusion stays, unless its
 * value is now picked: together they'd match nothing. When the values are
 * already the query's, it's returned as typed.
 */
export function withFacet(
    query: string,
    facet: Facet,
    values: readonly string[]
): string {
    const { included } = parseDatasetQuery(query).facets[facet]
    if (_.xor(included, values).length === 0) return query
    return rewrite(
        query,
        (filter, negate) =>
            "facet" in filter &&
            filter.facet === facet &&
            (!negate || values.includes(filter.value)),
        values.map((value) => `${facet}:${value}`)
    )
}

export function withDateFilter(
    query: string,
    field: DateField,
    date: DateFilter | undefined
): string {
    const current = parseDatasetQuery(query).dates[field]
    const currentFormatted = current && formatDateFilter(current)
    const nextFormatted = date && formatDateFilter(date)
    if (currentFormatted === nextFormatted) return query
    return rewrite(
        query,
        (filter) => "date" in filter && filter.field === field,
        nextFormatted ? [`${field}:${nextFormatted}`] : []
    )
}

/** Whether a dataset passes the query's `is:` and `used:` filters */
export function matchesFacets(
    query: DatasetQuery,
    dataset: FilterableDataset
): boolean {
    return (Object.keys(DATASET_FACETS) as Facet[]).every((facet) => {
        const { included, excluded } = query.facets[facet]
        const matches = (value: string): boolean =>
            DATASET_FACETS[facet].some(
                (option) => option.value === value && option.test(dataset)
            )
        return (
            (included.length === 0 || included.some(matches)) &&
            !excluded.some(matches)
        )
    })
}
