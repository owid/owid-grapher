import * as _ from "lodash-es"
import { OwidGdocType, Url } from "@ourworldindata/utils"
import * as db from "../db/db.js"
import { getAllPublishedMultiDimDataPages } from "../db/model/MultiDimDataPage.js"
import { hashMd5 } from "../serverUtils/hash.js"
import { PageInputChecksums } from "./bakeState.js"

// Input checksums of what each kind of page reads from the database when it
// is rendered. They cover the inputs that change between two full bakes: a
// page's own config or content, the metadata of the indicators it shows, the
// data values its data callouts quote, the charts a chart page lists ("related
// charts") and what a page links to or embeds. Inputs that aren't covered are
// refreshed by the next full bake. Most change rarely: a data page's "related
// research" (ordered by pageviews) and primary topic, the related chart cards
// a data page fills in by topic when it has too few coviews, its dataset
// owners and their photos, the authors of an article, the tag hierarchy and
// tag names, replaced images
// behind featured images and static visualizations, the multi-dim behind an
// /explorers/ link that redirects to one, donors, and the archive. One comes
// from Algolia rather than the database, so it changes with the search index:
// the results baked into a gdoc's all-charts block. Two inputs no page in
// these steps reads today, and that would need covering once one does: the
// legacy WordPress blocks some explorers embed (frozen), and the indicator
// metadata a key indicator shows (only the homepage has key indicators).

const checksum = (parts: unknown[]): string => hashMd5(JSON.stringify(parts))

type Version = string

/** What a list of charts shows about each of them */
interface ChartListing {
    chartId: number
    slug: string
    title: string | null
    variantName: string | null
    tagId: number
    isUnlistedTag: number
    keyChartLevel: number | null
}

/** Inputs that the checksums of several bake steps share */
export interface ChecksumInputs {
    variableVersions: Map<number, Version>
    /** Published charts, one row per tag; untagged charts aren't listed */
    chartListings: ChartListing[]
    /** By gdoc id, for gdocs with data callouts */
    calloutDataVersions: Map<string, Version>
}

export const getChecksumInputs = async (
    knex: db.KnexReadonlyTransaction
): Promise<ChecksumInputs> => {
    const variableVersions = await getVariableVersions(knex)
    return {
        variableVersions,
        chartListings: await getChartListings(knex),
        calloutDataVersions: await getCalloutDataVersions(
            knex,
            variableVersions
        ),
    }
}

const getChartListings = (
    knex: db.KnexReadonlyTransaction
): Promise<ChartListing[]> =>
    db.knexRaw<ChartListing>(
        knex,
        `-- sql
            SELECT
                c.id AS chartId,
                cc.slug,
                cc.config ->> "$.title" AS title,
                cc.config ->> "$.variantName" AS variantName,
                ct.tagId,
                t.name = 'Unlisted' AS isUnlistedTag,
                ct.keyChartLevel
            FROM charts c
            JOIN chart_configs cc ON cc.id = c.configId
            JOIN chart_tags ct ON ct.chartId = c.id
            JOIN tags t ON t.id = ct.tagId
            WHERE c.published
            ORDER BY c.id, ct.tagId`
    )

/**
 * The version of everything a page reads about an indicator. ETL's
 * metadataChecksum covers the indicator's metadata and origins but not its
 * data values, which pages fetch at runtime, so a data-only update re-renders
 * nothing. Indicators that ETL didn't write fall back to updatedAt.
 */
const getVariableVersions = async (
    knex: db.KnexReadonlyTransaction
): Promise<Map<number, Version>> => {
    const variables = await db.knexRaw<{
        id: number
        metadataChecksum: string | null
        updatedAt: Date | null
        nonRedistributable: number | null
        etlConfigMd5: string | null
    }>(
        knex,
        `-- sql
            SELECT
                v.id,
                v.metadataChecksum,
                v.updatedAt,
                d.nonRedistributable,
                etl.configMd5 AS etlConfigMd5
            FROM (
                SELECT variableId FROM chart_dimensions
                UNION SELECT variableId FROM multi_dim_x_chart_configs
                UNION SELECT variableId FROM explorer_variables
            ) used
            JOIN variables v ON v.id = used.variableId
            LEFT JOIN datasets d ON d.id = v.datasetId
            LEFT JOIN chart_configs etl ON etl.id = v.patchConfigIdETL`
    )
    // A data page shows the FAQs that are linked to its indicator
    const faqs = await db.knexRaw<{
        variableId: number
        gdocId: string
        updatedAt: Date
    }>(
        knex,
        `-- sql
            SELECT f.variableId, f.gdocId, g.updatedAt
            FROM posts_gdocs_variables_faqs f
            JOIN posts_gdocs g ON g.id = f.gdocId
            ORDER BY f.variableId, f.gdocId`
    )
    const faqsByVariableId = _.groupBy(faqs, (faq) => faq.variableId)

    return new Map(
        variables.map((variable) => [
            variable.id,
            checksum([
                variable.metadataChecksum ?? variable.updatedAt,
                variable.nonRedistributable,
                variable.etlConfigMd5,
                (faqsByVariableId[variable.id] ?? []).map((faq) => [
                    faq.gdocId,
                    faq.updatedAt,
                ]),
            ]),
        ])
    )
}

const versionsOf = (
    variableIds: Iterable<number>,
    variableVersions: Map<number, Version>
): [number, Version | undefined][] =>
    _.sortBy(_.uniq([...variableIds]), (id) => id).map((id) => [
        id,
        variableVersions.get(id),
    ])

/**
 * By gdoc id, the version of what its data callouts quote: the data values
 * and metadata of every indicator of the chart, multi-dim or explorer each
 * callout reads from. dataChecksum is ETL's checksum of an indicator's
 * values; indicators that ETL didn't write fall back to updatedAt.
 */
const getCalloutDataVersions = async (
    knex: db.KnexReadonlyTransaction,
    variableVersions: Map<number, Version>
): Promise<Map<string, Version>> => {
    const callouts = await db.knexRaw<{
        sourceId: string
        linkType: string
        target: string
    }>(
        knex,
        `-- sql
            SELECT DISTINCT sourceId, linkType, target
            FROM posts_gdocs_links
            WHERE componentType = 'data-callout'
            ORDER BY sourceId, linkType, target`
    )
    if (callouts.length === 0) return new Map()

    // The indicators behind each callout target, keyed as links name it: a
    // chart by its current slug or one that redirects to it, a multi-dim (all
    // of its views) or an explorer (its indicators and the charts it embeds)
    const targetVariables = await db.knexRaw<{
        linkType: string
        target: string
        variableId: number
    }>(
        knex,
        `-- sql
            SELECT 'grapher' AS linkType, cc.slug AS target, cd.variableId
            FROM charts c
            JOIN chart_configs cc ON cc.id = c.configId
            JOIN chart_dimensions cd ON cd.chartId = c.id
            UNION
            SELECT 'grapher', csr.slug, cd.variableId
            FROM chart_slug_redirects csr
            JOIN chart_dimensions cd ON cd.chartId = csr.chart_id
            UNION
            SELECT 'grapher', md.slug, mx.variableId
            FROM multi_dim_data_pages md
            JOIN multi_dim_x_chart_configs mx ON mx.multiDimId = md.id
            WHERE md.slug IS NOT NULL
            UNION
            SELECT 'explorer', explorerSlug, variableId
            FROM explorer_variables
            UNION
            SELECT 'explorer', ec.explorerSlug, cd.variableId
            FROM explorer_charts ec
            JOIN chart_dimensions cd ON cd.chartId = ec.chartId`
    )
    const calloutTargets = new Set(
        callouts.map((c) => `${c.linkType}:${c.target}`)
    )
    const variableIdsByTarget = _.mapValues(
        _.groupBy(
            targetVariables.filter((v) =>
                calloutTargets.has(`${v.linkType}:${v.target}`)
            ),
            (v) => `${v.linkType}:${v.target}`
        ),
        (rows) => rows.map((row) => row.variableId)
    )
    const variableIds = _.uniq(Object.values(variableIdsByTarget).flat())
    const dataVersions = new Map(
        variableIds.length === 0
            ? []
            : (
                  await db.knexRaw<{
                      id: number
                      dataChecksum: string | null
                      updatedAt: Date | null
                  }>(
                      knex,
                      `SELECT id, dataChecksum, updatedAt FROM variables WHERE id IN (?)`,
                      [variableIds]
                  )
              ).map((v) => [v.id, v.dataChecksum ?? v.updatedAt])
    )

    return new Map(
        Object.entries(_.groupBy(callouts, (c) => c.sourceId)).map(
            ([gdocId, gdocCallouts]) => [
                gdocId,
                checksum(
                    gdocCallouts.map((c) => {
                        const ids =
                            variableIdsByTarget[`${c.linkType}:${c.target}`]
                        return [
                            c.linkType,
                            c.target,
                            versionsOf(ids ?? [], variableVersions).map(
                                ([id, version]) => [
                                    id,
                                    version,
                                    dataVersions.get(id),
                                ]
                            ),
                        ]
                    })
                ),
            ]
        )
    )
}

/**
 * Keyed by chart id. Besides the chart's own config and indicators, a chart
 * page lists other charts and the gdocs that embed it, so renaming a chart or
 * a gdoc re-renders the chart pages that list it:
 * - a data page lists the charts readers of it go on to view
 *   (getRelatedChartsForChart);
 * - a grapher page lists the charts tagged like the post in its originUrl
 *   (getPostRelatedCharts), and the gdocs that link to it
 *   (getGdocsPostReferencesByChartId).
 */
export const getChartPageInputChecksums = async (
    knex: db.KnexReadonlyTransaction,
    { variableVersions, chartListings }: ChecksumInputs
): Promise<PageInputChecksums> => {
    // Same selection as bakeAllChangedGrapherPagesAndDeleteRemovedGraphers
    const charts = await db.knexRaw<{
        id: number
        slug: string
        configMd5: string
        originUrl: string | null
    }>(
        knex,
        `-- sql
            SELECT
                c.id,
                cc.slug,
                cc.configMd5,
                cc.config ->> "$.originUrl" AS originUrl
            FROM charts c
            JOIN chart_configs cc ON c.configId = cc.id
            WHERE c.published`
    )
    const postTags = await db.knexRaw<{ slug: string; tagId: number }>(
        knex,
        `-- sql
            SELECT p.slug, pt.tag_id AS tagId
            FROM posts p
            JOIN post_tags pt ON pt.post_id = p.id
            ORDER BY p.slug, pt.tag_id`
    )
    const slugRedirects = await db.knexRaw<{ chartId: number; slug: string }>(
        knex,
        `-- sql
            SELECT chart_id AS chartId, slug
            FROM chart_slug_redirects
            ORDER BY chart_id, slug`
    )
    const referencingGdocs = await db.knexRaw<{
        target: string
        id: string
        slug: string
        title: string | null
        type: string
    }>(
        knex,
        `-- sql
            SELECT DISTINCT
                pgl.target,
                pg.id,
                pg.slug,
                pg.content ->> '$.title' AS title,
                pg.type
            FROM posts_gdocs pg
            JOIN posts_gdocs_links pgl ON pg.id = pgl.sourceId
            WHERE pg.type != 'fragment' AND pg.published = 1
            ORDER BY pgl.target, pg.id`
    )
    const tagIdsByPostSlug = _.groupBy(postTags, (row) => row.slug)
    const redirectSlugsByChartId = _.groupBy(slugRedirects, (r) => r.chartId)
    const referencingGdocsByTarget = _.groupBy(
        referencingGdocs,
        (r) => r.target
    )
    const listingsByTagId = _.groupBy(chartListings, (l) => l.tagId)
    const dimensions = await db.knexRaw<{
        chartId: number
        variableId: number
        property: string
    }>(
        knex,
        `-- sql
            SELECT chartId, variableId, property
            FROM chart_dimensions
            ORDER BY chartId, variableId`
    )
    const dimensionsByChartId = _.groupBy(dimensions, (d) => d.chartId)
    const listingsByChartId = _.groupBy(chartListings, (l) => l.chartId)
    // Every coview, in ranking order, not just the few a page shows: one
    // dropping out of the top brings the next one in. Whether a learned
    // ranking placed them counts (pages switch to sending a version), but not
    // which version: a page whose order didn't change keeps the version it was
    // baked with, and clicks on it still name an order it showed
    const coviews = await db.knexRaw<{
        chartId: number
        relatedChartId: number
        isRanked: number
    }>(
        knex,
        `-- sql
            SELECT chartId, relatedChartId, rankingVersion IS NOT NULL AS isRanked
            FROM related_charts
            WHERE reviewer = 'production'
                AND label = 'good'
                AND relatedChartId != chartId
            -- Same order as RELATED_CHARTS_ORDER in db/model/Chart.ts
            ORDER BY chartId, rankingScore IS NULL, rankingScore DESC, score DESC, relatedChartId`
    )
    const coviewsByChartId = _.groupBy(coviews, (r) => r.chartId)

    return Object.fromEntries(
        charts.map((chart) => {
            const dims = dimensionsByChartId[chart.id] ?? []
            const originPostSlug = Url.fromURL(chart.originUrl ?? "").slug
            const linkTargets = [
                chart.slug,
                ...(redirectSlugsByChartId[chart.id] ?? []).map((r) => r.slug),
            ]
            return [
                chart.id.toString(),
                checksum([
                    chart.slug,
                    chart.configMd5,
                    versionsOf(
                        dims.map((d) => d.variableId),
                        variableVersions
                    ),
                    (coviewsByChartId[chart.id] ?? []).map((r) => {
                        const listings =
                            listingsByChartId[r.relatedChartId] ?? []
                        // Unranked rows hash as before, so deploying this
                        // doesn't re-render every chart page
                        return r.isRanked ? [listings, "ranked"] : listings
                    }),
                    (originPostSlug
                        ? (tagIdsByPostSlug[originPostSlug] ?? [])
                        : []
                    ).map((row) => listingsByTagId[row.tagId] ?? []),
                    linkTargets.map(
                        (target) => referencingGdocsByTarget[target] ?? []
                    ),
                ]),
            ]
        })
    )
}

/** Keyed by slug */
export const getMultiDimPageInputChecksums = async (
    knex: db.KnexReadonlyTransaction,
    { variableVersions }: ChecksumInputs
): Promise<PageInputChecksums> => {
    const multiDims = await getAllPublishedMultiDimDataPages(knex)
    const views = await db.knexRaw<{
        multiDimId: number
        viewId: string
        variableId: number
        configMd5: string
    }>(
        knex,
        `-- sql
            SELECT mx.multiDimId, mx.viewId, mx.variableId, cc.configMd5
            FROM multi_dim_x_chart_configs mx
            JOIN chart_configs cc ON cc.id = mx.chartConfigId
            ORDER BY mx.multiDimId, mx.viewId`
    )
    const viewsByMultiDimId = _.groupBy(views, (view) => view.multiDimId)

    return Object.fromEntries(
        multiDims.map((multiDim) => {
            const views = viewsByMultiDimId[multiDim.id] ?? []
            return [
                multiDim.slug,
                checksum([
                    multiDim.updatedAt,
                    multiDim.config,
                    views.map((view) => [view.viewId, view.configMd5]),
                    versionsOf(
                        views.map((view) => view.variableId),
                        variableVersions
                    ),
                ]),
            ]
        })
    )
}

/**
 * Keyed by slug. Unpublished explorers are included, so that publishing one
 * changes its checksum even if nothing else about it changed.
 */
export const getExplorerPageInputChecksums = async (
    knex: db.KnexReadonlyTransaction,
    { variableVersions }: ChecksumInputs
): Promise<PageInputChecksums> => {
    const explorers = await db.knexRaw<{
        slug: string
        isPublished: number
        updatedAt: Date
        configMd5: string
    }>(
        knex,
        `-- sql
            SELECT slug, isPublished, updatedAt, MD5(config) AS configMd5
            FROM explorers`
    )
    const charts = await db.knexRaw<{
        explorerSlug: string
        chartId: number
        configMd5: string
    }>(
        knex,
        `-- sql
            SELECT ec.explorerSlug, ec.chartId, cc.configMd5
            FROM explorer_charts ec
            JOIN charts c ON c.id = ec.chartId
            JOIN chart_configs cc ON cc.id = c.configId
            ORDER BY ec.explorerSlug, ec.chartId`
    )
    const variables = await db.knexRaw<{
        explorerSlug: string
        variableId: number
    }>(knex, `SELECT explorerSlug, variableId FROM explorer_variables`)
    const chartsBySlug = _.groupBy(charts, (chart) => chart.explorerSlug)
    const variablesBySlug = _.groupBy(variables, (v) => v.explorerSlug)

    return Object.fromEntries(
        explorers.map((explorer) => [
            explorer.slug,
            checksum([
                explorer.isPublished,
                explorer.updatedAt,
                explorer.configMd5,
                (chartsBySlug[explorer.slug] ?? []).map((chart) => [
                    chart.chartId,
                    chart.configMd5,
                ]),
                versionsOf(
                    (variablesBySlug[explorer.slug] ?? []).map(
                        (v) => v.variableId
                    ),
                    variableVersions
                ),
            ]),
        ])
    )
}

/** Keyed by slug */
export const getGdocPostInputChecksums = async (
    knex: db.KnexReadonlyTransaction,
    inputs: ChecksumInputs
): Promise<PageInputChecksums> =>
    Object.fromEntries(
        (
            await getGdocInputChecksums(knex, inputs, db.GDOC_POST_BAKE_TYPES)
        ).map((gdoc) => [gdoc.slug, gdoc.checksum])
    )

/**
 * Keyed by gdoc id. One checksum covers all of a profile's pages, since
 * they are rendered from the same template and data; the data its callouts
 * quote also decides which entities get a page.
 */
export const getCountryProfileInputChecksums = async (
    knex: db.KnexReadonlyTransaction,
    inputs: ChecksumInputs
): Promise<PageInputChecksums> =>
    Object.fromEntries(
        (await getGdocInputChecksums(knex, inputs, [OwidGdocType.Profile])).map(
            (gdoc) => [gdoc.id, gdoc.checksum]
        )
    )

/**
 * Covers the gdoc itself, its tags (breadcrumbs), its images, the data its
 * data callouts quote, the version of everything it links to or embeds: other
 * gdocs (their title, excerpt and thumbnail appear in link previews, and for
 * a profile, the entities it has a page for), charts, multi-dims, explorers,
 * narrative charts and static visualizations; and for announcements, the
 * other announcements (their carousel).
 */
const getGdocInputChecksums = async (
    knex: db.KnexReadonlyTransaction,
    { calloutDataVersions }: ChecksumInputs,
    gdocTypes: OwidGdocType[]
): Promise<{ id: string; slug: string; checksum: Version }[]> => {
    // Same selection as getPublishedGdocsWithTags. contentMd5 catches a
    // second edit within the same second, which updatedAt can't tell apart.
    const gdocs = await db.knexRaw<{
        id: string
        slug: string
        type: string
        updatedAt: Date
        contentMd5: string
        publishedAt: Date
    }>(
        knex,
        `-- sql
            SELECT id, slug, type, updatedAt, contentMd5, publishedAt
            FROM posts_gdocs
            WHERE published = 1
                AND type IN (?)
                AND publishedAt <= NOW()
            ORDER BY publishedAt DESC, id`,
        [gdocTypes]
    )
    // Announcement pages show the latest announcements of their kind; any
    // change to an announcement re-renders all of them, which is few pages
    const announcementsVersion = checksum(
        gdocs
            .filter((gdoc) => gdoc.type === OwidGdocType.Announcement)
            .map((gdoc) => [gdoc.id, gdoc.updatedAt, gdoc.contentMd5])
    )
    const tags = await db.knexRaw<{ gdocId: string; tagId: number }>(
        knex,
        `SELECT gdocId, tagId FROM posts_gdocs_x_tags ORDER BY gdocId, tagId`
    )
    const images = await db.knexRaw<{
        gdocId: string
        imageId: number
        updatedAt: Date | null
    }>(
        knex,
        `-- sql
            SELECT gi.gdocId, gi.imageId, i.updatedAt
            FROM posts_gdocs_x_images gi
            JOIN images i ON i.id = gi.imageId
            ORDER BY gi.gdocId, gi.imageId`
    )
    const links = await db.knexRaw<{
        sourceId: string
        linkType: string
        target: string
    }>(
        knex,
        `-- sql
            SELECT DISTINCT sourceId, linkType, target
            FROM posts_gdocs_links
            WHERE linkType IN (
                'gdoc', 'grapher', 'explorer', 'narrative-chart', 'static-viz'
            )
            ORDER BY sourceId, linkType, target`
    )
    const linkTargetVersions = await getGdocLinkTargetVersions(knex)

    const tagsByGdocId = _.groupBy(tags, (tag) => tag.gdocId)
    const imagesByGdocId = _.groupBy(images, (image) => image.gdocId)
    const linksByGdocId = _.groupBy(links, (link) => link.sourceId)

    return gdocs.map((gdoc) => ({
        id: gdoc.id,
        slug: gdoc.slug,
        checksum: checksum([
            gdoc.id,
            gdoc.updatedAt,
            gdoc.contentMd5,
            gdoc.publishedAt,
            gdoc.type === OwidGdocType.Announcement
                ? announcementsVersion
                : null,
            (tagsByGdocId[gdoc.id] ?? []).map((t) => t.tagId),
            (imagesByGdocId[gdoc.id] ?? []).map((image) => [
                image.imageId,
                image.updatedAt,
            ]),
            calloutDataVersions.get(gdoc.id) ?? null,
            (linksByGdocId[gdoc.id] ?? []).map((link) => [
                link.linkType,
                link.target,
                linkTargetVersions[link.linkType]?.get(link.target),
                // Which entities a linked profile has a page for depends
                // on the data its callouts quote
                link.linkType === "gdoc"
                    ? (calloutDataVersions.get(link.target) ?? null)
                    : null,
            ]),
        ]),
    }))
}

/** By link type, the version of each link target, keyed as links name it */
const getGdocLinkTargetVersions = async (
    knex: db.KnexReadonlyTransaction
): Promise<Record<string, Map<string, Version>>> => {
    // Each query selects a `target` (as links name it) and its `version`. A
    // target that appears in several rows gets all of their versions, so a
    // change to any row it might resolve to re-renders the linking page; the
    // query orders the rows so that the result is stable.
    const queryVersions = async (
        sql: string
    ): Promise<Map<string, Version>> => {
        const versions = new Map<string, unknown[]>()
        for (const row of await db.knexRaw<{
            target: string
            version: unknown
        }>(knex, sql)) {
            const targetVersions = versions.get(row.target) ?? []
            targetVersions.push(row.version)
            versions.set(row.target, targetVersions)
        }
        return new Map(
            [...versions].map(([target, targetVersions]) => [
                target,
                JSON.stringify(targetVersions),
            ])
        )
    }

    return {
        // A linked gdoc whose scheduled publication time passes changes too
        gdoc: await queryVersions(`-- sql
            SELECT
                id AS target,
                JSON_ARRAY(published, publishedAt <= NOW(), slug, updatedAt, contentMd5) AS version
            FROM posts_gdocs`),
        // A grapher link can point at a standalone chart or a multi-dim (or one
        // of its views), by its current slug or by one that redirects to it.
        // resolveGdocLinkTargets picks one of these by precedence; any of them
        // changing counts as a change of the link.
        grapher: await queryVersions(`-- sql
            SELECT target, version FROM (
                SELECT
                    csr.slug AS target,
                    JSON_ARRAY(c.published, cc.configMd5) AS version
                FROM chart_slug_redirects csr
                JOIN charts c ON c.id = csr.chart_id
                JOIN chart_configs cc ON cc.id = c.configId
                UNION ALL
                SELECT
                    REPLACE(mdr.source, '/grapher/', '') AS target,
                    JSON_ARRAY(
                        mdr.id, mdr.sourceQueryParams, mdr.viewConfigId,
                        mddp.published, mddp.updatedAt, MD5(mddp.config)
                    ) AS version
                FROM multi_dim_redirects mdr
                JOIN multi_dim_data_pages mddp ON mddp.id = mdr.multiDimId
                WHERE mdr.source LIKE '/grapher/%'
                UNION ALL
                SELECT
                    cc.slug AS target,
                    JSON_ARRAY(c.published, cc.configMd5) AS version
                FROM charts c
                JOIN chart_configs cc ON cc.id = c.configId
                UNION ALL
                SELECT
                    slug AS target,
                    JSON_ARRAY(published, updatedAt, MD5(config)) AS version
                FROM multi_dim_data_pages
                WHERE slug IS NOT NULL
            ) targets
            ORDER BY target, CAST(version AS CHAR)`),
        explorer: await queryVersions(`-- sql
            SELECT
                slug AS target,
                JSON_ARRAY(isPublished, updatedAt, MD5(config)) AS version
            FROM explorers`),
        "narrative-chart": await queryVersions(`-- sql
            SELECT nc.name AS target, JSON_ARRAY(nc.updatedAt, cc.configMd5) AS version
            FROM narrative_charts nc
            JOIN chart_configs cc ON cc.id = nc.chartConfigId`),
        "static-viz": await queryVersions(`-- sql
            SELECT name AS target, updatedAt AS version
            FROM static_viz`),
    }
}
