import * as _ from "lodash-es"
import {
    getVariableDataRoute,
    getVariableMetadataRoute,
} from "@ourworldindata/grapher"
import {
    SiteFooterContext,
    DataPageDataV2,
    serializeJSONForHTML,
    serializeJSONForInlineScript,
    mergeGrapherConfigs,
    FaqEntryData,
    GrapherInterface,
    ImageMetadata,
    Url,
} from "@ourworldindata/utils"
import { MarkdownTextWrap } from "@ourworldindata/components"
import urljoin from "url-join"
import { DATA_API_URL } from "../settings/clientSettings.mjs"
import {
    DataPageV2Content,
    OWID_DATAPAGE_CONTENT_ROOT_ID,
} from "./DataPageV2Content.js"
import { Head } from "./Head.js"
import { SiteFooter } from "./SiteFooter.js"
import { SiteHeader } from "./SiteHeader.js"
import { IFrameDetector } from "./IframeDetector.js"
import { DebugProvider } from "./gdocs/DebugProvider.js"
import { Html } from "./Html.js"
import {
    MultiIndicatorMetadata,
    ArchiveContext,
    Distribution,
} from "@ourworldindata/types"
import { DEFAULT_PAGE_DESCRIPTION } from "./dataPage.js"
import { makeJsonLdGrapherImageUrl } from "./jsonLdHelpers.js"
import { JsonLdDataPage } from "./jsonLd.js"

export const DataPageV2 = (props: {
    grapher: GrapherInterface | undefined
    datapageData: DataPageDataV2
    multiIndicatorMetadata?: MultiIndicatorMetadata
    topicArea?: string
    baseUrl: string
    canonicalUrl: string
    isPreviewing: boolean
    isPublished: boolean
    faqEntries?: FaqEntryData
    imageMetadata: Record<string, ImageMetadata>
    archiveContext?: ArchiveContext
    dataApiUrl?: string
    distribution: Distribution
}) => {
    const {
        grapher,
        datapageData,
        multiIndicatorMetadata,
        topicArea,
        baseUrl,
        canonicalUrl,
        isPreviewing,
        isPublished,
        faqEntries,
        imageMetadata,
        archiveContext,
        distribution,
    } = props
    const pageTitle = grapher?.title ?? datapageData.title.title
    const dataApiOrigin = Url.fromURL(DATA_API_URL).origin
    let pageDesc: string
    if (grapher?.subtitle?.length) {
        // convert subtitle from markdown to plaintext
        pageDesc = new MarkdownTextWrap({
            text: grapher.subtitle,
            fontSize: 10,
        }).plaintext
    } else pageDesc = DEFAULT_PAGE_DESCRIPTION

    const imageUrl: string = urljoin(
        baseUrl || "/",
        "default-grapher-thumbnail.png"
    )
    const imageWidth = "1200"
    const imageHeight = "628"
    const mainImageUrl = makeJsonLdGrapherImageUrl(grapher?.slug)

    const variableIds: number[] = _.uniq(
        _.compact(grapher?.dimensions?.map((d) => d.variableId))
    )

    // Note that we cannot set `bindUrlToWindow` and `isEmbeddedInADataPage` here,
    // because this would then get serialized into the EMBEDDED_JSON object,
    // and MultiEmbedder would then pick it up for other charts on the page
    // _aside_ from the main one (e.g. the related charts block),
    // which we don't want to happen.
    const grapherConfig = mergeGrapherConfigs(
        datapageData.chartConfig,
        grapher ?? {}
    )

    const isOnArchivalPage = archiveContext?.type === "archive-page"
    const assetMaps = isOnArchivalPage ? archiveContext.assets : undefined

    const liveUrlIfIsArchive = isOnArchivalPage
        ? archiveContext.archiveNavigation.liveUrl
        : undefined
    const canonicalUrlForHead = liveUrlIfIsArchive ?? canonicalUrl

    return (
        <Html>
            <Head
                canonicalUrl={canonicalUrlForHead}
                pageTitle={pageTitle}
                pageDesc={pageDesc}
                imageUrl={imageUrl}
                baseUrl={baseUrl}
                staticAssetMap={assetMaps?.static}
                archiveContext={archiveContext}
            >
                <meta property="og:image:width" content={imageWidth} />
                <meta property="og:image:height" content={imageHeight} />
                {!isOnArchivalPage && (
                    <JsonLdDataPage
                        baseUrl={baseUrl}
                        grapher={grapher}
                        datapageData={datapageData}
                        canonicalUrl={canonicalUrlForHead}
                        imageUrl={mainImageUrl}
                        // A stitched pane's sources and attribution are already
                        // every indicator's: they must match to be stitched
                        pageProducers={
                            multiIndicatorMetadata?.type === "switcher"
                                ? multiIndicatorMetadata.citedPage.producers
                                : undefined
                        }
                    />
                )}
                <IFrameDetector />
                <link rel="preconnect" href={dataApiOrigin} />
                {variableIds.flatMap((variableId) =>
                    [
                        getVariableDataRoute(DATA_API_URL, variableId, {
                            assetMap: assetMaps?.runtime,
                        }),
                        getVariableMetadataRoute(DATA_API_URL, variableId, {
                            assetMap: assetMaps?.runtime,
                        }),
                    ].map((href) => (
                        <link
                            key={href}
                            rel="preload"
                            href={href}
                            as="fetch"
                            crossOrigin="anonymous"
                        />
                    ))
                )}
                <link
                    rel="preload"
                    href="/fonts/PlayfairDisplayLatin-SemiBold.woff2"
                    as="font"
                    type="font/woff2"
                    crossOrigin="anonymous"
                />
            </Head>
            <body className="DataPage">
                <SiteHeader
                    archiveInfo={isOnArchivalPage ? archiveContext : undefined}
                />
                <main>
                    <script
                        dangerouslySetInnerHTML={{
                            __html: `window._OWID_DATAPAGEV2_PROPS = ${serializeJSONForInlineScript(
                                {
                                    datapageData,
                                    multiIndicatorMetadata,
                                    topicArea,
                                    faqEntries,
                                    isPublished,
                                    canonicalUrl,
                                    imageMetadata,
                                    distribution,
                                }
                            )}`,
                        }}
                    />
                    <div id={OWID_DATAPAGE_CONTENT_ROOT_ID}>
                        <DebugProvider debug={isPreviewing}>
                            <DataPageV2Content
                                datapageData={datapageData}
                                multiIndicatorMetadata={multiIndicatorMetadata}
                                topicArea={topicArea}
                                grapherConfig={grapherConfig}
                                imageMetadata={imageMetadata}
                                isPreviewing={isPreviewing}
                                isPublished={isPublished}
                                faqEntries={faqEntries}
                                canonicalUrl={canonicalUrl}
                                archiveContext={archiveContext}
                                distribution={distribution}
                            />
                        </DebugProvider>
                    </div>
                </main>
                <SiteFooter
                    context={SiteFooterContext.dataPageV2}
                    isPreviewing={isPreviewing}
                    archiveContext={archiveContext}
                />
                <script
                    dangerouslySetInnerHTML={{
                        __html: `window._OWID_GRAPHER_CONFIG = ${serializeJSONForHTML(
                            grapherConfig
                        )}`,
                    }}
                />
            </body>
        </Html>
    )
}
