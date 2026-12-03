import { traceJob } from "../serverUtils/sentryTracing.js"
import * as _ from "lodash-es"
import { GrapherPage } from "../site/GrapherPage.js"
import { DataPageV2 } from "../site/DataPageV2.js"
import { renderToHtmlPage } from "../baker/siteRenderers.js"
import {
    excludeUndefined,
    mergeGrapherConfigs,
    Url,
    isDataPageMetadataRedesignActive,
} from "@ourworldindata/utils"
import fs from "fs-extra"
import {
    BAKED_BASE_URL,
    BAKED_GRAPHER_URL,
} from "../settings/serverSettings.js"
import * as db from "../db/db.js"
import { isPathRedirectedToExplorer } from "../explorerAdminServer/ExplorerRedirects.js"
import {
    getPostIdFromSlug,
    getPostRelatedCharts,
    getRelatedArticles,
    getRelatedResearchAndWritingForVariables,
} from "../db/model/Post.js"
import {
    GrapherInterface,
    DimensionProperty,
    OwidVariableWithSource,
    OwidChartDimensionInterface,
    FaqEntryData,
    ImageMetadata,
    DbPlainChart,
    DbRawChartConfig,
    DbEnrichedImage,
    ArchiveMetaInformation,
    ArchiveContext,
} from "@ourworldindata/types"
import ProgressBar from "progress"
import {
    getVariableDistribution,
    getIndicatorChartConfig,
    getVariableOfDatapageIfApplicable,
    getOwnersForVariables,
} from "../db/model/Variable.js"
import {
    fetchAndParseFaqs,
    getPrimaryTopic,
    resolveFaqsForVariable,
} from "./DatapageHelpers.js"
import { getMinimalAuthorsByNames } from "../db/model/Gdoc/GdocBase.js"
import { getDatapageDataV2 } from "../site/dataPage.js"
import { getAllImages } from "../db/model/Image.js"
import { parseAndMigrateChartConfig } from "../db/model/ChartConfigs.js"
import { logErrorAndMaybeCaptureInSentry } from "../serverUtils/errorLog.js"

import { deleteOldGraphers } from "./GrapherBakingUtils.js"
import { knexRaw } from "../db/db.js"
import {
    getRelatedChartsForVariable,
    getRelatedChartsForChart,
} from "../db/model/Chart.js"
import { getAllMultiDimDataPageSlugs } from "../db/model/MultiDimDataPage.js"
import pMap from "p-map"
import { stringify } from "safe-stable-stringify"
import { GrapherArchivalManifest } from "../serverUtils/archivalUtils.js"
import { getLatestArchivedChartPageVersionsIfEnabled } from "../db/model/ArchivedChartVersion.js"

const renderDatapageIfApplicable = async (
    grapher: GrapherInterface,
    isPreviewing: boolean,
    knex: db.KnexReadonlyTransaction,
    {
        imageMetadataDictionary,
        archiveContextDictionary,
        topicAreaAssignments,
        forceDatapage,
    }: {
        imageMetadataDictionary?: Record<string, DbEnrichedImage>
        archiveContextDictionary?: Record<number, ArchiveContext | undefined>
        topicAreaAssignments?: db.TopicAreaAssignments
        forceDatapage?: boolean
    } = {}
) => {
    const variable = await getVariableOfDatapageIfApplicable(knex, grapher, {
        forceDatapage,
    })

    if (!variable) return undefined

    // When baking from `bakeSingleGrapherChart`, we cache imageMetadata to avoid fetching every image for every chart
    // But when rendering a datapage from the mockSiteRouter we want to be able to fetch imageMetadata on the fly
    // And this function is the point in the two paths where it makes sense to do so
    if (!imageMetadataDictionary) {
        imageMetadataDictionary = await getAllImages(knex).then((images) =>
            _.keyBy(images, "filename")
        )
    }

    return await renderDataPageV2(
        {
            variableId: variable.id,
            variableMetadata: variable.metadata,
            isPreviewing: isPreviewing,
            useIndicatorGrapherConfigs: false,
            pageGrapher: grapher,
            imageMetadataDictionary,
            archiveContextDictionary,
            topicAreaAssignments,
        },
        knex
    )
}

/**
 * Render a datapage if available, otherwise render a grapher page.
 */
export const renderDataPageOrGrapherPage = async (
    grapher: GrapherInterface,
    knex: db.KnexReadonlyTransaction,
    {
        imageMetadataDictionary,
        archiveContextDictionary,
        topicAreaAssignments,
    }: {
        imageMetadataDictionary?: Record<string, DbEnrichedImage>
        archiveContextDictionary?: Record<number, ArchiveContext | undefined>
        topicAreaAssignments?: db.TopicAreaAssignments
    } = {}
): Promise<string> => {
    const datapage = await renderDatapageIfApplicable(grapher, false, knex, {
        imageMetadataDictionary,
        archiveContextDictionary,
        topicAreaAssignments,
    })
    if (datapage) return datapage
    return renderGrapherPage(grapher, knex, {
        archiveContext:
            grapher.id !== undefined
                ? archiveContextDictionary?.[grapher.id]
                : undefined,
        topicAreaAssignments,
    })
}

export async function renderDataPageV2(
    {
        variableId,
        variableMetadata,
        isPreviewing,
        useIndicatorGrapherConfigs,
        pageGrapher,
        imageMetadataDictionary = {},
        archiveContextDictionary,
        topicAreaAssignments,
    }: {
        variableId: number
        variableMetadata: OwidVariableWithSource
        isPreviewing: boolean
        useIndicatorGrapherConfigs: boolean
        pageGrapher?: GrapherInterface
        imageMetadataDictionary?: Record<string, ImageMetadata>
        archiveContextDictionary?: Record<number, ArchiveContext | undefined>
        /** Resolved once per bake; a page rendered on its own resolves it here. */
        topicAreaAssignments?: db.TopicAreaAssignments
    },
    knex: db.KnexReadonlyTransaction
) {
    // Only merge the grapher config on the indicator if the caller tells us to do so -
    // this is true for preview pages for datapages on the indicator level but false
    // if we are on Grapher pages. Once we have a good way in the grapher admin for how
    // to use indicator level defaults, we should reconsider how this works here.
    const grapher = useIndicatorGrapherConfigs
        ? mergeGrapherConfigs(
              (await getIndicatorChartConfig(knex, variableId)) ?? {},
              pageGrapher ?? {}
          )
        : (pageGrapher ?? {})

    const faqDocIds = _.compact(
        _.uniq(variableMetadata.presentation?.faqs?.map((faq) => faq.gdocId))
    )

    const faqGdocs = await fetchAndParseFaqs(knex, faqDocIds, { isPreviewing })

    const { resolvedFaqs, errors: faqResolveErrors } = resolveFaqsForVariable(
        faqGdocs,
        variableMetadata
    )

    if (faqResolveErrors.length > 0) {
        for (const error of faqResolveErrors) {
            await logErrorAndMaybeCaptureInSentry(
                new Error(
                    `Data page error in finding FAQs for variable ${variableId}: ${error.error}`
                )
            )
        }
    }

    const faqEntries: FaqEntryData = {
        faqs: resolvedFaqs?.flatMap((faq) => faq.enrichedFaq.content) ?? [],
    }

    // If we are rendering this in the context of an indicator page preview or similar,
    // then the chart config might be entirely empty. Make sure that dimensions is
    // set to the variableId as a Y variable in theses cases.
    if (!grapher.dimensions || grapher.dimensions.length === 0) {
        const dimensions: OwidChartDimensionInterface[] = [
            { variableId: variableId, property: DimensionProperty.y },
        ]
        grapher.dimensions = dimensions
    }
    const variableIds = _.uniq(
        _.compact(grapher.dimensions.map(({ variableId }) => variableId))
    )
    const distribution = await getVariableDistribution(knex, variableIds)
    const datapageData = getDatapageDataV2(variableMetadata, grapher)

    const datapageMetadataExperimentActive = grapher.slug
        ? isDataPageMetadataRedesignActive(`/grapher/${grapher.slug}`)
        : false

    datapageData.primaryTopic = await getPrimaryTopic(
        knex,
        datapageData.topicTagsLinks
    )

    const { tagHierarchiesByChildName, byChartId } =
        topicAreaAssignments ??
        (await getTopicAreaAssignmentsForChart(knex, grapher))
    // The indicator's own topic tags come first: indicator-page previews have
    // no chart id, so the byChartId route can't resolve them.
    const topicArea =
        db.getTopicAreaNameForTagNames(
            datapageData.topicTagsLinks ?? [],
            tagHierarchiesByChildName
        ) ?? (grapher.id !== undefined ? byChartId[grapher.id] : undefined)

    let imageMetadata: Record<string, ImageMetadata> = {}

    if (datapageMetadataExperimentActive) {
        // Only show owners for the y-plotted variable(s). The x-dimension is
        // usually GDP per capita or population (scatterplots/Marimekkos), and
        // since we only surface the first dataset's owners, including it risks
        // showing the owners of the wrong dataset.
        const ownerVariableIds = _.uniq(
            _.compact(
                grapher.dimensions
                    .filter(({ property }) => property === DimensionProperty.y)
                    .map(({ variableId }) => variableId)
            )
        )
        datapageData.owners = await getOwnersForVariables(
            knex,
            ownerVariableIds
        )

        const ownerNames = _.uniq(
            (datapageData.owners ?? []).flatMap((dataset) => dataset.owners)
        )
        datapageData.linkedAuthors = await getMinimalAuthorsByNames(
            knex,
            ownerNames
        )
    }

    const archiveContext =
        grapher.id !== undefined
            ? archiveContextDictionary?.[grapher.id]
            : undefined

    // If we're baking to an archival page, then we want to skip a bunch of sections
    // where the links would break
    if (archiveContext?.type !== "archive-page") {
        // Get the charts this variable is being used in (aka "related charts")
        // and exclude the current chart to avoid duplicates
        const allCharts = await getRelatedChartsForVariable(
            knex,
            variableId,
            grapher && "id" in grapher ? [grapher.id as number] : [],
            true
        )
        datapageData.allCharts = allCharts.map((chart) => ({
            ...chart,
            archiveContext: archiveContextDictionary?.[chart.chartId],
        }))

        if (datapageMetadataExperimentActive && grapher.id !== undefined) {
            const relatedChartsByCoview = await getRelatedChartsForChart(
                knex,
                grapher.id
            )
            datapageData.relatedChartsByCoview = relatedChartsByCoview.map(
                (chart) => ({
                    ...chart,
                    archiveContext: archiveContextDictionary?.[chart.chartId],
                })
            )
        }

        datapageData.relatedResearch =
            await getRelatedResearchAndWritingForVariables(knex, [variableId])

        const relatedResearchFilenames = datapageData.relatedResearch
            .map((r) => r.imageUrl)
            .filter((f): f is string => !!f)

        imageMetadata = {
            ...imageMetadata,
            ..._.pick(
                imageMetadataDictionary,
                _.uniq(relatedResearchFilenames)
            ),
        }
    }

    let canonicalUrl: string
    if (archiveContext?.type === "archive-page") {
        canonicalUrl = archiveContext.archiveUrl
    } else {
        canonicalUrl = grapher?.slug
            ? `${BAKED_GRAPHER_URL}/${grapher.slug}`
            : ""
    }

    return renderToHtmlPage(
        <DataPageV2
            grapher={grapher}
            datapageData={datapageData}
            topicArea={topicArea}
            canonicalUrl={canonicalUrl}
            baseUrl={BAKED_BASE_URL}
            isPreviewing={isPreviewing}
            imageMetadata={imageMetadata}
            faqEntries={faqEntries}
            archiveContext={archiveContext}
            distribution={distribution}
        />
    )
}

/**
 *
 * Similar to renderDataPageOrGrapherPage(), but for admin previews
 */
export const renderPreviewDataPageOrGrapherPage = async (
    grapher: GrapherInterface,
    chartId: number,
    knex: db.KnexReadonlyTransaction,
    options?: { forceDatapage?: boolean }
) => {
    const archiveContextDictionary =
        await getLatestArchivedChartPageVersionsIfEnabled(knex)
    const datapage = await renderDatapageIfApplicable(grapher, true, knex, {
        archiveContextDictionary,
        forceDatapage: options?.forceDatapage,
    })
    if (datapage) return datapage

    return renderGrapherPage(grapher, knex, {
        archiveContext: archiveContextDictionary[chartId],
        isPreviewing: true,
    })
}

/** For a single page rendered outside a bake (admin previews, mock site router). */
const getTopicAreaAssignmentsForChart = (
    knex: db.KnexReadonlyTransaction,
    grapher: GrapherInterface
): Promise<db.TopicAreaAssignments> =>
    db.getTopicAreaAssignments(
        knex,
        grapher.id !== undefined ? [grapher.id] : []
    )

const renderGrapherPage = async (
    grapher: GrapherInterface,
    knex: db.KnexReadonlyTransaction,
    {
        archiveContext,
        isPreviewing,
        topicAreaAssignments,
    }: {
        archiveContext?: ArchiveContext
        isPreviewing?: boolean
        topicAreaAssignments?: db.TopicAreaAssignments
    } = {}
) => {
    const isOnArchivalPage = archiveContext?.type === "archive-page"
    const postSlug = Url.fromURL(grapher.originUrl ?? "").slug
    // TODO: update this to use gdocs posts
    const postId =
        postSlug && !isOnArchivalPage
            ? await getPostIdFromSlug(knex, postSlug)
            : undefined
    const relatedCharts =
        postId && !isOnArchivalPage
            ? await getPostRelatedCharts(knex, postId)
            : undefined
    const relatedArticles =
        grapher.id && !isOnArchivalPage
            ? await getRelatedArticles(knex, grapher.id)
            : undefined
    const { byChartId } =
        topicAreaAssignments ??
        (await getTopicAreaAssignmentsForChart(knex, grapher))
    const topicArea =
        grapher.id !== undefined ? byChartId[grapher.id] : undefined

    return renderToHtmlPage(
        <GrapherPage
            grapher={grapher}
            relatedCharts={relatedCharts}
            relatedArticles={relatedArticles}
            baseUrl={BAKED_BASE_URL}
            baseGrapherUrl={BAKED_GRAPHER_URL}
            archiveContext={archiveContext}
            isPreviewing={isPreviewing}
            topicArea={topicArea}
        />
    )
}

export const bakeSingleGrapherPageForArchival = async (
    bakedSiteDir: string,
    grapher: GrapherInterface,
    knex: db.KnexReadonlyTransaction,
    {
        imageMetadataDictionary,
        topicAreaAssignments,
        archiveInfo,
        manifest,
    }: {
        imageMetadataDictionary?: Record<string, DbEnrichedImage>
        topicAreaAssignments?: db.TopicAreaAssignments
        archiveInfo: ArchiveMetaInformation
        manifest: GrapherArchivalManifest
    }
) => {
    const outPathHtml = `${bakedSiteDir}/grapher/${grapher.slug}.html`
    await fs.writeFile(
        outPathHtml,
        await renderDataPageOrGrapherPage(grapher, knex, {
            imageMetadataDictionary,
            topicAreaAssignments,
            archiveContextDictionary: {
                [grapher.id as number]: archiveInfo,
            },
        })
    )
    const outPathManifest = `${bakedSiteDir}/grapher/${grapher.slug}.manifest.json`

    await fs.writeFile(outPathManifest, stringify(manifest, undefined, 2))
}

const bakeGrapherPage = async (
    args: BakeSingleGrapherChartArguments,
    grapher: GrapherInterface,
    knex: db.KnexReadonlyTransaction
) => {
    // Need to set up the connection for using TypeORM in
    // renderDataPageOrGrapherPage() when baking using multiple worker threads
    // (MAX_NUM_BAKE_PROCESSES > 1). It could be done in
    // renderDataPageOrGrapherPage() too, but given that this render function is also used
    // for rendering a datapage preview in the admin where worker threads are
    // not used, lifting the connection set up here seems more appropriate.

    // Always bake the html for every chart; it's cheap to do so
    const outPath = `${args.bakedSiteDir}/grapher/${grapher.slug}.html`
    await fs.writeFile(
        outPath,
        await renderDataPageOrGrapherPage(grapher, knex, {
            imageMetadataDictionary: args.imageMetadataDictionary,
            archiveContextDictionary: args.archiveContextDictionary,
            topicAreaAssignments: args.topicAreaAssignments,
        })
    )
}

export interface BakeSingleGrapherChartArguments {
    id: number
    config: string
    bakedSiteDir: string
    slug: string
    imageMetadataDictionary: Record<string, DbEnrichedImage>
    archiveContextDictionary: Record<number, ArchiveContext | undefined>
    topicAreaAssignments: db.TopicAreaAssignments
}

export const bakeSingleGrapherChart = async (
    args: BakeSingleGrapherChartArguments,
    knex: db.KnexReadonlyTransaction
) => {
    const grapher = parseAndMigrateChartConfig(args.config)
    grapher.id = args.id

    // Avoid baking paths that have an Explorer redirect.
    // Redirects take precedence.
    if (isPathRedirectedToExplorer(`/grapher/${grapher.slug}`)) {
        console.log(`⏩ ${grapher.slug} redirects to explorer`)
        return
    }

    await bakeGrapherPage(args, grapher, knex)
    return args
}

/**
 * Bakes the pages of all published charts, or only of those in
 * `chartIdsToBake`, and deletes the pages of charts that are no longer
 * published.
 */
export const bakeAllChangedGrapherPagesAndDeleteRemovedGraphers = async (
    bakedSiteDir: string,
    knex: db.KnexReadonlyTransaction,
    chartIdsToBake?: Set<number>
) => {
    const { chartsToBake, jobs } = await traceJob(
        "prepare-grapher-pages",
        async () => {
            const chartsToBake = await knexRaw<
                Pick<DbPlainChart, "id"> & {
                    config: DbRawChartConfig["config"]
                    slug: string
                }
            >(
                knex,
                `-- sql
        SELECT
            c.id,
            cc.config as config,
            cc.slug
        FROM charts c
        JOIN chart_configs cc ON c.configId = cc.id
        WHERE JSON_EXTRACT(cc.config, "$.isPublished")=true
        ORDER BY cc.slug ASC`
            )

            await fs.mkdirp(bakedSiteDir + "/grapher")

            // Prefetch imageMetadata and archiveContextDictionary instead of each grapher page fetching them
            // individually. imageMetadata is used by the google docs powering rich
            // text (including images) in data pages.
            const imageMetadataDictionary = await getAllImages(knex).then(
                (images) => _.keyBy(images, "filename")
            )
            const archiveContextDictionary =
                await getLatestArchivedChartPageVersionsIfEnabled(knex)

            const topicAreaAssignments = await db.getTopicAreaAssignments(knex)

            const jobs: BakeSingleGrapherChartArguments[] = chartsToBake
                .filter((row) => !chartIdsToBake || chartIdsToBake.has(row.id))
                .map((row) => ({
                    id: row.id,
                    config: row.config,
                    bakedSiteDir: bakedSiteDir,
                    slug: row.slug,
                    imageMetadataDictionary,
                    archiveContextDictionary,
                    topicAreaAssignments,
                }))
            return { chartsToBake, jobs }
        }
    )

    const progressBar = new ProgressBar(
        "bake grapher page [:bar] :current/:total :elapseds :rate/s :name\n",
        {
            width: 20,
            total: jobs.length + 1,
            renderThrottle: 0,
        }
    )

    await pMap(
        jobs,
        async (job) => {
            // We want to run this code on multiple threads, so we need to
            // be able to use multiple transactions so that we can use
            // multiple connections to the database.
            // Read-write consistency is not a concern here, thankfully.
            await traceJob(
                "bake-grapher-page",
                async () => {
                    await db.knexReadWriteTransaction(
                        async (knex) => await bakeSingleGrapherChart(job, knex),
                        db.TransactionCloseMode.KeepOpen
                    )
                },
                { "page.slug": job.slug }
            )
            progressBar.tick({ name: job.slug })
        },
        { concurrency: 10 }
    )

    await traceJob("cleanup-grapher-pages", async () => {
        // Multi-dim data pages are baked into the same directory as graphers
        // and they are handled separately.
        const multiDimSlugs = await getAllMultiDimDataPageSlugs(knex)
        const newSlugs = excludeUndefined([
            ...chartsToBake.map((row) => row.slug),
            ...multiDimSlugs,
        ])
        await deleteOldGraphers(bakedSiteDir, newSlugs)
        progressBar.tick({ name: `✅ Deleted old graphers` })
    })
}
