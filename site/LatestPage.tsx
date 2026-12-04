import { Head } from "./Head.js"
import { SiteHeader } from "./SiteHeader.js"
import { SiteFooter } from "./SiteFooter.js"
import { PublicTagGraphArea } from "@ourworldindata/types"
import {
    SiteFooterContext,
    serializeJSONForInlineScript,
} from "@ourworldindata/utils"
import { Html } from "./Html.js"
import { LatestPageSkeleton } from "./latest/LatestPageSkeleton.js"

declare global {
    interface Window {
        _OWID_TOPIC_TAG_GRAPH: PublicTagGraphArea[]
    }
}

export const LatestPage = (props: {
    baseUrl: string
    topicTagGraph: PublicTagGraphArea[]
}) => {
    const { baseUrl, topicTagGraph } = props

    return (
        <Html>
            <Head
                canonicalUrl={`${baseUrl}/latest`}
                pageTitle="Latest"
                pageDesc="The latest articles, insights, updates, and announcements from Our World in Data."
                imageUrl={`${baseUrl}/latest-thumbnail.png`}
                baseUrl={baseUrl}
            >
                <script
                    dangerouslySetInnerHTML={{
                        __html: `window._OWID_TOPIC_TAG_GRAPH = ${serializeJSONForInlineScript(topicTagGraph)}`,
                    }}
                ></script>
            </Head>
            <body>
                <SiteHeader />
                <main
                    id="latest-page-root"
                    className="latest-page grid grid-cols-12-full-width"
                >
                    {/* Baked placeholder only — the real Latest UI is
                        client-side rendered into this element, replacing it */}
                    <LatestPageSkeleton topicTagGraph={topicTagGraph} />
                </main>
                <SiteFooter context={SiteFooterContext.latestPage} />
            </body>
        </Html>
    )
}
