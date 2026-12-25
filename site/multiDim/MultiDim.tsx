import { runInAction } from "mobx"
import {
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useReducer,
    useRef,
    useState,
} from "react"
import * as Sentry from "@sentry/react"
import {
    getCachingInputTableFetcher,
    Grapher,
    GrapherProgrammaticInterface,
    useMaybeGlobalGrapherStateRef,
    GuidedChartContext,
    loadCatalogData,
    useElementBounds,
} from "@ourworldindata/grapher"
import {
    extractMultiDimChoicesFromSearchParams,
    GRAPHER_TAB_QUERY_PARAMS,
    GrapherQueryParams,
    MultiDimDataPageConfig,
    MultiDimDimensionChoices,
} from "@ourworldindata/utils"
import {
    resolveMultiDimTransition,
    withDimensionChoices,
} from "./multiDimSettings.js"
import { ArchiveContext } from "@ourworldindata/types"
import { cachedGetGrapherConfigByUuid } from "./api.js"
import MultiDimEmbedSettingsPanel from "./MultiDimEmbedSettingsPanel.js"
import { useBaseGrapherConfig, useMultiDimAnalytics } from "./hooks.js"
import { useMobxStateToReactState } from "../hooks.js"
import {
    ADMIN_BASE_URL,
    BAKED_GRAPHER_URL,
    FONTS_CSS_URL,
    CATALOG_URL,
    DATA_API_URL,
} from "../../settings/clientSettings.mjs"

/**
 * The query params the next view starts from, set by whatever changed the view.
 * The first view reads the URL: the grapher's changedParams leave out one-shot
 * params such as `peerCountries`. A view switch carries over the reader's
 * changes, and a guided chart link brings its own params, so that params it
 * omits, such as `country`, don't stick around from the previous view.
 */
type ViewParams =
    | { source: "url" }
    | { source: "viewSwitch" | "guidedChart"; params: GrapherQueryParams }

export default function MultiDim({
    config,
    localGrapherConfig,
    slug,
    queryStr,
    archiveContext,
    isPreviewing,
    isPublished,
    explorerTitle,
}: {
    config: MultiDimDataPageConfig
    localGrapherConfig?: GrapherProgrammaticInterface
    slug: string | null
    queryStr: string
    archiveContext?: ArchiveContext
    isPreviewing?: boolean
    isPublished: boolean
    // Shown next to the controls, e.g. "Explore data on COVID-19". Only set
    // for data explorers embedded on other sites, where nothing else around
    // the embed says which explorer it is.
    explorerTitle?: string
}) {
    const assetMap =
        archiveContext?.type === "archive-page"
            ? archiveContext.assets.runtime
            : undefined
    // A mutable object shared with the GrapherState: passed to it on mount and
    // updated in the effect below
    const manager = useRef(localGrapherConfig?.manager ?? {})
    /* oxlint-disable react/refs */
    const grapherStateRef = useMaybeGlobalGrapherStateRef({
        manager: manager.current,
        queryStr,
        additionalDataLoaderFn: (catalogKey) =>
            loadCatalogData(catalogKey, {
                baseUrl: CATALOG_URL,
                assetMap,
            }),
        archiveContext,
        chartPageUrl:
            slug && isPublished ? `${BAKED_GRAPHER_URL}/${slug}` : undefined,
        adminBaseUrl: ADMIN_BASE_URL,
        fontsCssUrl: FONTS_CSS_URL,
        isConfigReady: false,
    })
    /* oxlint-enable react/refs */

    const grapherDataLoader = useRef(
        getCachingInputTableFetcher({
            dataApiUrl: DATA_API_URL,
            archiveContext,
            noCache: isPreviewing,
            slug: slug ?? undefined,
        })
    )
    const grapherContainerRef = useRef<HTMLDivElement>(null)
    const bounds = useElementBounds(grapherContainerRef)
    const additionalConfig = useMemo(
        () => ({ archiveContext, isEmbeddedInAnOwidPage: true }),
        [archiveContext]
    )
    const baseGrapherConfig = useBaseGrapherConfig(additionalConfig)
    const searchParams = useMemo(
        () => new URLSearchParams(queryStr),
        [queryStr]
    )
    const hasControls = searchParams.get("hideControls") !== "true"
    const hasHeader = Boolean(explorerTitle) || hasControls

    const [{ settings }, dispatchSettingsChange] = useReducer(
        (
            state: {
                settings: MultiDimDimensionChoices
                previousChoices: MultiDimDimensionChoices
            },
            requested: MultiDimDimensionChoices
        ) => {
            const next = resolveMultiDimTransition({
                config,
                previousChoices: state.previousChoices,
                currentChoices: state.settings,
                requested,
            })
            return {
                settings: next.selectedChoices,
                previousChoices: next.previousChoices,
            }
        },
        undefined,
        () => {
            const choices = extractMultiDimChoicesFromSearchParams(
                searchParams,
                config
            )
            return {
                settings:
                    config.filterToAvailableChoices(choices).selectedChoices,
                previousChoices: {},
            }
        }
    )
    const [viewParams, setViewParams] = useState<ViewParams>({ source: "url" })

    const handleSettingsChange = useCallback(
        (requested: MultiDimDimensionChoices) => {
            dispatchSettingsChange(requested)
            const grapherState = grapherStateRef.current
            // Until a view has loaded there are no reader changes to carry
            // over, and the URL still has to be applied
            setViewParams((prev) =>
                grapherState.isConfigReady
                    ? {
                          source: "viewSwitch",
                          params: grapherState.changedParams,
                      }
                    : prev
            )
        },
        [grapherStateRef]
    )

    const handleGuidedChartSettingsChange = useCallback(
        (
            requested: MultiDimDimensionChoices,
            queryParams: GrapherQueryParams
        ) => {
            dispatchSettingsChange(requested)
            setViewParams({ source: "guidedChart", params: queryParams })
        },
        []
    )

    useMultiDimAnalytics(slug, config, settings, grapherContainerRef)

    // Register with GuidedChartContext for guided chart link support
    const guidedChartContext = useContext(GuidedChartContext)
    const hasRegistered = useRef(false)
    useEffect(() => {
        if (guidedChartContext?.registerMultiDim && !hasRegistered.current) {
            guidedChartContext.registerMultiDim({
                config,
                onSettingsChange: handleGuidedChartSettingsChange,
                grapherContainerRef: grapherContainerRef,
            })
            hasRegistered.current = true
        }
    }, [guidedChartContext, config, handleGuidedChartSettingsChange])

    // NOTE (Martin): We used to use `grapherState.isDataReady` here to prevent
    // an edge case race condition on a slow network from setting incorrect
    // data. However, that caused flickering when switching between guided chart
    // links, which was even worse and I didn't figure out how else to fix it
    // than to remove the `grapherState.isDataReady` usage.
    useEffect(() => {
        // Prevent a race condition from setting incorrect data.
        // https://react.dev/learn/synchronizing-with-effects#fetching-data
        let ignoreFetchedData = false

        const grapherState = grapherStateRef.current
        if (!grapherState) return

        const newView = config.findViewByDimensions(settings)
        if (!newView) {
            throw new Error(
                `No view found for dimensions: ${JSON.stringify(settings)}`
            )
        }

        const analyticsContext = {
            slug: slug ?? undefined,
            viewConfigId: newView.fullConfigId,
        }
        manager.current.analyticsContext = analyticsContext
        if (isPublished)
            manager.current.adminCreateNarrativeChartPath = `narrative-charts/create?type=multiDim&chartConfigId=${newView.fullConfigId}`

        const newGrapherParams: GrapherQueryParams = withDimensionChoices(
            viewParams.source === "url"
                ? Object.fromEntries(searchParams.entries())
                : viewParams.params,
            settings
        )
        // We want to preserve the grapher tab when switching between views,
        // except when the switch happens via a guided chart link.
        if (viewParams.source !== "guidedChart") {
            // If the grapher has data, preserve the active tab in the new view,
            // otherwise use the tab from the URL.
            newGrapherParams.tab = grapherState.hasData
                ? grapherState.mapGrapherTabToQueryParam(grapherState.activeTab)
                : (searchParams.get("tab") ?? undefined)
        }

        // reset map state if switching to a chart
        if (newGrapherParams.tab !== GRAPHER_TAB_QUERY_PARAMS.map) {
            newGrapherParams.globe = "0"
            newGrapherParams.mapSelect = ""
        }

        const previousTab = grapherState.activeTab

        cachedGetGrapherConfigByUuid(
            newView.fullConfigId,
            Boolean(isPreviewing),
            assetMap
        )
            .then(async (viewGrapherConfig) => {
                if (ignoreFetchedData) return
                const grapherConfig = {
                    ...viewGrapherConfig,
                    ...baseGrapherConfig,
                    ...localGrapherConfig,
                }
                if (slug) grapherConfig.slug = slug
                runInAction(() => {
                    grapherState.setAuthoredVersion(grapherConfig)
                    grapherState.reset()
                    grapherState.updateFromObject(grapherConfig)
                    grapherState.isConfigReady = true
                    grapherState.populateFromQueryParams(newGrapherParams)
                })

                await grapherDataLoader
                    .current(
                        grapherConfig.dimensions ?? [],
                        grapherConfig.selectedEntityColors
                    )
                    .then((table) => {
                        if (table) {
                            runInAction(() => {
                                grapherState.inputTable = table
                            })
                        }
                    })

                // The below code needs to run after the data has been loaded, so that it has access
                // to the table and its time range
                runInAction(() => {
                    // When switching between mdim views, we usually preserve the tab.
                    // However, if the new chart doesn't support the previously selected tab,
                    // Grapher automatically switches to a supported one. In such cases,
                    // we call adjustStateForTab to make adjustments that ensure the new view
                    // is sensible (e.g. updating the time selection when switching from a
                    // single-time chart like a discrete bar chart to a multi-time chart like
                    // a line chart). Guided updates skip this: their state is the view's
                    // config plus the link's params, with nothing carried over from the
                    // previous tab.
                    const currentTab = grapherState.activeTab
                    if (
                        viewParams.source !== "guidedChart" &&
                        previousTab !== currentTab
                    )
                        grapherState.adjustStateForTab(currentTab)
                })
            })
            .catch(Sentry.captureException)
        return () => {
            ignoreFetchedData = true
        }
    }, [
        assetMap,
        config,
        isPreviewing,
        isPublished,
        localGrapherConfig,
        searchParams,
        settings,
        slug,
        viewParams,
        baseGrapherConfig,
        manager,
        grapherStateRef,
    ])

    useEffect(() => {
        if (grapherStateRef.current) {
            runInAction(() => {
                grapherStateRef.current.externalBounds = bounds
            })
        }
    }, [bounds, grapherStateRef])

    // The full page at the current view: grapher's canonical URL is the
    // mdim page plus its changed params and the dimension
    // choices, which it keeps as external query params. No `enabled` check
    // needed: the GrapherState exists from the first render and is never
    // replaced.
    const fullPageUrl = useMobxStateToReactState(
        useCallback(
            () => grapherStateRef.current?.canonicalUrl,
            [grapherStateRef]
        )
    )

    return (
        <div className="multi-dim-container full-width-on-mobile">
            {hasHeader && (
                <div className="multi-dim-embed-header">
                    {explorerTitle && (
                        <div className="multi-dim-embed-header__explorer">
                            <span className="multi-dim-embed-header__eyebrow h6-black-caps">
                                Explore data on
                            </span>
                            {fullPageUrl ? (
                                <a
                                    className="multi-dim-embed-header__title body-1-bold"
                                    href={fullPageUrl}
                                    target="_blank"
                                    rel="noopener"
                                    data-track-note="multi-dim-embed-explorer-title"
                                >
                                    {explorerTitle}
                                </a>
                            ) : (
                                <span className="multi-dim-embed-header__title body-1-bold">
                                    {explorerTitle}
                                </span>
                            )}
                        </div>
                    )}
                    {hasControls && (
                        <MultiDimEmbedSettingsPanel
                            className="multi-dim-settings"
                            config={config}
                            settings={settings}
                            onChange={handleSettingsChange}
                        />
                    )}
                </div>
            )}
            <div
                className="multi-dim-grapher-container"
                ref={grapherContainerRef}
            >
                <Grapher
                    // oxlint-disable-next-line react/refs -- the MobX GrapherState is created once and never replaced
                    grapherState={grapherStateRef.current}
                    {...baseGrapherConfig}
                />
            </div>
        </div>
    )
}
