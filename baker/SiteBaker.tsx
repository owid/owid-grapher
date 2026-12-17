// This should be imported as early as possible so the global error handler is
// set up before any errors are thrown.
import "../serverUtils/instrument.js"
import { traceJob } from "../serverUtils/sentryTracing.js"

import * as _ from "lodash-es"
import fs from "fs-extra"
import path from "path"
import ProgressBar from "progress"
import { stringify } from "safe-stable-stringify"
import * as db from "../db/db.js"
import { BASE_DIR } from "../settings/serverSettings.js"
import { FEATURE_FLAGS, Features } from "../settings/clientSettings.mjs"

import {
    renderFrontPage,
    renderSearchPage,
    renderDonatePage,
    makeAtomFeed,
    feedbackPage,
    renderNotFoundPage,
    renderGdoc,
    makeAtomFeedNoTopicPages,
    renderThankYouPage,
    makeDataInsightsAtomFeed,
    renderGdocTombstone,
    renderEmailNotificationsPreferencesPage,
    renderExplorerIndexPage,
    renderLatestPage,
    renderSubscribePage,
    renderDatasetPage,
} from "../baker/siteRenderers.js"
import { makeSitemap } from "../baker/sitemap.js"
import {
    AnnouncementLatestType,
    checkIsAnnouncement,
    deriveAnnouncementLatestType,
    LinkedAuthor,
    LinkedChart,
    LinkedIndicator,
    extractDetailsFromSyntax,
    OwidGdocErrorMessageType,
    ImageMetadata,
    OwidGdoc,
    OwidGdocMinimalPostInterface,
    excludeUndefined,
    TombstonePageData,
    gdocUrlRegex,
    NarrativeChartInfo,
    ArchiveContext,
    OwidGdocType,
    getEntitiesForProfile,
    LinkedStaticViz,
    TOPIC_AREA_NAMES,
} from "@ourworldindata/utils"
import { execWrapper } from "../db/execWrapper.js"
import { getCloudflarePagesRedirects } from "./redirects.js"
import { bakeAllChangedGrapherPagesAndDeleteRemovedGraphers } from "./GrapherBaker.js"
import { EXPLORERS_ROUTE_FOLDER } from "@ourworldindata/explorer"
import {
    bakeAllExplorerRedirects,
    bakeAllPublishedExplorers,
} from "./ExplorerBaker.js"
import { ExplorerAdminServer } from "../explorerAdminServer/ExplorerAdminServer.js"
import { getAllImages } from "../db/model/Image.js"
import { generateEmbedSnippet } from "../site/viteUtils.js"
import { logErrorAndMaybeCaptureInSentry } from "../serverUtils/errorLog.js"
import { fetchAllChartsBlockResults } from "./allChartsBlockResults.js"
import { mapSlugsToConfigs } from "../db/model/Chart.js"
import { GdocDataInsight } from "../db/model/Gdoc/GdocDataInsight.js"
import {
    GdocProfile,
    instantiateProfileForEntity,
} from "../db/model/Gdoc/GdocProfile.js"
import {
    prepareCalloutTablesForProfile,
    checkShouldProfileRender,
} from "../db/model/Gdoc/dataCallouts.js"
import {
    gdocFromJSON,
    getMinimalGdocBaseObjects,
    getLatestAnnouncementsByType,
    getLatestDataInsights,
    LatestAnnouncements,
    getAndLoadGdocBySlug,
} from "../db/model/Gdoc/GdocFactory.js"
import { getBakePath } from "@ourworldindata/components"
import { GdocAuthor, getMinimalAuthors } from "../db/model/Gdoc/GdocAuthor.js"
import { GdocPost } from "../db/model/Gdoc/GdocPost.js"
import {
    getBestBreadcrumbs,
    loadTagGraph,
    loadTopicTagGraph,
} from "../db/model/TagGraph.js"
import { getLatestArchivedPostPageVersionsIfEnabled } from "../db/model/ArchivedPostVersion.js"
import {
    makeExplorerLinkedChart,
    makeGrapherLinkedChart,
    makeMultiDimLinkedChart,
    getLinkedIndicatorsForCharts,
} from "../db/model/Gdoc/GdocBase.js"
import { DATA_INSIGHTS_ATOM_FEED_NAME } from "../site/SiteConstants.js"
import { getTombstones } from "../db/model/GdocTombstone.js"
import { bakeAllMultiDimDataPages } from "./MultiDimBaker.js"
import { bakeAllPublishedSlideshows } from "./SlideshowBaker.js"
import { getAllLinkedPublishedMultiDimDataPages } from "../db/model/MultiDimDataPage.js"
import { getPublicDonorNames } from "../db/model/Donor.js"
import { getNarrativeChartsInfo } from "../db/model/NarrativeChart.js"
import { getLinkedStaticVizByNames } from "../db/model/StaticViz.js"
import {
    getExplorerRedirects,
    getGrapherToChartAndMultiDimRedirects,
} from "./redirectsFromDb.js"
import * as R from "remeda"
import { getDods, getParsedDodsDictionary } from "../db/model/Dod.js"
import { getLatestArchivedChartPageVersionsIfEnabled } from "../db/model/ArchivedChartVersion.js"
import { getLatestArchivedMultiDimPageVersionsIfEnabled } from "../db/model/ArchivedMultiDimVersion.js"
import { SEARCH_BASE_PATH } from "../site/search/searchUtils.js"
import {
    fetchDatasetPageList,
    getDatasetPageSlug,
    type DatasetPageListEntry,
} from "./datasetPage/datasetPageFiles.js"
import { PostArchivalManifest } from "../serverUtils/archivalUtils.js"
import {
    BakeState,
    getChangedPageKeys,
    IncrementalBakeStep,
    PageInputChecksums,
    readBakeState,
    writeBakeState,
} from "./bakeState.js"
import {
    getChartPageInputChecksums,
    getCountryProfileInputChecksums,
    getExplorerPageInputChecksums,
    getGdocPostInputChecksums,
    getMultiDimPageInputChecksums,
    ChecksumInputs,
    getChecksumInputs,
} from "./bakeInputChecksums.js"

type PrefetchedAttachments = {
    donors: string[]
    linkedAuthors: LinkedAuthor[]
    linkedDocuments: Record<string, OwidGdocMinimalPostInterface>
    imageMetadata: Record<string, ImageMetadata>
    archivedVersions: {
        charts: Record<number, ArchiveContext | undefined>
        multiDims: Record<number, ArchiveContext | undefined>
    }
    linkedCharts: {
        graphers: Record<string, LinkedChart>
        explorers: Record<string, LinkedChart>
    }
    linkedIndicators: Record<number, LinkedIndicator>
    linkedNarrativeCharts: Record<string, NarrativeChartInfo>
    linkedStaticViz: Record<string, LinkedStaticViz>
    // For the carousel at the bottom of announcement pages
    latestAnnouncementsByType: Record<
        AnnouncementLatestType,
        LatestAnnouncements
    >
}

// These aren't all "wordpress" steps
// But they're only run when you have the full stack available
const wordpressSteps = ["assets", "blogIndex", "redirects", "rss"] as const

const nonWordpressSteps = [
    "specialPages",
    "countryProfiles",
    "explorers",
    "charts",
    "multiDimPages",
    "gdocPosts",
    "gdocTombstones",
    "dods",
    "dataInsights",
    "authors",
    "slideshows",
    "datasetPages",
] as const

const otherSteps = ["removeDeletedPosts"] as const

export const bakeSteps = [
    ...wordpressSteps,
    ...nonWordpressSteps,
    ...otherSteps,
]

export type BakeStep = (typeof bakeSteps)[number]

export type BakeStepConfig = Set<BakeStep>

const defaultSteps = new Set(bakeSteps)

function getProgressBarTotal(bakeSteps: BakeStepConfig): number {
    return bakeSteps.size
}

export class SiteBaker {
    private readonly bakedSiteDir: string
    baseUrl: string
    progressBar: ProgressBar
    explorerAdminServer: ExplorerAdminServer
    bakeSteps: BakeStepConfig
    private readonly incremental: boolean
    private readonly _renderedProfileEntityCodes: Map<string, string[]> =
        new Map()

    /**
     * With `incremental`, the steps in `incrementalBakeSteps` render only the
     * pages whose inputs changed since the previous bake into `bakedSiteDir`
     * (see `bakeChangedPages`). The other steps run as usual.
     */
    constructor(
        bakedSiteDir: string,
        baseUrl: string,
        bakeSteps: BakeStepConfig = defaultSteps,
        { incremental = false }: { incremental?: boolean } = {}
    ) {
        this.bakedSiteDir = bakedSiteDir
        this.baseUrl = baseUrl
        this.bakeSteps = bakeSteps
        this.incremental = incremental
        this.progressBar = new ProgressBar(
            "--- BakeAll [:bar] :current/:total :elapseds :name\n",
            {
                total: getProgressBarTotal(bakeSteps),
                renderThrottle: 0,
            }
        )
        this.explorerAdminServer = new ExplorerAdminServer()
    }

    private _bakeState: Promise<BakeState> | undefined
    private getBakeState(): Promise<BakeState> {
        this._bakeState ??= readBakeState(this.bakedSiteDir)
        return this._bakeState
    }

    private _checksumInputs: Promise<ChecksumInputs> | undefined
    private getChecksumInputs(
        knex: db.KnexReadonlyTransaction
    ): Promise<ChecksumInputs> {
        this._checksumInputs ??= getChecksumInputs(knex)
        return this._checksumInputs
    }

    /**
     * Runs a bake step that can render a subset of its pages. An incremental
     * bake renders only the pages whose input checksum changed since the
     * previous bake into this directory, and all of them if the step has no
     * input checksums from a previous bake; a regular bake renders all of them.
     * `bakePages` gets the keys of the pages to render, or undefined for all,
     * and is responsible for removing pages that no longer exist.
     *
     * Either way, the input checksums are recorded for the next incremental
     * bake.
     * They are taken before rendering, so that a change made while the step
     * runs is picked up by the next bake rather than lost.
     */
    private async bakeChangedPages(
        knex: db.KnexReadonlyTransaction,
        step: IncrementalBakeStep,
        getInputChecksums: (
            inputs: ChecksumInputs
        ) => Promise<PageInputChecksums>,
        bakePages: (keysToBake: Set<string> | undefined) => Promise<void>
    ): Promise<void> {
        const checksums = await traceJob(`input-checksum-${step}`, async () =>
            getInputChecksums(await this.getChecksumInputs(knex))
        )
        const state = await this.getBakeState()
        const previous = this.incremental ? state.steps[step] : undefined
        let keysToBake: Set<string> | undefined
        if (previous) {
            keysToBake = new Set(getChangedPageKeys(previous, checksums))
            console.log(
                `Incremental bake: ${keysToBake.size} of ${Object.keys(checksums).length} pages changed in step "${step}"`
            )
        } else if (this.incremental) {
            console.log(
                `Incremental bake: no input checksums from a previous bake for step "${step}", baking all of its pages`
            )
        }

        await bakePages(keysToBake)

        state.steps[step] = checksums
        await writeBakeState(this.bakedSiteDir, state)
    }

    private async bakeCountryProfiles(knex: db.KnexReadonlyTransaction) {
        if (!this.bakeSteps.has("countryProfiles")) return
        this.progressBar.tick({ name: "Baking profile pages" })

        await this.bakeChangedPages(
            knex,
            "countryProfiles",
            (inputs) => getCountryProfileInputChecksums(knex, inputs),
            (profileIdsToBake) =>
                this.bakeCountryProfilePages(knex, profileIdsToBake)
        )

        // Update prefetched linkedDocuments cache with filtered entity codes
        if (this._prefetchedAttachmentsCache) {
            for (const [
                gdocId,
                renderedCodes,
            ] of this._renderedProfileEntityCodes) {
                const linkedDoc =
                    this._prefetchedAttachmentsCache.linkedDocuments[gdocId]
                if (linkedDoc) {
                    linkedDoc.availableEntityCodes = renderedCodes
                }
            }
        }
    }

    /**
     * Renders the pages of the given profiles, or of all of them, and takes
     * the entities the others have a page for from the previous bake. Then
     * removes the pages of unpublished profiles, and those a re-rendered
     * profile no longer has.
     */
    private async bakeCountryProfilePages(
        knex: db.KnexReadonlyTransaction,
        profileIdsToBake: Set<string> | undefined
    ): Promise<void> {
        const { profileTemplates } = await traceJob(
            "load-country-profiles",
            async () => {
                const profileTemplates = (
                    await db
                        .getPublishedGdocsWithTags(knex, [OwidGdocType.Profile])
                        .then((gdocs) => gdocs.map(gdocFromJSON))
                ).filter(
                    (gdoc): gdoc is GdocProfile =>
                        gdoc.content.type === OwidGdocType.Profile
                )
                return { profileTemplates }
            }
        )

        const state = await this.getBakeState()
        const pagesToKeep = new Set<string>()
        const skippedProfileDirs = new Set<string>()
        for (const profileTemplate of profileTemplates) {
            const previousCodes =
                state.renderedProfileEntityCodes?.[profileTemplate.id]
            if (
                profileIdsToBake &&
                !profileIdsToBake.has(profileTemplate.id) &&
                previousCodes
            ) {
                this._renderedProfileEntityCodes.set(
                    profileTemplate.id,
                    previousCodes
                )
                skippedProfileDirs.add(
                    path.resolve(
                        getBakePath(this.bakedSiteDir, profileTemplate)
                    )
                )
                continue
            }

            const { preparedTables, entities } = await traceJob(
                "prepare-country-profile",
                async () => {
                    const attachments = await this.getPrefetchedGdocAttachments(
                        knex,
                        [
                            profileTemplate.linkedAuthorNames,
                            profileTemplate.linkedDocumentIds,
                            profileTemplate.linkedImageFilenames,
                            profileTemplate.linkedChartSlugs.grapher,
                            profileTemplate.linkedChartSlugs.explorer,
                            profileTemplate.linkedNarrativeChartNames,
                            profileTemplate.linkedStaticVizNames,
                        ]
                    )

                    profileTemplate.donors = attachments.donors
                    profileTemplate.linkedAuthors = attachments.linkedAuthors
                    profileTemplate.linkedDocuments =
                        attachments.linkedDocuments
                    profileTemplate.imageMetadata = attachments.imageMetadata
                    profileTemplate.linkedCharts = {
                        ...attachments.linkedCharts.graphers,
                        ...attachments.linkedCharts.explorers,
                    }
                    profileTemplate.linkedIndicators =
                        attachments.linkedIndicators
                    profileTemplate.linkedNarrativeCharts =
                        attachments.linkedNarrativeCharts
                    profileTemplate.linkedStaticViz =
                        attachments.linkedStaticViz

                    // Prepare all callout tables ONCE for this profile.
                    // This avoids fetching the same chart data for each entity.
                    const preparedTables = await prepareCalloutTablesForProfile(
                        knex,
                        profileTemplate.content
                    )

                    const entities = getEntitiesForProfile(
                        profileTemplate.content.scope,
                        profileTemplate.content.exclude
                    )
                    return { preparedTables, entities }
                }
            )

            const renderedCodes: string[] = []

            for (const entity of entities) {
                await traceJob(
                    "bake-country-profile-page",
                    async () => {
                        // Pass pre-prepared tables to avoid redundant API calls
                        const instantiatedProfile =
                            await instantiateProfileForEntity(
                                profileTemplate,
                                entity,
                                { preparedTables }
                            )

                        if (
                            !checkShouldProfileRender(
                                instantiatedProfile.content
                            )
                        ) {
                            return
                        }

                        renderedCodes.push(entity.code)

                        const html = renderGdoc(instantiatedProfile)
                        const outPath = `${getBakePath(this.bakedSiteDir, instantiatedProfile)}.html`
                        await this.stageWrite(outPath, html)
                        pagesToKeep.add(path.resolve(outPath))
                    },
                    { "page.slug": `${profileTemplate.slug}/${entity.code}` }
                )
            }

            this._renderedProfileEntityCodes.set(
                profileTemplate.id,
                renderedCodes
            )
        }

        state.renderedProfileEntityCodes = Object.fromEntries(
            this._renderedProfileEntityCodes
        )

        for (const page of fs.globSync(
            `${this.bakedSiteDir}/profile/*/*.html`
        )) {
            const pagePath = path.resolve(page)
            if (
                pagesToKeep.has(pagePath) ||
                skippedProfileDirs.has(path.dirname(pagePath))
            )
                continue
            await fs.unlink(pagePath)
            this.stage(pagePath, `DELETING ${pagePath}`)
        }
    }

    // Bake an individual post/page
    private async bakeOwidGdoc(
        gdoc: OwidGdoc,
        archiveContext?: ArchiveContext
    ) {
        const html = renderGdoc(gdoc, false, archiveContext)
        const outPath = `${getBakePath(this.bakedSiteDir, gdoc)}.html`
        await fs.mkdirp(path.dirname(outPath))
        await this.stageWrite(outPath, html)
    }

    private async bakeOwidGdocTombstone(
        tombstone: TombstonePageData,
        attachments: PrefetchedAttachments
    ) {
        const html = renderGdocTombstone(tombstone, {
            ...attachments,
            linkedCharts: {},
            tags: [],
        })
        const outPath = path.join(
            this.bakedSiteDir,
            "deleted",
            `${tombstone.slug}.html`
        )
        await this.stageWrite(outPath, html)
    }

    // Returns the slugs of posts which exist on the filesystem but are not in the DB anymore.
    // This happens when posts have been saved in previous bakes but have been since then deleted, unpublished or renamed.
    // Among all existing slugs on the filesystem, some are not coming from WP. They are baked independently and should not
    // be deleted if WP does not list them (e.g. grapher/*).
    private getPostSlugsToRemove(postSlugsFromDb: string[]) {
        const existingSlugs = fs
            .globSync(`${this.bakedSiteDir}/**/*.html`)
            .map((path) =>
                path.replace(`${this.bakedSiteDir}/`, "").replace(".html", "")
            )
            .filter(
                (path) =>
                    !path.startsWith("uploads") &&
                    !path.startsWith("grapher") &&
                    !path.startsWith("countries") &&
                    !path.startsWith("latest") &&
                    !path.startsWith("explore") &&
                    !path.startsWith("slideshows") &&
                    // The profiles step removes its own pages, since an
                    // incremental bake doesn't re-render all of them
                    !path.startsWith("profile/") &&
                    // The dataset pages step removes its own pages, once it
                    // has loaded the list of pages from the ETL
                    !path.startsWith("datasets/") &&
                    path !== "donate" &&
                    path !== "feedback" &&
                    path !== "charts" &&
                    path !== SEARCH_BASE_PATH.slice(1) &&
                    path !== "index" &&
                    path !== "identifyadmin" &&
                    path !== "404" &&
                    path !== "google8272294305985984"
            )

        return _.without(existingSlugs, ...postSlugsFromDb)
    }

    // Prefetches all linkedAuthors, linkedDocuments, imageMetadata,
    // linkedCharts, and linkedIndicators instead of having to fetch them for
    // each individual gdoc. Optionally takes a tuple of string arrays to pick
    // from the prefetched dictionaries.
    // Doesn't prefetch data for callouts.
    _prefetchedAttachmentsCache: PrefetchedAttachments | undefined = undefined
    private async getPrefetchedGdocAttachments(
        knex: db.KnexReadonlyTransaction,
        picks?: [
            string[],
            string[],
            string[],
            string[],
            string[],
            string[],
            string[],
        ]
    ): Promise<PrefetchedAttachments> {
        if (!this._prefetchedAttachmentsCache) {
            this._prefetchedAttachmentsCache = await traceJob(
                "prefetch-gdoc-attachments",
                async () => {
                    console.log("Prefetching donors")
                    const donors = await getPublicDonorNames(knex)
                    console.log(`✅ Prefetched ${donors.length} donors`)

                    console.log("Prefetching gdocs")
                    const publishedGdocs = await getMinimalGdocBaseObjects(knex)
                    const publishedGdocsDictionary = _.keyBy(
                        publishedGdocs,
                        "id"
                    )
                    console.log(`✅ Prefetched ${publishedGdocs.length} gdocs`)

                    console.log("Prefetching images")
                    const imageMetadataDictionary = await getAllImages(
                        knex
                    ).then((images) => _.keyBy(images, "filename"))
                    console.log(
                        `✅ Prefetched ${Object.keys(imageMetadataDictionary).length} images`
                    )

                    console.log("Prefetching explorers")
                    const publishedExplorersBySlug =
                        await this.explorerAdminServer
                            .getAllPublishedExplorersBySlugCached(knex)
                            .then((results) =>
                                _.mapValues(results, (explorer) => {
                                    return makeExplorerLinkedChart(
                                        {
                                            slug: explorer.slug,
                                            title: explorer.explorerTitle,
                                            subtitle: explorer.explorerSubtitle,
                                        },
                                        explorer.slug
                                    )
                                })
                            )
                    console.log(
                        `✅ Prefetched ${Object.keys(publishedExplorersBySlug).length} explorers`
                    )

                    console.log("Prefetching archived versions")
                    const [archivedChartVersions, archivedMultiDimVersions] =
                        await Promise.all([
                            getLatestArchivedChartPageVersionsIfEnabled(knex),
                            getLatestArchivedMultiDimPageVersionsIfEnabled(
                                knex
                            ),
                        ])

                    const archivedVersions = {
                        charts: archivedChartVersions,
                        multiDims: archivedMultiDimVersions,
                    }
                    const archiveCount = _.sum(
                        Object.values(archivedVersions).map(
                            (v) => Object.keys(v).length
                        )
                    )
                    console.log(
                        `✅ Prefetched ${archiveCount} archived versions`
                    )

                    console.log("Prefetching charts")
                    // Get all grapher links from the database so that we only prefetch the ones that are actually in use
                    // 2024-06-25 before/after: 6266/2194
                    const grapherLinks = await db
                        .getGrapherLinkTargets(knex)
                        .then((rows) => rows.map((row) => row.target))
                        .then((targets) => new Set(targets))

                    // Includes redirects
                    const publishedChartsRaw = await mapSlugsToConfigs(
                        knex
                    ).then((configs) => {
                        return configs.filter((config) =>
                            grapherLinks.has(config.slug)
                        )
                    })
                    const publishedCharts: LinkedChart[] = []

                    for (const publishedChartsRawChunk of R.chunk(
                        publishedChartsRaw,
                        20
                    )) {
                        await Promise.all(
                            publishedChartsRawChunk.map(async (chart) => {
                                publishedCharts.push(
                                    await makeGrapherLinkedChart(
                                        knex,
                                        chart.config,
                                        chart.slug,
                                        {
                                            archivedPageVersion:
                                                archivedVersions.charts[
                                                    chart.id
                                                ] || undefined,
                                        }
                                    )
                                )
                            })
                        )
                    }

                    const multiDims =
                        await getAllLinkedPublishedMultiDimDataPages(knex)
                    for (const {
                        id,
                        slug,
                        config,
                        originalSlug,
                        queryStr,
                    } of multiDims) {
                        publishedCharts.push(
                            makeMultiDimLinkedChart(config, originalSlug, {
                                archivedPageVersion:
                                    archivedVersions.multiDims[id] || undefined,
                                queryStr,
                                resolvedSlug:
                                    originalSlug !== slug ? slug : undefined,
                            })
                        )
                    }

                    const publishedChartsBySlug = _.keyBy(
                        publishedCharts,
                        "originalSlug"
                    )
                    console.log(
                        `✅ Prefetched ${publishedCharts.length} charts`
                    )

                    // The only reason we need linkedIndicators is for the KeyIndicator+KeyIndicatorCollection components.
                    // The homepage is currently the only place that uses them (and it handles its data fetching separately)
                    // so all of this is kind of redundant, but it's here for completeness if we start using them elsewhere
                    const allLinkedIndicatorSlugs =
                        await db.getLinkedIndicatorSlugs({
                            knex,
                            excludeHomepage: true,
                        })

                    console.log("Prefetching linked indicators")
                    const linkedIndicatorCharts = publishedCharts.filter(
                        (chart) =>
                            allLinkedIndicatorSlugs.has(chart.originalSlug) &&
                            chart.indicatorId
                    )
                    const linkedIndicators: LinkedIndicator[] =
                        await getLinkedIndicatorsForCharts(
                            knex,
                            linkedIndicatorCharts.map((linkedChart) => ({
                                indicatorId: linkedChart.indicatorId as number,
                                chartTitle: linkedChart.title,
                            }))
                        )
                    const datapageIndicatorsById = _.keyBy(
                        linkedIndicators,
                        "id"
                    )
                    console.log(
                        `✅ Prefetched ${linkedIndicators.length} indicators`
                    )

                    console.log("Prefetching authors")
                    const publishedAuthors = await getMinimalAuthors(knex)
                    console.log(
                        `✅ Prefetched ${publishedAuthors.length} authors`
                    )

                    console.log("Prefetching narrative charts")
                    const narrativeChartsInfo =
                        await getNarrativeChartsInfo(knex)
                    const narrativeChartsInfoByName = _.keyBy(
                        narrativeChartsInfo,
                        "name"
                    )
                    console.log(
                        `✅ Prefetched ${narrativeChartsInfo.length} narrative charts`
                    )

                    console.log("Prefetching static viz")
                    const staticVizLinkTargets = await db
                        .getStaticVizLinkTargets(knex)
                        .then((rows) => rows.map((row) => row.target))
                    const staticVizList = await getLinkedStaticVizByNames(
                        knex,
                        staticVizLinkTargets
                    )
                    const staticVizByName = _.keyBy(staticVizList, "name")
                    console.log(
                        `✅ Prefetched ${staticVizList.length} static viz`
                    )

                    console.log("Prefetching latest announcements")
                    const latestAnnouncementsByType =
                        await getLatestAnnouncementsByType(knex)
                    console.log("✅ Prefetched latest announcements")

                    const prefetchedAttachments = {
                        donors,
                        linkedAuthors: publishedAuthors,
                        linkedDocuments: publishedGdocsDictionary,
                        imageMetadata: imageMetadataDictionary,
                        archivedVersions: {
                            charts: archivedVersions.charts,
                            multiDims: archivedVersions.multiDims,
                        },
                        linkedCharts: {
                            explorers: publishedExplorersBySlug,
                            graphers: publishedChartsBySlug,
                        },
                        linkedIndicators: datapageIndicatorsById,
                        linkedNarrativeCharts: narrativeChartsInfoByName,
                        linkedStaticViz: staticVizByName,
                        latestAnnouncementsByType,
                    }
                    return prefetchedAttachments
                }
            )
        }
        if (picks) {
            const [
                authorNames,
                linkedDocumentIds,
                imageFilenames,
                linkedGrapherSlugs,
                linkedExplorerSlugs,
                linkedNarrativeChartNames,
                linkedStaticVizNames,
            ] = picks
            const linkedDocuments = _.pick(
                this._prefetchedAttachmentsCache.linkedDocuments,
                linkedDocumentIds
            )
            // Gdoc.linkedImageFilenames normally gets featuredImages, but it relies on linkedDocuments already being populated,
            // which is isn't when we're prefetching attachments. So we have to do it manually here.
            const featuredImages = Object.values(linkedDocuments)
                .map((gdoc) => gdoc["featured-image"])
                .filter((filename): filename is string => !!filename)

            const linkedGrapherCharts = _.pick(
                this._prefetchedAttachmentsCache.linkedCharts.graphers,
                linkedGrapherSlugs
            )
            const linkedIndicatorIds = excludeUndefined(
                Object.values(linkedGrapherCharts).map(
                    (chart) => chart.indicatorId
                )
            )

            return {
                donors: this._prefetchedAttachmentsCache.donors,
                linkedDocuments,
                imageMetadata: _.pick(
                    this._prefetchedAttachmentsCache.imageMetadata,
                    [...imageFilenames, ...featuredImages]
                ),

                // not using _.pick on these, since they're not directly attached to the _OWID_GDOC_PROPS object anyhow
                archivedVersions:
                    this._prefetchedAttachmentsCache.archivedVersions,

                linkedCharts: {
                    graphers: {
                        ...linkedGrapherCharts,
                    },
                    explorers: {
                        ..._.pick(
                            this._prefetchedAttachmentsCache.linkedCharts
                                .explorers,
                            linkedExplorerSlugs
                        ),
                    },
                },
                linkedIndicators: _.pick(
                    this._prefetchedAttachmentsCache.linkedIndicators,
                    linkedIndicatorIds
                ),
                linkedAuthors:
                    this._prefetchedAttachmentsCache.linkedAuthors.filter(
                        (author) => authorNames.includes(author.name)
                    ),
                linkedNarrativeCharts: _.pick(
                    this._prefetchedAttachmentsCache.linkedNarrativeCharts,
                    linkedNarrativeChartNames
                ),
                linkedStaticViz: _.pick(
                    this._prefetchedAttachmentsCache.linkedStaticViz,
                    linkedStaticVizNames
                ),
                latestAnnouncementsByType:
                    this._prefetchedAttachmentsCache.latestAnnouncementsByType,
            }
        }
        return this._prefetchedAttachmentsCache
    }

    private async removeDeletedPosts(knex: db.KnexReadonlyTransaction) {
        if (!this.bakeSteps.has("removeDeletedPosts")) return
        this.progressBar.tick({ name: "Removing deleted posts" })

        await traceJob("cleanup-gdoc-pages", async () => {
            const gdocPosts = await getMinimalGdocBaseObjects(knex)
            const postSlugs = gdocPosts.map((post) => post.slug)

            // Delete any previously rendered posts that aren't in the database
            for (const slug of this.getPostSlugsToRemove(postSlugs)) {
                const outPath = `${this.bakedSiteDir}/${slug}.html`
                await fs.unlink(outPath)
                this.stage(outPath, `DELETING ${outPath}`)
            }
        })
    }

    // Bake all GDoc posts, or a subset of them if slugs are provided

    async bakeGDocPosts(knex: db.KnexReadonlyTransaction, slugs?: string[]) {
        if (!this.bakeSteps.has("gdocPosts")) return
        this.progressBar.tick({ name: "Baking Google doc posts" })
        const { gdocsToBake, tagGraph, archivedVersions } = await traceJob(
            "prepare-gdoc-pages",
            async () => {
                const slugsToBake =
                    slugs === undefined ? undefined : _.uniq(slugs)
                // We don't need to call `load` on these, because we prefetch all attachments
                const publishedGdocs = await db
                    .getPublishedGdocsWithTags(knex)
                    .then((gdocs) => gdocs.map(gdocFromJSON))

                const tagGraph = await loadTagGraph(knex)

                const gdocsToBake =
                    slugsToBake !== undefined
                        ? publishedGdocs.filter((gdoc) =>
                              slugsToBake.includes(gdoc.slug)
                          )
                        : publishedGdocs

                const gdocIds = gdocsToBake.map((gdoc) => gdoc.id)

                const archivedVersions =
                    gdocIds.length > 0
                        ? await getLatestArchivedPostPageVersionsIfEnabled(
                              knex,
                              gdocIds
                          )
                        : {}

                // Ensure we have a published gdoc for each slug given
                if (slugsToBake && slugsToBake.length !== gdocsToBake.length) {
                    const slugsNotFound = slugsToBake.filter(
                        (slug) =>
                            !gdocsToBake.some((gdoc) => gdoc.slug === slug)
                    )
                    throw new Error(
                        `Some of the gdoc slugs were not found or are not published: ${slugsNotFound.join(", ")}`
                    )
                }
                return {
                    gdocsToBake,
                    tagGraph,
                    archivedVersions,
                }
            }
        )

        if (gdocsToBake.length > 0)
            await this.getPrefetchedGdocAttachments(knex)

        for (const publishedGdoc of gdocsToBake) {
            await traceJob(
                "bake-gdoc-page",
                async () => {
                    const attachments = await this.getPrefetchedGdocAttachments(
                        knex,
                        [
                            publishedGdoc.linkedAuthorNames,
                            publishedGdoc.linkedDocumentIds,
                            publishedGdoc.linkedImageFilenames,
                            publishedGdoc.linkedChartSlugs.grapher,
                            publishedGdoc.linkedChartSlugs.explorer,
                            publishedGdoc.linkedNarrativeChartNames,
                            publishedGdoc.linkedStaticVizNames,
                        ]
                    )
                    publishedGdoc.donors = attachments.donors
                    publishedGdoc.linkedAuthors = attachments.linkedAuthors
                    publishedGdoc.linkedDocuments = attachments.linkedDocuments
                    publishedGdoc.imageMetadata = attachments.imageMetadata
                    publishedGdoc.linkedCharts = {
                        ...attachments.linkedCharts.graphers,
                        ...attachments.linkedCharts.explorers,
                    }
                    publishedGdoc.linkedIndicators =
                        attachments.linkedIndicators
                    // The prefetched multi-dims don't have the indicator of the
                    // view that each key-indicator block shows
                    if (publishedGdoc.linkedKeyIndicatorSlugs.length > 0)
                        await publishedGdoc.loadLinkedIndicators(knex)
                    publishedGdoc.linkedNarrativeCharts =
                        attachments.linkedNarrativeCharts
                    publishedGdoc.linkedStaticViz = attachments.linkedStaticViz
                    await publishedGdoc.loadAndClearLinkedCallouts(knex)

                    if (checkIsAnnouncement(publishedGdoc)) {
                        // Announcement pages carry a carousel of the latest
                        // announcements of their own kind
                        const { announcements, imageMetadata } =
                            attachments.latestAnnouncementsByType[
                                deriveAnnouncementLatestType(
                                    publishedGdoc.content.kicker
                                )
                            ]
                        publishedGdoc.latestAnnouncements = announcements
                        publishedGdoc.imageMetadata = {
                            ...publishedGdoc.imageMetadata,
                            ...imageMetadata,
                        }
                    }

                    if (
                        !publishedGdoc.manualBreadcrumbs?.length &&
                        publishedGdoc.tags?.length
                    ) {
                        publishedGdoc.breadcrumbs = getBestBreadcrumbs(
                            publishedGdoc.tags,
                            tagGraph
                        )
                    }

                    publishedGdoc.topicArea =
                        tagGraph.getTopicAreaNameForTagNames(
                            (publishedGdoc.tags ?? []).map((tag) => tag.name)
                        )

                    // this is a no-op if the gdoc has no bespoke metadata to load
                    if ("loadBespokeMetadata" in publishedGdoc) {
                        await publishedGdoc.loadBespokeMetadata()
                    }

                    if (publishedGdoc instanceof GdocPost) {
                        publishedGdoc.allChartsBlockResults =
                            await fetchAllChartsBlockResults(publishedGdoc)
                    }

                    await publishedGdoc.validate(knex)
                    const archiveContext = archivedVersions[publishedGdoc.id]
                    try {
                        await this.bakeOwidGdoc(publishedGdoc, archiveContext)
                    } catch (e) {
                        await logErrorAndMaybeCaptureInSentry(
                            new Error(
                                `Error baking gdoc post with id "${publishedGdoc.id}" and slug "${publishedGdoc.slug}": ${e}`
                            )
                        )
                    }
                },
                { "page.slug": publishedGdoc.slug }
            )
        }
    }

    async bakeGDocTombstones(knex: db.KnexReadonlyTransaction) {
        if (!this.bakeSteps.has("gdocTombstones")) return
        this.progressBar.tick({ name: "Baking Google doc tombstones" })
        const { tombstones, archivedPostVersions } = await traceJob(
            "prepare-tombstone-pages",
            async () => {
                const tombstones = await getTombstones(knex)
                const archivedPostVersions =
                    await getLatestArchivedPostPageVersionsIfEnabled(
                        knex,
                        tombstones.map((t) => t.gdocId)
                    )
                return { tombstones, archivedPostVersions }
            }
        )

        if (tombstones.length > 0) await this.getPrefetchedGdocAttachments(knex)

        for (const tombstone of tombstones) {
            await traceJob(
                "bake-tombstone-page",
                async () => {
                    const attachments =
                        await this.getPrefetchedGdocAttachments(knex)
                    const linkedGdocId =
                        tombstone.relatedLinkUrl?.match(gdocUrlRegex)?.[1]
                    if (linkedGdocId) {
                        const linkedDocument =
                            attachments.linkedDocuments[linkedGdocId]
                        if (!linkedDocument) {
                            await logErrorAndMaybeCaptureInSentry(
                                new Error(
                                    `Tombstone with id "${tombstone.id}" references a gdoc with id "${linkedGdocId}" which was not found`
                                )
                            )
                        }
                    }
                    const pageData: TombstonePageData = {
                        ...R.pick(tombstone, [
                            "slug",
                            "reason",
                            "includeArchiveLink",
                            "relatedLinkUrl",
                            "relatedLinkTitle",
                            "relatedLinkDescription",
                            "relatedLinkThumbnail",
                        ]),
                        archiveUrl:
                            archivedPostVersions[tombstone.gdocId]?.archiveUrl,
                    }
                    try {
                        await this.bakeOwidGdocTombstone(pageData, attachments)
                    } catch (e) {
                        await logErrorAndMaybeCaptureInSentry(
                            new Error(
                                `Error baking gdoc tombstone with id "${tombstone.id}" and slug "${tombstone.slug}": ${e}`
                            )
                        )
                    }
                },
                { "page.slug": tombstone.slug }
            )
        }
    }

    private async bakeSpecialPage(
        outPath: string,
        render: () => string | Promise<string>
    ): Promise<void> {
        await traceJob(
            "bake-special-page",
            async () => {
                await this.stageWrite(outPath, await render())
            },
            { "page.path": path.relative(this.bakedSiteDir, outPath) }
        )
    }

    // Bake unique individual pages

    private async bakeSpecialPages(knex: db.KnexReadonlyTransaction) {
        if (!this.bakeSteps.has("specialPages")) return
        this.progressBar.tick({ name: "Baking special pages" })
        await this.bakeSpecialPage(`${this.bakedSiteDir}/index.html`, () =>
            renderFrontPage(knex)
        )
        await this.bakeSpecialPage(`${this.bakedSiteDir}/donate.html`, () =>
            renderDonatePage(knex)
        )
        await this.bakeSpecialPage(`${this.bakedSiteDir}/thank-you.html`, () =>
            renderThankYouPage()
        )
        await this.bakeSpecialPage(`${this.bakedSiteDir}/feedback.html`, () =>
            feedbackPage()
        )
        await this.bakeSpecialPage(
            `${this.bakedSiteDir}${SEARCH_BASE_PATH}.html`,
            () => renderSearchPage(knex)
        )
        await this.bakeSpecialPage(`${this.bakedSiteDir}/explorers.html`, () =>
            renderExplorerIndexPage(knex)
        )
        await this.bakeSpecialPage(
            `${this.bakedSiteDir}/subscribe.html`,
            renderSubscribePage
        )
        // The magic-link preferences page is only linked from emails the new
        // notifications system sends, so it only exists behind the flag.
        if (FEATURE_FLAGS.includes(Features.EmailNotifications)) {
            await this.bakeSpecialPage(
                `${this.bakedSiteDir}/preferences.html`,
                renderEmailNotificationsPreferencesPage
            )
        }
        await this.bakeSpecialPage(`${this.bakedSiteDir}/404.html`, () =>
            renderNotFoundPage()
        )
        await this.bakeSpecialPage(`${this.bakedSiteDir}/sitemap.xml`, () =>
            makeSitemap(this.explorerAdminServer, knex)
        )
    }

    private async bakeExplorers(knex: db.KnexReadonlyTransaction) {
        if (!this.bakeSteps.has("explorers")) return
        this.progressBar.tick({ name: "Baking explorers" })

        await bakeAllExplorerRedirects(
            this.bakedSiteDir,
            this.explorerAdminServer,
            knex
        )

        await this.bakeChangedPages(
            knex,
            "explorers",
            (inputs) => getExplorerPageInputChecksums(knex, inputs),
            (slugsToBake) =>
                bakeAllPublishedExplorers(
                    `${this.bakedSiteDir}/${EXPLORERS_ROUTE_FOLDER}`,
                    this.explorerAdminServer,
                    knex,
                    slugsToBake
                )
        )
    }

    private async validateGrapherDodReferences(
        knex: db.KnexReadonlyTransaction
    ) {
        if (!this.bakeSteps.has("dods") || !this.bakeSteps.has("charts")) return
        console.log("Validating grapher DoDs")

        await traceJob("validate-grapher-dods", async () => {
            const details = await getDods(knex).then((dods) =>
                R.indexBy(dods, (dod) => dod.name)
            )

            const charts: { slug: string; subtitle: string; note: string }[] =
                await db.knexRaw<{
                    slug: string
                    subtitle: string
                    note: string
                }>(
                    knex,
                    `-- sql
                SELECT
                    cc.slug,
                    cc.config ->> '$.subtitle' as subtitle,
                    cc.config ->> '$.note' as note
                FROM
                    charts c
                JOIN
                    chart_configs cc ON c.configId = cc.id
                WHERE
                    c.published
                AND (
                    JSON_EXTRACT(cc.config, "$.subtitle") LIKE "%#dod:%"
                    OR JSON_EXTRACT(cc.config, "$.note") LIKE "%#dod:%"
                )
                ORDER BY
                    cc.slug ASC
            `
                )

            for (const chart of charts) {
                const detailIds = new Set(
                    extractDetailsFromSyntax(`${chart.note} ${chart.subtitle}`)
                )
                for (const detailId of detailIds) {
                    if (!details[detailId]) {
                        await logErrorAndMaybeCaptureInSentry(
                            new Error(
                                `Grapher with slug ${chart.slug} references dod "${detailId}" which does not exist`
                            )
                        )
                    }
                }
            }
        })
    }

    private async bakeMultiDimPages(knex: db.KnexReadonlyTransaction) {
        if (!this.bakeSteps.has("multiDimPages")) return
        this.progressBar.tick({ name: "Baking multi-dim pages" })
        await this.bakeChangedPages(
            knex,
            "multiDimPages",
            (inputs) => getMultiDimPageInputChecksums(knex, inputs),
            async (slugsToBake) => {
                // Prefetching the attachments is slow, and only rendering
                // pages needs them
                const { imageMetadata } =
                    slugsToBake?.size === 0
                        ? { imageMetadata: {} }
                        : await this.getPrefetchedGdocAttachments(knex)
                await bakeAllMultiDimDataPages(
                    knex,
                    this.bakedSiteDir,
                    imageMetadata,
                    slugsToBake
                )
            }
        )
    }

    private async bakeDetailsOnDemand(knex: db.KnexReadonlyTransaction) {
        if (!this.bakeSteps.has("dods")) return
        this.progressBar.tick({ name: "Baking dods.json" })

        await traceJob("bake-details-on-demand", async () => {
            const parsedDods = await getParsedDodsDictionary(knex)

            await this.stageWrite(
                `${this.bakedSiteDir}/dods.json`,
                JSON.stringify(parsedDods)
            )
        })
    }

    private async bakeDataInsights(knex: db.KnexReadonlyTransaction) {
        if (!this.bakeSteps.has("dataInsights")) return
        this.progressBar.tick({ name: "Baking data insights" })
        const {
            latestDataInsights,
            latestDataInsightsImageMetadata,
            publishedDataInsights,
        } = await traceJob("prepare-data-insight-pages", async () => {
            const {
                dataInsights: latestDataInsights,
                imageMetadata: latestDataInsightsImageMetadata,
            } = await getLatestDataInsights(knex)
            const publishedDataInsights =
                await GdocDataInsight.getPublishedDataInsights(knex)
            return {
                latestDataInsights,
                latestDataInsightsImageMetadata,
                publishedDataInsights,
            }
        })

        if (publishedDataInsights.length > 0)
            await this.getPrefetchedGdocAttachments(knex)

        for (const dataInsight of publishedDataInsights) {
            await traceJob(
                "bake-data-insight-page",
                async () => {
                    const attachments = await this.getPrefetchedGdocAttachments(
                        knex,
                        [
                            dataInsight.linkedAuthorNames,
                            dataInsight.linkedDocumentIds,
                            dataInsight.linkedImageFilenames,
                            dataInsight.linkedChartSlugs.grapher,
                            dataInsight.linkedChartSlugs.explorer,
                            dataInsight.linkedNarrativeChartNames,
                            dataInsight.linkedStaticVizNames,
                        ]
                    )
                    dataInsight.linkedDocuments = attachments.linkedDocuments
                    dataInsight.imageMetadata = {
                        ...attachments.imageMetadata,
                        ...latestDataInsightsImageMetadata,
                    }
                    dataInsight.linkedCharts = {
                        ...attachments.linkedCharts.graphers,
                        ...attachments.linkedCharts.explorers,
                    }
                    dataInsight.linkedStaticViz = attachments.linkedStaticViz
                    await dataInsight.loadAndClearLinkedCallouts(knex)
                    dataInsight.latestDataInsights = latestDataInsights

                    await dataInsight.validate(knex)
                    try {
                        await this.bakeOwidGdoc(dataInsight)
                    } catch (e) {
                        await logErrorAndMaybeCaptureInSentry(
                            new Error(
                                `Error baking gdoc post with id "${dataInsight.id}" and slug "${dataInsight.slug}": ${e}`
                            )
                        )
                    }
                },
                { "page.slug": dataInsight.slug }
            )
        }
    }

    private async bakeAuthors(knex: db.KnexReadonlyTransaction) {
        if (!this.bakeSteps.has("authors")) return
        this.progressBar.tick({ name: "Baking author pages" })

        const { publishedAuthors } = await traceJob(
            "load-author-pages",
            async () => {
                const publishedAuthors =
                    await GdocAuthor.getPublishedAuthors(knex)
                return { publishedAuthors }
            }
        )

        if (publishedAuthors.length > 0)
            await this.getPrefetchedGdocAttachments(knex)

        for (const publishedAuthor of publishedAuthors) {
            await traceJob(
                "bake-author-page",
                async () => {
                    const attachments = await this.getPrefetchedGdocAttachments(
                        knex,
                        [
                            publishedAuthor.linkedAuthorNames,
                            publishedAuthor.linkedDocumentIds,
                            publishedAuthor.linkedImageFilenames,
                            publishedAuthor.linkedChartSlugs.grapher,
                            publishedAuthor.linkedChartSlugs.explorer,
                            publishedAuthor.linkedNarrativeChartNames,
                            publishedAuthor.linkedStaticVizNames,
                        ]
                    )

                    // We don't need these to be attached to the gdoc in the current
                    // state of author pages. We'll keep them here as documentation
                    // of intent, until we need them.
                    // publishedAuthor.linkedCharts = {
                    //     ...attachments.linkedCharts.graphers,
                    //     ...attachments.linkedCharts.explorers,
                    // }
                    // publishedAuthor.linkedAuthors = attachments.linkedAuthors

                    // Attach documents metadata linked to in the "featured work" section
                    publishedAuthor.linkedDocuments =
                        attachments.linkedDocuments

                    // Attach image metadata for the profile picture and the "featured work" images
                    publishedAuthor.imageMetadata = attachments.imageMetadata

                    // Attach image metadata for the “latest work" images
                    await publishedAuthor.loadLatestWorkImages(knex)

                    await publishedAuthor.validate(knex)
                    if (
                        publishedAuthor.errors.filter(
                            (e) => e.type === OwidGdocErrorMessageType.Error
                        ).length
                    ) {
                        await logErrorAndMaybeCaptureInSentry(
                            new Error(
                                `Error(s) baking "${
                                    publishedAuthor.slug
                                }" :\n  ${publishedAuthor.errors
                                    .map((error) => error.message)
                                    .join("\n  ")}`
                            )
                        )
                    }
                    try {
                        await this.bakeOwidGdoc(publishedAuthor)
                    } catch (e) {
                        await logErrorAndMaybeCaptureInSentry(
                            new Error(
                                `Error baking author with id "${publishedAuthor.id}" and slug "${publishedAuthor.slug}": ${e}`
                            )
                        )
                    }
                },
                { "page.slug": publishedAuthor.slug }
            )
        }
    }

    private async bakeSlideshows(knex: db.KnexReadonlyTransaction) {
        if (!this.bakeSteps.has("slideshows")) return
        this.progressBar.tick({ name: "Baking slideshows" })
        await bakeAllPublishedSlideshows(this.bakedSiteDir, knex)
    }

    private async bakeDatasetPages(knex: db.KnexReadonlyTransaction) {
        if (!this.bakeSteps.has("datasetPages")) return
        this.progressBar.tick({ name: "Baking dataset pages" })
        // Which datasets have a page is decided in the ETL, which publishes the list
        let datasetPages: DatasetPageListEntry[]
        try {
            datasetPages = await fetchDatasetPageList()
        } catch (e) {
            // Keep the pages of the last bake rather than ship none
            await logErrorAndMaybeCaptureInSentry(
                new Error(`Error reading the list of dataset pages: ${e}`)
            )
            return
        }

        // Remove the pages of datasets no longer in the list. A page that
        // fails to render below keeps its last baked version.
        const getPagePath = (key: string): string =>
            path.resolve(
                `${this.bakedSiteDir}/datasets/${getDatasetPageSlug(key)}.html`
            )
        const pagesToKeep = new Set(
            datasetPages.map(({ key }) => getPagePath(key))
        )
        for (const page of fs.globSync(
            `${this.bakedSiteDir}/datasets/**/*.html`
        )) {
            const pagePath = path.resolve(page)
            if (pagesToKeep.has(pagePath)) continue
            await fs.unlink(pagePath)
            this.stage(pagePath, `DELETING ${pagePath}`)
        }

        for (const { key } of datasetPages) {
            const [namespace, shortName] = key.split("/")
            try {
                const page = await renderDatasetPage(knex, namespace, shortName)
                if (page) await this.stageWrite(getPagePath(key), page)
            } catch (e) {
                await logErrorAndMaybeCaptureInSentry(
                    new Error(`Error baking the dataset page ${key}: ${e}`)
                )
            }
        }
    }

    // Bake the blog index
    private async bakeBlogIndex(knex: db.KnexReadonlyTransaction) {
        if (!this.bakeSteps.has("blogIndex")) return
        this.progressBar.tick({ name: "Baking blog index" })

        await this.bakeSpecialPage(`${this.bakedSiteDir}/latest.html`, () =>
            renderLatestPage(knex)
        )
    }

    // Bake the RSS feed
    private async bakeRSS(knex: db.KnexReadonlyTransaction) {
        if (!this.bakeSteps.has("rss")) return
        this.progressBar.tick({ name: "Baking RSS feeds" })
        await this.bakeSpecialPage(`${this.bakedSiteDir}/atom.xml`, () =>
            makeAtomFeed(knex)
        )
        await this.bakeSpecialPage(
            `${this.bakedSiteDir}/atom-no-topic-pages.xml`,
            () => makeAtomFeedNoTopicPages(knex)
        )
        await this.bakeSpecialPage(
            `${this.bakedSiteDir}/${DATA_INSIGHTS_ATOM_FEED_NAME}`,
            () => makeDataInsightsAtomFeed(knex)
        )
    }

    // We don't have an icon for every single tag (yet), but for the icons that we *do* have,
    // we want to make sure that we have a corresponding tag in the database.
    private async validateTagIcons(trx: db.KnexReadonlyTransaction) {
        const allTags = await trx
            .table("tags")
            .select<{ name: string }[]>("name")
        const tagNames = new Set(allTags.map((tag) => tag.name))
        const tagIcons = await fs.readdir("public/images/tag-icons")
        for (const icon of tagIcons) {
            const iconName = icon.split(".")[0]
            if (!tagNames.has(iconName)) {
                await logErrorAndMaybeCaptureInSentry(
                    new Error(
                        `Tag icon "${icon}" does not have a corresponding tag in the database.`
                    )
                )
            }
        }
    }

    // Bake the static assets
    private async bakeAssets(trx: db.KnexReadonlyTransaction) {
        if (!this.bakeSteps.has("assets")) return
        this.progressBar.tick({ name: "Baking assets" })

        await traceJob("bake-assets", async () => {
            await execWrapper(
                `rm -rf ${this.bakedSiteDir}/assets && cp -r ${BASE_DIR}/dist/assets ${this.bakedSiteDir}/assets`
            )

            await fs.writeFile(
                `${this.bakedSiteDir}/topicTagGraph.json`,
                JSON.stringify(await loadTopicTagGraph(trx))
            )

            // The subscribe form offers, and the API accepts, a hardcoded list
            // of topic areas, while the sender matches subscriptions against
            // the tag graph. Fail the bake rather than let a renamed area
            // silently stop matching.
            const topicAreaNames = await db.getTopicAreaNames(trx)
            if (
                !_.isEqual(
                    [...topicAreaNames].sort(),
                    [...TOPIC_AREA_NAMES].sort()
                )
            ) {
                throw new Error(
                    `The top-level topic areas in the database (${topicAreaNames.join(", ")}) differ from TOPIC_AREA_NAMES; update the constant in @ourworldindata/types`
                )
            }

            // The `assets-admin` folder is optional; don't fail if it doesn't exist
            await execWrapper(
                `rm -rf ${this.bakedSiteDir}/assets-admin && (cp -r ${BASE_DIR}/dist/assets-admin ${this.bakedSiteDir}/assets-admin || true)`
            )

            // The bespoke assets are optional; they need not exist on the admin server, for example; don't fail if they don't exist
            await execWrapper(
                `rm -rf ${this.bakedSiteDir}/assets/bespoke && (cp -r ${BASE_DIR}/dist/assets-bespoke ${this.bakedSiteDir}/assets/bespoke || true)`
            )

            await this.validateTagIcons(trx)
            await execWrapper(
                `rsync -hav --delete ${BASE_DIR}/public/* ${this.bakedSiteDir}/`
            )

            await fs.writeFile(
                `${this.bakedSiteDir}/assets/embedCharts.js`,
                generateEmbedSnippet()
            )
            this.stage(`${this.bakedSiteDir}/assets/embedCharts.js`)

            await fs.ensureDir(`${this.bakedSiteDir}/grapher`)
        })
    }

    async bakeRedirects(knex: db.KnexReadonlyTransaction) {
        if (!this.bakeSteps.has("redirects")) return
        this.progressBar.tick({ name: "Baking redirects" })
        await traceJob("bake-redirects", async () => {
            const redirects = await getCloudflarePagesRedirects(knex)
            await this.stageWrite(
                path.join(this.bakedSiteDir, `_redirects`),
                redirects.join("\n")
            )

            const grapherRedirects =
                await getGrapherToChartAndMultiDimRedirects(knex, "")
            await this.stageWrite(
                path.join(this.bakedSiteDir, `grapher/_grapherRedirects.json`),
                JSON.stringify(Object.fromEntries(grapherRedirects), null, 2)
            )

            // Per-slug explorer redirects, resolved by the explorers Cloudflare Pages
            // Function (see functions/_common/redirectTools.ts). Each value is either
            // a plain target slug or a query-param decision tree.
            const explorerRedirects = await getExplorerRedirects(knex, "")
            await this.stageWrite(
                path.join(
                    this.bakedSiteDir,
                    `explorers/_explorerRedirects.json`
                ),
                JSON.stringify(Object.fromEntries(explorerRedirects), null, 2)
            )
        })
    }

    async bakeWordpressPages(knex: db.KnexReadonlyTransaction) {
        await this.bakeRedirects(knex)
        await this.bakeBlogIndex(knex)
        await this.bakeRSS(knex)
        await this.bakeAssets(knex)
    }

    private async _bakeNonWordpressPages(knex: db.KnexReadonlyTransaction) {
        await this.bakeSpecialPages(knex)
        await this.bakeCountryProfiles(knex)
        await this.bakeExplorers(knex)
        if (this.bakeSteps.has("charts")) {
            this.progressBar.tick({
                name: "Baking all changed grapher pages and deleting removed graphers",
            })
            await this.bakeChangedPages(
                knex,
                "charts",
                (inputs) => getChartPageInputChecksums(knex, inputs),
                (chartIdsToBake) =>
                    bakeAllChangedGrapherPagesAndDeleteRemovedGraphers(
                        this.bakedSiteDir,
                        knex,
                        chartIdsToBake &&
                            new Set([...chartIdsToBake].map(Number))
                    )
            )
        }
        await this.bakeMultiDimPages(knex)
        await this.bakeDetailsOnDemand(knex)
        await this.validateGrapherDodReferences(knex)
        if (this.bakeSteps.has("gdocPosts"))
            await this.bakeChangedPages(
                knex,
                "gdocPosts",
                (inputs) => getGdocPostInputChecksums(knex, inputs),
                (slugsToBake) =>
                    this.bakeGDocPosts(knex, slugsToBake && [...slugsToBake])
            )
        await this.bakeGDocTombstones(knex)
        await this.bakeDataInsights(knex)
        await this.bakeAuthors(knex)
        await this.bakeSlideshows(knex)
        await this.bakeDatasetPages(knex)
    }

    async bakeNonWordpressPages(knex: db.KnexReadonlyTransaction) {
        const progressBarTotal = nonWordpressSteps
            .map((step) => this.bakeSteps.has(step))
            .filter((hasStep) => hasStep).length
        this.progressBar = new ProgressBar(
            "--- BakeAll [:bar] :current/:total :elapseds :name\n",
            {
                total: progressBarTotal,
                renderThrottle: 0,
            }
        )
        await this._bakeNonWordpressPages(knex)
    }

    async bakeAll(knex: db.KnexReadonlyTransaction) {
        await this.removeDeletedPosts(knex)
        await this.bakeWordpressPages(knex)
        await this._bakeNonWordpressPages(knex)
    }

    async ensureDir(relPath: string) {
        const outPath = path.join(this.bakedSiteDir, relPath)
        await fs.mkdirp(outPath)
    }

    async writeFile(relPath: string, content: string) {
        const outPath = path.join(this.bakedSiteDir, relPath)
        await fs.writeFile(outPath, content)
        this.stage(outPath)
    }

    private async stageWrite(outPath: string, content: string) {
        await fs.mkdirp(path.dirname(outPath))
        await fs.writeFile(outPath, content)
        this.stage(outPath)
    }

    private stage(outPath: string, msg?: string) {
        console.log(msg || outPath)
    }

    async endDbConnections() {
        await db.closeTypeOrmAndKnexConnections()
    }
}

export const bakeSinglePostPageForArchival = async (
    bakedSiteDir: string,
    slug: string,
    knex: db.KnexReadonlyTransaction,
    {
        archiveContext,
        manifest,
    }: {
        archiveContext: ArchiveContext
        manifest: PostArchivalManifest
    }
) => {
    const gdoc = await getAndLoadGdocBySlug(knex, slug, [OwidGdocType.Article])
    await gdoc.loadState(knex)

    const outPathHtml = `${bakedSiteDir}/${slug}.html`
    await fs.mkdirp(path.dirname(outPathHtml))
    await fs.writeFile(outPathHtml, renderGdoc(gdoc, false, archiveContext))

    const outPathManifest = `${bakedSiteDir}/${slug}.manifest.json`
    await fs.mkdirp(path.dirname(outPathManifest))
    await fs.writeFile(outPathManifest, stringify(manifest, undefined, 2))
}
