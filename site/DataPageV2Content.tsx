import { useMemo } from "react"
import cx from "clsx"
import { GrapherProgrammaticInterface } from "@ourworldindata/grapher"
import {
    DATAPAGE_ABOUT_THIS_DATA_SECTION_ID,
    DATAPAGE_RELATED_CHARTS_SECTION_ID,
} from "@ourworldindata/components"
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
import { DataPerspectives } from "./dataPerspectives/DataPerspectives.js"
import { getPerspectivePage } from "./dataPerspectives/perspectivePages.js"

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
    // Data perspectives beta: set on the few pages that have perspectives.
    // Archived snapshots are left out, the experiment doesn't run on them.
    const perspectivePage =
        archiveContext?.type === "archive-page"
            ? undefined
            : getPerspectivePage(slug)

    // Initialize the grapher for client-side rendering
    const mergedGrapherConfig: GrapherProgrammaticInterface = useMemo(
        () => ({
            ...grapherConfig,
            bindUrlToWindow: typeof window !== "undefined",
            adminBaseUrl: ADMIN_BASE_URL,
            bakedGrapherURL: BAKED_GRAPHER_URL,
            enableKeyboardShortcuts: typeof window !== "undefined",
            archiveContext,
        }),
        [grapherConfig, archiveContext]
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

    const renderPageChart = (chartQueryStr: string | undefined) => (
        <GrapherWithFallback
            slug={grapherConfig.slug}
            config={mergedGrapherConfig}
            useProvidedConfigOnly
            id="explore-the-data"
            queryStr={chartQueryStr}
            enablePopulatingUrlParams
            isEmbeddedInADataPage={true}
            isEmbeddedInAnOwidPage={false}
            isPreviewing={isPreviewing}
        />
    )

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
                    <div className="span-cols-14 grid grid-cols-12-full-width full-width--border">
                        <div
                            className={cx(
                                "chart-key-info chart-key-info--chart-only col-start-2 span-cols-12",
                                { "data-perspectives": perspectivePage }
                            )}
                            data-dod-track-note="grapher"
                        >
                            {grapherConfig.slug &&
                                (perspectivePage ? (
                                    <DataPerspectives
                                        page={perspectivePage}
                                        queryStr={queryStr}
                                        hasRelatedCharts={
                                            datapageData.relatedCharts.length >
                                            0
                                        }
                                    >
                                        {renderPageChart}
                                    </DataPerspectives>
                                ) : (
                                    renderPageChart(queryStr)
                                ))}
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
                            variant="narrow"
                            className="topic-newsletter-card--datapage-metadata col-start-11 span-cols-3 col-md-start-2 span-md-cols-12"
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
                                <h2
                                    className="datapage-v2__related-charts-heading span-cols-12 col-start-2 h2-bold"
                                    id={DATAPAGE_RELATED_CHARTS_SECTION_ID}
                                >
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
