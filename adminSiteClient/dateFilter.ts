import { dayjs } from "@ourworldindata/utils"

/**
 * The lists' date filters, written in the search text as a field's value:
 * `4m` for the last 4 months (`d` days, `m` months, `y` years), or
 * `2026-01-01..2026-03-31` for a range of days, open-ended as
 * `2026-01-01..` or `..2026-03-31`
 */

export const DATE_UNITS = { d: "day", m: "month", y: "year" } as const

export type DateUnit = keyof typeof DATE_UNITS

/** Within the last few days, months or years, or between two days */
export type DateFilter =
    | { kind: "last"; amount: number; unit: DateUnit }
    | { kind: "between"; from?: string; to?: string }

const LAST = /^([1-9]\d*)([dmy])$/

function isCalendarDay(value: string): boolean {
    return dayjs(value, "YYYY-MM-DD", true).isValid()
}

export function parseDateFilter(value: string): DateFilter | undefined {
    const last = LAST.exec(value)
    if (last)
        return {
            kind: "last",
            amount: Number(last[1]),
            unit: last[2] as DateUnit,
        }

    const [from, to, extra] = value.split("..")
    if (to === undefined || extra !== undefined || (!from && !to))
        return undefined
    if ((from && !isCalendarDay(from)) || (to && !isCalendarDay(to)))
        return undefined
    return { kind: "between", from: from || undefined, to: to || undefined }
}

export function formatDateFilter(filter: DateFilter): string {
    return filter.kind === "last"
        ? `${filter.amount}${filter.unit}`
        : `${filter.from ?? ""}..${filter.to ?? ""}`
}

/** Compute both bounds once for the whole list. */
export function dateFilterPredicate(
    filter: DateFilter | undefined,
    now: Date = new Date()
): (time: string) => boolean {
    if (!filter) return () => true
    if (filter.kind === "last") {
        const since = dayjs(now)
            .subtract(filter.amount, DATE_UNITS[filter.unit])
            .valueOf()
        return (time) => Date.parse(time) >= since
    }
    const from = filter.from
        ? dayjs(filter.from).startOf("day").valueOf()
        : -Infinity
    const to = filter.to ? dayjs(filter.to).endOf("day").valueOf() : Infinity
    return (time) => {
        const at = Date.parse(time)
        return from <= at && at <= to
    }
}
