import {
    JsonError,
    DbRawVariable,
    DbRawOrigin,
    parseOriginsRow,
} from "@ourworldindata/types"
import {
    OldChartFieldList,
    oldChartFieldList,
    assignTagsForCharts,
} from "../../db/model/Chart.js"
import {
    getDatasetById,
    setTagsForDataset,
    checkDatasetVariablesInUse,
} from "../../db/model/Dataset.js"
import { attachVariableUsages } from "../../db/model/Variable.js"
import { getMinimalTagsWithMetadata } from "../../db/model/TagGraph.js"
import { expectInt } from "../../serverUtils/serverUtil.js"
import { enqueueDeployChange } from "../../baker/DeployUtils.js"
import * as db from "../../db/db.js"
import { Request } from "express"
import { HandlerResponse } from "../FunctionalRouter.js"
import {
    ApiDatasetOverview,
    ApiDatasetsResponse,
} from "../../adminShared/AdminTypes.js"

export async function getDatasets(
    req: Request,
    _res: HandlerResponse,
    trx: db.KnexReadonlyTransaction
): Promise<ApiDatasetsResponse> {
    type DatasetRow = Omit<
        ApiDatasetOverview,
        | "isPrivate"
        | "nonRedistributable"
        | "viewsPerDay"
        | "lastEditedAt"
        | "createdAt"
    > & {
        isPrivate: number
        nonRedistributable: number
        viewsPerDay: string
        lastEditedAt: Date
        createdAt: Date
    }
    const datasets = await db.knexRaw<DatasetRow>(
        trx,
        `-- sql
    WITH chart_counts AS (
        SELECT
            dc.datasetId,
            COUNT(IF(charts.published, 1, NULL)) AS numCharts,
            COUNT(IF(charts.published, NULL, 1)) AS numDraftCharts,
            SUM(COALESCE(agv.views_365d, 0)) AS views365d
        FROM (
            SELECT DISTINCT v.datasetId, cd.chartId
            FROM chart_dimensions cd
            JOIN variables v ON cd.variableId = v.id
        ) dc
        JOIN charts ON charts.id = dc.chartId
        JOIN chart_configs ON chart_configs.id = charts.configId
        LEFT JOIN analytics_grapher_views agv
            ON agv.grapher_slug = chart_configs.slug AND charts.published
            AND agv.day = (SELECT MAX(day) FROM analytics_grapher_views)
        GROUP BY dc.datasetId
    ),
    -- A view can have traffic under several slugs. Sum it before joining so
    -- each view still contributes exactly once to the dataset's chart count.
    multi_dim_traffic AS (
        SELECT view_config_id, SUM(views_365d) AS views_365d
        FROM analytics_chart_views
        WHERE type = 'multidim' AND day = (SELECT MAX(day) FROM analytics_chart_views)
        GROUP BY view_config_id
    ),
    multi_dim_counts AS (
        SELECT
            dv.datasetId,
            COUNT(IF(mdp.published = 1, 1, NULL)) AS numMultiDimViews,
            COUNT(IF(mdp.published = 1, NULL, 1)) AS numDraftMultiDimViews,
            SUM(COALESCE(acv.views_365d, 0)) AS views365d
        FROM (
            -- Like a chart, a view uses every indicator in its config, not
            -- only the y indicator it's linked to
            SELECT DISTINCT v.datasetId, mdxcc.multiDimId, mdxcc.chartConfigId
            FROM multi_dim_x_chart_configs mdxcc
            JOIN chart_configs ON chart_configs.id = mdxcc.chartConfigId
            JOIN JSON_TABLE(
                chart_configs.config,
                '$.dimensions[*]' COLUMNS (variableId INT PATH '$.variableId')
            ) jt ON jt.variableId IS NOT NULL
            JOIN variables v ON v.id = jt.variableId
        ) dv
        JOIN multi_dim_data_pages mdp ON mdp.id = dv.multiDimId
        LEFT JOIN multi_dim_traffic acv ON acv.view_config_id = dv.chartConfigId AND mdp.published = 1
        GROUP BY dv.datasetId
    ),
    indicator_counts AS (
        SELECT datasetId, COUNT(*) AS numIndicators
        FROM variables
        GROUP BY datasetId
    )
    SELECT
        ad.id,
        ad.namespace,
        ad.name,
        ad.catalogPath,
        ad.isPrivate,
        ad.nonRedistributable,
        COALESCE(cc.numCharts, 0) AS numCharts,
        COALESCE(cc.numDraftCharts, 0) AS numDraftCharts,
        COALESCE(mdc.numMultiDimViews, 0) AS numMultiDimViews,
        COALESCE(mdc.numDraftMultiDimViews, 0) AS numDraftMultiDimViews,
        ROUND((COALESCE(cc.views365d, 0) + COALESCE(mdc.views365d, 0)) / 365, 1) AS viewsPerDay,
        COALESCE(ic.numIndicators, 0) AS numIndicators,
        GREATEST(ad.dataEditedAt, ad.metadataEditedAt) AS lastEditedAt,
        IF(ad.metadataEditedAt > ad.dataEditedAt, mu.fullName, du.fullName) AS lastEditedBy,
        ad.createdAt,
        cu.fullName AS createdBy
    FROM active_datasets ad
    LEFT JOIN chart_counts cc ON ad.id = cc.datasetId
    LEFT JOIN multi_dim_counts mdc ON ad.id = mdc.datasetId
    LEFT JOIN indicator_counts ic ON ad.id = ic.datasetId
    JOIN users du ON du.id=ad.dataEditedByUserId
    JOIN users mu ON mu.id=ad.metadataEditedByUserId
    JOIN users cu ON cu.id=ad.createdByUserId
    ORDER BY lastEditedAt DESC
    `
    )

    return {
        datasets: datasets.map((dataset) => ({
            ...dataset,
            isPrivate: Boolean(dataset.isPrivate),
            nonRedistributable: Boolean(dataset.nonRedistributable),
            viewsPerDay: Number(dataset.viewsPerDay),
            lastEditedAt: dataset.lastEditedAt.toISOString(),
            createdAt: dataset.createdAt.toISOString(),
        })),
    }
}

export async function getDataset(
    req: Request,
    _res: HandlerResponse,
    trx: db.KnexReadonlyTransaction
) {
    const datasetId = expectInt(req.params.datasetId)

    const dataset = await db.knexRawFirst<Record<string, any>>(
        trx,
        `-- sql
    SELECT d.id,
        d.namespace,
        d.name,
        d.shortName,
        d.version,
        d.description,
        d.updatedAt,
        d.dataEditedAt,
        d.dataEditedByUserId,
        du.fullName AS dataEditedByUserName,
        d.metadataEditedAt,
        d.metadataEditedByUserId,
        mu.fullName AS metadataEditedByUserName,
        d.isPrivate,
        d.isArchived,
        d.nonRedistributable,
        d.updatePeriodDays
    FROM datasets AS d
    JOIN users du ON du.id=d.dataEditedByUserId
    JOIN users mu ON mu.id=d.metadataEditedByUserId
    WHERE d.id = ?
    `,
        [datasetId]
    )

    if (!dataset) throw new JsonError(`No dataset by id '${datasetId}'`, 404)

    // Per-source distinct usage counts plus the MDim and explorer slug lists
    // so the admin UI can show them in a tooltip on the usage cell. Dedup uses
    // entity ids (charts.id, multi_dim_data_pages.id) where available, since
    // drafts can have NULL slugs.
    interface VariableWithUsage extends Pick<
        DbRawVariable,
        "id" | "name" | "description" | "display" | "catalogPath"
    > {
        chartsCount?: number
        multiDimCount?: number
        explorersCount?: number
        usageCount?: number
        multiDims?: { id: number; slug: string }[]
        explorerSlugs?: string[]
    }

    const variables = await db.knexRaw<VariableWithUsage>(
        trx,
        `-- sql
        SELECT id, name, description, display, catalogPath
        FROM variables
        WHERE datasetId = ?
        `,
        [datasetId]
    )

    for (const v of variables) v.display = JSON.parse(v.display)
    await attachVariableUsages(trx, variables)

    dataset.variables = variables

    // add all origins
    const origins: DbRawOrigin[] = await db.knexRaw<DbRawOrigin>(
        trx,
        `-- sql
        SELECT DISTINCT
            o.*
        FROM
            origins_variables AS ov
            JOIN origins AS o ON ov.originId = o.id
            JOIN variables AS v ON ov.variableId = v.id
        WHERE
            v.datasetId = ?
    `,
        [datasetId]
    )

    const parsedOrigins = origins.map(parseOriginsRow)

    dataset.origins = parsedOrigins

    const sources = await db.knexRaw<{
        id: number
        name: string
        description: string
    }>(
        trx,
        `
    SELECT s.id, s.name, s.description
    FROM sources AS s
    WHERE s.datasetId = ?
    ORDER BY s.id ASC
    `,
        [datasetId]
    )

    // expand description of sources and add to dataset as variableSources
    dataset.variableSources = sources.map((s: any) => {
        return {
            id: s.id,
            name: s.name,
            ...JSON.parse(s.description),
        }
    })

    const charts = await db.knexRaw<OldChartFieldList>(
        trx,
        `-- sql
            SELECT ${oldChartFieldList}
            FROM charts
            JOIN chart_configs ON chart_configs.id = charts.configId
            JOIN chart_dimensions AS cd ON cd.chartId = charts.id
            JOIN variables AS v ON cd.variableId = v.id
            JOIN users lastEditedByUser ON lastEditedByUser.id = charts.lastEditedByUserId
            LEFT JOIN users publishedByUser ON publishedByUser.id = charts.publishedByUserId
            LEFT JOIN analytics_grapher_views agv ON (agv.grapher_slug = chart_configs.slug AND charts.published)
            LEFT JOIN chart_references_view crv ON crv.chartId = charts.id
            WHERE v.datasetId = ?
            GROUP BY charts.id, agv.views_365d, crv.narrativeChartsCount, crv.referencesCount
        `,
        [datasetId]
    )

    dataset.charts = charts

    await assignTagsForCharts(trx, charts)

    const tags = await db.knexRaw<{ id: number; name: string }>(
        trx,
        `
    SELECT t.id, t.name
    FROM tags t
    JOIN dataset_tags dt ON dt.tagId = t.id
    WHERE dt.datasetId = ?
    `,
        [datasetId]
    )
    dataset.tags = tags

    const availableTags = await getMinimalTagsWithMetadata(trx)
    dataset.availableTags = availableTags

    // Fetch explorers that use variables or charts from this dataset
    const explorers = await db.knexRaw<{
        slug: string
        title: string
        isPublished: boolean
        createdAt: string
        lastEditedAt: string
        lastEditedByUserName: string
        pageviewsPerDay: number
    }>(
        trx,
        `-- sql
            -- Compute the set of explorer slugs that contain variables from this dataset
            WITH explorer_slugs AS (
                -- Indicator-based explorers
                SELECT ev.explorerSlug AS slug
                FROM explorer_variables ev
                JOIN variables v ON v.id = ev.variableId
                WHERE v.datasetId = ?

                UNION

                -- Chart-based explorers
                SELECT ec.explorerSlug AS slug
                FROM explorer_charts ec
                JOIN chart_dimensions cd ON cd.chartId = ec.chartId
                JOIN variables v ON v.id = cd.variableId
                WHERE v.datasetId = ?
            )
            SELECT
                e.slug,
                e.config->>'$.explorerTitle' as title,
                e.isPublished,
                e.createdAt,
                e.lastEditedAt,
                u.fullName as lastEditedByUserName,
                ROUND(COALESCE(ap.views_365d, 0) / 365, 1) as pageviewsPerDay
            FROM explorers e
            JOIN explorer_slugs s ON e.slug = s.slug
            LEFT JOIN users u ON u.id = e.lastEditedByUserId
            -- analytics_pageviews has one row per url per day, so restrict to
            -- the latest day to avoid multiplying rows per explorer.
            LEFT JOIN analytics_pageviews ap
                ON ap.url = CONCAT('https://ourworldindata.org/explorers/', e.slug)
                AND ap.day = (SELECT MAX(day) FROM analytics_pageviews)
            ORDER BY pageviewsPerDay DESC
        `,
        [datasetId, datasetId]
    )
    dataset.explorers = explorers

    // Fetch multi-dimensional data pages that use variables from this dataset
    const multiDims = await db.knexRaw<{
        id: number
        slug: string
        catalogPath: string
        title: string
        titleVariant: string
        published: boolean
        createdAt: string
        updatedAt: string
        grapherViewsPerDay: number
    }>(
        trx,
        `-- sql
        SELECT
            mdp.id,
            mdp.slug,
            mdp.catalogPath,
            mdp.config->>'$.title.title' as title,
            mdp.config->>'$.title.titleVariant' as titleVariant,
            mdp.published,
            mdp.createdAt,
            mdp.updatedAt,
            ROUND(COALESCE(agv.views_365d, 0) / 365, 1) as grapherViewsPerDay
        FROM multi_dim_data_pages mdp
        JOIN multi_dim_x_chart_configs mdxcc ON mdxcc.multiDimId = mdp.id
        JOIN variables v ON v.id = mdxcc.variableId
        LEFT JOIN analytics_grapher_views agv ON agv.grapher_slug = mdp.slug
        WHERE v.datasetId = ?
        GROUP BY mdp.id, agv.views_365d
        ORDER BY grapherViewsPerDay DESC
        `,
        [datasetId]
    )
    dataset.multiDims = multiDims

    return { dataset: dataset }
}

export async function updateDataset(
    req: Request,
    _res: HandlerResponse,
    trx: db.KnexReadWriteTransaction
) {
    // Only updates `nonRedistributable` and `tags`, other fields come from ETL
    // and are not editable
    const datasetId = expectInt(req.params.datasetId)
    const dataset = await getDatasetById(trx, datasetId)
    if (!dataset) throw new JsonError(`No dataset by id ${datasetId}`, 404)

    const newDataset = (req.body as { dataset: any }).dataset
    await db.knexRaw(
        trx,
        `
        UPDATE datasets
        SET
            nonRedistributable=?,
            metadataEditedAt=?,
            metadataEditedByUserId=?
        WHERE id=?
        `,
        [
            newDataset.nonRedistributable,
            new Date(),
            _res.locals.user.id,
            datasetId,
        ]
    )

    const tagRows = newDataset.tags.map((tag: any) => [tag.id, datasetId])
    await db.knexRaw(trx, `DELETE FROM dataset_tags WHERE datasetId=?`, [
        datasetId,
    ])
    if (tagRows.length)
        for (const tagRow of tagRows) {
            await db.knexRaw(
                trx,
                `INSERT INTO dataset_tags (tagId, datasetId) VALUES (?, ?)`,
                tagRow
            )
        }

    return { success: true }
}

export async function setArchived(
    req: Request,
    _res: HandlerResponse,
    trx: db.KnexReadWriteTransaction
) {
    const datasetId = expectInt(req.params.datasetId)
    const dataset = await getDatasetById(trx, datasetId)
    if (!dataset) throw new JsonError(`No dataset by id ${datasetId}`, 404)

    const usageCheck = await checkDatasetVariablesInUse(trx, datasetId)

    if (usageCheck.inUse) {
        const labels: Record<string, string> = {
            chartsCount: "chart",
            explorersCount: "explorer",
            multiDimCount: "multi-dimensional data page",
        }

        const usageParts = Object.entries(usageCheck.usageDetails)
            .filter(([_, n]) => !!n)
            .map(([key, n]) => `${n} ${labels[key]}${n > 1 ? "s" : ""}`)

        throw new JsonError(
            `Cannot archive dataset: its variables are currently used in ${usageParts.join(", ")}. ` +
                `Please remove these references before archiving the dataset.`,
            400
        )
    }

    await db.knexRaw(trx, `UPDATE datasets SET isArchived = 1 WHERE id=?`, [
        datasetId,
    ])
    return { success: true }
}

export async function setTags(
    req: Request,
    _res: HandlerResponse,
    trx: db.KnexReadWriteTransaction
) {
    const datasetId = expectInt(req.params.datasetId)

    await setTagsForDataset(trx, datasetId, req.body.tagIds)

    return { success: true }
}

export async function republishCharts(
    req: Request,
    _res: HandlerResponse,
    trx: db.KnexReadWriteTransaction
) {
    const datasetId = expectInt(req.params.datasetId)

    const dataset = await getDatasetById(trx, datasetId)
    if (!dataset) throw new JsonError(`No dataset by id ${datasetId}`, 404)

    if (req.body.republish) {
        const now = new Date()

        await db.knexRaw(
            trx,
            `-- sql
                UPDATE chart_configs cc
                JOIN charts c
                    ON cc.id IN (c.configId, c.patchConfigId)
                SET
                    cc.config = JSON_SET(cc.config, "$.version", cc.config->"$.version" + 1),
                    cc.updatedAt = ?,
                    c.updatedAt = ?
                WHERE c.id IN (
                    SELECT DISTINCT chart_dimensions.chartId
                    FROM chart_dimensions
                    JOIN variables ON variables.id = chart_dimensions.variableId
                    WHERE variables.datasetId = ?
                )`,
            [now, now, datasetId]
        )
    }

    enqueueDeployChange(
        _res.locals.user,
        `Republishing all charts in dataset ${dataset.name} (${dataset.id})`
    )

    return { success: true }
}
