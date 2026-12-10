export const ChartsTableName = "charts"
export interface DbInsertChart {
    configId: string
    patchConfigId: string
    patchConfigIdETL?: string | null
    etlConfigCatalogPath?: string | null
    createdAt?: Date
    forceDatapage?: boolean
    id?: number
    isInheritanceEnabled?: boolean
    lastEditedAt: Date
    lastEditedByUserId: number
    publishedAt?: Date | null
    publishedByUserId?: number | null
    published?: boolean
    slug?: string | null
    updatedAt?: Date
}
export type DbPlainChart = Required<DbInsertChart>
