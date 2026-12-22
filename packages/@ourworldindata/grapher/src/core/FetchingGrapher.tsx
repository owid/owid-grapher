import { GrapherInterface, ArchiveContext } from "@ourworldindata/types"
import React from "react"
import { Grapher, GrapherProgrammaticInterface } from "./Grapher.js"
import { Bounds } from "@ourworldindata/utils"
import { fetchInputTableForConfig } from "./loadGrapherTableHelpers.js"
import { legacyToCurrentGrapherQueryParams } from "./GrapherUrlMigrations.js"
import { unstable_batchedUpdates } from "react-dom"
import { migrateGrapherConfigToLatestVersion } from "../schema/migrations/migrate.js"
import { useMaybeGlobalGrapherStateRef } from "../chart/guidedChartUtils.js"
import { loadCatalogData } from "./loadCatalogData.js"
import { useIsomorphicLayoutEffect } from "usehooks-ts"

export interface FetchingGrapherProps {
    config?: GrapherProgrammaticInterface
    configUrl?: string
    dataApiUrl: string
    catalogUrl: string
    archiveContext: ArchiveContext | undefined
    queryStr?: string
    externalBounds?: Bounds
    noCache?: boolean
    chartPageBaseUrl?: string
}

export function FetchingGrapher(
    props: FetchingGrapherProps
): React.ReactElement | null {
    // if config is not provided, fetch it from configUrl

    const [downloadedConfig, setDownloadedConfig] = React.useState<
        GrapherInterface | undefined
    >(undefined)

    const grapherStateRef = useMaybeGlobalGrapherStateRef({
        ...addChartPageUrl(props.config ?? {}, props.chartPageBaseUrl),
        additionalDataLoaderFn: (catalogKey) =>
            loadCatalogData(catalogKey, {
                baseUrl: props.catalogUrl,
                assetMap:
                    props.archiveContext?.type === "archive-page"
                        ? props.archiveContext.assets.runtime
                        : undefined,
            }),
        queryStr: props.queryStr,
        bounds: props.externalBounds,
        isConfigReady: !props.configUrl,
    })

    // Keep the MobX state in sync before paint so Grapher doesn't render a
    // frame at stale/default bounds.
    useIsomorphicLayoutEffect(() => {
        if (props.externalBounds) {
            grapherStateRef.current.externalBounds = props.externalBounds
        }
    }, [props.externalBounds, grapherStateRef])

    // update grapherState when the config from props changes
    React.useEffect(() => {
        if (props.config?.bounds)
            grapherStateRef.current.externalBounds = props.config.bounds
    }, [props.config?.bounds, grapherStateRef])

    React.useEffect(() => {
        const abortController = new AbortController()

        async function fetchAndApplyConfig(): Promise<void> {
            if (props.configUrl) {
                try {
                    const fetchedConfig = await fetch(props.configUrl, {
                        signal: abortController.signal,
                    }).then((res) => res.json())

                    if (abortController.signal.aborted) return

                    const migratedConfig =
                        migrateGrapherConfigToLatestVersion(fetchedConfig)

                    const mergedConfig = addChartPageUrl(
                        { ...migratedConfig, ...props.config },
                        props.chartPageBaseUrl
                    )
                    setDownloadedConfig(mergedConfig)
                    // Batch the grapher updates to avoid getting intermediate
                    // grapherChangedParams values, which make the URL update
                    // multiple times while flashing.
                    // https://stackoverflow.com/a/48610973/9846837

                    // TODO we may not need to this anymore in React 18.
                    unstable_batchedUpdates(() => {
                        grapherStateRef.current.reset()
                        grapherStateRef.current.updateFromObject(mergedConfig)
                        grapherStateRef.current.chartPageUrl =
                            mergedConfig.chartPageUrl
                        grapherStateRef.current.legacyConfigAsAuthored =
                            mergedConfig
                        grapherStateRef.current.isConfigReady = true

                        // We now need to make sure that the query params are re-applied again
                        grapherStateRef.current.populateFromQueryParams(
                            legacyToCurrentGrapherQueryParams(
                                grapherStateRef.current.initialOptions
                                    .queryStr ?? ""
                            )
                        )
                    })
                } catch (error) {
                    if (error instanceof Error && error.name !== "AbortError") {
                        console.error("Failed to fetch config:", error)
                    }
                }
            }
        }
        void fetchAndApplyConfig()

        return (): void => {
            abortController.abort()
        }
    }, [props.config, props.configUrl, props.chartPageBaseUrl, grapherStateRef])

    React.useEffect(() => {
        let isCancelled = false

        grapherStateRef.current.isDataReady = false

        async function fetchData(): Promise<void> {
            const inputTable = await fetchInputTableForConfig({
                dimensions:
                    downloadedConfig?.dimensions ?? props.config?.dimensions,
                selectedEntityColors:
                    downloadedConfig?.selectedEntityColors ??
                    props.config?.selectedEntityColors,
                dataApiUrl: props.dataApiUrl,
                archiveContext: props.archiveContext,
                noCache: props.noCache,
                slug: grapherStateRef.current.slug,
            })

            if (isCancelled) return

            if (inputTable) grapherStateRef.current.inputTable = inputTable

            grapherStateRef.current.isDataReady = true
        }
        void fetchData()

        return (): void => {
            isCancelled = true
        }
    }, [
        props.config?.dimensions,
        props.dataApiUrl,
        downloadedConfig?.dimensions,
        downloadedConfig?.selectedEntityColors,
        props.config?.selectedEntityColors,
        props.archiveContext,
        props.noCache,
        grapherStateRef,
    ])

    // Reading the ref during render is fine here: the MobX GrapherState is
    // created once and never replaced, and Grapher observes it itself.
    /* oxlint-disable react/refs */
    return (
        <Grapher
            // Force remount when the slug changes to make sure the GA
            // grapher_view event is fired when navigating between different
            // graphers using the same FetchingGrapher instance (e.g. in the
            // All charts block)
            key={grapherStateRef.current.slug}
            grapherState={grapherStateRef.current}
        />
    )
    /* oxlint-enable react/refs */
}

function addChartPageUrl(
    config: GrapherProgrammaticInterface,
    chartPageBaseUrl: string | undefined
): GrapherProgrammaticInterface {
    if (config.chartPageUrl || !chartPageBaseUrl || !config.slug) return config
    return { ...config, chartPageUrl: `${chartPageBaseUrl}/${config.slug}` }
}
