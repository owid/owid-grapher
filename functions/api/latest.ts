import * as Sentry from "@sentry/cloudflare"
import { LATEST_TYPE_VALUES, LatestUrlParam } from "@ourworldindata/types"
import { Env } from "../_common/env.js"
import {
    loadLatestFeed,
    parseLatestTypes,
    parseTopics,
    queryLatestFeed,
} from "../_common/latestFeed.js"

const DEFAULT_LENGTH = 20
const MAX_LENGTH = 100

const json = (body: unknown, status: number, maxAge?: number): Response =>
    new Response(JSON.stringify(body), {
        status,
        headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
            ...(maxAge && { "Cache-Control": `public, max-age=${maxAge}` }),
        },
    })

const parseCount = (param: string | null, fallback: number): number =>
    param === null || param === "" ? fallback : Number(param)

/**
 * The /latest feed: published articles, data insights and announcements,
 * newest first, filtered by topics (`topics=Energy~Health`, any of them) and
 * types (`type=data-insight`, any of them), paged by `offset` and `length`.
 * Answers from the records the bake writes to /latest.json, so a published
 * page shows up once the deploy that bakes it is live.
 */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
    const url = new URL(request.url)
    const params = url.searchParams

    const { latestTypes, unknown } = parseLatestTypes(
        params.get(LatestUrlParam.TYPE)
    )
    if (unknown.length)
        return json(
            {
                error: `Invalid type parameter. Allowed types: ${LATEST_TYPE_VALUES.join(", ")}`,
            },
            400
        )
    const offset = parseCount(params.get("offset"), 0)
    const length = parseCount(params.get("length"), DEFAULT_LENGTH)
    if (!Number.isInteger(offset) || offset < 0)
        return json({ error: "offset must be a non-negative integer" }, 400)
    if (!Number.isInteger(length) || length < 1 || length > MAX_LENGTH)
        return json(
            { error: `length must be an integer from 1 to ${MAX_LENGTH}` },
            400
        )

    try {
        const records = await loadLatestFeed(env, url)
        const page = queryLatestFeed(records, {
            topics: parseTopics(params.get(LatestUrlParam.TOPICS)),
            latestTypes,
            offset,
            length,
        })
        // Short, so a deploy shows up soon in browsers that already asked
        return json(page, 200, 60)
    } catch (error) {
        console.error("Latest API error:", error)
        Sentry.captureException(error)
        return json({ error: "Failed to load the latest feed" }, 500)
    }
}
