import * as Sentry from "@sentry/cloudflare"
import {
    LATEST_TYPE_VALUES,
    type PageChronologicalRecord,
} from "@ourworldindata/types"
import { getCanonicalUrl } from "@ourworldindata/components"
import { Env } from "./_common/env.js"
import {
    loadLatestFeed,
    parseLatestTypes,
    parseTopics,
    queryLatestFeed,
} from "./_common/latestFeed.js"

const HITS_PER_FEED = 50

function escapeXml(str: string): string {
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;")
}

function makeFeedTitle(topics: string[]): string {
    const title = topics.length
        ? `Our World in Data - ${topics.join(", ")}`
        : "Our World in Data"
    return escapeXml(title)
}

function makeFeedUpdated(dateStr?: string): string {
    const date = dateStr ? new Date(dateStr) : new Date()
    return date.toISOString()
}

function makeEntryPublished(dateStr?: string): string {
    if (!dateStr) return ""
    return `<published>${new Date(dateStr).toISOString()}</published>`
}

function makeEntryAuthors(authors: string[]): string {
    return authors
        .map((a) => `<author><name>${escapeXml(a)}</name></author>`)
        .join("")
}

function makeEntrySummary(
    postUrl: string,
    hit: PageChronologicalRecord
): string {
    const thumbnailImg = hit.thumbnailUrl
        ? `<br/><br/><a href="${escapeXml(postUrl)}"><img src="${escapeXml(hit.thumbnailUrl)}"/></a>`
        : ""
    if (!hit.excerpt && !thumbnailImg) return ""
    return `<summary type="html"><![CDATA[${hit.excerpt ?? ""}${thumbnailImg}]]></summary>`
}

function makeEntry(hit: PageChronologicalRecord, baseUrl: string): string {
    const postUrl = getCanonicalUrl(baseUrl, {
        slug: hit.slug,
        content: { type: hit.type },
    })
    return `<entry>
    <title>${escapeXml(hit.title)}</title>
    <id>${escapeXml(postUrl)}</id>
    <link rel="alternate" href="${escapeXml(postUrl)}"/>
    ${makeEntryPublished(hit.date)}
    ${makeEntryAuthors(hit.authors ?? [])}
    ${makeEntrySummary(postUrl, hit)}
</entry>`
}

function generateAtomFeed(
    hits: PageChronologicalRecord[],
    baseUrl: string,
    feedUrl: string,
    topics: string[]
): string {
    const title = makeFeedTitle(topics)
    const updated = makeFeedUpdated(hits[0]?.date)
    const entries = hits.map((hit) => makeEntry(hit, baseUrl)).join("\n")

    return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
<title>${title}</title>
<subtitle>Research and data to make progress against the world’s largest problems</subtitle>
<id>${escapeXml(feedUrl)}</id>
<link type="text/html" rel="alternate" href="${escapeXml(baseUrl)}"/>
<link type="application/atom+xml" rel="self" href="${escapeXml(feedUrl)}"/>
<updated>${updated}</updated>
${entries}
</feed>`
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
    const { request, env } = context
    const url = new URL(request.url)

    const topicsParam = url.searchParams.get("topics")
    const typeParam = url.searchParams.get("type")

    // No query params — fall through to the static baked atom.xml
    if (!topicsParam && !typeParam) {
        return context.next()
    }

    try {
        const topics = parseTopics(topicsParam)
        const { latestTypes } = parseLatestTypes(typeParam)

        if (typeParam && latestTypes.length === 0) {
            return new Response(
                `Invalid type parameter. Allowed types: ${LATEST_TYPE_VALUES.join(", ")}`,
                { status: 400, headers: { "Content-Type": "text/plain" } }
            )
        }

        const baseUrl = `${url.protocol}//${url.host}`
        const feedUrl = `${baseUrl}${url.pathname}${url.search}`

        // Unfiltered by type, the feed also lists topic pages
        const { hits } = queryLatestFeed(await loadLatestFeed(env, url), {
            topics,
            latestTypes,
            includeTopicPages: latestTypes.length === 0,
            offset: 0,
            length: HITS_PER_FEED,
        })

        const feed = generateAtomFeed(hits, baseUrl, feedUrl, topics)

        return new Response(feed, {
            status: 200,
            headers: {
                "Content-Type": "application/atom+xml; charset=utf-8",
                "Cache-Control": "public, max-age=600",
                "Access-Control-Allow-Origin": "*",
            },
        })
    } catch (error) {
        console.error("Atom feed error:", error)
        Sentry.captureException(error)

        return new Response(
            `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
<title>Error</title>
<subtitle>An error occurred while generating the feed</subtitle>
</feed>`,
            {
                status: 500,
                headers: {
                    "Content-Type": "application/atom+xml; charset=utf-8",
                },
            }
        )
    }
}
