/**
 * Points at the chart page's markdown rendering (`/grapher/<slug>.md`). Agents that
 * don't negotiate content look for this link and fetch it as a second request;
 * without it they only ever see the HTML, whose chart is client-rendered. The page
 * is baked for the default view, so the edge rewrites the href to carry the
 * requested view's query (`rewriteMetaTags`).
 *
 * Archived pages leave it out: the markdown endpoint only serves the live chart, so
 * an agent following it from an archived version would get today's values.
 */
export function MarkdownAlternateLink(props: {
    canonicalUrl: string
    isOnArchivalPage: boolean
}) {
    if (props.isOnArchivalPage) return null
    return (
        <link
            rel="alternate"
            type="text/markdown"
            href={`${props.canonicalUrl}.md`}
        />
    )
}
