import * as _ from "lodash-es"

import {
    ChartConfigsTableName,
    DbEnrichedMultiDimDataPage,
    DbPlainMultiDimDataPage,
    DbPlainMultiDimXChartConfig,
    DbPlainNarrativeChart,
    DbRawChartConfig,
    IndicatorConfig,
    IndicatorEntryBeforePreProcessing,
    IndicatorsBeforePreProcessing,
    JsonError,
    MultiDimDataPageConfigEnriched,
    MultiDimDataPageConfigPreProcessed,
    MultiDimDataPageConfigRaw,
    MultiDimDataPagesTableName,
    MultiDimDimensionChoices,
    MultiDimRedirectsTableName,
    MultiDimXChartConfigsTableName,
    MultiDimViewDimensionsTableName,
    NarrativeChartsTableName,
    R2GrapherConfigDirectory,
    View,
} from "@ourworldindata/types"
import {
    mergeGrapherConfigs,
    dimensionsToViewId,
    slugify,
    validateMultiDimViewDimensions,
} from "@ourworldindata/utils"
import * as db from "../db/db.js"
import { logErrorAndMaybeCaptureInSentry } from "../serverUtils/errorLog.js"
import {
    buildMdimViewPatchConfig,
    getMdimViewConfigWithSchema,
    upsertMultiDimDataPage,
} from "../db/model/MultiDimDataPage.js"
import {
    assertValidGrapherConfig,
    ingestGrapherConfig,
} from "../db/grapherConfigValidation.js"
import { upsertMultiDimXChartConfigs } from "../db/model/MultiDimXChartConfigs.js"
import {
    getIndicatorChartConfigs,
    getIndicatorIdsByCatalogPath,
} from "../db/model/Variable.js"
import {
    deleteGrapherConfigFromR2,
    deleteGrapherConfigsFromR2ByUuid,
    saveMultiDimConfigToR2,
} from "../serverUtils/r2/chartConfigR2Helpers.js"
import {
    saveNewChartConfigInDbAndR2,
    updateChartConfigInDbAndR2,
} from "./chartConfigHelpers.js"

function catalogPathFromIndicatorEntry(
    entry: IndicatorEntryBeforePreProcessing
): string | undefined {
    if (typeof entry === "string") return entry
    if (typeof entry === "object" && "catalogPath" in entry) {
        return entry.catalogPath
    }
    return undefined
}

function getAllCatalogPaths(views: View<IndicatorsBeforePreProcessing>[]) {
    const paths = []
    for (const view of views) {
        const { y, x, size, color, map } = view.indicators
        if (y) {
            if (Array.isArray(y)) {
                paths.push(...y.map(catalogPathFromIndicatorEntry))
            } else {
                paths.push(catalogPathFromIndicatorEntry(y))
            }
        }
        for (const entry of [x, size, color, map]) {
            if (entry) paths.push(catalogPathFromIndicatorEntry(entry))
        }
    }
    return paths.filter((path) => path !== undefined)
}

async function resolveMultiDimDataPageCatalogPathsToIndicatorIds(
    knex: db.KnexReadonlyTransaction,
    rawConfig: MultiDimDataPageConfigRaw
): Promise<MultiDimDataPageConfigPreProcessed> {
    const allCatalogPaths = getAllCatalogPaths(rawConfig.views)

    const catalogPathToIndicatorIdMap = await getIndicatorIdsByCatalogPath(
        allCatalogPaths,
        knex
    )

    const missingCatalogPaths = new Set(
        allCatalogPaths.filter(
            (indicator) => !catalogPathToIndicatorIdMap.has(indicator)
        )
    )

    if (missingCatalogPaths.size > 0) {
        throw new Error(
            `Could not find the following catalog paths for MDD ${rawConfig.title} in the database: ${Array.from(
                missingCatalogPaths
            ).join(", ")}`
        )
    }

    function resolveSingleField(
        indicator?: IndicatorEntryBeforePreProcessing
    ): IndicatorConfig | undefined {
        if (typeof indicator === "number") return { id: indicator }
        if (typeof indicator === "string") {
            const id = catalogPathToIndicatorIdMap.get(indicator)
            return id ? { id } : undefined
        }
        if (typeof indicator === "object") {
            if ("id" in indicator) return indicator
            if ("catalogPath" in indicator) {
                const id = catalogPathToIndicatorIdMap.get(
                    indicator.catalogPath
                )
                return id ? { ...indicator, id } : undefined
            }
        }
        return undefined
    }

    function resolveSingleOrArrayField(
        indicator:
            | IndicatorEntryBeforePreProcessing
            | IndicatorEntryBeforePreProcessing[]
    ) {
        const indicatorIds = []
        if (Array.isArray(indicator)) {
            for (const item of indicator) {
                const resolved = resolveSingleField(item)
                if (resolved) indicatorIds.push(resolved)
            }
        } else {
            const resolved = resolveSingleField(indicator)
            if (resolved) indicatorIds.push(resolved)
        }
        return indicatorIds
    }

    return {
        ...rawConfig,
        views: rawConfig.views.map((view) => ({
            ...view,
            indicators: {
                y: resolveSingleOrArrayField(view.indicators.y),
                x: resolveSingleField(view.indicators.x),
                size: resolveSingleField(view.indicators.size),
                color: resolveSingleField(view.indicators.color),
                map: resolveSingleField(view.indicators.map),
            },
        })),
    }
}

type ExistingView = Pick<
    DbPlainMultiDimXChartConfig,
    "id" | "viewId" | "chartConfigId" | "variableId"
> & {
    dimensions?: MultiDimDimensionChoices
}

async function getExistingViewsByViewId(
    knex: db.KnexReadonlyTransaction,
    catalogPath: string
): Promise<Map<string, ExistingView>> {
    const rows = await db.knexRaw<
        Pick<
            DbPlainMultiDimXChartConfig,
            "id" | "viewId" | "chartConfigId" | "variableId"
        > & { dimensions: string | null }
    >(
        knex,
        `-- sql
        SELECT
            mdxcc.id,
            mdxcc.viewId,
            mdxcc.chartConfigId,
            mdxcc.variableId,
            mdvd.dimensions
        FROM multi_dim_x_chart_configs mdxcc
        JOIN multi_dim_data_pages mddp ON mddp.id = mdxcc.multiDimId
        LEFT JOIN multi_dim_view_dimensions mdvd
            ON mdvd.chartConfigId = mdxcc.chartConfigId
        WHERE mddp.catalogPath = ?`,
        [catalogPath]
    )
    return new Map(
        rows.map(({ id, viewId, chartConfigId, variableId, dimensions }) => [
            viewId,
            {
                id,
                viewId,
                chartConfigId,
                variableId,
                dimensions: dimensions
                    ? (JSON.parse(dimensions) as MultiDimDimensionChoices)
                    : undefined,
            },
        ])
    )
}

function normalizeDimensionToken(value: string): string {
    return slugify(value).toLowerCase()
}

function viewOnlyLostDimensionsToNull(
    existingDimensions: MultiDimDimensionChoices,
    newDimensions: MultiDimDimensionChoices
): boolean {
    const existingNonNull = new Map<string, string>()
    for (const [key, value] of Object.entries(existingDimensions)) {
        if (value !== null && value !== undefined) {
            existingNonNull.set(
                normalizeDimensionToken(key),
                normalizeDimensionToken(value)
            )
        }
    }

    const newNonNull = new Map<string, string>()
    const newNullKeys = new Set<string>()
    for (const [key, value] of Object.entries(newDimensions)) {
        const normalizedKey = normalizeDimensionToken(key)
        if (value === null || value === undefined) {
            newNullKeys.add(normalizedKey)
        } else {
            newNonNull.set(normalizedKey, normalizeDimensionToken(value))
        }
    }

    if (newNullKeys.size === 0 || existingNonNull.size <= newNonNull.size) {
        return false
    }

    for (const [key, value] of newNonNull) {
        if (existingNonNull.get(key) !== value) return false
    }

    for (const key of existingNonNull.keys()) {
        if (!newNonNull.has(key) && !newNullKeys.has(key)) return false
    }

    return true
}

/**
 * Matches incoming views to existing views: first by exact viewId, then by a
 * strict 1-to-1 fallback for views whose only change is one or more dimensions
 * becoming null (e.g. migrating a placeholder choice like "nan" to null).
 */
export function matchViewsToExisting<
    TExisting extends Pick<ExistingView, "chartConfigId" | "dimensions">,
>(
    views: Array<{ dimensions: MultiDimDimensionChoices }>,
    existingViews: Map<string, TExisting>
): Map<string, TExisting> {
    const matched = new Map<string, TExisting>()
    const claimedExistingIds = new Set<string>()
    const unmatchedIncoming: Array<{
        viewId: string
        dimensions: MultiDimDimensionChoices
    }> = []

    for (const view of views) {
        const viewId = dimensionsToViewId(view.dimensions)
        const existing = existingViews.get(viewId)
        if (existing) {
            matched.set(viewId, existing)
            claimedExistingIds.add(existing.chartConfigId)
        } else {
            unmatchedIncoming.push({ viewId, dimensions: view.dimensions })
        }
    }

    const unmatchedExisting = Array.from(existingViews.values()).filter(
        (existing) =>
            !claimedExistingIds.has(existing.chartConfigId) &&
            existing.dimensions !== undefined
    )
    if (unmatchedIncoming.length > 0 && unmatchedExisting.length > 0) {
        const candidates: Array<{ viewId: string; existing: TExisting }> = []
        const incomingMatchCount = new Map<string, number>()
        const existingMatchCount = new Map<string, number>()

        for (const incoming of unmatchedIncoming) {
            for (const existing of unmatchedExisting) {
                if (
                    viewOnlyLostDimensionsToNull(
                        existing.dimensions!,
                        incoming.dimensions
                    )
                ) {
                    candidates.push({ viewId: incoming.viewId, existing })
                    incomingMatchCount.set(
                        incoming.viewId,
                        (incomingMatchCount.get(incoming.viewId) ?? 0) + 1
                    )
                    existingMatchCount.set(
                        existing.chartConfigId,
                        (existingMatchCount.get(existing.chartConfigId) ?? 0) +
                            1
                    )
                }
            }
        }

        for (const { viewId, existing } of candidates) {
            if (
                incomingMatchCount.get(viewId) === 1 &&
                existingMatchCount.get(existing.chartConfigId) === 1
            ) {
                matched.set(viewId, existing)
            }
        }
    }

    return matched
}

async function retrieveMultiDimConfigFromDbAndSaveToR2(
    knex: db.KnexReadonlyTransaction,
    id: number
) {
    // We need to get the full config and the md5 hash from the database instead of
    // computing our own md5 hash because MySQL normalizes JSON and our
    // client computed md5 would be different from the ones computed by and stored in R2
    const result = await knex<DbPlainMultiDimDataPage>(
        MultiDimDataPagesTableName
    )
        .select("slug", "config", "configMd5", "published")
        .where({ id })
        .first()
    const { slug, config: normalizedConfig, configMd5, published } = result!
    // Like charts, only published multi-dims are stored by slug, since the
    // site serves their config, data and images from there.
    if (slug && published) {
        await saveMultiDimConfigToR2(normalizedConfig, slug, configMd5)
    }
}

async function upsertMultiDimConfig(
    knex: db.KnexReadWriteTransaction,
    catalogPath: string,
    config: MultiDimDataPageConfigEnriched,
    userId: number | undefined
) {
    const id = await upsertMultiDimDataPage(knex, {
        catalogPath,
        config: JSON.stringify(config),
    })
    if (id === 0) {
        // There are no updates to the config, return the existing id.
        console.debug(
            `There are no changes to multi dim config catalogPath=${catalogPath}`
        )
        const result = await knex<DbPlainMultiDimDataPage>(
            MultiDimDataPagesTableName
        )
            .select("id")
            .where({ catalogPath })
            .first()
        return result!.id
    }
    // Set apart from the upsert above, so that an unchanged config pushed by
    // someone else still counts as no change
    if (userId !== undefined)
        await knex(MultiDimDataPagesTableName)
            .where({ id })
            .update({ lastEditedByUserId: userId })
    await retrieveMultiDimConfigFromDbAndSaveToR2(knex, id)
    return id
}

async function cleanUpOrphanedChartConfigs(
    knex: db.KnexReadWriteTransaction,
    orphanedViews: ExistingView[]
) {
    if (orphanedViews.length === 0) return

    const orphanedChartConfigIds = orphanedViews.map((v) => v.chartConfigId)
    const orphanedXIds = orphanedViews.map((v) => v.id)
    const viewIdByChartConfigId = new Map(
        orphanedViews.map((v) => [v.chartConfigId, v.viewId])
    )
    const viewIdByXId = new Map(orphanedViews.map((v) => [v.id, v.viewId]))

    const [redirectRefs, narrativeRefs] = await Promise.all([
        knex<{ viewConfigId: string }>(MultiDimRedirectsTableName)
            .select("viewConfigId")
            .whereIn("viewConfigId", orphanedChartConfigIds),
        knex<{ parentMultiDimXChartConfigId: number }>(NarrativeChartsTableName)
            .select("parentMultiDimXChartConfigId")
            .whereIn("parentMultiDimXChartConfigId", orphanedXIds),
    ])

    if (redirectRefs.length > 0 || narrativeRefs.length > 0) {
        const details: string[] = []
        if (redirectRefs.length > 0) {
            const viewIds = _.uniq(
                redirectRefs.map((r) =>
                    viewIdByChartConfigId.get(r.viewConfigId)
                )
            )
            details.push(
                `${redirectRefs.length} redirect(s) on view(s): ${viewIds.slice(0, 5).join(", ")}${viewIds.length > 5 ? `, … (+${viewIds.length - 5} more)` : ""}`
            )
        }
        if (narrativeRefs.length > 0) {
            const viewIds = _.uniq(
                narrativeRefs.map((r) =>
                    viewIdByXId.get(r.parentMultiDimXChartConfigId)
                )
            )
            details.push(
                `${narrativeRefs.length} narrative chart(s) on view(s): ${viewIds.slice(0, 5).join(", ")}${viewIds.length > 5 ? `, … (+${viewIds.length - 5} more)` : ""}`
            )
        }
        throw new JsonError(
            `Cannot remove multi-dim views still referenced by ${details.join(" and ")}.`,
            409
        )
    }

    await knex<DbPlainMultiDimXChartConfig>(MultiDimXChartConfigsTableName)
        .whereIn("chartConfigId", orphanedChartConfigIds)
        .delete()

    await knex<DbRawChartConfig>(ChartConfigsTableName)
        .whereIn("id", orphanedChartConfigIds)
        .delete()

    // Delete the R2 copies only once the transaction commits. Deleting them
    // inside it holds the row locks above until every R2 request finishes,
    // and a rollback after the deletes leaves the restored configs without
    // their R2 copies. An orphaned config isn't referenced anywhere, so a
    // failed delete only leaves an unused object behind and we just log it.
    knex.executionPromise.then(
        () =>
            deleteGrapherConfigsFromR2ByUuid(
                orphanedChartConfigIds,
                logErrorAndMaybeCaptureInSentry
            ),
        // A rolled-back transaction keeps the configs, so there is nothing to delete
        () => undefined
    )
}

async function stripNullDimensionsFromNarrativeCharts(
    knex: db.KnexReadWriteTransaction,
    migratedViews: Array<{
        multiDimXChartConfigId: number
        nullDimensionKeys: string[]
    }>
): Promise<void> {
    if (migratedViews.length === 0) return

    const nullKeysByParentId = new Map(
        migratedViews.map(({ multiDimXChartConfigId, nullDimensionKeys }) => [
            multiDimXChartConfigId,
            nullDimensionKeys,
        ])
    )
    const rows = await knex<DbPlainNarrativeChart>(NarrativeChartsTableName)
        .select(
            "id",
            "parentMultiDimXChartConfigId",
            "queryParamsForParentChart"
        )
        .whereIn(
            "parentMultiDimXChartConfigId",
            Array.from(nullKeysByParentId.keys())
        )

    for (const row of rows) {
        if (!row.parentMultiDimXChartConfigId || !row.queryParamsForParentChart)
            continue
        const nullKeys = nullKeysByParentId.get(
            row.parentMultiDimXChartConfigId
        )
        if (!nullKeys?.length) continue

        const queryParams = JSON.parse(row.queryParamsForParentChart) as Record<
            string,
            unknown
        >
        const hasNullKey = nullKeys.some((key) =>
            Object.hasOwn(queryParams, key)
        )
        if (!hasNullKey) continue

        await knex<DbPlainNarrativeChart>(NarrativeChartsTableName)
            .where({ id: row.id })
            .update({
                queryParamsForParentChart: JSON.stringify(
                    _.omit(queryParams, nullKeys)
                ),
            })
    }
}

export async function upsertMultiDim(
    knex: db.KnexReadWriteTransaction,
    catalogPath: string,
    rawConfig: MultiDimDataPageConfigRaw,
    userId?: number
): Promise<number> {
    // Lock the row first so concurrent writers on the same multi-dim serialize
    // instead of racing on its views (publishing and deleting do the same via
    // getMultiDimDataPageByIdForUpdate).
    await knex<DbPlainMultiDimDataPage>(MultiDimDataPagesTableName)
        .select("id")
        .where({ catalogPath })
        .forUpdate()
        .first()
    const config = await resolveMultiDimDataPageCatalogPathsToIndicatorIds(
        knex,
        rawConfig
    )
    validateViewConfigs(config)
    validateDimensionPresentations(config)
    validateViewDimensions(config)
    const indicatorConfigs = await getIndicatorChartConfigs(
        knex,
        _.uniq(config.views.map((view) => view.indicators.y[0].id))
    )
    const existingViews = await getExistingViewsByViewId(knex, catalogPath)
    const matchedExistingViews = matchViewsToExisting(
        config.views,
        existingViews
    )
    const reusedChartConfigIds = new Set<string>()

    const preparedViews = config.views.map((view) => {
        const variableId = view.indicators.y[0].id
        const patchGrapherConfig = buildMdimViewPatchConfig(config, view)
        const fullGrapherConfig = mergeGrapherConfigs(
            indicatorConfigs.get(variableId) ?? {},
            patchGrapherConfig
        )

        assertValidGrapherConfig(fullGrapherConfig)

        return { view, fullGrapherConfig }
    })

    const enrichedViews = await Promise.all(
        preparedViews.map(async ({ view, fullGrapherConfig }) => {
            const existingChartConfigId = matchedExistingViews.get(
                dimensionsToViewId(view.dimensions)
            )?.chartConfigId
            let chartConfigId
            if (existingChartConfigId) {
                chartConfigId = existingChartConfigId
                await updateChartConfigInDbAndR2(
                    knex,
                    chartConfigId,
                    fullGrapherConfig
                )
                reusedChartConfigIds.add(chartConfigId)
                console.debug(`Chart config updated id=${chartConfigId}`)
            } else {
                const result = await saveNewChartConfigInDbAndR2(
                    knex,
                    fullGrapherConfig
                )
                chartConfigId = result.chartConfigId
                console.debug(`Chart config created id=${chartConfigId}`)
            }
            // View ids are slugified, so a kept chart config can come with
            // renamed choices (e.g. `Total` -> `total`) or dimensions that
            // became null: record the view's current dimensions either way.
            // Redirects read them from here.
            await knex(MultiDimViewDimensionsTableName)
                .insert({
                    chartConfigId,
                    dimensions: JSON.stringify(view.dimensions),
                })
                .onConflict("chartConfigId")
                .merge(["dimensions"])
            return { ...view, fullConfigId: chartConfigId }
        })
    )

    const orphanedViews = existingViews
        .values()
        .filter(
            (existingView) =>
                !reusedChartConfigIds.has(existingView.chartConfigId)
        )
        .toArray()
    await cleanUpOrphanedChartConfigs(knex, orphanedViews)

    const enrichedConfig = { ...config, views: enrichedViews }
    const multiDimId = await upsertMultiDimConfig(
        knex,
        catalogPath,
        enrichedConfig,
        userId
    )
    const migratedViews: Array<{
        multiDimXChartConfigId: number
        nullDimensionKeys: string[]
    }> = []
    for (const view of enrichedConfig.views) {
        const viewId = dimensionsToViewId(view.dimensions)
        const variableId = view.indicators.y[0].id
        const existingView = matchedExistingViews.get(viewId)
        // Skip unchanged rows: each upsert takes locks that concurrent
        // upserts of other multi-dims can deadlock on.
        if (
            existingView &&
            existingView.viewId === viewId &&
            existingView.chartConfigId === view.fullConfigId &&
            existingView.variableId === variableId
        )
            continue
        if (existingView) {
            // Update in place to preserve multi_dim_x_chart_configs.id
            // (referenced by narrative_charts.parentMultiDimXChartConfigId).
            await knex<DbPlainMultiDimXChartConfig>(
                MultiDimXChartConfigsTableName
            )
                .where({ id: existingView.id })
                .update({ viewId, variableId })
            if (existingView.viewId !== viewId) {
                migratedViews.push({
                    multiDimXChartConfigId: existingView.id,
                    nullDimensionKeys: Object.entries(view.dimensions)
                        .filter(([, value]) => value === null)
                        .map(([key]) => key),
                })
            }
        } else {
            await upsertMultiDimXChartConfigs(knex, {
                multiDimId,
                viewId,
                variableId,
                chartConfigId: view.fullConfigId,
            })
        }
    }
    await stripNullDimensionsFromNarrativeCharts(knex, migratedViews)
    return multiDimId
}

/** Throws if a dimension explicitly configured as a toggle group has grouped choices */
function validateDimensionPresentations(
    config: MultiDimDataPageConfigPreProcessed
): void {
    for (const dimension of config.dimensions) {
        if (
            dimension.presentation?.type === "toggle-buttons" &&
            dimension.choices.some((choice) => choice.group)
        ) {
            throw new JsonError(
                `Dimension "${dimension.slug}" is configured as a toggle group, ` +
                    `but has grouped choices. Choice groups are only supported in dropdowns.`
            )
        }
    }
}

function validateViewDimensions(
    config: MultiDimDataPageConfigPreProcessed
): void {
    const errors = validateMultiDimViewDimensions(config)
    if (errors.length > 0) {
        const shown = errors.slice(0, 10)
        const more =
            errors.length > shown.length
                ? `\n…and ${errors.length - shown.length} more.`
                : ""
        throw new JsonError(
            `Invalid view dimensions:\n${shown.join("\n")}${more}`
        )
    }
}

/** Throws if any view config declares no schema version or fails validation */
function validateViewConfigs(config: MultiDimDataPageConfigPreProcessed): void {
    for (const view of config.views) {
        const viewConfig = getMdimViewConfigWithSchema(config, view)
        if (viewConfig) ingestGrapherConfig(viewConfig)
    }
}

export async function setMultiDimPublished(
    knex: db.KnexReadWriteTransaction,
    multiDim: DbEnrichedMultiDimDataPage,
    published: boolean,
    userId: number
) {
    await knex(MultiDimDataPagesTableName)
        .where({ id: multiDim.id })
        .update({
            published,
            lastEditedByUserId: userId,
            ...(published && {
                publishedAt: new Date(),
                publishedByUserId: userId,
            }),
        })
    if (published) {
        await retrieveMultiDimConfigFromDbAndSaveToR2(knex, multiDim.id)
    } else if (multiDim.slug) {
        await deleteGrapherConfigFromR2(
            R2GrapherConfigDirectory.multiDim,
            `${multiDim.slug}.json`
        )
    }
    return { ...multiDim, published }
}

export async function setMultiDimSlug(
    knex: db.KnexReadWriteTransaction,
    multiDim: DbEnrichedMultiDimDataPage,
    slug: string,
    userId: number
) {
    await knex(MultiDimDataPagesTableName)
        .where({ id: multiDim.id })
        .update({ slug, lastEditedByUserId: userId })
    await deleteGrapherConfigFromR2(
        R2GrapherConfigDirectory.multiDim,
        `${multiDim.slug}.json`
    )
    await retrieveMultiDimConfigFromDbAndSaveToR2(knex, multiDim.id)
    return { ...multiDim, slug }
}

/** Deletes an unpublished multi-dim together with its view chart configs.
 *  Rows in multi_dim_view_dimensions are kept, since rows there are never
 *  deleted (analytics use it to resolve chart config ids of past views). */
export async function deleteUnpublishedMultiDim(
    knex: db.KnexReadWriteTransaction,
    multiDim: DbEnrichedMultiDimDataPage
): Promise<void> {
    if (multiDim.published) {
        throw new JsonError(
            "Cannot delete a published multi-dim. Unpublish it first.",
            400
        )
    }

    const narrativeCharts = await db.knexRaw<{ name: string }>(
        knex,
        `-- sql
        SELECT nc.name
        FROM ${NarrativeChartsTableName} nc
        JOIN ${MultiDimXChartConfigsTableName} mdxcc
            ON mdxcc.id = nc.parentMultiDimXChartConfigId
        WHERE mdxcc.multiDimId = ?`,
        [multiDim.id]
    )
    if (narrativeCharts.length > 0) {
        throw new JsonError(
            `Cannot delete multi-dim: narrative charts are based on it (${narrativeCharts.map((nc) => nc.name).join(", ")}). Please delete them first.`,
            400
        )
    }

    const chartConfigIds = (
        await knex<DbPlainMultiDimXChartConfig>(MultiDimXChartConfigsTableName)
            .select("chartConfigId")
            .where({ multiDimId: multiDim.id })
    ).map((row) => row.chartConfigId)

    // Redirects only take effect once a multi-dim is published, so the ones
    // pointing to an unpublished multi-dim are inactive and can go with it.
    await knex(MultiDimRedirectsTableName)
        .where({ multiDimId: multiDim.id })
        .delete()
    await knex(MultiDimXChartConfigsTableName)
        .where({ multiDimId: multiDim.id })
        .delete()
    await knex(ChartConfigsTableName).whereIn("id", chartConfigIds).delete()
    await knex(MultiDimDataPagesTableName).where({ id: multiDim.id }).delete()

    // R2 deletions can't be rolled back, so a failure must not roll back the
    // DB deletes above: that would restore a multi-dim whose configs are
    // already partly gone from R2. A leftover config of a deleted, unpublished
    // multi-dim isn't served anywhere, so we only log the failure.
    await deleteGrapherConfigsFromR2ByUuid(
        chartConfigIds,
        logErrorAndMaybeCaptureInSentry
    )
    if (multiDim.slug) {
        await deleteGrapherConfigFromR2(
            R2GrapherConfigDirectory.multiDim,
            `${multiDim.slug}.json`
        ).catch(logErrorAndMaybeCaptureInSentry)
    }
}
