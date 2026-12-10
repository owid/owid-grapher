import {
    DbPlainChart,
    DbPlainChartSlugRedirect,
    JsonError,
} from "@ourworldindata/types"
import * as db from "../db/db.js"
import { multiDimDataPageExists } from "../db/model/MultiDimDataPage.js"
import { isValidSlug } from "../serverUtils/serverUtil.js"

const CATALOG_PATH_PATTERN = /^[\w\d_/-]+#[\w\d_/-]+$/

async function isSlugUsedInRedirect(
    knex: db.KnexReadonlyTransaction,
    slug: string,
    existingConfigId?: number
) {
    const rows = await db.knexRaw<DbPlainChartSlugRedirect>(
        knex,
        `SELECT * FROM chart_slug_redirects WHERE chart_id != ? AND slug = ?`,
        // -1 is a placeholder ID that will never exist; but we cannot use NULL because
        // in that case we would always get back an empty resultset
        [existingConfigId ?? -1, slug]
    )
    return rows.length > 0
}

export async function isSlugUsedInOtherGrapher(
    knex: db.KnexReadonlyTransaction,
    slug: string,
    existingConfigId?: number
) {
    const rows = await db.knexRaw<Pick<DbPlainChart, "id">>(
        knex,
        `-- sql
                SELECT c.id
                FROM charts c
                JOIN chart_configs cc ON cc.id = c.configId
                WHERE
                    c.id != ?
                    AND cc.slug = ?
            `,
        // -1 is a placeholder ID that will never exist; but we cannot use NULL because
        // in that case we would always get back an empty resultset
        [existingConfigId ?? -1, slug]
    )
    return rows.length > 0
}

export async function validateNewGrapherSlug(
    knex: db.KnexReadonlyTransaction,
    slug?: string,
    existingConfigId?: number
) {
    if (!isValidSlug(slug)) {
        throw new JsonError(`Invalid chart slug ${slug}`)
    }
    if (await isSlugUsedInRedirect(knex, slug, existingConfigId)) {
        throw new JsonError(
            `Cannot use slug "${slug}" because it is already configured as a redirect to another chart. Choose a different slug or remove the conflicting redirect first.`
        )
    }
    if (await isSlugUsedInOtherGrapher(knex, slug, existingConfigId)) {
        throw new JsonError(
            `This chart slug is in use by another chart: ${slug}`
        )
    }
    if (await multiDimDataPageExists(knex, { slug })) {
        throw new JsonError(
            `This slug is in use by a multidimensional data page: ${slug}`
        )
    }
    return slug
}

/**
 * Validates a slug for a draft chart.
 * Skips redirect validation since redirects only matter for published URLs.
 */
export async function validateDraftGrapherSlug(
    knex: db.KnexReadonlyTransaction,
    slug?: string,
    existingConfigId?: number
) {
    if (!isValidSlug(slug)) {
        throw new JsonError(`Invalid chart slug ${slug}`)
    }
    // Skip isSlugUsedInRedirect - redirects only matter for published charts
    if (await isSlugUsedInOtherGrapher(knex, slug, existingConfigId)) {
        throw new JsonError(
            `This chart slug is in use by another chart: ${slug}`
        )
    }
    if (await multiDimDataPageExists(knex, { slug })) {
        throw new JsonError(
            `This slug is in use by a multidimensional data page: ${slug}`
        )
    }
    return slug
}

/** Validates a chart's slug; drafts may have an empty slug */
export async function validateChartSlug(
    knex: db.KnexReadonlyTransaction,
    slug: string | undefined,
    chartId: number | undefined,
    published: boolean
): Promise<void> {
    if (published) await validateNewGrapherSlug(knex, slug, chartId)
    else if (slug) await validateDraftGrapherSlug(knex, slug, chartId)
}

/**
 * Validates an existing slug of a multidimensional data page,
 * e.g. before publishing.
 */
export async function validateMultiDimSlug(
    knex: db.KnexReadonlyTransaction,
    slug: string | null,
    existingConfigId?: number
) {
    if (!isValidSlug(slug)) {
        throw new JsonError(`Invalid chart slug ${slug}`)
    }
    if (await isSlugUsedInRedirect(knex, slug, existingConfigId)) {
        throw new JsonError(
            `Cannot use slug "${slug}" because it is already configured as a redirect to another chart. Choose a different slug or remove the conflicting redirect first.`
        )
    }
    if (await isSlugUsedInOtherGrapher(knex, slug, existingConfigId)) {
        throw new JsonError(
            `This chart slug is in use by another chart: ${slug}`
        )
    }
    return slug
}

export function isValidCatalogPath(catalogPath: string) {
    return CATALOG_PATH_PATTERN.test(catalogPath)
}
