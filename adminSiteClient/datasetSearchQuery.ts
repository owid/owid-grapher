import { dayjs } from "@ourworldindata/utils"
import { parseSearchQuery, SearchTerm } from "../adminShared/variableSearch.js"
import { SearchWord, textSearchWords } from "../adminShared/search.js"

/**
 * The datasets list's filters, kept as terms in the search text (and so in
 * the URL), the way the charts list keeps `is:draft` or `tag:Energy`:
 *
 * - `is:public`, `is:unpublished`, `is:non-redistributable`, and
 *   `used:charts`, `used:multi-dims`, `used:drafts-only`, `used:none`;
 *   several of a field match
 *   datasets with any of them, and `-is:unpublished` leaves those out
 * - `updated:4m`: last updated in the last 4 months (`d` days, `m` months,
 *   `y` years); `created:` works the same
 * - `updated:2026-01-01..2026-03-31`, or open-ended `updated:2026-01-01..`
 *   and `updated:..2026-03-31`
 */

/** Each field's values, in the order its column's filter lists them */
export const DATASET_FACETS = {
    is: [
        { value: "public", label: "Public" },
        { value: "unpublished", label: "Unpublished" },
        { value: "non-redistributable", label: "Non-redistributable" },
    ],
    // As the list counts them, drafts included. "Only in drafts" is a dataset
    // nothing published uses, kept apart from "Unused" since deleting it
    // would break the drafts.
    used: [
        { value: "charts", label: "In charts" },
        { value: "multi-dims", label: "In multi-dims" },
        { value: "drafts-only", label: "Only in drafts" },
        { value: "none", label: "Unused" },
    ],
} as const

export type Facet = keyof typeof DATASET_FACETS

export interface FacetFilter {
    included: string[]
    excluded: string[]
}

export type DateField = "updated" | "created"

export const DATE_UNITS = { d: "day", m: "month", y: "year" } as const

export type DateUnit = keyof typeof DATE_UNITS

/** Within the last few days, months or years, or between two days */
export type DateFilter =
    | { kind: "last"; amount: number; unit: DateUnit }
    | { kind: "between"; from?: string; to?: string }

export interface DatasetQuery {
    /** The words matched against each dataset's text */
    words: SearchWord[]
    facets: Record<Facet, FacetFilter>
    dates: Partial<Record<DateField, DateFilter>>
}

const LAST = /^(\d+)([dmy])$/
const BETWEEN = /^(\d{4}-\d{2}-\d{2})?\.\.(\d{4}-\d{2}-\d{2})?$/

function isFacet(field: string | undefined): field is Facet {
    return field !== undefined && Object.hasOwn(DATASET_FACETS, field)
}

export function parseDateFilter(value: string): DateFilter | undefined {
    const last = LAST.exec(value)
    if (last)
        return {
            kind: "last",
            amount: Number(last[1]),
            unit: last[2] as DateUnit,
        }
    const between = BETWEEN.exec(value)
    if (between && (between[1] || between[2]))
        return { kind: "between", from: between[1], to: between[2] }
    return undefined
}

export function formatDateFilter(filter: DateFilter): string {
    return filter.kind === "last"
        ? `${filter.amount}${filter.unit}`
        : `${filter.from ?? ""}..${filter.to ?? ""}`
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
    replaced: (filter: Filter) => boolean,
    added: string[]
): string {
    const kept = parseSearchQuery(query)
        .filter((term) => {
            const filter = filterOfTerm(term)
            return term.negate || !filter || !replaced(filter)
        })
        // The quotes a phrase was typed with are gone; put them back
        .map((term) => (/\s/.test(term.raw) ? `"${term.raw}"` : term.raw))
    return [...kept, ...added].join(" ")
}

export function withFacet(
    query: string,
    facet: Facet,
    values: readonly string[]
): string {
    return rewrite(
        query,
        (filter) => "facet" in filter && filter.facet === facet,
        values.map((value) => `${facet}:${value}`)
    )
}

export function withDateFilter(
    query: string,
    field: DateField,
    date: DateFilter | undefined
): string {
    return rewrite(
        query,
        (filter) => "date" in filter && filter.field === field,
        date ? [`${field}:${formatDateFilter(date)}`] : []
    )
}

/** The values of each field that describe a dataset */
export function facetValuesOf(dataset: {
    isPrivate: boolean
    nonRedistributable: boolean
    numCharts: number
    numDraftCharts: number
    numMultiDimViews: number
    numDraftMultiDimViews: number
}): Record<Facet, string[]> {
    const inCharts = dataset.numCharts + dataset.numDraftCharts > 0
    const inMultiDims =
        dataset.numMultiDimViews + dataset.numDraftMultiDimViews > 0
    const published = dataset.numCharts + dataset.numMultiDimViews > 0
    return {
        is: [
            dataset.isPrivate ? "unpublished" : "public",
            ...(dataset.nonRedistributable ? ["non-redistributable"] : []),
        ],
        used: [
            ...(inCharts ? ["charts"] : []),
            ...(inMultiDims ? ["multi-dims"] : []),
            ...((inCharts || inMultiDims) && !published ? ["drafts-only"] : []),
            ...(!inCharts && !inMultiDims ? ["none"] : []),
        ],
    }
}

/** Whether a dataset with these values passes the query's field filters */
export function matchesFacets(
    query: DatasetQuery,
    values: Record<Facet, readonly string[]>
): boolean {
    return Object.entries(query.facets).every(
        ([facet, { included, excluded }]) => {
            const own = values[facet as Facet]
            return (
                (included.length === 0 ||
                    included.some((value) => own.includes(value))) &&
                !excluded.some((value) => own.includes(value))
            )
        }
    )
}

export function matchesDateFilter(
    filter: DateFilter,
    time: string,
    now: Date = new Date()
): boolean {
    const at = dayjs(time)
    if (filter.kind === "last")
        return !at.isBefore(
            dayjs(now).subtract(filter.amount, DATE_UNITS[filter.unit])
        )
    return (
        (!filter.from || !at.isBefore(dayjs(filter.from).startOf("day"))) &&
        (!filter.to || !at.isAfter(dayjs(filter.to).endOf("day")))
    )
}
