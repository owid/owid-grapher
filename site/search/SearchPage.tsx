import { Head } from "../Head.js"
import { SiteHeader } from "../SiteHeader.js"
import { SiteFooter } from "../SiteFooter.js"
import { PublicTagGraphArea } from "@ourworldindata/types"
import {
    SiteFooterContext,
    serializeJSONForInlineScript,
} from "@ourworldindata/utils"
import { Html } from "../Html.js"
import { SEARCH_BASE_PATH } from "./searchUtils.js"

declare global {
    interface Window {
        _OWID_TOPIC_TAG_GRAPH: PublicTagGraphArea[]
    }
}

export const SearchPage = (props: {
    baseUrl: string
    topicTagGraph: PublicTagGraphArea[]
}) => {
    const { baseUrl, topicTagGraph } = props

    return (
        <Html>
            <Head
                canonicalUrl={`${baseUrl}${SEARCH_BASE_PATH}`}
                pageTitle="Search"
                pageDesc="Search articles and charts on Our World in Data. Filter by country or subject area to discover insights on global issues supported by reliable data."
                baseUrl={baseUrl}
                imageUrl={`${baseUrl}/data-catalog-thumbnail.png`}
            >
                <script
                    dangerouslySetInnerHTML={{
                        __html: `window._OWID_TOPIC_TAG_GRAPH = ${serializeJSONForInlineScript(
                            topicTagGraph
                        )}`,
                    }}
                ></script>
            </Head>
            <body>
                <SiteHeader />
                <main
                    id="search-page-root"
                    className="grid grid-cols-12-full-width"
                >
                    {/* Search UI is rendered client-side only */}
                </main>
                <SiteFooter context={SiteFooterContext.searchPage} />
            </body>
        </Html>
    )
}
