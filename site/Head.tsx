import { DEFAULT_ATOM_FEED_PROPS } from "./SiteConstants.js"
import { viteAssetsForSite } from "./viteUtils.js"
import { ENV, GOOGLE_ANALYTICS_ID } from "../settings/clientSettings.mjs"
import { NoJSDetector } from "./NoJSDetector.js"
import {
    ArchiveContext,
    AssetMap,
    DEFAULT_THUMBNAIL_FILENAME,
} from "@ourworldindata/types"
import { parseArchivalDate } from "@ourworldindata/utils"

// The params in the `config` call go out with every event, page views
// included. `window.owidVisitorNetwork` is injected per request by
// functions/_common/asnDataLayer.ts. The loader stays inline so the Wikipedia
// archive's stripGtmScripts finds "googletagmanager" in the script's content.
export const GoogleAnalyticsScriptTag = ({ gaId }: { gaId: string }) => {
    if (!gaId || /["']/.test(gaId)) return null
    return (
        <script
            dangerouslySetInnerHTML={{
                __html: `/* Google Analytics */
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag("consent","default",{"ad_storage":"denied","ad_user_data":"denied","ad_personalization":"denied","analytics_storage":"denied","wait_for_update":1000});
gtag("js",new Date());
(function(){
var p={},ua=navigator.userAgent||"";
try{p.page_in_iframe=window.top!==window.self?1:0}catch(e){p.page_in_iframe=0}
p.user_agent=ua.slice(0,100);
if(ua.length>100)p.user_agent_next=ua.slice(100,200);
document.cookie.split(";").map(function(c){return c.trim()}).filter(function(c){return /^exp-[^=]+=./.test(c)}).slice(0,5).forEach(function(c,i){p["experiment"+(i+1)]=c.replace(/-/g,"_")});
var n=window.owidVisitorNetwork||{};for(var k in n)p[k]=n[k];
gtag("config","${gaId}",p);
var s=document.createElement("script");s.async=true;s.src="https://www.googletagmanager.com/gtag/js?id=${gaId}";document.head.appendChild(s);
})();`,
            }}
        />
    )
}

export const Head = (props: {
    canonicalUrl: string
    pageTitle?: string
    pageDesc?: string
    imageUrl?: string
    children?: any
    baseUrl: string
    /**
     * Ask search engines not to index the page. Also omits the canonical
     * link, since a canonical on a noindexed page sends mixed signals.
     */
    noindex?: boolean
    atom?: {
        title: string
        href: string
    }
    staticAssetMap?: AssetMap
    archiveContext?: ArchiveContext
    attrs?: Record<string, string | undefined>
}) => {
    const { canonicalUrl, baseUrl } = props
    const pageTitle = props.pageTitle || `Our World in Data`
    const fullPageTitle = props.pageTitle
        ? `${props.pageTitle} | Our World in Data`
        : `Our World in Data`
    const pageDesc =
        props.pageDesc ||
        "Research and data to make progress against the world’s largest problems."
    const imageUrl =
        props.imageUrl || `${baseUrl}/${DEFAULT_THUMBNAIL_FILENAME}`
    const atom = props.atom ?? DEFAULT_ATOM_FEED_PROPS
    const iconSuffix = ENV === "production" ? "" : "-dev"

    const stylesheets = viteAssetsForSite({
        staticAssetMap: props.staticAssetMap,
    }).forHeader

    let archivalDateStr = undefined
    if (props.archiveContext?.archivalDate) {
        archivalDateStr = parseArchivalDate(props.archiveContext?.archivalDate)
            .utc()
            .format("YYYY-MM-DD")
    }

    return (
        <head {...props.attrs}>
            <meta
                name="viewport"
                content="width=device-width, initial-scale=1, minimum-scale=1"
            />
            <title>{fullPageTitle}</title>
            <meta name="description" content={pageDesc} />
            {props.noindex ? (
                <meta name="robots" content="noindex" />
            ) : (
                <link rel="canonical" href={canonicalUrl} />
            )}
            <link
                rel="alternate"
                type="application/atom+xml"
                href={atom.href}
                title={atom.title}
            />
            <link
                rel="search"
                type="application/opensearchdescription+xml"
                href="/opensearch.xml"
                title="Our World in Data"
            />
            {props.archiveContext && (
                <link
                    rel="archives"
                    href={props.archiveContext.archiveUrl}
                    title={`Archived version of this chart as of ${archivalDateStr}`}
                    data-archival-date={props.archiveContext.archivalDate}
                />
            )}

            {/* https://evilmartians.com/chronicles/how-to-favicon-in-2021-six-files-that-fit-most-needs */}
            <link rel="icon" href={`/favicon${iconSuffix}.ico`} sizes="32x32" />
            <link
                rel="icon"
                href={`/icon${iconSuffix}.svg`}
                type="image/svg+xml"
            />
            <link rel="apple-touch-icon" href="/apple-touch-icon.png" />

            <link
                rel="preload"
                href="/fonts/LatoLatin-Regular.woff2"
                as="font"
                type="font/woff2"
                crossOrigin="anonymous"
            />
            <meta property="og:url" content={canonicalUrl} />
            <meta property="og:title" content={pageTitle} />
            <meta property="og:description" content={pageDesc} />
            <meta property="og:image" content={encodeURI(imageUrl)} />
            <meta property="og:site_name" content="Our World in Data" />
            <meta name="twitter:card" content="summary_large_image" />
            <meta name="twitter:site" content="@OurWorldInData" />
            <meta name="twitter:creator" content="@OurWorldInData" />
            <meta name="twitter:title" content={pageTitle} />
            <meta name="twitter:description" content={pageDesc} />
            <meta name="twitter:image" content={encodeURI(imageUrl)} />
            {stylesheets}
            {props.children}
            <NoJSDetector baseUrl={baseUrl} />
            <GoogleAnalyticsScriptTag gaId={GOOGLE_ANALYTICS_ID} />
        </head>
    )
}
