import * as _ from "lodash-es"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { unstable_batchedUpdates } from "react-dom"
import * as Sentry from "@sentry/react"
import {
    Grapher,
    GrapherState,
    getCachingInputTableFetcher,
    GrapherManager,
    loadCatalogData,
    useElementBounds,
} from "@ourworldindata/grapher"
import {
    getMultiDimPageTitle,
    joinTitleFragments,
    MultiDimDataPageConfig,
    extractMultiDimChoicesFromSearchParams,
    isInIFrame,
    isInSameOriginIFrame,
    isMultiDimDataExplorer,
    omitUndefinedValues,
} from "@ourworldindata/utils"
import {
    ArchiveContext,
    DataPageRelatedResearch,
    FaqEntryKeyedByGdocIdAndFragmentId,
    GRAPHER_TAB_QUERY_PARAMS,
    GrapherQueryParams,
    HIDE_IF_JS_DISABLED_CLASSNAME,
    HIDE_IF_JS_ENABLED_CLASSNAME,
    ImageMetadata,
    MultiDimDataPageConfigEnriched,
    MultiDimDimensionChoices,
    MultiDimDataPageInitialViewData,
    PrimaryTopic,
} from "@ourworldindata/types"
import AboutThisData from "../AboutThisData.js"
import MetadataSection from "../MetadataSection.js"
import DownloadSection from "../DownloadSection.js"
import GrapherImage from "../GrapherImage.js"
import { useMobxStateToReactState } from "../hooks.js"
import { useSearchParams } from "../useSearchParams.js"
import { useConfigureWithAiOnMdim } from "../configureWithAi/useSidePanel.js"
import { MultiDimSettingsPanel } from "./MultiDimDataPageSettingsPanel.js"
import { getDatapageDataV2, processRelatedResearch } from "../dataPage.js"
import DataPageResearchAndWriting from "../DataPageResearchAndWriting.js"
import { AttachmentsContext } from "../gdocs/AttachmentsContext.js"
import {
    cachedGetGrapherConfigByUuid,
    cachedGetVariableMetadata,
} from "./api.js"
import MultiDim from "./MultiDim.js"
import { useBaseGrapherConfig, useMultiDimAnalytics } from "./hooks.js"
import {
    DATA_API_URL,
    BAKED_GRAPHER_URL,
    ADMIN_BASE_URL,
    FONTS_CSS_URL,
    CATALOG_URL,
} from "../../settings/clientSettings.mjs"

export const OWID_DATAPAGE_CONTENT_ROOT_ID = "owid-datapageJson-root"
const isIframe = isInIFrame()
const isInOwnPage = isInSameOriginIFrame()

const useTitleFragments = (config: MultiDimDataPageConfig) => {
    const title = config.config.title
    return useMemo(
        () => joinTitleFragments(title.attributionShort, title.titleVariant),
        [title]
    )
}

export type MultiDimDataPageContentProps = {
    canonicalUrl: string
    slug: string | null
    config: MultiDimDataPageConfig
    faqEntries?: FaqEntryKeyedByGdocIdAndFragmentId
    primaryTopic?: PrimaryTopic
    topicArea?: string
    relatedResearchCandidates: DataPageRelatedResearch[]
    imageMetadata: Record<string, ImageMetadata>
    isPreviewing?: boolean
    isPublished: boolean
    archiveContext?: ArchiveContext
    initialViewData?: MultiDimDataPageInitialViewData
    initialViewDimensions?: MultiDimDimensionChoices
}

export type MultiDimDataPageData = Omit<
    MultiDimDataPageContentProps,
    "config"
> & {
    configObj: MultiDimDataPageConfigEnriched
}

declare global {
    interface Window {
        _OWID_MULTI_DIM_PROPS?: MultiDimDataPageData
    }
}

export function DataPageContent({
    slug,
    canonicalUrl,
    config,
    isPreviewing,
    isPublished,
    faqEntries,
    primaryTopic,
    topicArea,
    relatedResearchCandidates,
    imageMetadata,
    archiveContext,
    initialViewData,
    initialViewDimensions,
}: MultiDimDataPageContentProps) {
    const assetMap =
        archiveContext?.type === "archive-page"
            ? archiveContext.assets.runtime
            : undefined
    // A non-empty manager is used in the size calculations
    // within grapher, so we have to initialize it early with
    // a truthy value
    const managerRef = useRef<GrapherManager>({})
    const grapherStateRef = useRef<GrapherState>(
        new GrapherState({
            additionalDataLoaderFn: (catalogKey) =>
                loadCatalogData(catalogKey, {
                    baseUrl: CATALOG_URL,
                    assetMap,
                }),
            manager: managerRef.current,
            archiveContext,
            chartPageUrl:
                slug && isPublished
                    ? `${BAKED_GRAPHER_URL}/${slug}`
                    : undefined,
            adminBaseUrl: ADMIN_BASE_URL,
            fontsCssUrl: FONTS_CSS_URL,
            isConfigReady: false,
        })
    )
    const grapherFigureRef = useRef<HTMLDivElement>(null)
    const [searchParams, setSearchParams] = useSearchParams()
    const [varDatapageData, setVarDatapageData] =
        useState<MultiDimDataPageInitialViewData | null>(
            initialViewData ?? null
        )
    // The view that varDatapageData belongs to. Used as a `key` to remount
    // the view-specific sections instead of patching their text in place:
    // browser translation (e.g. Chrome's) replaces React's text nodes with its
    // own <font> elements, so in-place updates would leave the old, translated
    // text behind and the descriptions would pile up. Set together with the
    // data, not derived from the current settings, because the data arrives
    // asynchronously after the settings change.
    const [datapageViewId, setDatapageViewId] = useState<string | undefined>(
        () =>
            initialViewDimensions &&
            config.findViewByDimensions(initialViewDimensions)?.fullConfigId
    )

    // Workaround to prevent a race condition when switching between views.
    // https://github.com/owid/owid-grapher/issues/5727
    const [isLoadingView, setIsLoadingView] = useState(false)

    const inputTableFetcher = useMemo(
        () =>
            getCachingInputTableFetcher({
                dataApiUrl: DATA_API_URL,
                archiveContext,
                noCache: isPreviewing,
                slug: slug ?? undefined,
            }),
        [archiveContext, isPreviewing, slug]
    )

    const titleFragments = useTitleFragments(config)
    const additionalConfig = useMemo(
        () => ({ archiveContext }),
        [archiveContext]
    )
    const baseGrapherConfig = useBaseGrapherConfig(additionalConfig)

    const settings = useMemo(() => {
        if (!searchParams) return null
        const choices = extractMultiDimChoicesFromSearchParams(
            searchParams,
            config
        )
        return config.filterToAvailableChoices(choices).selectedChoices
    }, [searchParams, config])

    const displayedSettings = useMemo(
        () =>
            settings ??
            initialViewDimensions ??
            config.filterToAvailableChoices({}).selectedChoices,
        [settings, initialViewDimensions, config]
    )
    const displayedSearchParams = useMemo(
        () => searchParams ?? new URLSearchParams(initialViewDimensions),
        [searchParams, initialViewDimensions]
    )
    const fallbackQueryString = initialViewDimensions
        ? `?${new URLSearchParams(initialViewDimensions).toString()}`
        : ""

    const updateGrapher = useCallback(
        (
            grapherState: GrapherState,
            settings: MultiDimDimensionChoices,
            grapherQueryParams: GrapherQueryParams
        ) => {
            const newView = config.findViewByDimensions(settings)
            if (!newView) return

            const variableId = newView.indicators?.["y"]?.[0]?.id
            if (!variableId) return

            grapherState.isDataReady = false
            setIsLoadingView(true)

            const variableMetadataPromise = cachedGetVariableMetadata(
                variableId,
                Boolean(isPreviewing),
                assetMap
            )
            const grapherConfigUuid = newView.fullConfigId

            const grapherConfigPromise = cachedGetGrapherConfigByUuid(
                grapherConfigUuid,
                Boolean(isPreviewing),
                assetMap
            )
            const analyticsContext = {
                slug: slug!,
                viewConfigId: grapherConfigUuid,
            }
            managerRef.current.analyticsContext = analyticsContext
            if (isPublished)
                managerRef.current.adminCreateNarrativeChartPath = `narrative-charts/create?type=multiDim&chartConfigId=${grapherConfigUuid}`

            void Promise.all([variableMetadataPromise, grapherConfigPromise])
                .then(async ([variableMetadata, grapherConfig]) => {
                    const mergedMetadata = config.mergeViewMetadata(
                        settings,
                        variableMetadata
                    )
                    setVarDatapageData({
                        ...getDatapageDataV2(mergedMetadata, grapherConfig),
                        faqs: mergedMetadata.presentation?.faqs ?? [],
                    })
                    setDatapageViewId(grapherConfigUuid)

                    const grapherConfigWithBase = {
                        ...grapherConfig,
                        ...baseGrapherConfig,
                    }
                    const loadDataPromise = inputTableFetcher(
                        grapherConfig.dimensions!,
                        grapherConfig.selectedEntityColors
                    ).then((inputTable) => {
                        if (inputTable) grapherState.inputTable = inputTable
                    })

                    if (slug) grapherConfigWithBase.slug = slug
                    // Batch the grapher updates to avoid getting intermediate
                    // grapherChangedParams values, which make the URL update
                    // multiple times while flashing.
                    // https://stackoverflow.com/a/48610973/9846837

                    const previousTab = grapherState.activeTab

                    // TODO we may not need to this anymore in React 18.
                    unstable_batchedUpdates(() => {
                        grapherState.setAuthoredVersion(grapherConfigWithBase)
                        grapherState.reset()
                        grapherState.updateFromObject(grapherConfigWithBase)
                        grapherState.isConfigReady = true

                        grapherState.populateFromQueryParams(grapherQueryParams)
                    })

                    // The below code needs to run after the data has been loaded, so that it has access
                    // to the table and its time range
                    await loadDataPromise

                    grapherState.isDataReady = true

                    // When switching between mdim views, we usually preserve the tab.
                    // However, if the new chart doesn't support the previously selected tab,
                    // Grapher automatically switches to a supported one. In such cases,
                    // we call adjustStateForTab to make adjustments that ensure the new view
                    // is sensible (e.g. updating the time selection when switching from a
                    // single-time chart like a discrete bar chart to a multi-time chart like
                    // a line chart).
                    const currentTab = grapherState.activeTab
                    if (previousTab !== currentTab)
                        grapherState.adjustStateForTab(currentTab)
                })
                .catch(Sentry.captureException)
                .finally(() => setIsLoadingView(false))
        },
        [
            assetMap,
            config,
            inputTableFetcher,
            isPreviewing,
            isPublished,
            slug,
            baseGrapherConfig,
        ]
    )

    const handleSettingsChange = useCallback(
        (settings: MultiDimDimensionChoices) => {
            const grapher = grapherStateRef.current
            if (!grapher) return

            const { selectedChoices } =
                config.filterToAvailableChoices(settings)
            const newSearchParams = {
                ...grapher.changedParams,
                ...selectedChoices,
            }
            const newGrapherParams: GrapherQueryParams = {
                ...newSearchParams,
                // Pass the previous tab to grapher, but don't set it in URL. We
                // want it set only when it's not the default, which is handled
                // by effect that depends on `grapherChangedParams`.
                tab: grapher.mapGrapherTabToQueryParam(grapher.activeTab),
            }

            // reset map state if switching to a chart
            if (newGrapherParams.tab !== GRAPHER_TAB_QUERY_PARAMS.map) {
                newGrapherParams.globe = "0"
                newGrapherParams.mapSelect = ""
            }

            setSearchParams(
                new URLSearchParams(omitUndefinedValues(newSearchParams)),
                { replace: true }
            )
            updateGrapher(grapher, selectedChoices, newGrapherParams)
        },
        [config, setSearchParams, updateGrapher]
    )

    // Used by the "Configure with AI" prototype to switch to another view
    const switchView = useCallback(
        (
            choices: MultiDimDimensionChoices,
            grapherQueryParams: GrapherQueryParams
        ) => {
            const grapher = grapherStateRef.current
            if (!grapher) return
            const { selectedChoices } = config.filterToAvailableChoices(choices)
            setSearchParams(new URLSearchParams(selectedChoices), {
                replace: true,
            })
            updateGrapher(grapher, selectedChoices, grapherQueryParams)
        },
        [config, setSearchParams, updateGrapher]
    )

    useConfigureWithAiOnMdim({
        slug: slug ?? "",
        grapherState: slug ? grapherStateRef.current : null,
        getChoices: () => displayedSettings,
        switchView,
        isBusy: isLoadingView,
    })

    useMultiDimAnalytics(settings ? slug : null, config, displayedSettings)

    // Set state from query params on page load once `useSearchParams` has
    // hydrated and read `window.location.search`.
    const hasSearchParams = searchParams !== null
    useEffect(() => {
        if (!searchParams || !settings) return
        const grapher = grapherStateRef.current
        if (!grapher) return
        const queryParams = {
            // On first page load, query params may be empty but settings are
            // already correctly computed, so include them (e.g. for embed
            // URLs).
            ...Object.fromEntries(searchParams.entries()),
            ...settings,
        }
        // this is not taking into account what used to be passed as "manager"
        grapher.externalBounds = bounds
        updateGrapher(grapher, settings, queryParams)
        // NOTE (Martin): This is the only way I was able to set the initial
        // state on page load. Reconsider after the Grapher state refactor, i.e.
        // when we decouple Grapher state from the Grapher components. Adding
        // deps properly to the dep array leads to an infinite loop.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [hasSearchParams])

    // De-mobx grapher.changedParams by transforming it into React state
    const grapherChangedParams = useMobxStateToReactState(
        useCallback(() => grapherStateRef.current?.changedParams, []),
        !!grapherStateRef.current
    )
    const isGrapherConfigReady = useMobxStateToReactState(
        useCallback(() => grapherStateRef.current?.isConfigReady, []),
        !!grapherStateRef.current
    )

    useEffect(() => {
        if (settings && isGrapherConfigReady && grapherChangedParams) {
            setSearchParams(
                new URLSearchParams(
                    omitUndefinedValues({
                        ...grapherChangedParams,
                        ...settings,
                    })
                ),
                { replace: true }
            )
        }
    }, [isGrapherConfigReady, grapherChangedParams, settings, setSearchParams])

    const grapherCurrentTitle = useMobxStateToReactState(
        useCallback(() => grapherStateRef.current?.fullTitle, []),
        !!grapherStateRef.current
    )

    const fullTitle = useMemo(() => {
        const grapherTitle = grapherCurrentTitle
        if (!grapherTitle) return undefined
        const mdimTitle = getMultiDimPageTitle(config.config.title)
        return `${grapherTitle} | ${mdimTitle} | Our World in Data`
    }, [grapherCurrentTitle, config.config.title])

    useEffect(() => {
        if (fullTitle) {
            document.title = fullTitle
        }
    }, [fullTitle])

    const bounds = useElementBounds(grapherFigureRef)

    useEffect(() => {
        if (bounds) {
            grapherStateRef.current.externalBounds = bounds
        }
    }, [bounds])

    const relatedResearch = useMemo(
        () =>
            processRelatedResearch(
                relatedResearchCandidates ?? [],
                config.config.topicTags ?? []
            ),
        [relatedResearchCandidates, config.config.topicTags]
    )

    const faqEntriesForView = useMemo(() => {
        return _.compact(
            varDatapageData?.faqs?.flatMap(
                (faq) => faqEntries?.faqs?.[faq.gdocId]?.[faq.fragmentId]
            )
        )
    }, [varDatapageData?.faqs, faqEntries])

    const tableForDownload = useMobxStateToReactState(
        useCallback(() => grapherStateRef.current?.tableForDownload, []),
        !!grapherStateRef.current
    )
    const filteredTableForDownload = useMobxStateToReactState(
        useCallback(
            () => grapherStateRef.current?.filteredTableForDownload,
            []
        ),
        !!grapherStateRef.current
    )
    const yColumns = useMobxStateToReactState(
        useCallback(
            () => grapherStateRef.current?.yColumnsFromDimensionsOrSlugsOrAuto,
            []
        ),
        !!grapherStateRef.current
    )

    const downloadSection = slug ? (
        <DownloadSection
            slug={slug}
            baseUrl={`${BAKED_GRAPHER_URL}/${slug}`}
            searchParams={displayedSearchParams}
            externalQueryParams={displayedSettings}
            tableForDownload={tableForDownload}
            filteredTableForDownload={filteredTableForDownload}
            yColumns={yColumns}
            hideRowCounts={!searchParams}
            archivedChartInfo={archiveContext}
        />
    ) : undefined

    return (
        <AttachmentsContext.Provider
            value={{
                linkedDocuments: {},
                imageMetadata,
                linkedCharts: {},
                linkedIndicators: {},
                tags: [],
            }}
        >
            <div className="DataPageContent MultiDimDataPageContent grid grid-cols-12-full-width">
                <div className="bg-blue-10 span-cols-14">
                    <div className="header__wrapper grid grid-cols-12-full-width">
                        <div className="header__left col-start-2 span-cols-12 col-sm-start-2 span-sm-cols-12">
                            <div className="header__supertitle">
                                {isMultiDimDataExplorer(config.config)
                                    ? "Data explorer"
                                    : "Data"}
                            </div>
                            <h1 className="header__title">
                                {config.config.title.title}
                            </h1>
                            <div className="header__source">
                                {titleFragments}
                            </div>
                        </div>
                        <div className="settings-row__wrapper col-start-2 span-cols-12 col-sm-start-2 span-sm-cols-12">
                            <MultiDimSettingsPanel
                                config={config}
                                settings={displayedSettings}
                                onChange={handleSettingsChange}
                                readOnly={isLoadingView}
                            />
                        </div>
                    </div>
                </div>

                <div className="span-cols-14 grid grid-cols-12-full-width full-width--border">
                    <div className="chart-key-info col-start-2 span-cols-12">
                        <div
                            id="explore-the-data"
                            className="GrapherWithFallback full-width-on-mobile"
                        >
                            <figure
                                className={HIDE_IF_JS_DISABLED_CLASSNAME}
                                data-grapher-src
                                ref={grapherFigureRef}
                            >
                                <Grapher
                                    grapherState={grapherStateRef.current}
                                />
                            </figure>
                            {slug && (
                                <figure
                                    className={`${HIDE_IF_JS_ENABLED_CLASSNAME} GrapherWithFallback__fallback`}
                                >
                                    <GrapherImage
                                        slug={slug}
                                        queryString={fallbackQueryString}
                                        alt={config.config.title.title}
                                        enablePopulatingUrlParams
                                    />
                                    <p>
                                        Interactive visualization requires
                                        JavaScript.
                                    </p>
                                </figure>
                            )}
                        </div>
                        {varDatapageData && (
                            <AboutThisData
                                key={datapageViewId}
                                datapageData={varDatapageData}
                                hasFaq={!!faqEntriesForView?.length}
                                topicArea={topicArea}
                            />
                        )}
                    </div>
                </div>
                <div className="col-start-2 span-cols-12">
                    {relatedResearch && relatedResearch.length > 0 && (
                        <DataPageResearchAndWriting
                            className="section-wrapper"
                            relatedResearch={relatedResearch}
                        />
                    )}
                </div>
                {varDatapageData && (
                    <MetadataSection
                        key={datapageViewId}
                        attributionShort={varDatapageData.attributionShort}
                        attributions={varDatapageData.attributions}
                        canonicalUrl={canonicalUrl}
                        descriptionProcessing={
                            varDatapageData.descriptionProcessing
                        }
                        faqEntries={{ faqs: faqEntriesForView }}
                        license={varDatapageData.license}
                        origins={varDatapageData.origins}
                        owidProcessingLevel={
                            varDatapageData.owidProcessingLevel
                        }
                        primaryTopic={primaryTopic}
                        source={varDatapageData.source}
                        title={varDatapageData.title}
                        titleVariant={varDatapageData.titleVariant}
                        archiveContext={archiveContext}
                        downloadSection={downloadSection}
                    />
                )}
            </div>
        </AttachmentsContext.Provider>
    )
}

export function MultiDimDataPageContent({
    slug,
    canonicalUrl,
    config,
    isPreviewing,
    isPublished,
    faqEntries,
    primaryTopic,
    topicArea,
    relatedResearchCandidates,
    imageMetadata,
    archiveContext,
    initialViewData,
    initialViewDimensions,
}: MultiDimDataPageContentProps) {
    return isIframe ? (
        <MultiDim
            config={config}
            slug={slug}
            queryStr={location.search}
            archiveContext={archiveContext}
            isPreviewing={isPreviewing}
            isPublished={isPublished}
            // Only on other sites, where nothing around the embed says which
            // explorer it is. Our own pages either render MultiDim directly
            // (live articles) or iframe it from the same origin (archived
            // articles embedding archived pages).
            explorerTitle={
                isMultiDimDataExplorer(config.config) && !isInOwnPage
                    ? config.config.title.title
                    : undefined
            }
        />
    ) : (
        <DataPageContent
            slug={slug}
            canonicalUrl={canonicalUrl}
            config={config}
            isPreviewing={isPreviewing}
            isPublished={isPublished}
            faqEntries={faqEntries}
            primaryTopic={primaryTopic}
            topicArea={topicArea}
            relatedResearchCandidates={relatedResearchCandidates}
            imageMetadata={imageMetadata}
            archiveContext={archiveContext}
            initialViewData={initialViewData}
            initialViewDimensions={initialViewDimensions}
        />
    )
}
