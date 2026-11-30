import * as _ from "lodash-es"
import * as R from "remeda"
import * as z from "zod"
import { defaultGrapherConfig } from "@ourworldindata/grapher"
import {
    GrapherInterface,
    JsonError,
    DbPlainUser,
    DbPlainChart,
    DbRawChartConfig,
    R2GrapherConfigDirectory,
    DbInsertChartRevision,
    DbChartTagJoin,
    ContentGraphLinkType,
    StaticVizTableName,
    DbPlainAnalyticsGrapherView,
    AnalyticsGrapherViewWithRank,
    DbPlainNarrativeChart,
    NarrativeChartsTableName,
} from "@ourworldindata/types"
import {
    diffGrapherConfigs,
    mergeGrapherConfigs,
    parseIntOrUndefined,
    omitUndefinedValues,
} from "@ourworldindata/utils"
import { validate as uuidValidate } from "uuid"
import {
    NarrativeChartMinimalInformation,
    References,
    StaticVizReference,
} from "../../adminSiteClient/adminChartApi.js"
import {
    getChartConfigById,
    getChartIdByConfigId,
    getForceDatapageByChartId,
    getPatchConfigByChartId,
    getParentByChartConfig,
    isInheritanceEnabledForChart,
    OldChartFieldList,
    oldChartFieldList,
    assignTagsForCharts,
    getParentByChartId,
    getRedirectsByChartId,
    getChartSlugById,
    setChartTags,
} from "../../db/model/Chart.js"
import { getGdocsPostReferencesByChartId } from "../../db/model/Post.js"
import { enqueueExplorerRefreshJobsForDependencies } from "../../db/model/Explorer.js"
import { ingestGrapherConfig } from "../../db/grapherConfigValidation.js"
import { expectInt } from "../../serverUtils/serverUtil.js"
import {
    deleteChartConfigPairFromDbAndR2,
    insertChartConfigPair,
    retrieveChartConfigFromDbAndSaveToR2,
    updateChartConfigPairInDbAndR2,
} from "../chartConfigHelpers.js"
import {
    insertChartConfig,
    parseAndMigrateChartConfig,
    serializeChartConfig,
    updateChartConfig,
} from "../../db/model/ChartConfigs.js"
import { deleteGrapherConfigFromR2 } from "../../serverUtils/r2/chartConfigR2Helpers.js"
import { enqueueDeployChange } from "../../baker/DeployUtils.js"
import * as db from "../../db/db.js"
import { getLogsByChartId } from "../getLogsByChartId.js"
import { getPublishedSlugsByNarrativeChartName } from "../../db/model/NarrativeChart.js"
import { deleteNarrativeCharts } from "./narrativeCharts.js"
import { getChartsRecords } from "../../baker/algolia/utils/charts.js"

import { Request } from "../authentication.js"
import { HandlerResponse } from "../FunctionalRouter.js"
import { DataInsightMinimalInformation } from "../../adminShared/AdminTypes.js"
import {
    validateNewGrapherSlug,
    validateDraftGrapherSlug,
    isValidCatalogPath,
} from "../validation.js"

export const getReferencesByChartId = async (
    chartId: number,
    knex: db.KnexReadonlyTransaction
): Promise<References> => {
    const postGdocsPromise = getGdocsPostReferencesByChartId(chartId, knex)
    const explorerSlugsPromise = db.knexRaw<{ explorerSlug: string }>(
        knex,
        `SELECT DISTINCT
            explorerSlug
        FROM
            explorer_charts
        WHERE
            chartId = ?`,
        [chartId]
    )
    const narrativeChartsPromise = db
        .knexRaw<Omit<NarrativeChartMinimalInformation, "publishedIn">>(
            knex,
            `-- sql
            SELECT nc.id, nc.name, cc.config ->> "$.title" AS title
            FROM narrative_charts nc
            JOIN chart_configs cc ON cc.id = nc.chartConfigId
            WHERE nc.parentChartId = ?`,
            [chartId]
        )
        .then(async (rows) => {
            const publishedSlugsByName =
                await getPublishedSlugsByNarrativeChartName(
                    knex,
                    rows.map((row) => row.name)
                )
            return rows.map((row) => ({
                ...row,
                publishedIn: publishedSlugsByName.get(row.name) ?? [],
            }))
        })
    const chartSlugsPromise = db.knexRaw<{ targetSlug: string }>(
        knex,
        `-- sql
        SELECT cc.slug AS targetSlug
        FROM charts c
        JOIN chart_configs cc ON c.configId = cc.id
        WHERE c.id = ?

        UNION ALL

        SELECT cr.slug AS targetSlug
        FROM chart_slug_redirects cr
        WHERE cr.chart_id = ?`,
        [chartId, chartId]
    )
    const staticVizPromise = chartSlugsPromise.then((slugRows) => {
        const uniqueSlugs = Array.from(
            new Set(slugRows.map((row) => row.targetSlug).filter(Boolean))
        )
        if (!uniqueSlugs.length) return [] as StaticVizReference[]
        const placeholders = uniqueSlugs.map(() => "?").join(", ")
        return db.knexRaw<StaticVizReference>(
            knex,
            `-- sql
            SELECT
                sv.id,
                sv.name,
                sv.grapherSlug,
                '${ContentGraphLinkType.StaticViz}' AS type
            FROM ${StaticVizTableName} sv
            WHERE sv.grapherSlug IN (${placeholders})`,
            uniqueSlugs
        )
    })
    const dataInsightsPromise = db.knexRaw<DataInsightMinimalInformation>(
        knex,
        `-- sql
        WITH chart_slugs AS (
            SELECT cc.slug as main_slug, c.id as chart_id
            FROM charts c
            JOIN chart_configs cc ON c.configId = cc.id
            WHERE c.id = ? AND cc.slug != '' AND cc.slug IS NOT NULL

            UNION ALL

            SELECT cr.slug as main_slug, c.id as chart_id
            FROM charts c
            JOIN chart_slug_redirects cr ON cr.chart_id = c.id
            WHERE c.id = ? AND cr.slug != '' AND cr.slug IS NOT NULL
        ),
        gdoc_grapher_slugs AS (
            SELECT
                pg.id,
                pg.slug,
                pg.type,
                pg.content ->> '$.title' AS title,
                pg.published,
                pg.content ->> '$."narrative-chart"' AS narrativeChart,
                pg.content ->> '$."figma-url"' AS figmaUrl,
                SUBSTRING_INDEX(SUBSTRING_INDEX(pg.content ->> '$."grapher-url"', '/grapher/', -1), '\\?', 1) AS extracted_slug,
                -- prepare for a join on the images table by filename (only works for data insights where the image block comes first)
                COALESCE(pg.content ->> '$.body[0].smallFilename', pg.content ->> '$.body[0].filename') AS image_filename
            FROM posts_gdocs pg
            WHERE pg.type = 'data-insight'
        )
        SELECT
            ggs.id AS gdocId,
            ggs.slug,
            ggs.type,
            ggs.title,
            ggs.published,
            ggs.narrativeChart,
            ggs.figmaUrl,
            JSON_OBJECT(
                'id', i.id,
                'filename', i.filename,
                'cloudflareId', i.cloudflareId,
                'originalWidth', i.originalWidth
            ) AS image
        FROM gdoc_grapher_slugs ggs
        JOIN chart_slugs cs ON cs.main_slug = ggs.extracted_slug
        LEFT JOIN images i ON i.filename = ggs.image_filename AND i.replacedBy IS NULL`,
        [chartId, chartId]
    )
    const [
        postsGdocs,
        explorerSlugs,
        narrativeCharts,
        dataInsights,
        staticVizReferences,
    ] = await Promise.all([
        postGdocsPromise,
        explorerSlugsPromise,
        narrativeChartsPromise,
        dataInsightsPromise,
        staticVizPromise,
    ])

    return {
        postsGdocs,
        explorers: explorerSlugs.map(
            (row: { explorerSlug: string }) => row.explorerSlug
        ),
        narrativeCharts,
        dataInsights,
        staticViz: staticVizReferences,
    }
}

/**
 * Resolves a value that is either a numeric chart id or a chart's config UUID
 * (`charts.configId`) to the numeric chart id. Route handlers use this so that
 * `:chartId` params accept both forms of addressing a chart.
 */
/**
 * Validate a caller-supplied chart config UUID and return it in canonical
 * (lower-case) form.
 *
 * A chart's config UUID is its identity, so the stored form should not depend
 * on how a caller happened to type it. Everything that mints one emits
 * lower-case already (the `uuid` package lower-cases in `stringify`, as does
 * Python's `uuid` on the ETL side), but `uuidValidate`'s regex is
 * case-insensitive, so a hand-written UUID could otherwise be stored verbatim
 * and leave the same chart spelled differently in different environments.
 * MySQL's collation makes lookups case-insensitive regardless, so this is about
 * what we persist, not about matching.
 */
const normalizeChartConfigId = (chartConfigId: string): string => {
    if (!uuidValidate(chartConfigId))
        throw new JsonError(`Invalid config UUID '${chartConfigId}'`, 400)
    return chartConfigId.toLowerCase()
}

export const expectChartId = async (
    knex: db.KnexReadonlyTransaction,
    chartIdOrConfigId: string | number | undefined
): Promise<number> => {
    if (
        typeof chartIdOrConfigId === "number" ||
        (typeof chartIdOrConfigId === "string" &&
            /^\d+$/.test(chartIdOrConfigId))
    )
        return expectInt(chartIdOrConfigId)

    if (
        typeof chartIdOrConfigId === "string" &&
        uuidValidate(chartIdOrConfigId)
    ) {
        const chartId = await getChartIdByConfigId(
            knex,
            chartIdOrConfigId.toLowerCase()
        )
        if (chartId === undefined)
            throw new JsonError(
                `No chart found for config id ${chartIdOrConfigId}`,
                404
            )
        return chartId
    }

    throw new JsonError(
        `Expected integer chart id or config UUID, got '${chartIdOrConfigId}'`,
        400
    )
}

const expectChartRowById = async (
    knex: db.KnexReadonlyTransaction,
    chartIdOrConfigId: string | number | undefined
): Promise<NonNullable<Awaited<ReturnType<typeof getChartConfigById>>>> => {
    const chartId = await expectChartId(knex, chartIdOrConfigId)
    const chart = await getChartConfigById(knex, chartId)
    if (chart) return chart

    throw new JsonError(`No chart found for id ${chartIdOrConfigId}`, 404)
}

export const expectChartById = async (
    knex: db.KnexReadonlyTransaction,
    chartIdOrConfigId: string | number | undefined
): Promise<GrapherInterface> =>
    (await expectChartRowById(knex, chartIdOrConfigId)).config

const expectPatchConfigByChartId = async (
    knex: db.KnexReadonlyTransaction,
    chartId: number
): Promise<GrapherInterface> => {
    const patchConfig = await getPatchConfigByChartId(knex, chartId)
    if (!patchConfig) {
        throw new JsonError(`No chart found for id ${chartId}`, 404)
    }
    return patchConfig
}

const saveNewChart = async (
    knex: db.KnexReadWriteTransaction,
    {
        config,
        user,
        // new charts inherit by default
        shouldInherit = true,
        chartConfigId: rawProvidedChartConfigId,
    }: {
        config: GrapherInterface
        user: DbPlainUser
        shouldInherit?: boolean
        // callers may supply the new chart's config UUID (e.g. the ETL, which
        // generates the chart's identity client-side); otherwise one is generated
        chartConfigId?: string
    }
): Promise<{
    chartConfigId: string
    patchConfig: GrapherInterface
    fullConfig: GrapherInterface
}> => {
    const providedChartConfigId =
        rawProvidedChartConfigId === undefined
            ? undefined
            : normalizeChartConfigId(rawProvidedChartConfigId)

    if (providedChartConfigId !== undefined) {
        const existingRow = await db.knexRawFirst<Pick<DbRawChartConfig, "id">>(
            knex,
            `SELECT id FROM chart_configs WHERE id = ?`,
            [providedChartConfigId]
        )
        if (existingRow)
            throw new JsonError(
                `A chart config with id ${providedChartConfigId} already exists`,
                409
            )
    }

    // grab the parent of the chart if inheritance should be enabled
    const parent = shouldInherit
        ? await getParentByChartConfig(knex, config)
        : undefined

    // compute patch and full configs
    const patchConfig = diffGrapherConfigs(config, parent?.config ?? {})
    const fullConfig = mergeGrapherConfigs(parent?.config ?? {}, patchConfig)

    const now = new Date()

    // Insert without publishing to R2 yet, because we need to update the chart
    // id in the config after inserting it. The caller-supplied UUID (if any)
    // becomes the id of the rendered config's row (`charts.configId`) — the
    // chart's stable external identity — never the patch row's.
    const { chartConfigId, patchConfigId } = await insertChartConfigPair(
        knex,
        {
            config: fullConfig,
            patchConfig,
            chartConfigId: providedChartConfigId,
        },
        now
    )

    // add a new chart to the charts table
    const result = await db.knexRawInsert(
        knex,
        `-- sql
            INSERT INTO charts (
                configId,
                patchConfigId,
                isInheritanceEnabled,
                createdAt,
                updatedAt,
                lastEditedAt,
                lastEditedByUserId
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `,
        [chartConfigId, patchConfigId, shouldInherit, now, now, now, user.id]
    )

    // The chart config itself has an id field that should store the id of the
    // chart - update the chart now so this is true
    const chartId = result.insertId
    patchConfig.id = chartId
    fullConfig.id = chartId
    await db.knexRaw(
        knex,
        `-- sql
            UPDATE chart_configs
            SET config = JSON_SET(config, '$.id', ?)
            WHERE id IN (?, ?)
        `,
        [chartId, chartConfigId, patchConfigId]
    )

    await retrieveChartConfigFromDbAndSaveToR2(knex, chartConfigId)

    return { chartConfigId, patchConfig, fullConfig }
}

const updateExistingChart = async (
    knex: db.KnexReadWriteTransaction,
    params: {
        config: GrapherInterface
        user: DbPlainUser
        chartId: number
        // if undefined, keep inheritance as is.
        // if true or false, enable or disable inheritance
        shouldInherit?: boolean
    }
): Promise<{
    chartConfigId: string
    patchConfig: GrapherInterface
    fullConfig: GrapherInterface
}> => {
    const { config, user, chartId } = params

    // make sure that the id of the incoming config matches the chart id
    config.id = chartId

    const shouldInherit =
        params.shouldInherit ??
        (await isInheritanceEnabledForChart(knex, chartId))

    const chartRow = await db.knexRawFirst<
        Pick<DbPlainChart, "configId" | "patchConfigId"> & {
            etlConfig: string | null
        }
    >(
        knex,
        `-- sql
            SELECT
                c.configId,
                c.patchConfigId,
                cc_etl.config AS etlConfig
            FROM charts c
            LEFT JOIN chart_configs cc_etl ON cc_etl.id = c.patchConfigIdETL
            WHERE c.id = ?
        `,
        [chartId]
    )

    if (!chartRow) throw new JsonError(`No chart found for id ${chartId}`, 404)

    const etlConfig = chartRow.etlConfig
        ? parseAndMigrateChartConfig(chartRow.etlConfig)
        : {}

    // Look up the chart's parent indicator (only if inheritance is enabled),
    // resolving it from the dimensions the chart will plot *after* this save:
    // the incoming admin config's if it has any, else the chart's etlConfig's.
    // An ETL-managed chart's admin config legitimately carries no `dimensions`
    // — they're inherited from the ETL layer — and resolving from `config`
    // alone would then find no parent and silently drop the indicator's
    // inherited fields (title, subtitle, map settings, ...). There is no
    // further fallback: `dimensions` only ever come from one of these two
    // layers (indicator-level configs never carry them), so an admin config
    // that drops them on a chart with no ETL layer is a deliberate choice to
    // stop inheriting from an indicator altogether.
    const parent = shouldInherit
        ? await getParentByChartConfig(knex, {
              dimensions: config.dimensions ?? etlConfig.dimensions,
              chartTypes: config.chartTypes ?? etlConfig.chartTypes,
          })
        : undefined

    // compute patch and full configs.
    // The "parent stack" against which we diff is the indicator's grapher
    // config plus the chart's own etlConfig (if any). Patch only carries
    // admin-authored overrides on top of that stack.
    const parentStack = mergeGrapherConfigs(parent?.config ?? {}, etlConfig)
    const patchConfig = diffGrapherConfigs(config, parentStack)
    const fullConfig = mergeGrapherConfigs(parentStack, patchConfig)

    const now = new Date()

    const { chartConfigId } = await updateChartConfigPairInDbAndR2(
        knex,
        {
            configId: chartRow.configId,
            patchConfigId: chartRow.patchConfigId,
            config: fullConfig,
            patchConfig,
        },
        now
    )

    // update charts row
    await db.knexRaw(
        knex,
        `-- sql
            UPDATE charts
            SET isInheritanceEnabled=?, updatedAt=?, lastEditedAt=?, lastEditedByUserId=?
            WHERE id = ?
        `,
        [shouldInherit, now, now, user.id, chartId]
    )

    return { chartConfigId, patchConfig, fullConfig }
}

interface SaveGrapherParams {
    user: DbPlainUser
    newConfig: GrapherInterface
    existingChart?: { config: GrapherInterface; published: boolean }
    // if undefined, keep inheritance as is.
    // if true or false, enable or disable inheritance
    shouldInherit?: boolean
    chartConfigId?: string
}

const saveGrapherConfig = async (
    knex: db.KnexReadWriteTransaction,
    {
        user,
        newConfig,
        existingConfig,
        wasPublished,
        published,
        shouldInherit,
        chartConfigId: providedChartConfigId,
    }: Omit<SaveGrapherParams, "existingChart"> & {
        existingConfig?: GrapherInterface
        /** Whether the chart is published before this save */
        wasPublished: boolean
        /** Whether the chart is published after this save */
        published: boolean
    }
): Promise<{
    chartId: number
    savedPatch: GrapherInterface
    fullConfig: GrapherInterface
}> => {
    newConfig = ingestGrapherConfig(newConfig)
    newConfig.isPublished = published

    // Validate slug if:
    // 1. Publishing - slug is required
    // 2. Draft with non-empty slug - prevent duplicates (empty slugs are allowed for drafts)
    if (published) {
        await validateNewGrapherSlug(knex, newConfig.slug, existingConfig?.id)
        if (
            existingConfig &&
            wasPublished &&
            existingConfig.slug !== newConfig.slug
        ) {
            // Changing slug of an existing chart, delete any old redirect and create new one
            await db.knexRaw(
                knex,
                `DELETE FROM chart_slug_redirects WHERE chart_id = ? AND slug = ?`,
                [existingConfig.id, existingConfig.slug]
            )
            await db.knexRaw(
                knex,
                `INSERT INTO chart_slug_redirects (chart_id, slug) VALUES (?, ?)`,
                [existingConfig.id, existingConfig.slug]
            )
            // When we rename grapher configs, make sure to delete the old one (the new one will be saved below)
            await deleteGrapherConfigFromR2(
                R2GrapherConfigDirectory.publishedGrapherBySlug,
                `${existingConfig.slug}.json`
            )
        }
    } else if (newConfig.slug && newConfig.slug.length > 0) {
        // Only validate non-empty slugs for drafts (empty slugs are allowed for drafts)
        // Use draft-specific validation that skips redirect checks
        await validateDraftGrapherSlug(knex, newConfig.slug, existingConfig?.id)
    }

    if (existingConfig)
        // Bump chart version, very important for cachebusting
        newConfig.version = existingConfig.version! + 1
    else if (newConfig.version)
        // If a chart is republished, we want to keep incrementing the old version number,
        // otherwise it can lead to clients receiving cached versions of the old data.
        newConfig.version += 1
    else newConfig.version = 1

    // Execute the actual database update or creation
    let chartId: number
    let chartConfigId: string
    let patchConfig: GrapherInterface
    let fullConfig: GrapherInterface
    if (existingConfig) {
        chartId = existingConfig.id!
        const configs = await updateExistingChart(knex, {
            config: newConfig,
            user,
            chartId,
            shouldInherit,
        })
        chartConfigId = configs.chartConfigId
        patchConfig = configs.patchConfig
        fullConfig = configs.fullConfig
    } else {
        const configs = await saveNewChart(knex, {
            config: newConfig,
            user,
            shouldInherit,
            chartConfigId: providedChartConfigId,
        })
        chartConfigId = configs.chartConfigId
        patchConfig = configs.patchConfig
        fullConfig = configs.fullConfig
        chartId = fullConfig.id!
    }

    const now = new Date()

    // Record this change in version history
    await insertChartRevision(knex, {
        chartId,
        userId: user.id,
        patchConfig,
        createdAt: now,
    })

    if (existingConfig) await replaceChartDimensions(knex, chartId, fullConfig)
    else await insertChartDimensions(knex, chartId, fullConfig)

    if (published) {
        await retrieveChartConfigFromDbAndSaveToR2(knex, chartConfigId, {
            directory: R2GrapherConfigDirectory.publishedGrapherBySlug,
            filename: `${fullConfig.slug}.json`,
        })
    }

    await enqueueExplorerRefreshJobsForDependencies(knex, {
        chartIds: [chartId],
    })

    return {
        chartId,
        savedPatch: patchConfig,
        fullConfig,
    }
}

async function finishPublishingChart(
    knex: db.KnexReadWriteTransaction,
    chartId: number,
    slug: string | undefined,
    user: DbPlainUser
): Promise<void> {
    await db.knexRaw(
        knex,
        `UPDATE charts SET publishedAt=?, publishedByUserId=?, published = TRUE WHERE id = ? `,
        [new Date(), user.id, chartId]
    )
    enqueueDeployChange(user, `Publishing chart ${slug}`)
}

async function finishUnpublishingChart(
    knex: db.KnexReadWriteTransaction,
    chartId: number,
    slug: string | undefined,
    user: DbPlainUser
): Promise<void> {
    await db.knexRaw(knex, `UPDATE charts SET published = FALSE WHERE id = ?`, [
        chartId,
    ])
    await db.knexRaw(
        knex,
        `DELETE FROM chart_slug_redirects WHERE chart_id = ?`,
        [chartId]
    )
    await deleteGrapherConfigFromR2(
        R2GrapherConfigDirectory.publishedGrapherBySlug,
        `${slug}.json`
    )
    enqueueDeployChange(user, `Unpublishing chart ${slug}`)
}

export const saveGrapher = async (
    knex: db.KnexReadWriteTransaction,
    params: SaveGrapherParams
): Promise<{ chartId: number; savedPatch: GrapherInterface }> => {
    const { user, existingChart, ...rest } = params
    const published = existingChart?.published ?? false
    const { chartId, savedPatch, fullConfig } = await saveGrapherConfig(knex, {
        ...rest,
        user,
        existingConfig: existingChart?.config,
        wasPublished: published,
        published,
    })

    if (published)
        enqueueDeployChange(user, `Updating chart ${fullConfig.slug}`)

    return { chartId, savedPatch }
}

export async function setChartPublished(
    knex: db.KnexReadWriteTransaction,
    chartId: number,
    chart: GrapherInterface,
    published: boolean,
    user: DbPlainUser
): Promise<void> {
    const patchConfig = await expectPatchConfigByChartId(knex, chartId)
    await saveGrapherConfig(knex, {
        user,
        newConfig: patchConfig,
        existingConfig: chart,
        wasPublished: !published,
        published,
    })

    if (published) await finishPublishingChart(knex, chartId, chart.slug, user)
    else await finishUnpublishingChart(knex, chartId, chart.slug, user)
}

async function setChartForceDatapage(
    knex: db.KnexReadWriteTransaction,
    chartId: number,
    forceDatapage: boolean,
    user: DbPlainUser
): Promise<void> {
    const now = new Date()
    await db.knexRaw(
        knex,
        `-- sql
            UPDATE charts
            SET forceDatapage=?, updatedAt=?, lastEditedAt=?, lastEditedByUserId=?
            WHERE id = ?
        `,
        [forceDatapage, now, now, user.id, chartId]
    )
}

export async function getChartsJson(
    req: Request,
    res: HandlerResponse,
    trx: db.KnexReadonlyTransaction
) {
    const limit = parseIntOrUndefined(req.query.limit as string) ?? 10000
    const charts = await db.knexRaw<OldChartFieldList>(
        trx,
        `-- sql
            SELECT ${oldChartFieldList}
            FROM charts
            JOIN chart_configs ON chart_configs.id = charts.configId
            JOIN users lastEditedByUser ON lastEditedByUser.id = charts.lastEditedByUserId
            LEFT JOIN analytics_grapher_views agv ON (agv.grapher_slug = chart_configs.slug AND charts.published)
            LEFT JOIN users publishedByUser ON publishedByUser.id = charts.publishedByUserId
            LEFT JOIN chart_references_view crv ON crv.chartId = charts.id
            ORDER BY charts.lastEditedAt DESC LIMIT ?
        `,
        [limit]
    )

    await assignTagsForCharts(trx, charts)

    return { charts }
}

export async function getChartConfigJson(
    req: Request,
    res: HandlerResponse,
    trx: db.KnexReadonlyTransaction
) {
    return expectChartById(trx, req.params.chartId)
}

export async function getChartParentJson(
    req: Request,
    res: HandlerResponse,
    trx: db.KnexReadonlyTransaction
) {
    const chartId = await expectChartId(trx, req.params.chartId)
    const parent = await getParentByChartId(trx, chartId)
    const isInheritanceEnabled = await isInheritanceEnabledForChart(
        trx,
        chartId
    )

    // Return the two layers above the admin's patch separately, so the
    // editor on the client can merge them with awareness of which fields
    // come from which layer:
    //   - `variableConfig`: the indicator's config (variables.patchConfigIdETL).
    //     Only applied to the chart when `isInheritanceEnabled` is true.
    //   - `etlConfig`: the chart's own ETL-authored config — a separate
    //     chart_configs row reached via charts.patchConfigIdETL.
    //     Always applied, independent of indicator inheritance.
    //     `etlConfigCatalogPath` names the ETL step that authored it.
    const etlConfigRow = await db.knexRawFirst<
        { etlConfig: string | null } & Pick<
            DbPlainChart,
            "etlConfigCatalogPath"
        >
    >(
        trx,
        `SELECT cc_etl.config AS etlConfig, c.etlConfigCatalogPath FROM charts c LEFT JOIN chart_configs cc_etl ON cc_etl.id = c.patchConfigIdETL WHERE c.id = ?`,
        [chartId]
    )
    const etlConfig = etlConfigRow?.etlConfig
        ? parseAndMigrateChartConfig(etlConfigRow.etlConfig)
        : undefined

    return omitUndefinedValues({
        variableId: parent?.variableId,
        variableConfig: parent?.config,
        etlConfig,
        etlConfigCatalogPath: etlConfigRow?.etlConfigCatalogPath ?? undefined,
        isInheritanceEnabled,
    })
}

export async function getChartSettingsJson(
    req: Request,
    res: HandlerResponse,
    trx: db.KnexReadonlyTransaction
) {
    const chartId = await expectChartId(trx, req.params.chartId)
    const chartRow = await db.knexRawFirst<
        Pick<DbPlainChart, "forceDatapage" | "published">
    >(
        trx,
        `-- sql
            SELECT forceDatapage, published
            FROM charts
            WHERE id = ?
        `,
        [chartId]
    )
    return {
        forceDatapage: Boolean(chartRow?.forceDatapage),
        published: Boolean(chartRow?.published),
    }
}

export async function getChartPatchConfigJson(
    req: Request,
    res: HandlerResponse,
    trx: db.KnexReadonlyTransaction
) {
    const chartId = await expectChartId(trx, req.params.chartId)
    const config = await expectPatchConfigByChartId(trx, chartId)
    return config
}

export async function getChartLogsJson(
    req: Request,
    res: HandlerResponse,
    trx: db.KnexReadonlyTransaction
) {
    return {
        logs: await getLogsByChartId(
            trx,
            await expectChartId(trx, req.params.chartId)
        ),
    }
}

export async function getChartReferencesJson(
    req: Request,
    res: HandlerResponse,
    trx: db.KnexReadonlyTransaction
) {
    const references = {
        references: await getReferencesByChartId(
            await expectChartId(trx, req.params.chartId),
            trx
        ),
    }
    return references
}

export async function getChartRedirectsJson(
    req: Request,
    res: HandlerResponse,
    trx: db.KnexReadonlyTransaction
) {
    return {
        redirects: await getRedirectsByChartId(
            trx,
            await expectChartId(trx, req.params.chartId)
        ),
    }
}

export async function getChartViewsJson(
    req: Request,
    res: HandlerResponse,
    trx: db.KnexReadonlyTransaction
) {
    const slug = await getChartSlugById(
        trx,
        await expectChartId(trx, req.params.chartId)
    )
    if (!slug) return {}

    const viewsBySlug = await db.knexRawFirst<
        DbPlainAnalyticsGrapherView & {
            total_charts: number | null
            rank_7d: number | null
            rank_14d: number | null
            rank_365d: number | null
        }
    >(
        trx,
        `-- sql
        SELECT
            v.*,
            ranked.total_charts,
            ranked.rank_7d,
            ranked.rank_14d,
            ranked.rank_365d
        FROM analytics_grapher_views v
        LEFT JOIN (
            SELECT
                v.grapher_slug,
                COUNT(*) OVER () AS total_charts,
                RANK() OVER (ORDER BY v.views_7d DESC) AS rank_7d,
                RANK() OVER (ORDER BY v.views_14d DESC) AS rank_14d,
                RANK() OVER (ORDER BY v.views_365d DESC) AS rank_365d
            FROM analytics_grapher_views v
            JOIN chart_configs cc
                ON cc.slug = v.grapher_slug
            JOIN charts c ON c.configId = cc.id AND c.published
        ) ranked ON ranked.grapher_slug = v.grapher_slug
        WHERE v.grapher_slug = ?`,
        [slug]
    )

    if (!viewsBySlug) return {}

    const views: AnalyticsGrapherViewWithRank = R.omitBy(
        viewsBySlug,
        (value): value is null => value === null
    )
    return { views }
}

export async function getChartTagsJson(
    req: Request,
    res: HandlerResponse,
    trx: db.KnexReadonlyTransaction
) {
    const chartId = await expectChartId(trx, req.params.chartId)
    const chartTags = await db.knexRaw<DbChartTagJoin>(
        trx,
        `-- sql
            SELECT ct.tagId as id, ct.keyChartLevel, ct.isApproved, t.name
            FROM chart_tags ct
            JOIN charts c ON c.id=ct.chartId
            JOIN tags t ON t.id=ct.tagId
            WHERE ct.chartId = ?
        `,
        [chartId]
    )
    return { tags: chartTags }
}

function omitIgnoredIsPublished(
    body: GrapherInterface,
    label: string
): GrapherInterface {
    if (!("isPublished" in body)) return body
    console.warn(
        `Ignoring isPublished in the config body for ${label}, use PATCH /api/charts/:id to publish or unpublish`
    )
    return _.omit(body, "isPublished")
}

export async function createChart(
    req: Request,
    res: HandlerResponse,
    trx: db.KnexReadWriteTransaction
) {
    let shouldInherit: boolean | undefined
    if (req.query.inheritance) {
        shouldInherit = req.query.inheritance === "enable"
    }
    // optional caller-supplied config UUID, e.g. chart-sync carrying a chart's
    // identity from staging to production
    const rawChartConfigId = req.query.configId as string | undefined
    const chartConfigId =
        rawChartConfigId === undefined
            ? undefined
            : normalizeChartConfigId(rawChartConfigId)

    try {
        const { chartId } = await saveGrapher(trx, {
            user: res.locals.user,
            newConfig: omitIgnoredIsPublished(req.body, "new chart"),
            shouldInherit,
            chartConfigId,
        })

        return { success: true, chartId: chartId }
    } catch (err) {
        return {
            success: false,
            error: {
                message: String(err),
                status: err instanceof JsonError ? err.status : 500,
            },
        }
    }
}

export async function setChartTagsHandler(
    req: Request,
    res: HandlerResponse,
    trx: db.KnexReadWriteTransaction
) {
    const chartId = await expectChartId(trx, req.params.chartId)

    await setChartTags(trx, chartId, req.body.tags, res.locals.user.id)

    return { success: true }
}

export async function updateChart(
    req: Request,
    res: HandlerResponse,
    trx: db.KnexReadWriteTransaction
) {
    let shouldInherit: boolean | undefined
    if (req.query.inheritance) {
        shouldInherit = req.query.inheritance === "enable"
    }

    const existingChart = await expectChartRowById(trx, req.params.chartId)

    try {
        const { chartId, savedPatch } = await saveGrapher(trx, {
            user: res.locals.user,
            newConfig: omitIgnoredIsPublished(
                req.body,
                `chart ${existingChart.id}`
            ),
            existingChart: {
                config: existingChart.config,
                published: existingChart.published,
            },
            shouldInherit,
        })

        const logs = await getLogsByChartId(trx, existingChart.id)
        return {
            success: true,
            chartId,
            savedPatch,
            newLog: logs[0],
        }
    } catch (err) {
        return {
            success: false,
            error: { message: String(err), status: 500 },
        }
    }
}

/** Inserts one `chart_dimensions` row per dimension and returns their ids */
async function insertChartDimensions(
    trx: db.KnexReadWriteTransaction,
    chartId: number,
    fullConfig: GrapherInterface
): Promise<number[]> {
    const insertedIds: number[] = []
    for (const [i, dim] of (fullConfig.dimensions ?? []).entries()) {
        const { insertId } = await db.knexRawInsert(
            trx,
            `INSERT INTO chart_dimensions (chartId, variableId, property, \`order\`) VALUES (?, ?, ?, ?)`,
            [chartId, dim.variableId, dim.property, i]
        )
        insertedIds.push(insertId)
    }
    return insertedIds
}

/** Replaces the chart's `chart_dimensions` rows with the dimensions of its config */
async function replaceChartDimensions(
    trx: db.KnexReadWriteTransaction,
    chartId: number,
    fullConfig: GrapherInterface
): Promise<void> {
    // Insert the new rows before the SELECT ... FOR UPDATE below. When that
    // SELECT finds no rows, MySQL locks the empty slot where the rows would
    // go instead. Two saves can hold that lock at the same time, and then
    // neither can insert until the other finishes, which is a deadlock.
    const insertedIds = await insertChartDimensions(trx, chartId, fullConfig)
    const rows = await db.knexRaw<{ id: number }>(
        trx,
        `SELECT id FROM chart_dimensions WHERE chartId = ? FOR UPDATE`,
        [chartId]
    )
    const staleIds = rows
        .map((row) => row.id)
        .filter((id) => !insertedIds.includes(id))
    // Delete by id only. If the WHERE also checks chartId, MySQL may walk
    // the primary key index instead and lock rows of other charts on the way.
    if (staleIds.length > 0)
        await db.knexRaw(trx, `DELETE FROM chart_dimensions WHERE id IN (?)`, [
            staleIds,
        ])
}

const chartPatchBodySchema = z.object({
    published: z.boolean().optional(),
    forceDatapage: z.boolean().optional(),
})

export async function patchChart(
    req: Request,
    res: HandlerResponse,
    trx: db.KnexReadWriteTransaction
) {
    const parseResult = chartPatchBodySchema.safeParse(req.body)
    if (!parseResult.success) {
        throw new JsonError(
            `Invalid request: ${parseResult.error.message}`,
            400
        )
    }
    const { published, forceDatapage } = parseResult.data
    if (published === undefined && forceDatapage === undefined) {
        throw new JsonError(
            "Expected published or forceDatapage in the request body",
            400
        )
    }

    const chartId = await expectChartId(trx, req.params.chartId)
    const { config: chart, published: isPublished } = await expectChartRowById(
        trx,
        chartId
    )
    const user = res.locals.user

    const forceDatapageChanged =
        forceDatapage !== undefined &&
        forceDatapage !== (await getForceDatapageByChartId(trx, chartId))
    if (forceDatapageChanged)
        await setChartForceDatapage(trx, chartId, forceDatapage, user)

    const publicationChanged =
        published !== undefined && published !== isPublished
    if (publicationChanged)
        await setChartPublished(trx, chartId, chart, published, user)
    else if (forceDatapageChanged && isPublished)
        enqueueDeployChange(user, `Updating chart ${chart.slug}`)

    return { success: true }
}

/**
 * Refresh `chart_dimensions` and the chart's grapher_config in R2 (both the
 * UUID-keyed object and, if published, the slug-keyed object).
 */
async function refreshChartDimensionsAndR2(
    trx: db.KnexReadWriteTransaction,
    chartId: number,
    chartConfigId: string,
    fullConfig: GrapherInterface,
    published: boolean
): Promise<void> {
    await replaceChartDimensions(trx, chartId, fullConfig)
    await retrieveChartConfigFromDbAndSaveToR2(trx, chartConfigId)
    if (published && fullConfig.slug) {
        await retrieveChartConfigFromDbAndSaveToR2(trx, chartConfigId, {
            directory: R2GrapherConfigDirectory.publishedGrapherBySlug,
            filename: `${fullConfig.slug}.json`,
        })
    }
}

async function insertChartRevision(
    trx: db.KnexReadWriteTransaction,
    {
        chartId,
        userId,
        patchConfig,
        createdAt,
    }: {
        chartId: number
        userId: number
        patchConfig: GrapherInterface
        createdAt: Date
    }
): Promise<void> {
    const chartRevisionLog = {
        chartId,
        userId,
        config: serializeChartConfig(patchConfig),
        createdAt,
        updatedAt: createdAt,
    } satisfies DbInsertChartRevision
    await db.knexRaw(
        trx,
        `INSERT INTO chart_revisions (chartId, userId, config, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?)`,
        [
            chartRevisionLog.chartId,
            chartRevisionLog.userId,
            chartRevisionLog.config,
            chartRevisionLog.createdAt,
            chartRevisionLog.updatedAt,
        ]
    )
}

async function assertCatalogPathAvailable(
    trx: db.KnexReadonlyTransaction,
    catalogPath: string | null,
    chartId?: number
): Promise<void> {
    if (!catalogPath) return

    const conflictingChart = await db.knexRawFirst<Pick<DbPlainChart, "id">>(
        trx,
        `-- sql
            SELECT id
            FROM charts
            WHERE etlConfigCatalogPath = ?
            ${chartId === undefined ? "" : "AND id != ?"}
        `,
        chartId === undefined ? [catalogPath] : [catalogPath, chartId]
    )
    if (!conflictingChart) return

    const newOwner = chartId === undefined ? "a new chart" : `chart ${chartId}`
    throw new JsonError(
        `Catalog path '${catalogPath}' is already used by chart ${conflictingChart.id}; ` +
            `refusing to assign it to ${newOwner} too.`,
        409
    )
}

/**
 * Inserts or updates a chart's ETL-authored grapher config, addressed by the
 * chart's config UUID (`charts.configId`) — the chart's stable identity — and
 * with upsert semantics: if no chart with the given config UUID exists yet, a
 * minimal draft chart is created that carries the caller-supplied UUID as its
 * identity, and the ETL config layer is attached to it.
 *
 * The ETL-authored config lives in its own `chart_configs` row, reached via
 * `charts.patchConfigIdETL`. It's a layer between the indicator's config
 * (`variables.patchConfigIdETL`) and the chart's admin-authored patch
 * (`charts.patchConfigId`). ETL writes only to its own row; admin writes only
 * to the patch row. The rendered config (`charts.configId`) is
 * `merge(indicator config, etlConfig, patch)`.
 *
 * On each call the existing patch is re-diffed against the new parent stack, so
 * redundant patch entries are stripped and future ETL changes to those fields
 * propagate instead of being masked. The new chart's admin patch starts out (almost) empty, so the ETL
 * layer owns all rendered fields from birth and only genuine admin edits ever
 * end up in the patch. The one exception is `slug`: identity/publishing keys
 * are deliberately excluded from inheritance, so the slug is copied into the
 * patch at creation (matching admin-created charts). Created charts are
 * drafts — publishing stays an admin act via the regular chart API.
 */
export async function upsertEtlConfigByChartConfigId(
    req: Request,
    res: HandlerResponse,
    trx: db.KnexReadWriteTransaction
) {
    const chartConfigId = normalizeChartConfigId(req.params.chartConfigId)

    const catalogPath = (req.query.catalogPath as string | undefined) ?? null
    if (catalogPath !== null && !isValidCatalogPath(catalogPath)) {
        throw new JsonError(`Invalid chart catalog path ${catalogPath}`)
    }

    const etlConfig = ingestGrapherConfig(req.body)

    const existingChartId = await getChartIdByConfigId(trx, chartConfigId)
    const created = existingChartId === undefined

    // Check before creating a chart because saveGrapher uploads the initial
    // rendered config to R2. A later catalog-path conflict would roll back the
    // database transaction but leave that external object behind.
    if (created) {
        await assertCatalogPathAvailable(trx, catalogPath)
    }

    const chartId =
        existingChartId ??
        (
            await saveGrapher(trx, {
                user: res.locals.user,
                newConfig: {
                    $schema: defaultGrapherConfig.$schema,
                    slug: etlConfig.slug,
                },
                chartConfigId,
            })
        ).chartId

    const result = await upsertEtlConfigForChart(
        trx,
        res.locals.user,
        chartId,
        etlConfig,
        catalogPath
    )
    return { ...result, chartId, created }
}

async function upsertEtlConfigForChart(
    trx: db.KnexReadWriteTransaction,
    user: DbPlainUser,
    chartId: number,
    etlConfig: GrapherInterface,
    catalogPath: string | null
) {
    const row = await db.knexRawFirst<
        Pick<
            DbPlainChart,
            | "configId"
            | "patchConfigId"
            | "patchConfigIdETL"
            | "isInheritanceEnabled"
            | "etlConfigCatalogPath"
            | "published"
        > & { patch: string; full: string }
    >(
        trx,
        `-- sql
            SELECT
                c.configId,
                c.patchConfigId,
                c.patchConfigIdETL,
                c.isInheritanceEnabled,
                c.published,
                c.etlConfigCatalogPath,
                cc_patch.config AS patch,
                cc.config AS full
            FROM charts c
            JOIN chart_configs cc ON cc.id = c.configId
            JOIN chart_configs cc_patch ON cc_patch.id = c.patchConfigId
            WHERE c.id = ?
        `,
        [chartId]
    )

    if (!row) {
        throw new JsonError(`Chart with id ${chartId} not found`, 404)
    }

    // A chart's identity is its config UUID, which never changes.
    // `etlConfigCatalogPath` records which ETL step currently owns the chart,
    // and that can legitimately
    // change — a step gets renamed or moved — so a push carrying a different
    // path than we've recorded simply updates it. It stays useful to the ETL as
    // a sanity check on whether a chart has already been adopted, not as an
    // identifier to resolve charts by.
    //
    // The one thing still worth refusing is handing a path to a second chart:
    // `charts.etlConfigCatalogPath` has a unique index, and checking turns a raw
    // duplicate-key failure into a clear error before any other writes happen.
    if (row.etlConfigCatalogPath !== catalogPath) {
        await assertCatalogPathAvailable(trx, catalogPath, chartId)
    }

    const existingPatch = parseAndMigrateChartConfig(row.patch)
    const existingFull = parseAndMigrateChartConfig(row.full)

    // Look up the chart's parent indicator (only if inheritance is enabled),
    // resolving it from the dimensions the chart will plot *after* this push:
    // the admin's override if the patch carries one (patch is the top merge
    // layer, so it wins), else the incoming ETL config's. Resolving from the
    // pre-push config would, on a dataset re-version, leave the chart
    // inheriting the old indicator's fields (title, subtitle, note) while
    // plotting the new one — and nothing later recomputes it. These are the
    // only two layers that can supply `dimensions` (indicator-level configs
    // never carry them), so there is nothing further to fall back to.
    const parent = row.isInheritanceEnabled
        ? await getParentByChartConfig(trx, {
              dimensions: existingPatch.dimensions ?? etlConfig.dimensions,
              chartTypes: existingPatch.chartTypes ?? etlConfig.chartTypes,
          })
        : undefined

    const newParentStack = mergeGrapherConfigs(parent?.config ?? {}, etlConfig)

    // Recompute the admin patch against the new parent stack: fields that the
    // ETL layer has adopted fall through and stop being pinned in the patch,
    // and only genuine admin overrides survive.
    const newPatch = diffGrapherConfigs(existingPatch, newParentStack)

    // Does this push actually change the rendered chart? Compare the recomputed
    // full config against the stored one, ignoring `version`/`id` (which always
    // differ). If nothing changed, we skip the version bump, the R2 re-upload
    // and the static build — so a no-op re-push (e.g. `--force`, a routine data
    // refresh, or a bulk ETL run) doesn't churn the chart's history.
    const recomputedFull = mergeGrapherConfigs(newParentStack, newPatch)
    const fullChanged = !_.isEqual(
        _.omit(recomputedFull, ["version", "id"]),
        _.omit(existingFull, ["version", "id"])
    )

    const now = new Date()

    // Always keep the ETL-authored config in its own chart_configs row (reached
    // via charts.patchConfigIdETL), so the stored layers stay accurate. This
    // row is an authored layer — never uploaded to R2; only the chart's
    // rendered config (charts.configId) is served.
    if (row.patchConfigIdETL) {
        await updateChartConfig(trx, {
            configId: row.patchConfigIdETL,
            config: etlConfig,
            updatedAt: now,
        })
    } else {
        const etlConfigId = await insertChartConfig(trx, {
            config: etlConfig,
            createdAt: now,
            updatedAt: now,
        })
        await db.knexRaw(
            trx,
            `-- sql
                UPDATE charts
                SET
                    patchConfigIdETL = ?,
                    etlConfigCatalogPath = COALESCE(?, etlConfigCatalogPath),
                    updatedAt = ?
                WHERE id = ?
            `,
            [etlConfigId, catalogPath, now, chartId]
        )
    }

    // Nothing the reader sees changed → don't bump `version`, re-upload to R2,
    // or rebuild. But two things may still need persisting, neither of which
    // affects the rendered chart:
    //   - The rediffed patch. An ETL push can move a field out of the admin
    //     patch into the ETL layer (e.g. ETL adopting a `title` that was an
    //     admin override): `full` is identical, but if we don't store the
    //     reduced patch, that stale entry would mask future ETL updates to a
    //     field ETL now owns.
    //   - A new or changed catalog path, which still needs writing onto a
    //     chart that already has a `patchConfigIdETL` (the
    //     `etlConfigCatalogPath` writes below this point would otherwise be
    //     skipped).
    if (!fullChanged) {
        const patchChanged = !_.isEqual(newPatch, existingPatch)
        // Compare the incoming path against the stored one rather than just
        // testing for its presence: the ETL sends `catalogPath` on every push,
        // so `catalogPath` alone is always truthy and would make us write —
        // and move `charts.updatedAt` — on every no-op re-push. chart-diff
        // reads `charts.updatedAt` to decide whether a chart was edited in
        // production after a staging server was created, so that churn shows
        // up there as conflicts nobody caused.
        const catalogPathChanged =
            catalogPath !== null && catalogPath !== row.etlConfigCatalogPath
        if (patchChanged || catalogPathChanged) {
            await db.knexRaw(
                trx,
                `-- sql
                    UPDATE chart_configs cc
                    JOIN charts c ON c.patchConfigId = cc.id
                    SET
                        cc.config = ?,
                        cc.updatedAt = ?,
                        c.etlConfigCatalogPath = COALESCE(
                            ?, c.etlConfigCatalogPath
                        ),
                        c.updatedAt = ?
                    WHERE c.id = ?
                `,
                [serializeChartConfig(newPatch), now, catalogPath, now, chartId]
            )
        }
        return { success: true, etlConfig, patch: newPatch }
    }

    // The rendered chart changed — record it: bump version, rewrite the main
    // config row, refresh R2, and trigger a build if published.
    const newVersion = (existingFull.version ?? 0) + 1
    newPatch.version = newVersion
    const newFullConfig: GrapherInterface = {
        ...recomputedFull,
        id: chartId,
        version: newVersion,
    }

    await db.knexRaw(
        trx,
        `-- sql
            UPDATE chart_configs cc
            JOIN charts c ON c.configId = cc.id
            JOIN chart_configs cc_patch ON cc_patch.id = c.patchConfigId
            SET
                cc_patch.config = ?,
                cc_patch.updatedAt = ?,
                cc.config = ?,
                cc.updatedAt = ?,
                c.updatedAt = ?,
                c.lastEditedAt = ?,
                c.lastEditedByUserId = ?,
                c.etlConfigCatalogPath = COALESCE(?, c.etlConfigCatalogPath)
            WHERE c.id = ?
        `,
        [
            serializeChartConfig(newPatch),
            now,
            serializeChartConfig(newFullConfig),
            now,
            now,
            now,
            user.id,
            catalogPath,
            chartId,
        ]
    )

    await refreshChartDimensionsAndR2(
        trx,
        chartId,
        row.configId,
        newFullConfig,
        Boolean(row.published)
    )

    if (row.published) {
        enqueueDeployChange(user, `Updating ETL config for chart ${chartId}`)
    }

    await enqueueExplorerRefreshJobsForDependencies(trx, {
        chartIds: [chartId],
    })

    return { success: true, etlConfig, patch: newPatch }
}

/**
 * Detaches the chart from ETL: clears its ETL-authored grapher config.
 *
 * Detaching is render-neutral. The chart's current rendered config is
 * re-diffed against the remaining parent (the indicator's config, if
 * inheritance is on) and stored as the new patch: fields matching the
 * indicator's config stay inherited, everything else — in particular the
 * grapher `dimensions`, which an ETL-managed chart's patch inherits from the
 * ETL layer rather than carrying itself — becomes a regular admin override.
 * Rebuilding from the leftover layers instead would silently drop those
 * dimensions and blank the chart.
 */
export async function deleteChartsChartIdEtlConfig(
    req: Request,
    res: HandlerResponse,
    trx: db.KnexReadWriteTransaction
) {
    const chartId = await expectChartId(trx, req.params.chartId)

    const row = await db.knexRawFirst<
        Pick<
            DbPlainChart,
            | "configId"
            | "patchConfigId"
            | "patchConfigIdETL"
            | "isInheritanceEnabled"
            | "published"
        > & { patch: string; full: string }
    >(
        trx,
        `-- sql
            SELECT
                c.configId,
                c.patchConfigId,
                c.patchConfigIdETL,
                c.isInheritanceEnabled,
                c.published,
                cc_patch.config AS patch,
                cc.config AS full
            FROM charts c
            JOIN chart_configs cc ON cc.id = c.configId
            JOIN chart_configs cc_patch ON cc_patch.id = c.patchConfigId
            WHERE c.id = ?
        `,
        [chartId]
    )

    if (!row) {
        throw new JsonError(`Chart with id ${chartId} not found`, 404)
    }

    // no-op if the chart doesn't have an ETL config
    if (!row.patchConfigIdETL) return { success: true }

    const existingPatch = parseAndMigrateChartConfig(row.patch)
    const existingFull = parseAndMigrateChartConfig(row.full)

    const parent = row.isInheritanceEnabled
        ? await getParentByChartConfig(trx, existingFull)
        : undefined

    const newParentStack = parent?.config ?? {}

    // Re-diff the chart's current rendered config (not its patch) against the
    // remaining parent, so the departing ETL layer's contributions move into
    // the patch instead of vanishing. See the function docstring.
    const newPatch = diffGrapherConfigs(existingFull, newParentStack)

    const recomputedFull = mergeGrapherConfigs(newParentStack, newPatch)
    const fullChanged = !_.isEqual(
        _.omit(recomputedFull, ["version", "id"]),
        _.omit(existingFull, ["version", "id"])
    )

    const now = new Date()

    // Always remove the ETL layer: clear the pointer first, then delete the
    // now-orphaned ETL config row (the FK is ON DELETE RESTRICT, so the pointer
    // has to go first).
    const etlConfigId = row.patchConfigIdETL
    await db.knexRaw(
        trx,
        `UPDATE charts SET patchConfigIdETL = NULL, etlConfigCatalogPath = NULL, updatedAt = ? WHERE id = ?`,
        [now, chartId]
    )
    await db.knexRaw(trx, `DELETE FROM chart_configs WHERE id = ?`, [
        etlConfigId,
    ])

    // A render-neutral detach is the normal case → no version bump, R2
    // re-upload or rebuild. But the patch must still be persisted: it just
    // absorbed the departed ETL layer's fields (notably the grapher
    // `dimensions`), and without it the chart would lose them on its next
    // recompute.
    if (!fullChanged) {
        if (!_.isEqual(newPatch, existingPatch)) {
            await db.knexRaw(
                trx,
                `-- sql
                    UPDATE chart_configs cc
                    JOIN charts c ON c.patchConfigId = cc.id
                    SET cc.config = ?, cc.updatedAt = ?, c.updatedAt = ?
                    WHERE c.id = ?
                `,
                [serializeChartConfig(newPatch), now, now, chartId]
            )
        }
        return { success: true, patch: newPatch }
    }

    const newVersion = (existingFull.version ?? 0) + 1
    newPatch.version = newVersion
    const newFullConfig: GrapherInterface = {
        ...recomputedFull,
        id: chartId,
        version: newVersion,
    }

    // Update the chart's rendered and patch config rows with the recomputed
    // full/patch.
    await db.knexRaw(
        trx,
        `-- sql
            UPDATE chart_configs cc
            JOIN charts c ON c.configId = cc.id
            JOIN chart_configs cc_patch ON cc_patch.id = c.patchConfigId
            SET
                cc_patch.config = ?,
                cc_patch.updatedAt = ?,
                cc.config = ?,
                cc.updatedAt = ?,
                c.updatedAt = ?,
                c.lastEditedAt = ?,
                c.lastEditedByUserId = ?
            WHERE c.id = ?
        `,
        [
            serializeChartConfig(newPatch),
            now,
            serializeChartConfig(newFullConfig),
            now,
            now,
            now,
            res.locals.user.id,
            chartId,
        ]
    )

    await refreshChartDimensionsAndR2(
        trx,
        chartId,
        row.configId,
        newFullConfig,
        Boolean(row.published)
    )

    if (row.published) {
        enqueueDeployChange(
            res.locals.user,
            `Clearing ETL config for chart ${chartId}`
        )
    }

    return { success: true, patch: newPatch }
}

export async function deleteChart(
    req: Request,
    res: HandlerResponse,
    trx: db.KnexReadWriteTransaction
) {
    const { config: chart, published } = await expectChartRowById(
        trx,
        req.params.chartId
    )
    if (chart.id) {
        // Narrative charts don't block deletion; they're deleted along with it
        const otherReferences = _.omit(
            await getReferencesByChartId(chart.id, trx),
            "narrativeCharts"
        )
        const inUse = Object.entries(otherReferences)
            .filter(([, refs]) => refs.length > 0)
            .map(([kind, refs]) => `${kind} (${refs.length})`)
        if (inUse.length) {
            throw new JsonError(
                `Cannot delete chart in-use in the following places: ${inUse.join(", ")}`
            )
        }
        await deleteNarrativeCharts(
            trx,
            await trx<DbPlainNarrativeChart>(NarrativeChartsTableName)
                .select("id", "name", "chartConfigId", "patchConfigId")
                .where({ parentChartId: chart.id })
        )
    }

    await db.knexRaw(trx, `DELETE FROM chart_dimensions WHERE chartId=?`, [
        chart.id,
    ])
    await db.knexRaw(trx, `DELETE FROM chart_slug_redirects WHERE chart_id=?`, [
        chart.id,
    ])

    const chartRow = await db.knexRawFirst<
        Pick<DbPlainChart, "configId" | "patchConfigId" | "patchConfigIdETL">
    >(
        trx,
        `SELECT configId, patchConfigId, patchConfigIdETL FROM charts WHERE id = ?`,
        [chart.id]
    )
    if (!chartRow)
        throw new JsonError(`No chart config found for id ${chart.id}`, 404)

    // Delete the chart first (the referencing side of all three config FKs),
    // then its config rows. The ETL config row, if any, is the chart's own and
    // isn't shared, so it's safe to drop.
    await db.knexRaw(trx, `DELETE FROM charts WHERE id=?`, [chart.id])
    await deleteChartConfigPairFromDbAndR2(trx, chartRow)
    if (chartRow.patchConfigIdETL) {
        await db.knexRaw(trx, `DELETE FROM chart_configs WHERE id=?`, [
            chartRow.patchConfigIdETL,
        ])
    }

    if (published) {
        await deleteGrapherConfigFromR2(
            R2GrapherConfigDirectory.publishedGrapherBySlug,
            `${chart.slug}.json`
        )
        // Last, so the transaction commits right after the request
        enqueueDeployChange(res.locals.user, `Deleting chart ${chart.slug}`)
    }

    return { success: true }
}

/**
 * Generate a preview of Algolia index records for a chart.
 * Returns the records that would be created when indexing this chart.
 */
export async function getChartRecordsJson(
    req: Request,
    _res: HandlerResponse,
    trx: db.KnexReadonlyTransaction
) {
    const chartId = await expectChartId(trx, req.params.chartId)
    const records = await getChartsRecords(trx, { chartIds: [chartId] })
    return { records }
}
