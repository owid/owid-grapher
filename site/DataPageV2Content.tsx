import { useCallback, useMemo, useRef, useState } from "react"
import cx from "clsx"
import { useMediaQuery } from "usehooks-ts"
import { MEDIUM_BREAKPOINT_MEDIA_QUERY } from "./SiteConstants.js"
import { GrapherProgrammaticInterface } from "@ourworldindata/grapher"
import type { DataPageChartView } from "@ourworldindata/types"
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
    DataPageChartViewHeader,
    DataPageChartViews,
} from "./DataPageChartViews.js"
import {
    getChartViewGoDeeperLink,
    getChartViewsLayoutBase,
    useChartViewsLayout,
    useOpenPageForLayout,
} from "./dataPageChartViewsState.js"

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
    useOpenPageForLayout(hasChartViews)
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

    // "Edit chart" on the open view: close it and show the page's interactive
    // chart set up the same way (the view's query params for its parent
    // chart), so the reader can change it from there. Remounting the chart
    // makes it read the new URL.
    const [mainChartKey, setMainChartKey] = useState(0)
    const [mainQueryStr, setMainQueryStr] = useState(queryStr)
    // Back from a view: show the page's interactive chart again, as the
    // reader left it. It stays bound to the URL while views are open (they
    // don't touch it), so remounting it from the current URL restores any
    // changes made before opening a view.
    const backToMainChart = useCallback(() => {
        setMainQueryStr(window.location.search)
        setActiveViewName(undefined)
    }, [])

    const editView = useCallback((view: DataPageChartView) => {
        const url = new URL(window.location.href)
        const params = new URLSearchParams(view.queryParamsForParentChart)
        const layoutParam = url.searchParams.get("layout")
        if (layoutParam) params.set("layout", layoutParam)
        url.search = params.toString()
        window.history.replaceState(window.history.state, "", url)
        setMainQueryStr(url.search)
        setMainChartKey((key) => key + 1)
        setActiveViewName(undefined)
    }, [])

    const relatedResearch = processRelatedResearch(
        datapageData.relatedResearch,
        datapageData.topicTagsLinks ?? []
    )

    // Under the active view in the list on larger screens. On small screens
    // (where the list is a row of pills) it goes in the chart's footer,
    // between the data source and the URL, in place of the note.
    const activeGoDeeper = activeView
        ? getChartViewGoDeeperLink(
              activeView,
              relatedResearch[0] && {
                  title: relatedResearch[0].title,
                  url: relatedResearch[0].url,
              }
          )
        : undefined

    const isMediumScreen = useMediaQuery(MEDIUM_BREAKPOINT_MEDIA_QUERY)
    const goDeeperInFooter = isMediumScreen && !!activeGoDeeper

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
                      ...(goDeeperInFooter && {
                          note: `[${activeGoDeeper.title} →](${activeGoDeeper.url})`,
                          noteLabel: "Go deeper",
                      }),
                      narrativeChartInfo: {
                          name: activeView.name,
                          parentChartSlug: slug ?? "",
                          queryParamsForParentChart:
                              activeView.queryParamsForParentChart,
                      },
                  }
                : undefined,
        [
            activeView,
            archiveContext,
            slug,
            hideScreenshotButton,
            goDeeperInFooter,
            activeGoDeeper,
        ]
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
                                        eyebrow={
                                            grapherConfig.title ??
                                            datapageData.title.title
                                        }
                                        onBack={backToMainChart}
                                        onEdit={() => editView(activeView)}
                                    />
                                )}
                                {grapherConfig.slug &&
                                    (activeView && activeViewConfig ? (
                                        <div className="data-page-chart-area__view-chart">
                                            <GrapherWithFallback
                                                key={`${activeView.name}-${layout}-${goDeeperInFooter}`}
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
                                            key={`main-${layout}-${mainChartKey}`}
                                            slug={grapherConfig.slug}
                                            config={mergedGrapherConfig}
                                            useProvidedConfigOnly
                                            id="explore-the-data"
                                            queryStr={mainQueryStr}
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
                                    onEdit={editView}
                                    activeGoDeeper={activeGoDeeper}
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
