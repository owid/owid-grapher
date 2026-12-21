import { useRef, useMemo, useContext, useEffect } from "react"
import { GuidedChartContext } from "@ourworldindata/grapher"
import { EnrichedBlockChart, Url } from "@ourworldindata/utils"
import { ChartConfigType } from "@ourworldindata/types"
import { useLinkedChart } from "../utils.js"
import SpanElements from "./SpanElements.js"
import cx from "clsx"
import { GrapherWithFallback } from "../../GrapherWithFallback.js"
import { MultiDimEmbed } from "../../MultiDimEmbed.js"
import { useEmbedChart } from "../../hooks.js"
import { useDocumentContext } from "../DocumentContext.js"

export default function Chart({
    d,
    className,
    fullWidthOnMobile = false,
    hideControls = false,
    shouldRenderLinks = true,
}: {
    d: EnrichedBlockChart
    className?: string
    fullWidthOnMobile?: boolean
    hideControls?: boolean
    shouldRenderLinks?: boolean
}) {
    const { isPreviewing, archiveContext } = useDocumentContext()
    const refChartContainer = useRef<HTMLDivElement>(null)
    const archiveIframeRef = useRef<HTMLIFrameElement | null>(null)
    useEmbedChart(refChartContainer, isPreviewing)

    // Register the chart with GuidedChartContext for guided chart scrollTo on mobile
    const guidedChartContext = useContext(GuidedChartContext)
    const registerChartElement = guidedChartContext?.registerChartElement
    useEffect(() => {
        if (!registerChartElement || !refChartContainer.current) return
        return registerChartElement(refChartContainer.current)
    }, [registerChartElement])

    // d.url may use an old slug that has since had a redirect created for it
    // useLinkedChart references a hashmap that has resolved these old slugs to their current chart
    // It also extracts the queryString from d.url (if present) and appends it to linkedChart.resolvedUrl
    // This means we can link to the same chart multiple times with different querystrings
    // and it should all resolve correctly via the same linkedChart
    const { linkedChart } = useLinkedChart(d.url)
    const configType = linkedChart?.configType
    const isExplorer = configType === ChartConfigType.Explorer
    const isMultiDim = configType === ChartConfigType.MultiDim
    const shouldApplyHideControls = hideControls && (isExplorer || isMultiDim)
    const resolvedUrl = linkedChart?.resolvedUrl ?? ""
    const resolvedUrlParsed = useMemo(() => {
        let baseUrl = Url.fromURL(resolvedUrl)

        // Append peerCountries param if specified in the archie block
        if (d.peerCountries) {
            baseUrl = baseUrl.updateQueryParams({
                peerCountries: d.peerCountries,
            })
        }

        if (shouldApplyHideControls) {
            baseUrl = baseUrl.updateQueryParams({ hideControls: "true" })
        }

        return baseUrl
    }, [resolvedUrl, d.peerCountries, shouldApplyHideControls])
    const resolvedQueryParams = useMemo(() => {
        return { ...resolvedUrlParsed.queryParams }
    }, [resolvedUrlParsed])
    const chartConfig = useMemo(
        () => ({
            archiveContext: linkedChart?.archivedPageVersion,
        }),
        [linkedChart?.archivedPageVersion]
    )
    const controlsAreVisible =
        resolvedUrlParsed.queryParams.hideControls !== "true"
    const isExplorerWithControls = isExplorer && controlsAreVisible
    const isMultiDimWithControls = isMultiDim && controlsAreVisible

    const archivedChartVersion = linkedChart?.archivedPageVersion
    const shouldRenderArchiveEmbed =
        archiveContext?.type === "archive-page" && !!archivedChartVersion

    const archiveUrl = useMemo(() => {
        if (!shouldRenderArchiveEmbed) return undefined
        const baseUrl = Url.fromURL(archivedChartVersion.archiveUrl)
        return baseUrl.updateQueryParams(resolvedQueryParams)
    }, [shouldRenderArchiveEmbed, archivedChartVersion, resolvedQueryParams])

    const slug = resolvedUrlParsed.slug
    const queryStr = resolvedUrlParsed.queryStr

    useEffect(() => {
        if (
            !shouldRenderArchiveEmbed ||
            !guidedChartContext?.registerArchiveChart ||
            !configType
        )
            return
        const unregister = guidedChartContext.registerArchiveChart({
            iframeRef: archiveIframeRef,
            baseUrl: archiveUrl?.fullUrl ?? archivedChartVersion.archiveUrl,
            defaultQueryParams: resolvedQueryParams,
            chartConfigType: configType,
        })
        return () => {
            unregister()
        }
    }, [
        configType,
        guidedChartContext,
        shouldRenderArchiveEmbed,
        archiveUrl?.fullUrl,
        archivedChartVersion?.archiveUrl,
        archivedChartVersion,
        resolvedQueryParams,
    ])

    if (!linkedChart || !slug) return null

    const frameClassName = cx("owid-chart-frame", {
        "owid-chart-frame--explorer-with-controls": isExplorerWithControls,
        "owid-chart-frame--multi-dim-with-controls": isMultiDimWithControls,
    })
    const frameStyle = d.height ? { height: d.height } : undefined

    return (
        <div
            className={cx(className, {
                "full-width-on-mobile":
                    !isExplorerWithControls && fullWidthOnMobile,
            })}
            ref={refChartContainer}
        >
            {archiveUrl ? (
                <iframe
                    ref={archiveIframeRef}
                    src={archiveUrl.fullUrl}
                    className={frameClassName}
                    style={frameStyle}
                    loading="lazy"
                    title={linkedChart.title}
                />
            ) : (
                <div className={frameClassName} style={frameStyle}>
                    {isExplorer ? (
                        <figure
                            key={resolvedUrl}
                            className={
                                isExplorerWithControls ? "explorer" : "chart"
                            }
                            data-explorer-src={resolvedUrlParsed.fullUrl}
                        >
                            <div className="js--show-warning-block-if-js-disabled" />
                        </figure>
                    ) : isMultiDim ? (
                        <MultiDimEmbed
                            url={resolvedUrlParsed.fullUrl}
                            chartConfig={chartConfig}
                            isPreviewing={isPreviewing}
                        />
                    ) : (
                        <GrapherWithFallback
                            slug={slug}
                            config={chartConfig}
                            queryStr={queryStr}
                            isEmbeddedInAnOwidPage={true}
                            isEmbeddedInADataPage={false}
                            isPreviewing={isPreviewing}
                            isPublished={true}
                        />
                    )}
                </div>
            )}
            {d.caption ? (
                <figcaption>
                    <SpanElements
                        spans={d.caption}
                        shouldRenderLinks={shouldRenderLinks}
                    />
                </figcaption>
            ) : null}
        </div>
    )
}
