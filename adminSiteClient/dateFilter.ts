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

const LAST = /^(\d+)([dmy])$/
const BETWEEN = /^(\d{4}-\d{2}-\d{2})?\.\.(\d{4}-\d{2}-\d{2})?$/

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
