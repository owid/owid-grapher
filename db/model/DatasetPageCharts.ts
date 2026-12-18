import { GrapherChartType, OwidGdocType } from "@ourworldindata/types"
import {
    getMultiDimPageTitle,
    multiDimDimensionsToViewQueryStr,
} from "@ourworldindata/utils"
import { defaultGrapherConfig } from "@ourworldindata/grapher"
import { knexRaw, KnexReadonlyTransaction } from "../db.js"

/**
 * Finds the published charts and multi-dims that use the indicators of a
 * dataset page's table. Each column of the table comes with a list of catalog
 * paths, and a chart uses a column if it uses an indicator whose catalog path
 * matches one of them.
 */

/** The parts of `<channel>/<namespace>/<version>/<dataset>/<table>#<column>` */
export interface CatalogPathParts {
    channel: string
    namespace: string
    /** A fixed version, or "*" to match any version */
    version: string
    dataset: string
    table: string
    column: string
}

/** Returns undefined if the path doesn't have exactly these six parts */
export function parseCatalogPath(path: string): CatalogPathParts | undefined {
    const [tablePath, column, ...rest] = path.split("#")
    if (!column || rest.length > 0) return undefined
    const parts = tablePath.split("/")
    if (parts.length !== 5 || parts.some((part) => part === ""))
        return undefined
    const [channel, namespace, version, dataset, table] = parts
    return { channel, namespace, version, dataset, table, column }
}

/**
 * Compares every part exactly, except the version when the pattern's version
 * is "*". (Exact comparison on purpose: column names are full of underscores,
 * which are wildcards in SQL LIKE patterns.)
 *
 * A table with dimensions makes many indicators from one column, so the
 * pattern's column also matches the column the candidate was made from.
 */
export function catalogPathMatches(
    pattern: CatalogPathParts,
    candidate: CatalogPathParts,
    candidateOriginalColumn?: string
): boolean {
    return (
        pattern.channel === candidate.channel &&
        pattern.namespace === candidate.namespace &&
        (pattern.version === "*" || pattern.version === candidate.version) &&
        pattern.dataset === candidate.dataset &&
        pattern.table === candidate.table &&
        (pattern.column === candidate.column ||
            pattern.column === candidateOriginalColumn)
    )
}

/** For each column of a table, the catalog paths of the indicators with its data */
export type CatalogPathsByColumn = Record<string, string[]>

export interface DatasetPageChartMatch {
    chartId: number
    slug: string
    title: string
    chartTypes: GrapherChartType[]
    hasMapTab: boolean
    /** Columns of the table that the chart uses */
    columns: string[]
}

export interface DatasetPageMultiDimViewMatch {
    /** The title of the view's chart */
    title: string
    /** e.g. "metric=total&source=coal" */
    queryStr: string
    chartTypes: GrapherChartType[]
    hasMapTab: boolean
    /** Columns of the table that the view uses */
    columns: string[]
}

export interface DatasetPageMultiDimMatch {
    multiDimId: number
    slug: string
    title: string
    /** The views that use the table's columns, in the order of the config */
    views: DatasetPageMultiDimViewMatch[]
    /** Columns of the table that any of these views uses */
    columns: string[]
}

export interface DatasetPageChartLookup {
    charts: DatasetPageChartMatch[]
    multiDims: DatasetPageMultiDimMatch[]
}

/** The ids of the indicators (of non-archived datasets) matching the paths, with the columns they match */
export async function getColumnsByVariableId(
    knex: KnexReadonlyTransaction,
    catalogPathsByColumn: CatalogPathsByColumn
): Promise<Map<number, Set<string>>> {
    // Group the patterns by namespace and dataset, to run one query per group
    const patternsByDataset = new Map<
        string,
        { pattern: CatalogPathParts; column: string }[]
    >()
    for (const [column, paths] of Object.entries(catalogPathsByColumn)) {
        for (const path of paths) {
            const pattern = parseCatalogPath(path)
            if (!pattern)
                throw new Error(
                    `Invalid catalog path "${path}" for column "${column}"`
                )
            const key = `${pattern.namespace}/${pattern.dataset}`
            const patterns = patternsByDataset.get(key) ?? []
            patterns.push({ pattern, column })
            patternsByDataset.set(key, patterns)
        }
    }

    const columnsByVariableId = new Map<number, Set<string>>()
    for (const patterns of patternsByDataset.values()) {
        const { namespace, dataset } = patterns[0].pattern
        // For an indicator of a table with dimensions, the ETL records the
        // column it was made from
        const candidates = await knexRaw<{
            id: number
            catalogPath: string
            originalColumn: string | null
        }>(
            knex,
            `-- sql
                SELECT
                    v.id,
                    v.catalogPath,
                    v.dimensions ->> "$.originalShortName" AS originalColumn
                FROM variables v
                JOIN datasets d ON d.id = v.datasetId
                WHERE d.isArchived = 0
                    AND d.namespace = ?
                    AND d.shortName = ?
                    AND v.catalogPath IS NOT NULL
            `,
            [namespace, dataset]
        )
        for (const candidate of candidates) {
            const candidateParts = parseCatalogPath(candidate.catalogPath)
            if (!candidateParts) continue
            const originalColumn = candidate.originalColumn ?? undefined
            for (const { pattern, column } of patterns) {
                if (
                    !catalogPathMatches(pattern, candidateParts, originalColumn)
                )
                    continue
                const columns =
                    columnsByVariableId.get(candidate.id) ?? new Set()
                columns.add(column)
                columnsByVariableId.set(candidate.id, columns)
            }
        }
    }
    return columnsByVariableId
}

/** Chart types and map tab of a chart config, falling back to Grapher's defaults */
function parseTabFields(row: {
    chartTypes: string | null
    hasMapTab: string | null
}): { chartTypes: GrapherChartType[]; hasMapTab: boolean } {
    const chartTypes: GrapherChartType[] | null =
        row.chartTypes !== null ? JSON.parse(row.chartTypes) : null
    return {
        chartTypes: chartTypes ?? defaultGrapherConfig.chartTypes ?? [],
        hasMapTab:
            row.hasMapTab !== null
                ? row.hasMapTab === "true"
                : (defaultGrapherConfig.hasMapTab ?? false),
    }
}

async function getPublishedChartsUsingVariables(
    knex: KnexReadonlyTransaction,
    columnsByVariableId: Map<number, Set<string>>
): Promise<DatasetPageChartMatch[]> {
    const rows = await knexRaw<{
        chartId: number
        variableId: number
        slug: string
        title: string | null
        chartTypes: string | null
        hasMapTab: string | null
    }>(
        knex,
        `-- sql
            SELECT
                c.id AS chartId,
                cd.variableId,
                cc.slug,
                cc.config ->> "$.title" AS title,
                cc.config ->> "$.chartTypes" AS chartTypes,
                cc.config ->> "$.hasMapTab" AS hasMapTab
            FROM chart_dimensions cd
            JOIN charts c ON c.id = cd.chartId
            JOIN chart_configs cc ON cc.id = c.configId
            WHERE cd.variableId IN (?)
                AND c.published
        `,
        [[...columnsByVariableId.keys()]]
    )

    // One row per chart and indicator, so merge the columns of each chart
    const chartsById = new Map<number, DatasetPageChartMatch>()
    for (const row of rows) {
        const chart = chartsById.get(row.chartId) ?? {
            chartId: row.chartId,
            slug: row.slug,
            title: row.title ?? row.slug,
            ...parseTabFields(row),
            columns: [],
        }
        for (const column of columnsByVariableId.get(row.variableId) ?? [])
            if (!chart.columns.includes(column)) chart.columns.push(column)
        chartsById.set(row.chartId, chart)
    }
    return [...chartsById.values()]
}

async function getPublishedMultiDimsUsingVariables(
    knex: KnexReadonlyTransaction,
    columnsByVariableId: Map<number, Set<string>>
): Promise<DatasetPageMultiDimMatch[]> {
    // multi_dim_x_chart_configs records only the y indicator of each view, so
    // the indicators are read from each view's rendered config instead, which
    // lists all of them (x, size and color too). One row per view and
    // indicator, with the views in the order of the multi-dim config.
    const rows = await knexRaw<{
        multiDimId: number
        slug: string
        multiDimTitle: string
        viewIndex: number
        dimensions: string
        variableId: number
        title: string | null
        chartTypes: string | null
        hasMapTab: string | null
    }>(
        knex,
        `-- sql
            SELECT
                mdp.id AS multiDimId,
                mdp.slug,
                mdp.config ->> "$.title" AS multiDimTitle,
                views.viewIndex,
                views.dimensions,
                indicators.variableId,
                cc.config ->> "$.title" AS title,
                cc.config ->> "$.chartTypes" AS chartTypes,
                cc.config ->> "$.hasMapTab" AS hasMapTab
            FROM multi_dim_data_pages mdp
            JOIN JSON_TABLE(
                mdp.config,
                "$.views[*]" COLUMNS (
                    viewIndex FOR ORDINALITY,
                    fullConfigId CHAR(36) COLLATE utf8mb4_0900_as_cs PATH "$.fullConfigId",
                    dimensions JSON PATH "$.dimensions"
                )
            ) views
            JOIN chart_configs cc ON cc.id = views.fullConfigId
            JOIN JSON_TABLE(
                cc.config,
                "$.dimensions[*]" COLUMNS (variableId INT PATH "$.variableId")
            ) indicators
            WHERE mdp.published = 1
                AND mdp.slug IS NOT NULL
                AND indicators.variableId IN (?)
            ORDER BY mdp.id, views.viewIndex
        `,
        [[...columnsByVariableId.keys()]]
    )

    // Merge the rows of each view, then the views of each multi-dim
    const multiDimsById = new Map<number, DatasetPageMultiDimMatch>()
    const viewsByKey = new Map<string, DatasetPageMultiDimViewMatch>()
    for (const row of rows) {
        const multiDimTitle = getMultiDimPageTitle(
            JSON.parse(row.multiDimTitle)
        )
        const multiDim = multiDimsById.get(row.multiDimId) ?? {
            multiDimId: row.multiDimId,
            slug: row.slug,
            title: multiDimTitle,
            views: [],
            columns: [],
        }
        multiDimsById.set(row.multiDimId, multiDim)

        const viewKey = `${row.multiDimId}/${row.viewIndex}`
        let view = viewsByKey.get(viewKey)
        if (!view) {
            view = {
                title: row.title ?? multiDimTitle,
                queryStr: multiDimDimensionsToViewQueryStr(
                    JSON.parse(row.dimensions)
                ),
                ...parseTabFields(row),
                columns: [],
            }
            viewsByKey.set(viewKey, view)
            multiDim.views.push(view)
        }

        for (const column of columnsByVariableId.get(row.variableId) ?? []) {
            if (!view.columns.includes(column)) view.columns.push(column)
            if (!multiDim.columns.includes(column))
                multiDim.columns.push(column)
        }
    }
    return [...multiDimsById.values()]
}

export async function getChartsForDatasetPageTable(
    knex: KnexReadonlyTransaction,
    catalogPathsByColumn: CatalogPathsByColumn
): Promise<DatasetPageChartLookup> {
    const columnsByVariableId = await getColumnsByVariableId(
        knex,
        catalogPathsByColumn
    )
    if (columnsByVariableId.size === 0) return { charts: [], multiDims: [] }
    return {
        charts: await getPublishedChartsUsingVariables(
            knex,
            columnsByVariableId
        ),
        multiDims: await getPublishedMultiDimsUsingVariables(
            knex,
            columnsByVariableId
        ),
    }
}

/** An article or topic page that embeds a chart or multi-dim of a dataset page */
export interface DatasetPageRelatedPage {
    /** e.g. "energy-mix" */
    slug: string
    title: string
    excerpt?: string
    authors: string[]
    /** File name of the page's featured image */
    featuredImage?: string
}

/**
 * The published articles and topic pages that embed one of the charts or
 * multi-dims (any of its views), most viewed first. Country profiles are
 * left out, and so are posts tagged "Announcements", which embed charts only
 * as examples.
 */
export async function getPagesEmbeddingCharts(
    knex: KnexReadonlyTransaction,
    lookup: DatasetPageChartLookup
): Promise<DatasetPageRelatedPage[]> {
    const chartIds = lookup.charts.map((chart) => chart.chartId)
    // A page may still embed a chart by one of its old slugs, unless a
    // published chart now uses that slug
    const oldSlugRows =
        chartIds.length === 0
            ? []
            : await knexRaw<{ slug: string }>(
                  knex,
                  `-- sql
                      SELECT csr.slug
                      FROM chart_slug_redirects csr
                      WHERE csr.chart_id IN (?)
                          AND NOT EXISTS (
                              SELECT 1
                              FROM chart_configs cc
                              JOIN charts c ON c.configId = cc.id
                              WHERE cc.slug = csr.slug
                                  AND c.published
                          )
                  `,
                  [chartIds]
              )
    const multiDimIds = lookup.multiDims.map((multiDim) => multiDim.multiDimId)
    // A page may also embed a multi-dim by the slug of a chart that now
    // redirects to it
    const redirectedSlugRows =
        multiDimIds.length === 0
            ? []
            : await knexRaw<{ slug: string }>(
                  knex,
                  `-- sql
                      SELECT REPLACE(mdr.source, '/grapher/', '') AS slug
                      FROM multi_dim_redirects mdr
                      WHERE mdr.multiDimId IN (?)
                          AND mdr.source LIKE '/grapher/%'
                  `,
                  [multiDimIds]
              )
    const targetSlugs = [
        ...lookup.charts.map((chart) => chart.slug),
        ...oldSlugRows.map((row) => row.slug),
        ...lookup.multiDims.map((multiDim) => multiDim.slug),
        ...redirectedSlugRows.map((row) => row.slug),
    ]
    if (targetSlugs.length === 0) return []

    const rows = await knexRaw<{
        slug: string
        title: string
        excerpt: string | null
        authors: string
        featuredImage: string | null
    }>(
        knex,
        `-- sql
            SELECT
                p.slug,
                p.content ->> "$.title" AS title,
                p.content ->> "$.excerpt" AS excerpt,
                p.authors,
                p.content ->> '$."featured-image"' AS featuredImage,
                COALESCE(MAX(pv.views_365d), 0) AS pageviews
            FROM posts_gdocs p
            LEFT JOIN analytics_pageviews pv
                ON pv.url = CONCAT("https://ourworldindata.org/", p.slug)
            WHERE p.published = 1
                AND p.type IN (?)
                AND p.id IN (
                    SELECT pl.sourceId
                    FROM posts_gdocs_links pl
                    WHERE pl.linkType = "grapher"
                        AND pl.componentType = "chart"
                        AND pl.target IN (?)
                )
                AND NOT EXISTS (
                    SELECT 1
                    FROM posts_gdocs_x_tags pt
                    JOIN tags t ON t.id = pt.tagId
                    WHERE pt.gdocId = p.id AND t.name = "Announcements"
                )
            GROUP BY p.id
            ORDER BY pageviews DESC, p.slug
        `,
        [
            [
                OwidGdocType.Article,
                OwidGdocType.TopicPage,
                OwidGdocType.LinearTopicPage,
            ],
            targetSlugs,
        ]
    )
    // A missing JSON value comes back as null or as the text "null"
    const textOrUndefined = (value: string | null): string | undefined =>
        value && value !== "null" ? value : undefined
    return rows.map((row) => ({
        slug: row.slug,
        title: row.title,
        excerpt: textOrUndefined(row.excerpt),
        authors: JSON.parse(row.authors),
        featuredImage: textOrUndefined(row.featuredImage),
    }))
}
