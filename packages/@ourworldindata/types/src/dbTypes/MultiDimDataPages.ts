import { Base64String, JsonString } from "../domainTypes/Various.js"
import { MultiDimDataPageConfigEnriched } from "../siteTypes/MultiDimDataPage.js"

export const MultiDimDataPagesTableName = "multi_dim_data_pages"
export interface DbInsertMultiDimDataPage {
    catalogPath: string
    slug?: string | null
    config: JsonString
    published?: boolean
    createdAt?: Date
    updatedAt?: Date
    lastEditedByUserId?: number | null
    publishedAt?: Date | null
    publishedByUserId?: number | null
}

export type DbPlainMultiDimDataPage = Required<DbInsertMultiDimDataPage> & {
    id: number
    configMd5: Base64String
}

export type DbEnrichedMultiDimDataPage = Omit<
    DbPlainMultiDimDataPage,
    "config"
> & {
    config: MultiDimDataPageConfigEnriched
}

/**
 * A published page, which always has a slug. Only queries that filter on both
 * `published` and a non-null `slug` may return this.
 */
export type DbEnrichedPublishedMultiDimDataPage = Omit<
    DbEnrichedMultiDimDataPage,
    "slug" | "published"
> & {
    slug: string
    published: true
}
