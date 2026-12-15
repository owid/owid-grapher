export const AnalyticsSlotOrdersTableName = "analytics_slot_orders"
export interface DbPlainAnalyticsSlotOrder {
    surface: string
    day: Date
    slot: number
    item: string
    version: string
}
