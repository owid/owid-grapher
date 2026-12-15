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
    DataPageDataV2,
    DatasetOwners,
    FaqDictionary,
    IndicatorPaneData,
    MultiIndicatorMetadata,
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
    PrimaryTopic,
} from "@ourworldindata/types"
import ProgressBar from "progress"
import {
    getVariableDistribution,
    getIndicatorChartConfig,
    getVariableMetadata,
    getVariableOfDatapageIfApplicable,
    getOwnersForVariables,
    getVariableSliceMetadata,
} from "../db/model/Variable.js"
import {
    fetchAndParseFaqs,
    getLinkedAuthorsForOwners,
    getPrimaryTopic,
    resolveFaqsForVariable,
} from "./DatapageHelpers.js"
import { getTeamPagePhotos, TeamPagePhoto } from "../db/model/Gdoc/GdocBase.js"
import { getDatapageDataV2 } from "../site/dataPage.js"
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
import { stitchIndicatorPanes } from "./stitchIndicatorPanes.js"
import {
    PlannedIndicatorPane,
    hasMultipleIndicators,
    planIndicatorPanes,
} from "./indicatorPanePlan.js"
import { shouldShowIndicatorList } from "./stitchedIndicatorList.js"
import { getLatestArchivedChartPageVersionsIfEnabled } from "../db/model/ArchivedChartVersion.js"

/** Set from the query string of the admin's preview routes */
export interface DatapageRenderOptions {
    /** Render a data page even if the chart isn't one by the usual rules */
    forceDatapage?: boolean
    /** Give each indicator its own pane even where they could be stitched */
    disableMetadataStitching?: boolean
}

export type PreviewRenderOptions = DatapageRenderOptions & {
    isPublished: boolean
}

/**
 * The render options of an admin preview: the chart's own settings, which
 * `?forceDatapage=` and `?disableMetadataStitching=` can override
 */
export const parseDatapageRenderOptions = (
    query: Record<string, unknown>,
    chart: { published: boolean; forceDatapage: boolean }
): PreviewRenderOptions => ({
    isPublished: chart.published,
    forceDatapage:
        query.forceDatapage === undefined
            ? chart.forceDatapage
            : query.forceDatapage === "true",
    disableMetadataStitching: query.disableMetadataStitching === "true",
})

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
        forceDatapage,
        disableMetadataStitching,
    }: {
        isPublished: boolean
        imageMetadataDictionary?: Record<string, DbEnrichedImage>
        archiveContextDictionary?: Record<number, ArchiveContext | undefined>
        teamPagePhotos?: TeamPagePhoto[]
        topicAreaAssignments?: db.TopicAreaAssignments
    } & DatapageRenderOptions
) => {
    const variable = await getVariableOfDatapageIfApplicable(knex, grapher, {
        // A chart with several indicators is a data page without needing a
        // `datapages` row
        forceDatapage: forceDatapage || hasMultipleIndicators(grapher),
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
            isPublished,
            useIndicatorGrapherConfigs: false,
            pageGrapher: grapher,
            imageMetadataDictionary,
            archiveContextDictionary,
            disableMetadataStitching,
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

type LoadedIndicatorPane = IndicatorPaneData & { variableId: number }

/** What the panes of one page share, read once for all of them */
interface SharedPaneData {
    grapher: GrapherInterface
    faqGdocs: Record<string, FaqDictionary>
    datasetOwners: DatasetOwners[]
    getPrimaryTopicForTags: (
        tags: string[] | undefined
    ) => Promise<PrimaryTopic | undefined>
}

async function loadIndicatorPane(
    variableMetadata: OwidVariableWithSource,
    /** Given for each pane of a chart with several indicators */
    pane: PlannedIndicatorPane | undefined,
    { grapher, faqGdocs, datasetOwners, getPrimaryTopicForTags }: SharedPaneData
): Promise<LoadedIndicatorPane> {
    const datapageData = getDatapageDataV2(variableMetadata, grapher, pane)
    datapageData.primaryTopic = await getPrimaryTopicForTags(
        datapageData.topicTagsLinks
    )
    // Each pane shows who manages its own indicator's dataset
    datapageData.owners = datasetOwners.filter(
        ({ datasetId }) => datasetId === variableMetadata.datasetId
    )
    return {
        variableId: variableMetadata.id,
        datapageData,
        faqEntries: await getFaqEntries(faqGdocs, variableMetadata),
    }
}

/**
 * Stitches the panes into one where they agree, and otherwise keeps one for
 * each indicator.
 */
async function arrangeIndicatorPanes(
    knex: db.KnexReadonlyTransaction,
    panes: LoadedIndicatorPane[],
    allowStitching: boolean
): Promise<{
    datapageData: DataPageDataV2
    multiIndicator?: MultiIndicatorMetadata
}> {
    const [primaryPane, ...additionalPanes] = panes
    if (additionalPanes.length === 0)
        return { datapageData: primaryPane.datapageData }

    const stitchedPane = allowStitching
        ? stitchIndicatorPanes(panes)
        : undefined
    if (!stitchedPane)
        return {
            datapageData: primaryPane.datapageData,
            multiIndicator: {
                type: "switcher",
                additionalPanes: additionalPanes.map(
                    ({ datapageData, faqEntries }) => ({
                        // The browser only reads the primary pane's chart
                        // config
                        datapageData: { ...datapageData, chartConfig: {} },
                        faqEntries,
                    })
                ),
            },
        }

    const sliceMetadata = await getVariableSliceMetadata(
        knex,
        panes.map((pane) => pane.variableId)
    )
    return {
        datapageData: stitchedPane.datapageData,
        multiIndicator: {
            type: "stitched",
            indicators: stitchedPane.indicators,
            showIndicatorList: shouldShowIndicatorList(
                stitchedPane.indicators,
                panes.map((pane) => sliceMetadata.get(pane.variableId))
            ),
            sourcesWithIndicatorLinks: stitchedPane.sourcesWithIndicatorLinks,
        },
    }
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
        disableMetadataStitching,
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
    } & Pick<DatapageRenderOptions, "disableMetadataStitching">,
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

    const plannedPanes = planIndicatorPanes(grapher)
    // The primary indicator's pane comes first
    const orderedPanes: PlannedIndicatorPane[] = [
        plannedPanes.find((pane) => pane.variableId === variableId) ?? {
            variableId,
        },
        ...plannedPanes.filter((pane) => pane.variableId !== variableId),
    ]
    const isMultiIndicator = orderedPanes.length > 1
    const paneVariableMetadata = [
        variableMetadata,
        ...(await pMap(
            orderedPanes.slice(1),
            // Not cached, like the primary indicator's
            (pane) => getVariableMetadata(pane.variableId, { noCache: true }),
            { concurrency: 5 }
        )),
    ]

    // Indicators of one dataset tend to share their FAQ documents, owners and
    // topic
    const sharedPaneData: SharedPaneData = {
        grapher,
        faqGdocs: await fetchAndParseFaqs(
            knex,
            getFaqGdocIds(paneVariableMetadata),
            { isPreviewing }
        ),
        datasetOwners: await getOwnersForVariables(
            knex,
            orderedPanes.map((pane) => pane.variableId)
        ),
        getPrimaryTopicForTags: _.memoize(
            (tags) => getPrimaryTopic(knex, tags),
            (tags) => tags?.[0]
        ),
    }
    const panes = await pMap(
        orderedPanes,
        (pane, i) =>
            loadIndicatorPane(
                paneVariableMetadata[i],
                // A lone indicator is described by the chart, and so titled
                // by it
                isMultiIndicator ? pane : undefined,
                sharedPaneData
            ),
        { concurrency: 5 }
    )
    const { faqEntries } = panes[0]
    const { datapageData, multiIndicator } = await arrangeIndicatorPanes(
        knex,
        panes,
        !disableMetadataStitching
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

        datapageData.relatedResearch =
            await getRelatedResearchAndWritingForVariables(knex, [variableId])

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
            multiIndicator={multiIndicator}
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
    options: PreviewRenderOptions
) => {
    const archiveContextDictionary =
        await getLatestArchivedChartPageVersionsIfEnabled(knex)
    const datapage = await renderDatapageIfApplicable(grapher, true, knex, {
        isPublished: options.isPublished,
        archiveContextDictionary,
        forceDatapage: options.forceDatapage,
        disableMetadataStitching: options.disableMetadataStitching,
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
