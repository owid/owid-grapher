import { dayjs } from "@ourworldindata/utils"
import { parseSearchQuery, SearchTerm } from "../adminShared/variableSearch.js"
import { SearchWord, textSearchWords } from "../adminShared/search.js"

/**
 * The datasets list's filters, kept as terms in the search text (and so in
 * the URL), the way the charts list keeps `is:draft` or `tag:Energy`:
 *
 * - `is:public`, `is:unpublished`, `is:non-redistributable`; several match
 *   datasets with any of them, and `-is:unpublished` leaves those out
 * - `updated:4m`: last updated in the last 4 months (`d` days, `m` months,
 *   `y` years); `created:` works the same
 * - `updated:2026-01-01..2026-03-31`, or open-ended `updated:2026-01-01..`
 *   and `updated:..2026-03-31`
 */

export const DATASET_STATUSES = [
    { value: "public", label: "Public" },
    { value: "unpublished", label: "Unpublished" },
    { value: "non-redistributable", label: "Non-redistributable" },
] as const

export type DatasetStatus = (typeof DATASET_STATUSES)[number]["value"]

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
    statuses: DatasetStatus[]
    excludedStatuses: DatasetStatus[]
    dates: Partial<Record<DateField, DateFilter>>
}

const LAST = /^(\d+)([dmy])$/
const BETWEEN = /^(\d{4}-\d{2}-\d{2})?\.\.(\d{4}-\d{2}-\d{2})?$/

function isStatus(value: string): value is DatasetStatus {
    return DATASET_STATUSES.some((status) => status.value === value)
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

type Filter = { status: DatasetStatus } | { field: DateField; date: DateFilter }

/**
 * The filter a term sets, if it's one of this list's. Any other term, an
 * unknown field or a malformed date included, is searched as text.
 */
function filterOfTerm(term: SearchTerm): Filter | undefined {
    const value = term.value.toLowerCase()
    if (term.field === "is" && isStatus(value)) return { status: value }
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
        statuses: [],
        excludedStatuses: [],
        dates: {},
    }
    for (const term of parseSearchQuery(query)) {
        const filter = filterOfTerm(term)
        if (!filter) parsed.words.push(...textSearchWords(term))
        else if ("date" in filter) parsed.dates[filter.field] = filter.date
        else if (term.negate) parsed.excludedStatuses.push(filter.status)
        else parsed.statuses.push(filter.status)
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

export function withStatuses(
    query: string,
    statuses: readonly DatasetStatus[]
): string {
    return rewrite(
        query,
        (filter) => "status" in filter,
        statuses.map((status) => `is:${status}`)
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

export function statusesOf(dataset: {
    isPrivate: boolean
    nonRedistributable: boolean
}): DatasetStatus[] {
    return [
        dataset.isPrivate ? "unpublished" : "public",
        ...(dataset.nonRedistributable ? ["non-redistributable" as const] : []),
    ]
}

/** Whether a dataset with these statuses passes the query's status filters */
export function matchesStatuses(
    query: DatasetQuery,
    statuses: readonly DatasetStatus[]
): boolean {
    return (
        (query.statuses.length === 0 ||
            query.statuses.some((status) => statuses.includes(status))) &&
        !query.excludedStatuses.some((status) => statuses.includes(status))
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
