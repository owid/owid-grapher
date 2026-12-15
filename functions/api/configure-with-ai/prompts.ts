import * as Sentry from "@sentry/cloudflare"
import { StatusError } from "itty-router"
import * as z from "zod"
import { Env } from "../../_common/env.js"
import { loadChartContext } from "./chartContext.js"
import { callClaude } from "./claude.js"
import {
    buildPrompt,
    buildPromptsRequest,
    FindAViewPrompts,
    parseJsonReply,
    sanitizePrompts,
    suggestionsRequestSchema,
} from "./viewfinder.js"

// "Find a view" prompts: the "Where is…" question and the quick answers for this chart

const json = (body: unknown, status = 200): Response =>
    Response.json(body, { status })

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
    if (env.ENV === "production" || !env.ANTHROPIC_API_KEY)
        return json({ error: "Not available" }, 404)

    let rawBody: unknown
    try {
        rawBody = await request.json()
    } catch {
        return json({ error: "Malformed JSON payload" }, 400)
    }
    const parsed = suggestionsRequestSchema.safeParse(rawBody)
    if (!parsed.success)
        return json(
            {
                error: "Invalid request payload",
                details: z.prettifyError(parsed.error),
            },
            400
        )
    const { slug, queryStr } = parsed.data
    const started = Date.now()

    try {
        const ctx = await loadChartContext(slug, queryStr, env)
        // The same cached part as a reader's request, with the prompts
        // request in place of theirs, so it also warms the cache for them
        const { cached } = buildPrompt(ctx, "")
        const claude = await callClaude(
            env.ANTHROPIC_API_KEY,
            "claude-haiku-5-5",
            { cached, request: buildPromptsRequest() }
        )
        let prompts: FindAViewPrompts | null = null
        try {
            prompts = sanitizePrompts(parseJsonReply(claude.text), ctx.data)
        } catch {
            // No usable JSON: the panel uses its own prompts
        }
        const usage = {
            model: claude.model,
            inputTokens: claude.inputTokens,
            outputTokens: claude.outputTokens,
            cacheReadTokens: claude.cacheReadTokens,
            cacheWriteTokens: claude.cacheWriteTokens,
            ms: Date.now() - started,
        }
        console.log(
            JSON.stringify({
                event: "configure-with-ai-prompts",
                slug,
                prompts,
                usage,
            })
        )
        return json({ prompts, usage })
    } catch (error) {
        if (error instanceof StatusError && error.status === 404)
            return json({ error: "Chart not found" }, 404)
        // A malformed percent-encoding in queryStr
        if (error instanceof URIError)
            return json({ error: "Invalid queryStr" }, 400)
        console.error(error)
        Sentry.captureException(error)
        return json({ error: "Something went wrong" }, 500)
    }
}
