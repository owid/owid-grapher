import { traceJob } from "../serverUtils/sentryTracing.js"
import * as _ from "lodash-es"
import { GrapherPage } from "../site/GrapherPage.js"
import { DataPageV2 } from "../site/DataPageV2.js"
import { renderToHtmlPage } from "../baker/siteRenderers.js"
import {
    excludeUndefined,
    mergeGrapherConfigs,
    Url,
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
    FaqDictionary,
    GrapherInterface,
    DimensionProperty,
    OwidVariableWithSource,
    OwidChartDimensionInterface,
    FaqEntryData,
    DataPageRelatedResearch,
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
    getVariableMetadata,
    getVariableOfDatapageIfApplicable,
    getOwnersForVariables,
} from "../db/model/Variable.js"
import {
    fetchAndParseFaqs,
    getLinkedAuthorsForOwners,
    getPrimaryTopic,
    resolveFaqsForVariable,
} from "./DatapageHelpers.js"
import { getTeamPagePhotos, TeamPagePhoto } from "../db/model/Gdoc/GdocBase.js"
import { getDatapageDataV2, processRelatedResearch } from "../site/dataPage.js"
import { getAllImages } from "../db/model/Image.js"
import { parseAndMigrateChartConfig } from "../db/model/ChartConfigs.js"
import { logErrorAndMaybeCaptureInSentry } from "../serverUtils/errorLog.js"

import { deleteOldGraphers } from "./GrapherBakingUtils.js"
import { knexRaw } from "../db/db.js"
import { getRelatedChartCards } from "../db/model/RelatedChartCards.js"
import { getAllMultiDimDataPageSlugs } from "../db/model/MultiDimDataPage.js"
import pMap from "p-map"
import { stringify } from "safe-stable-stringify"
import { GrapherArchivalManifest } from "../serverUtils/archivalUtils.js"
import {
    ChartIndicatorWithMetadata,
    arrangeIndicatorPanes,
    getUnitAsCharted,
    getChartIndicators,
    putPrimaryIndicatorFirst,
} from "./indicatorPanes.js"
import { getLatestArchivedChartPageVersionsIfEnabled } from "../db/model/ArchivedChartVersion.js"

const renderDatapageIfApplicable = async (
    grapher: GrapherInterface,
    isPreviewing: boolean,
    knex: db.KnexReadonlyTransaction,
    {
        isPublished,
        imageMetadataDictionary,
        archiveContextDictionary,
        teamPagePhotos,
        topicAreaAssignments,
    }: {
        isPublished: boolean
        imageMetadataDictionary?: Record<string, DbEnrichedImage>
        archiveContextDictionary?: Record<number, ArchiveContext | undefined>
        teamPagePhotos?: TeamPagePhoto[]
        topicAreaAssignments?: db.TopicAreaAssignments
    }
) => {
    const variable = await getVariableOfDatapageIfApplicable(grapher)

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
            isPublished,
            useIndicatorGrapherConfigs: false,
            pageGrapher: grapher,
            imageMetadataDictionary,
            archiveContextDictionary,
            teamPagePhotos,
            topicAreaAssignments,
        },
        knex
    )
}

/**
 * Render a chart's datapage if available, otherwise its grapher page
 */
export const renderDataPageOrGrapherPage = async (
    grapher: GrapherInterface,
    knex: db.KnexReadonlyTransaction,
    {
        imageMetadataDictionary,
        archiveContextDictionary,
        teamPagePhotos,
        topicAreaAssignments,
    }: {
        imageMetadataDictionary?: Record<string, DbEnrichedImage>
        archiveContextDictionary?: Record<number, ArchiveContext | undefined>
        teamPagePhotos?: TeamPagePhoto[]
        topicAreaAssignments?: db.TopicAreaAssignments
    } = {}
): Promise<string> => {
    const datapage = await renderDatapageIfApplicable(grapher, false, knex, {
        isPublished: true,
        imageMetadataDictionary,
        archiveContextDictionary,
        teamPagePhotos,
        topicAreaAssignments,
    })
    if (datapage) return datapage
    return renderGrapherPage(grapher, knex, {
        isPublished: true,
        archiveContext:
            grapher.id !== undefined
                ? archiveContextDictionary?.[grapher.id]
                : undefined,
        topicAreaAssignments,
    })
}

const getFaqGdocIds = (variables: OwidVariableWithSource[]): string[] =>
    _.compact(
        _.uniq(
            variables.flatMap((variable) =>
                variable.presentation?.faqs?.map((faq) => faq.gdocId)
            )
        )
    )

async function getFaqEntries(
    faqGdocs: Record<string, FaqDictionary>,
    variableMetadata: OwidVariableWithSource
): Promise<FaqEntryData> {
    const { resolvedFaqs, errors } = resolveFaqsForVariable(
        faqGdocs,
        variableMetadata
    )
    for (const error of errors) {
        await logErrorAndMaybeCaptureInSentry(
            new Error(
                `Data page error in finding FAQs for variable ${variableMetadata.id}: ${error.error}`
            )
        )
    }
    return {
        faqs: resolvedFaqs?.flatMap((faq) => faq.enrichedFaq.content) ?? [],
    }
}

/**
 * Loads a pane for each of the chart's indicators that the metadata box
 * documents, the page's primary indicator first.
 */
async function loadIndicatorPanes(
    knex: db.KnexReadonlyTransaction,
    grapher: GrapherInterface,
    primaryIndicator: {
        variableId: number
        variableMetadata: OwidVariableWithSource
    },
    { isPreviewing }: { isPreviewing: boolean }
): Promise<ChartIndicatorWithMetadata[]> {
    const chartIndicators = putPrimaryIndicatorFirst(
        getChartIndicators(grapher),
        primaryIndicator.variableId
    )
    const indicators = await pMap(
        chartIndicators,
        async (chartIndicator) => ({
            chartIndicator,
            variableMetadata:
                chartIndicator.variableId === primaryIndicator.variableId
                    ? primaryIndicator.variableMetadata
                    : // Not cached, like the primary indicator's
                      await getVariableMetadata(chartIndicator.variableId, {
                          noCache: true,
                      }),
        }),
        { concurrency: 5 }
    )

    // Indicators of one dataset tend to share their FAQ documents and owners,
    // so each is read once for all of the panes
    const faqGdocs = await fetchAndParseFaqs(
        knex,
        getFaqGdocIds(
            indicators.map(({ variableMetadata }) => variableMetadata)
        ),
        { isPreviewing }
    )
    const datasetOwners = await getOwnersForVariables(
        knex,
        chartIndicators.map((chartIndicator) => chartIndicator.variableId)
    )
    // A lone indicator is described by the chart, and so titled by it. One of
    // several is titled as the chart names it or, failing that, by its own
    // name.
    const isOneOfSeveral = indicators.length > 1

    return pMap(
        indicators,
        async ({ chartIndicator, variableMetadata }) => {
            const datapageData = getDatapageDataV2(
                variableMetadata,
                grapher,
                isOneOfSeveral
                    ? (chartIndicator.chartDimensionName ??
                          (variableMetadata.display?.name?.trim() ||
                              variableMetadata.name))
                    : undefined
            )
            // An indicator that is described only the old way is described by
            // that, as in the chart's Sources tab. Multi-dimensional data
            // pages keep master's behaviour: their views add key information
            // in place of a short description.
            datapageData.descriptionShort ||= variableMetadata.description
            // The box gives the unit the chart shows
            datapageData.unit = getUnitAsCharted(datapageData, chartIndicator)
            // Each pane shows who manages its own indicator's dataset
            datapageData.owners = datasetOwners.filter(
                ({ datasetId }) => datasetId === variableMetadata.datasetId
            )
            return {
                chartIndicator,
                datapageData,
                faqEntries: await getFaqEntries(faqGdocs, variableMetadata),
                // The chart's word on it outranks the indicator's own
                isProjection:
                    chartIndicator.chartIsProjection ??
                    variableMetadata.display?.isProjection ??
                    false,
                variableName: variableMetadata.name,
            }
        },
        { concurrency: 5 }
    )
}

/**
 * The page's Research & Writing: articles that embed a chart of its primary
 * indicator, narrowed by `processRelatedResearch` as on any data page, then
 * articles that embed a chart of one of its other Y indicators, but only those
 * that share a topic tag with the page. A scatter's X, size and colour
 * indicators are left out: they set the chart's axes and scales rather than
 * its subject, and one X like GDP per capita sits under dozens of unrelated
 * articles.
 */
async function getRelatedResearch(
    knex: db.KnexReadonlyTransaction,
    grapher: GrapherInterface,
    primaryVariableId: number,
    topicTags: string[]
): Promise<DataPageRelatedResearch[]> {
    const primaryResearch = processRelatedResearch(
        await getRelatedResearchAndWritingForVariables(knex, [
            primaryVariableId,
        ]),
        topicTags
    )
    const otherYVariableIds = _.uniq(
        _.compact(
            (grapher.dimensions ?? [])
                .filter((dim) => dim.property === DimensionProperty.y)
                .map((dim) => dim.variableId)
        )
    ).filter((id) => id !== primaryVariableId)
    if (!otherYVariableIds.length || !topicTags.length) return primaryResearch

    const primaryUrls = new Set(primaryResearch.map((research) => research.url))
    const otherResearch = (
        await getRelatedResearchAndWritingForVariables(knex, otherYVariableIds)
    ).filter(
        (research) =>
            !primaryUrls.has(research.url) &&
            _.intersection(research.tags, topicTags).length > 0
    )
    return [...primaryResearch, ...otherResearch]
}

export async function renderDataPageV2(
    {
        variableId,
        variableMetadata,
        isPreviewing,
        isPublished,
        useIndicatorGrapherConfigs,
        pageGrapher,
        imageMetadataDictionary = {},
        archiveContextDictionary,
        teamPagePhotos,
        topicAreaAssignments,
    }: {
        variableId: number
        variableMetadata: OwidVariableWithSource
        isPreviewing: boolean
        isPublished: boolean
        useIndicatorGrapherConfigs: boolean
        pageGrapher?: GrapherInterface
        imageMetadataDictionary?: Record<string, ImageMetadata>
        archiveContextDictionary?: Record<number, ArchiveContext | undefined>
        teamPagePhotos?: TeamPagePhoto[]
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

    const panes = await loadIndicatorPanes(
        knex,
        grapher,
        { variableId, variableMetadata },
        { isPreviewing }
    )
    const { datapageData, faqEntries, multiIndicatorMetadata } =
        arrangeIndicatorPanes(panes, { chartTitle: grapher.title })
    // The page is part of one publication, its primary indicator's topic,
    // whichever indicator's pane is showing
    datapageData.primaryTopic = await getPrimaryTopic(
        knex,
        datapageData.topicTagsLinks
    )

    const { tagGraph, byChartId } =
        topicAreaAssignments ??
        (await getTopicAreaAssignmentsForChart(knex, grapher))
    // The indicator's own topic tags come first: indicator-page previews have
    // no chart id, so the byChartId route can't resolve them.
    const topicArea =
        tagGraph.getTopicAreaNameForTagNames(
            datapageData.topicTagsLinks ?? []
        ) ?? (grapher.id !== undefined ? byChartId[grapher.id] : undefined)

    let imageMetadata: Record<string, ImageMetadata> = {}

    // The managers of every pane's dataset, whose author pages the box links
    const ownerNames = _.uniq(
        panes
            .flatMap((pane) => pane.datapageData.owners ?? [])
            .flatMap((dataset) => dataset.owners)
    )
    const archiveContext =
        grapher.id !== undefined
            ? archiveContextDictionary?.[grapher.id]
            : undefined

    datapageData.linkedAuthors = await getLinkedAuthorsForOwners(
        knex,
        ownerNames,
        {
            teamPagePhotos,
            // Archive pages leave photos out
            skipTeamPagePhotos: archiveContext?.type === "archive-page",
        }
    )

    // If we're baking to an archival page, then we want to skip a bunch of sections
    // where the links would break
    if (archiveContext?.type !== "archive-page") {
        if (grapher.id !== undefined) {
            const relatedCharts = await getRelatedChartCards(
                knex,
                grapher.id,
                datapageData.topicTagsLinks ?? []
            )
            datapageData.relatedCharts = relatedCharts.map((chart) => ({
                ...chart,
                archiveContext: archiveContextDictionary?.[chart.chartId],
            }))
        }

        datapageData.relatedResearch = await getRelatedResearch(
            knex,
            grapher,
            variableId,
            datapageData.topicTagsLinks ?? []
        )

        const relatedResearchFilenames = datapageData.relatedResearch
            .map((r) => r.imageUrl)
            .filter((f): f is string => !!f)

        // Archived pages have no image assets, so managers show initials
        const linkedAuthorFilenames = (datapageData.linkedAuthors ?? [])
            .map((author) => author.featuredImage)
            .filter((f): f is string => !!f)

        imageMetadata = {
            ...imageMetadata,
            ..._.pick(
                imageMetadataDictionary,
                _.uniq([...relatedResearchFilenames, ...linkedAuthorFilenames])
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
            multiIndicatorMetadata={multiIndicatorMetadata}
            topicArea={topicArea}
            canonicalUrl={canonicalUrl}
            baseUrl={BAKED_BASE_URL}
            isPreviewing={isPreviewing}
            isPublished={isPublished}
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
    options: { isPublished: boolean }
) => {
    const archiveContextDictionary =
        await getLatestArchivedChartPageVersionsIfEnabled(knex)
    const datapage = await renderDatapageIfApplicable(grapher, true, knex, {
        isPublished: options.isPublished,
        archiveContextDictionary,
    })
    if (datapage) return datapage

    return renderGrapherPage(grapher, knex, {
        isPublished: options.isPublished,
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
        isPublished,
        archiveContext,
        isPreviewing,
        topicAreaAssignments,
    }: {
        isPublished: boolean
        archiveContext?: ArchiveContext
        isPreviewing?: boolean
        topicAreaAssignments?: db.TopicAreaAssignments
    }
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
            isPublished={isPublished}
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
            teamPagePhotos: args.teamPagePhotos,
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
    teamPagePhotos: TeamPagePhoto[]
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
        WHERE c.published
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
            const teamPagePhotos = await getTeamPagePhotos(knex)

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
                    teamPagePhotos,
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
