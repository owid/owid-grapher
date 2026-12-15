import { useCallback, useMemo, useRef, useState } from "react"
import cx from "clsx"
import { GrapherProgrammaticInterface } from "@ourworldindata/grapher"
import { DATAPAGE_ABOUT_THIS_DATA_SECTION_ID } from "@ourworldindata/components"
import {
    DataPageV2ContentFields,
    GrapherInterface,
    ImageMetadata,
} from "@ourworldindata/utils"
import { RelatedDataCharts } from "./RelatedDataCharts.js"
import {
    ADMIN_BASE_URL,
    BAKED_GRAPHER_URL,
} from "../settings/clientSettings.mjs"
import DownloadSection, {
    type DownloadSectionProps,
} from "./DownloadSection.js"
import { processRelatedResearch } from "./dataPage.js"
import { GrapherWithFallback } from "./GrapherWithFallback.js"
import { AttachmentsContext } from "./gdocs/AttachmentsContext.js"
import { DocumentContext } from "./gdocs/DocumentContext.js"
import { useWindowQueryParams } from "./useSearchParams.js"
import IndicatorMetadataBox from "./IndicatorMetadataBox.js"
import TopicNewsletterCard from "./TopicNewsletterCard.js"
import DataPageResearchAndWriting from "./DataPageResearchAndWriting.js"
import {
    ChartViewCarouselArrows,
    ChartViewsLayoutSwitcher,
    DataPageChartViewHeader,
    DataPageChartViews,
    getChartViewGoDeeperLink,
    getChartViewsLayoutBase,
    useChartViewsLayout,
} from "./DataPageChartViews.js"

declare global {
    interface Window {
        _OWID_DATAPAGEV2_PROPS: DataPageV2ContentFields
        _OWID_GRAPHER_CONFIG: GrapherInterface
    }
}
export const OWID_DATAPAGE_CONTENT_ROOT_ID = "owid-datapageJson-root"

type DataPageDownloadSectionProps = Pick<
    DownloadSectionProps,
    "archivedChartInfo" | "baseUrl" | "distribution" | "slug"
>

function DataPageDownloadSection({
    archivedChartInfo,
    baseUrl,
    distribution,
    slug,
}: DataPageDownloadSectionProps) {
    const reactiveQueryStr = useWindowQueryParams()
    const searchParams = new URLSearchParams(reactiveQueryStr)

    return (
        <DownloadSection
            slug={slug}
            baseUrl={baseUrl}
            searchParams={searchParams}
            distribution={distribution}
            archivedChartInfo={archivedChartInfo}
            isStacked
        />
    )
}

export const DataPageV2Content = ({
    datapageData,
    topicArea,
    grapherConfig,
    isPreviewing = false,
    faqEntries,
    canonicalUrl = "{URL}", // when we bake pages to their proper url this will be set correctly but on preview pages we leave this undefined
    imageMetadata,
    archiveContext,
    distribution,
}: DataPageV2ContentFields & {
    grapherConfig: GrapherInterface
    imageMetadata: Record<string, ImageMetadata>
}) => {
    const slug = grapherConfig.slug
    const queryStr =
        typeof window !== "undefined" ? window?.location?.search : undefined

    // Prototype: where a chart has data perspectives (drafts, named
    // "*-perspective-NN"), show only those instead of its other chart views
    const allChartViews = datapageData.chartViews ?? []
    const perspectiveViews = allChartViews.filter((view) =>
        /-perspective-\d+$/.test(view.name)
    )
    const chartViews =
        perspectiveViews.length > 0 ? perspectiveViews : allChartViews
    const hasChartViews = !!slug && chartViews.length > 0

    // Prototype: switch between the layouts with the floating dropdown
    // (or ?layout=1 / ?layout=2 / ?layout=3)
    const layout = useChartViewsLayout()
    const layoutBase = getChartViewsLayoutBase(layout)
    // The perspectives designs keep Grapher's screenshot button
    const hideScreenshotButton = layout !== "perspectives"

    // Initialize the grapher for client-side rendering
    const mergedGrapherConfig: GrapherProgrammaticInterface = useMemo(
        () => ({
            ...grapherConfig,
            bindUrlToWindow: typeof window !== "undefined",
            adminBaseUrl: ADMIN_BASE_URL,
            bakedGrapherURL: BAKED_GRAPHER_URL,
            enableKeyboardShortcuts: typeof window !== "undefined",
            archiveContext,
            // Prototype: match the chart views designs
            ...(hasChartViews && {
                disableEntitySelectorPanel: true,
                hideScreenshotButton,
                hideRelatedQuestion: true,
            }),
        }),
        [grapherConfig, archiveContext, hasChartViews, hideScreenshotButton]
    )

    const [activeViewName, setActiveViewName] = useState<string | undefined>()
    const chartMainRef = useRef<HTMLDivElement>(null)

    // On small screens the list sits above the chart. If the reader has
    // scrolled past the top of the chart, bring it back so they see the view
    // they picked.
    const selectView = useCallback((name: string | undefined) => {
        setActiveViewName(name)
        const top = chartMainRef.current?.getBoundingClientRect().top
        if (top !== undefined && top < 0)
            window.scrollBy({ top: top - 16, behavior: "smooth" })
    }, [])
    const activeView = chartViews.find((v) => v.name === activeViewName)

    const activeViewConfig: GrapherProgrammaticInterface | undefined = useMemo(
        () =>
            activeView
                ? {
                      ...activeView.config,
                      bindUrlToWindow: false,
                      adminBaseUrl: ADMIN_BASE_URL,
                      bakedGrapherURL: BAKED_GRAPHER_URL,
                      archiveContext,
                      hideTitle: true,
                      hideSubtitle: true,
                      hideLogo: true,
                      hideControlsRow: true,
                      hideTimeline: true,
                      hideRelatedQuestion: true,
                      disableEntitySelectorPanel: true,
                      hideScreenshotButton,
                      map: {
                          ...activeView.config.map,
                          hideTimeline: true,
                      },
                      narrativeChartInfo: {
                          name: activeView.name,
                          parentChartSlug: slug ?? "",
                          queryParamsForParentChart:
                              activeView.queryParamsForParentChart,
                      },
                  }
                : undefined,
        [activeView, archiveContext, slug, hideScreenshotButton]
    )

    const relatedResearch = processRelatedResearch(
        datapageData.relatedResearch,
        datapageData.topicTagsLinks ?? []
    )

    // Note: yColumns is not passed here, which means the short column names
    // option won't be visible in the download section on data pages. To enable
    // this feature, we'd need to load variable metadata on the server and pass
    // the column definitions through to this component.
    const downloadSection = slug ? (
        <DataPageDownloadSection
            slug={slug}
            baseUrl={`${BAKED_GRAPHER_URL}/${slug}`}
            distribution={distribution}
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
                linkedAuthors: datapageData.linkedAuthors,
                tags: [],
            }}
        >
            <DocumentContext.Provider value={{ isPreviewing }}>
                <div
                    className="DataPageContent__grapher-for-embed"
                    data-dod-track-note="grapher"
                >
                    <GrapherWithFallback
                        config={mergedGrapherConfig}
                        useProvidedConfigOnly
                        slug={grapherConfig.slug}
                        queryStr={queryStr}
                        enablePopulatingUrlParams
                        isEmbeddedInAnOwidPage={false}
                        isEmbeddedInADataPage={false}
                        isPreviewing={isPreviewing}
                    />
                </div>
                {hasChartViews && <ChartViewsLayoutSwitcher layout={layout} />}
                <div className="DataPageContent grid grid-cols-12-full-width">
                    <div
                        className={cx(
                            "span-cols-14 grid grid-cols-12-full-width full-width--border",
                            hasChartViews &&
                                `data-page-chart-views-layout--${layoutBase}`
                        )}
                    >
                        <div
                            className={cx(
                                "chart-key-info chart-key-info--chart-only col-start-2 span-cols-12",
                                {
                                    "data-page-chart-area": hasChartViews,
                                    [`data-page-chart-area--${layoutBase}`]:
                                        hasChartViews,
                                    [`data-page-chart-area--${layout}`]:
                                        hasChartViews,
                                }
                            )}
                            data-dod-track-note="grapher"
                        >
                            <div
                                ref={chartMainRef}
                                className={cx("data-page-chart-area__main", {
                                    "data-page-chart-area__main--view":
                                        !!activeView,
                                })}
                            >
                                {activeView && activeViewConfig && (
                                    <DataPageChartViewHeader
                                        view={activeView}
                                        goDeeper={getChartViewGoDeeperLink(
                                            activeView,
                                            relatedResearch[0] && {
                                                title: relatedResearch[0].title,
                                                url: relatedResearch[0].url,
                                            }
                                        )}
                                        eyebrow={
                                            grapherConfig.title ??
                                            datapageData.title.title
                                        }
                                        onClose={() =>
                                            setActiveViewName(undefined)
                                        }
                                    />
                                )}
                                {grapherConfig.slug &&
                                    (activeView && activeViewConfig ? (
                                        <div className="data-page-chart-area__view-chart">
                                            <GrapherWithFallback
                                                key={`${activeView.name}-${layout}`}
                                                slug={grapherConfig.slug}
                                                config={activeViewConfig}
                                                useProvidedConfigOnly
                                                id="explore-the-data"
                                                queryStr=""
                                                isEmbeddedInADataPage={true}
                                                isEmbeddedInAnOwidPage={false}
                                                isPreviewing={isPreviewing}
                                            />
                                            <ChartViewCarouselArrows
                                                views={chartViews}
                                                activeViewName={activeView.name}
                                                onSelect={selectView}
                                            />
                                        </div>
                                    ) : (
                                        <GrapherWithFallback
                                            key={`main-${layout}`}
                                            slug={grapherConfig.slug}
                                            config={mergedGrapherConfig}
                                            useProvidedConfigOnly
                                            id="explore-the-data"
                                            queryStr={queryStr}
                                            enablePopulatingUrlParams
                                            isEmbeddedInADataPage={true}
                                            isEmbeddedInAnOwidPage={false}
                                            isPreviewing={isPreviewing}
                                        />
                                    ))}
                            </div>
                            {hasChartViews && (
                                <DataPageChartViews
                                    views={chartViews}
                                    parentSlug={slug}
                                    activeViewName={activeViewName}
                                    onSelect={selectView}
                                    layout={layout}
                                />
                            )}
                        </div>
                        <IndicatorMetadataBox
                            datapageData={datapageData}
                            faqEntries={faqEntries}
                            canonicalUrl={canonicalUrl}
                            archiveContext={archiveContext}
                            id={DATAPAGE_ABOUT_THIS_DATA_SECTION_ID}
                        />
                        <TopicNewsletterCard
                            pageType="chart"
                            topicArea={topicArea}
                            placement="datapage_metadata"
                            variant={
                                hasChartViews && layoutBase === "sidebar"
                                    ? "wide"
                                    : "narrow"
                            }
                            className={cx(
                                "topic-newsletter-card--datapage-metadata",
                                hasChartViews && layoutBase === "sidebar"
                                    ? "topic-newsletter-card--below-metadata topic-newsletter-card--horizontal col-start-2 span-cols-9 col-md-start-2 span-md-cols-12"
                                    : "col-start-11 span-cols-3 col-md-start-2 span-md-cols-12"
                            )}
                        />
                        {relatedResearch.length > 0 && (
                            <div className="datapage-research-and-writing-v2 col-start-2 span-cols-12">
                                <DataPageResearchAndWriting
                                    relatedResearch={relatedResearch}
                                    showExcerpt
                                />
                            </div>
                        )}
                        {datapageData.relatedCharts.length > 0 && (
                            <>
                                <h2 className="datapage-v2__related-charts-heading span-cols-12 col-start-2 h2-bold">
                                    Related charts
                                </h2>
                                <div className="span-cols-14 grid grid-cols-12-full-width">
                                    <RelatedDataCharts
                                        className="col-start-2 span-cols-12"
                                        charts={datapageData.relatedCharts}
                                    />
                                </div>
                            </>
                        )}
                    </div>
                    {downloadSection && (
                        <div className="datapage-v2__download-section span-cols-14 grid grid-cols-12-full-width">
                            <div className="col-start-2 span-cols-12">
                                <div className="section-wrapper grid">
                                    {downloadSection}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </DocumentContext.Provider>
        </AttachmentsContext.Provider>
    )
}
