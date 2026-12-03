import { traceJob } from "../serverUtils/sentryTracing.js"
import * as _ from "lodash-es"
import * as R from "remeda"
import fs from "fs-extra"
import path from "path"
import ProgressBar from "progress"
import { stringify } from "safe-stable-stringify"
import {
    ImageMetadata,
    GrapherInterface,
    MultiDimDataPageConfigPreProcessed,
    MultiDimDataPageProps,
    FaqEntryKeyedByGdocIdAndFragmentId,
    MultiDimDataPageConfigEnriched,
    MultiDimDataPageInitialViewData,
    PostsGdocsVariablesFaqsTableName,
    DbPlainPostGdocVariableFaq,
    DbEnrichedImage,
    ArchiveMetaInformation,
    ArchiveContext,
    ArchivedPageVersion,
    DataPageRelatedResearch,
    MULTI_DIM_COMPANION_FILE_SUFFIX,
    MultiDimPageCompanion,
} from "@ourworldindata/types"
import {
    getMultiDimPageTitle,
    merge,
    MultiDimDataPageConfig,
    multiDimDimensionsToViewQueryStr,
} from "@ourworldindata/utils"
import { GrapherState } from "@ourworldindata/grapher"
import * as db from "../db/db.js"
import { getImagesByFilenames } from "../db/model/Image.js"
import { getRelatedResearchAndWritingForVariables } from "../db/model/Post.js"
import { renderToHtmlPage } from "./siteRenderers.js"
import { MultiDimDataPage } from "../site/multiDim/MultiDimDataPage.js"
import {
    ARCHIVE_BASE_URL,
    BAKED_BASE_URL,
    BAKED_GRAPHER_URL,
} from "../settings/serverSettings.js"
import { deleteOldGraphers } from "./GrapherBakingUtils.js"
import {
    getVariableMetadata,
    getVariableTitleMetadataByIds,
} from "../db/model/Variable.js"
import pMap from "p-map"
import { fetchAndParseFaqs, getPrimaryTopic } from "./DatapageHelpers.js"
import { getAllPublishedChartSlugs } from "../db/model/Chart.js"
import {
    getAllPublishedMultiDimDataPagesBySlug,
    getMultiDimDataPageByCatalogPath,
    getMultiDimDataPageBySlug,
} from "../db/model/MultiDimDataPage.js"
import { MultiDimArchivalManifest } from "../serverUtils/archivalUtils.js"
import { getLatestArchivedMultiDimPageVersions } from "../db/model/ArchivedMultiDimVersion.js"
import { getDatapageDataV2 } from "../site/dataPage.js"
import {
    getChartConfigByUuid,
    getChartConfigsByUuids,
} from "../db/model/ChartConfigs.js"
import { maybeAddChangeInPrefix } from "./algolia/utils/shared.js"

const getLatestMultiDimArchivedVersionsIfEnabled = async (
    knex: db.KnexReadonlyTransaction,
    multiDimIds?: number[]
): Promise<Record<number, ArchivedPageVersion>> => {
    if (!ARCHIVE_BASE_URL) return {}

    return await getLatestArchivedMultiDimPageVersions(knex, multiDimIds)
}

export function getRelevantIndicatorIds(
    config: MultiDimDataPageConfigPreProcessed
) {
    // A "relevant" indicator id is the first y indicator of each view
    const allIndicatorIds = config.views
        .map((view) => view.indicators.y?.[0]?.id)
        .filter((id) => id !== undefined)

    return new Set(allIndicatorIds)
}

export async function getRelevantIndicatorMetadata(
    variableIds: Iterable<number>
) {
    const metadata = await pMap(
        variableIds,
        async (id) => {
            return getVariableMetadata(id)
        },
        { concurrency: 10 }
    )

    return R.indexBy(metadata, (m) => m.id)
}

async function getFaqRelationsFromDb(
    knex: db.KnexReadonlyTransaction,
    variableIds: number[]
) {
    return await knex<DbPlainPostGdocVariableFaq>(
        PostsGdocsVariablesFaqsTableName
    )
        .whereIn("variableId", variableIds)
        .orderBy("displayOrder", "asc")
}

const getFaqEntries = async (
    knex: db.KnexReadonlyTransaction,
    variableIds: Iterable<number>
): Promise<FaqEntryKeyedByGdocIdAndFragmentId> => {
    const faqRelations = await getFaqRelationsFromDb(knex, [...variableIds])
    const faqGdocIds = _.uniq(faqRelations.map((rel) => rel.gdocId))
    const faqGdocs = await fetchAndParseFaqs(knex, faqGdocIds, {
        isPreviewing: false,
    })

    const faqs = faqRelations.reduce(
        (acc, { gdocId, fragmentId }) => {
            const faqContent = faqGdocs[gdocId]?.[fragmentId]?.content
            if (faqContent) {
                acc[gdocId] ??= {}
                acc[gdocId][fragmentId] = faqContent
            }
            return acc
        },
        {} as FaqEntryKeyedByGdocIdAndFragmentId["faqs"]
    )

    return { faqs }
}

/**
 * The effective grapher title of a multi-dim view, resolved from its merged
 * metadata (variable metadata + multi-dim-level and view-level overrides) and its
 * full chart config. Mirrors what Grapher renders as the chart title: the
 * config's title, falling back to the indicator's public title or name. Shared
 * between the Algolia multi-dim view records and the companion file baked
 * alongside multi-dim pages, so search records and the page titles served to
 * search engines match the title shown on the chart.
 */
export function getMultiDimViewTitle(
    metadata: {
        name?: string
        display?: { name?: string } | null
        presentation?: { titlePublic?: string } | null
    },
    chartConfig: GrapherInterface | undefined,
    grapherState: GrapherState | undefined
): string {
    return maybeAddChangeInPrefix(
        chartConfig?.title ||
            metadata.presentation?.titlePublic ||
            metadata.display?.name ||
            metadata.name ||
            "",
        grapherState?.shouldAddChangeInPrefixToTitle ?? false
    )
}

/**
 * Build the companion JSON file that gets baked alongside the multi-dim page
 * and is read by the Cloudflare Function serving /grapher/[slug] (see
 * rewriteMetaTags).
 */
export async function getMultiDimPageCompanion(
    knex: db.KnexReadonlyTransaction,
    config: MultiDimDataPageConfigEnriched
): Promise<MultiDimPageCompanion> {
    const chartConfigs = await getChartConfigsByUuids(
        knex,
        config.views.map((view) => view.fullConfigId)
    )
    const variableMetadataById = await getVariableTitleMetadataByIds(knex, [
        ...getRelevantIndicatorIds(config),
    ])

    const views: MultiDimPageCompanion["views"] = {}
    for (const view of config.views) {
        const chartConfig = chartConfigs.get(view.fullConfigId)
        const variableId = view.indicators.y?.[0]?.id
        const variableMetadata = variableId
            ? variableMetadataById.get(variableId)
            : undefined
        const metadata = merge(
            {},
            variableMetadata ?? {},
            config.metadata ?? {},
            view.metadata ?? {}
        )
        const title = getMultiDimViewTitle(
            metadata,
            chartConfig,
            chartConfig ? new GrapherState(chartConfig) : undefined
        )
        if (title) {
            views[multiDimDimensionsToViewQueryStr(view.dimensions)] = {
                title,
            }
        }
    }
    return { title: getMultiDimPageTitle(config.title), views }
}

export async function renderMultiDimDataPageFromConfig({
    knex,
    slug,
    config,
    imageMetadataDictionary,
    tagHierarchiesByChildName,
    isPreviewing = false,
    archiveContext,
}: {
    knex: db.KnexReadonlyTransaction
    slug: string | null
    config: MultiDimDataPageConfigEnriched
    imageMetadataDictionary?: Record<string, ImageMetadata>
    tagHierarchiesByChildName?: db.TagHierarchiesByChildName
    isPreviewing?: boolean
    archiveContext?: ArchiveContext
}) {
    const pageConfig = MultiDimDataPageConfig.fromObject(config)
    const indicatorIds = getRelevantIndicatorIds(config)
    const faqEntries = await getFaqEntries(knex, indicatorIds)
    const initialViewDimensions = pageConfig.getDefaultSelectedChoices()
    const initialView = pageConfig.findViewByDimensions(initialViewDimensions)

    let initialViewData: MultiDimDataPageInitialViewData | undefined
    const initialViewIndicatorId = initialView?.indicators?.y?.[0]?.id
    if (initialView && initialViewIndicatorId) {
        const [variableMetadata, fullGrapherConfig] = await Promise.all([
            // Uncached, like data pages: a bake right after ETL updated the
            // metadata must not render the CDN's old copy, since an
            // incremental bake won't render the page again
            getVariableMetadata(initialViewIndicatorId, { noCache: true }),
            getChartConfigByUuid(knex, initialView.fullConfigId),
        ])
        if (!fullGrapherConfig) {
            throw new Error(
                `Missing full grapher config for multi-dim view ${initialView.fullConfigId}`
            )
        }
        const mergedMetadata = pageConfig.mergeViewMetadata(
            initialViewDimensions,
            variableMetadata
        )
        initialViewData = {
            ...getDatapageDataV2(mergedMetadata, fullGrapherConfig),
            faqs: mergedMetadata.presentation?.faqs ?? [],
        }
    }

    // PRIMARY TOPIC
    const primaryTopic = await getPrimaryTopic(knex, config.topicTags)

    const topicArea = db.getTopicAreaNameForTagNames(
        config.topicTags ?? [],
        tagHierarchiesByChildName ??
            (await db.getTagHierarchiesByChildName(knex))
    )

    let relatedResearchCandidates: DataPageRelatedResearch[] = []
    let imageMetadata: Record<string, ImageMetadata> = {}

    // If we're baking to an archival page, then we want to skip a bunch of sections
    // where the links would break
    if (archiveContext?.type !== "archive-page") {
        // Related research
        relatedResearchCandidates =
            indicatorIds.size > 0
                ? await getRelatedResearchAndWritingForVariables(knex, [
                      ...indicatorIds,
                  ])
                : []

        const relatedResearchFilenames = _.uniq(
            relatedResearchCandidates.map((r) => r.imageUrl).filter(Boolean)
        )

        if (imageMetadataDictionary) {
            imageMetadata = _.pick(
                imageMetadataDictionary,
                relatedResearchFilenames
            )
        } else {
            const images = await getImagesByFilenames(
                knex,
                relatedResearchFilenames
            )
            imageMetadata = R.indexBy(images, (image) => image.filename)
        }
    }

    let canonicalUrl: string
    if (archiveContext?.type === "archive-page") {
        canonicalUrl = archiveContext.archiveUrl
    } else {
        canonicalUrl = slug ? `${BAKED_GRAPHER_URL}/${slug}` : ""
    }

    const props = {
        baseUrl: BAKED_BASE_URL,
        canonicalUrl,
        slug,
        configObj: pageConfig.config,
        initialViewData,
        initialViewDimensions,
        faqEntries,
        primaryTopic,
        topicArea,
        relatedResearchCandidates,
        imageMetadata,
        isPreviewing,
        archiveContext,
    }

    return renderMultiDimDataPageFromProps(props)
}

export const renderMultiDimDataPageBySlug = async (
    knex: db.KnexReadonlyTransaction,
    slug: string,
    { onlyPublished = true }: { onlyPublished?: boolean } = {}
) => {
    const dbRow = await getMultiDimDataPageBySlug(knex, slug, { onlyPublished })
    if (!dbRow) throw new Error(`No multi-dim site found for slug: ${slug}`)

    const archivedVersion = await getLatestMultiDimArchivedVersionsIfEnabled(
        knex,
        [dbRow.id]
    )

    return renderMultiDimDataPageFromConfig({
        knex,
        slug,
        config: dbRow.config,
        archiveContext: archivedVersion[dbRow.id],
    })
}

export async function renderMultiDimDataPageByCatalogPath(
    knex: db.KnexReadonlyTransaction,
    catalogPath: string
) {
    const dbRow = await getMultiDimDataPageByCatalogPath(knex, catalogPath)
    if (!dbRow)
        throw new Error(
            `No multi-dim site found for catalog path: ${catalogPath}`
        )

    const archivedVersion = await getLatestMultiDimArchivedVersionsIfEnabled(
        knex,
        [dbRow.id]
    )

    return renderMultiDimDataPageFromConfig({
        knex,
        slug: dbRow.slug,
        config: dbRow.config,
        archiveContext: archivedVersion[dbRow.id],
    })
}

export const renderMultiDimDataPageFromProps = async (
    props: MultiDimDataPageProps
) => {
    return renderToHtmlPage(<MultiDimDataPage {...props} />)
}

export const bakeMultiDimDataPage = async (
    knex: db.KnexReadonlyTransaction,
    bakedSiteDir: string,
    slug: string,
    config: MultiDimDataPageConfigEnriched,
    imageMetadata: Record<string, ImageMetadata>,
    archivedVersion?: ArchiveContext,
    tagHierarchiesByChildName?: db.TagHierarchiesByChildName
) => {
    const renderedHtml = await renderMultiDimDataPageFromConfig({
        knex,
        slug,
        config,
        imageMetadataDictionary: imageMetadata,
        tagHierarchiesByChildName,
        archiveContext: archivedVersion,
    })
    const outPath = path.join(bakedSiteDir, `grapher/${slug}.html`)
    await fs.writeFile(outPath, renderedHtml)

    const companion = await getMultiDimPageCompanion(knex, config)
    const companionPath = path.join(
        bakedSiteDir,
        `grapher/${slug}${MULTI_DIM_COMPANION_FILE_SUFFIX}`
    )
    // Stable stringify so that unchanged content produces a byte-identical
    // file, keeping the asset's content hash (and thus its ETag and cache
    // entries) stable across bakes.
    await fs.writeFile(companionPath, stringify(companion))
}

/**
 * Bakes all published multi-dim pages, or only those in `slugsToBake`, and
 * deletes the pages of multi-dims that are no longer published.
 */
export const bakeAllMultiDimDataPages = async (
    knex: db.KnexReadonlyTransaction,
    bakedSiteDir: string,
    imageMetadata: Record<string, ImageMetadata>,
    slugsToBake?: Set<string>
) => {
    const { multiDimsBySlug, archivedVersions } = await traceJob(
        "prepare-multidim-pages",
        async () => {
            const multiDimsBySlug =
                await getAllPublishedMultiDimDataPagesBySlug(knex)

            // Fetch archived versions for all multi-dim pages
            const multiDimIds = multiDimsBySlug
                .values()
                .map((row) => row.id)
                .toArray()
            const archivedVersions =
                await getLatestMultiDimArchivedVersionsIfEnabled(
                    knex,
                    multiDimIds
                )
            return { multiDimsBySlug, archivedVersions }
        }
    )
    const tagHierarchiesByChildName =
        await db.getTagHierarchiesByChildName(knex)

    const multiDimsToBake = multiDimsBySlug
        .entries()
        .filter(([slug]) => !slugsToBake || slugsToBake.has(slug))
        .toArray()

    const progressBar = new ProgressBar(
        "bake multi-dim page [:bar] :current/:total :elapseds :rate/s :name\n",
        {
            width: 20,
            total: multiDimsToBake.length + 1,
            renderThrottle: 0,
        }
    )
    // Delete the companion files of slugs that aren't published multi-dims
    // (anymore), including those that were taken over by a regular chart,
    // whose .html deleteOldGraphers won't remove; the bake below overwrites
    // the others.
    const companionPaths = fs.globSync(
        `${bakedSiteDir}/grapher/*${MULTI_DIM_COMPANION_FILE_SUFFIX}`
    )
    await Promise.all(
        companionPaths
            .filter(
                (companionPath) =>
                    !multiDimsBySlug.has(
                        path.basename(
                            companionPath,
                            MULTI_DIM_COMPANION_FILE_SUFFIX
                        )
                    )
            )
            .map((companionPath) => fs.remove(companionPath))
    )

    for (const [slug, row] of multiDimsToBake) {
        await traceJob(
            "bake-multidim-page",
            async () => {
                await bakeMultiDimDataPage(
                    knex,
                    bakedSiteDir,
                    slug,
                    row.config,
                    imageMetadata,
                    archivedVersions[row.id],
                    tagHierarchiesByChildName
                )
                progressBar.tick({ name: slug })
            },
            { "page.slug": slug }
        )
    }
    await traceJob("cleanup-multidim-pages", async () => {
        const publishedSlugs = multiDimsBySlug.keys()
        const chartSlugs = await getAllPublishedChartSlugs(knex)
        const newSlugs = [...publishedSlugs, ...chartSlugs]
        await deleteOldGraphers(bakedSiteDir, newSlugs)
        progressBar.tick({ name: `✅ Deleted old multi-dim pages` })
    })
}

// Function to bake a single multi-dim data page for archival
export const bakeSingleMultiDimDataPageForArchival = async (
    bakedSiteDir: string,
    slug: string,
    config: MultiDimDataPageConfigEnriched,
    knex: db.KnexReadonlyTransaction,
    {
        imageMetadataDictionary,
        tagHierarchiesByChildName,
        archiveInfo,
        manifest,
    }: {
        imageMetadataDictionary?: Record<string, DbEnrichedImage>
        tagHierarchiesByChildName?: db.TagHierarchiesByChildName
        archiveInfo: ArchiveMetaInformation
        manifest: MultiDimArchivalManifest
    }
) => {
    const outPathHtml = `${bakedSiteDir}/grapher/${slug}.html`
    await fs.writeFile(
        outPathHtml,
        await renderMultiDimDataPageFromConfig({
            knex,
            slug,
            config,
            imageMetadataDictionary,
            tagHierarchiesByChildName,
            isPreviewing: false,
            archiveContext: archiveInfo,
        })
    )
    const outPathManifest = `${bakedSiteDir}/grapher/${slug}.manifest.json`

    await fs.writeFile(outPathManifest, stringify(manifest, undefined, 2))
}
