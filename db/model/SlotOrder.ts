import {
    AnalyticsSlotOrdersTableName,
    DbPlainAnalyticsSlotOrder,
    SlotOrder,
} from "@ourworldindata/types"
import { ENV } from "../../settings/clientSettings.mjs"
import * as db from "../db.js"

/** The surface name of the homepage "Popular pages" pill row */
export const HOMEPAGE_PILLS_SURFACE = "homepage-pills"

/**
 * Slot orders are read on production only. Staging servers and local
 * development show the order authored in the gdoc, so a staging server
 * doesn't change the homepage with a copy of production's table. Set this to
 * true on a branch to try the ordering on its staging server.
 */
const READ_SLOT_ORDERS_OUTSIDE_PRODUCTION = false

export const shouldReadSlotOrders = (): boolean =>
    ENV === "production" || READ_SLOT_ORDERS_OUTSIDE_PRODUCTION

/** Today's date in UTC, the day the analytics service writes orders for */
export const getSlotOrderDay = (now: Date = new Date()): string =>
    now.toISOString().slice(0, 10)

/**
 * The order a surface shows on a given day, or undefined if none was written
 * for it (then the surface keeps its authored order)
 */
export const getSlotOrder = async (
    knex: db.KnexReadonlyTransaction,
    surface: string,
    day: string = getSlotOrderDay()
): Promise<SlotOrder | undefined> => {
    const rows = await db.knexRaw<
        Pick<DbPlainAnalyticsSlotOrder, "item" | "version">
    >(
        knex,
        `-- sql
            SELECT item, version
            FROM ${AnalyticsSlotOrdersTableName}
            WHERE surface = ? AND day = ?
            ORDER BY slot`,
        [surface, day]
    )
    if (rows.length === 0) return undefined
    return {
        day,
        version: rows[0].version,
        items: rows.map((row) => row.item),
    }
}
