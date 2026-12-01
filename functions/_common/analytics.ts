// This file is mirrored in cloudflare-workers/utils/analytics.ts so the
// proxy workers emit the same GA4 events. Keep the two in sync; see
// https://github.com/owid/cloudflare-workers/issues/26 for the rationale
// against extracting a shared library.

import * as Sentry from "@sentry/cloudflare"
import { parseCookie } from "cookie"
import { Env } from "./env.js"
import { v7 as uuidv7 } from "uuid"

export async function sendEventToGA4(
    event: { name: string; params: Record<string, string | number> },
    request: Request,
    env: Env
) {
    if (!validateAnalyticsEnvVariables(env)) {
        return
    }
    const cookies = parseCookie(request.headers.get("Cookie") || "")
    const client_id = extractClientIdFromGACookie(cookies["_ga"]) || uuidv7()

    const ga4Endpoint = `https://www.google-analytics.com/mp/collect?api_secret=${env.CLOUDFLARE_GOOGLE_ANALYTICS_MEASUREMENT_PROTOCOL_KEY}&measurement_id=${env.CLOUDFLARE_GOOGLE_ANALYTICS_MEASUREMENT_ID}`

    try {
        const response = await fetch(ga4Endpoint, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                client_id,
                events: [event],
            }),
        })

        if (!response.ok) {
            const text = await response.text()
            Sentry.captureException(
                new Error(
                    `GA4 MP request failed with status ${response.status}: ${text}`
                )
            )
        } else {
            console.log("GA4 MP event sent successfully.")
        }
    } catch (error) {
        console.error("Error sending event to GA4 MP:", error)
    }
}

export function getCommonEventParams(
    request: Request<unknown, IncomingRequestCfProperties>,
    env: Pick<Env, "CLOUDFLARE_GOOGLE_ANALYTICS_SAMPLING_RATE">
) {
    const url = new URL(request.url)

    // null values aren't allowed & param values must be 100 characters or less
    const referrer = (request.headers.get("referer") || "").slice(0, 100)
    const fullUserAgent = request.headers.get("user-agent") || ""
    const user_agent = fullUserAgent.slice(0, 100)

    // What the client asked for. Agent fetchers negotiate content: Claude Code's
    // sends "text/markdown, text/html, */*", Gemini's and curl send "*/*",
    // browsers lead with "text/html". That is the only signal separating
    // markdown-preferring agents from everything else — user agents don't, and
    // Cloudflare's bot fields are empty on our plan — and it is what tells us how
    // many readers a markdown rendering of a page actually reaches. Truncated
    // like the user agent; browser Accept strings run long, but the part that
    // matters comes first.
    const accept = (request.headers.get("accept") || "").slice(0, 100)

    // Network operator (ASN) of the request, derived by Cloudflare on `request.cf`
    // — same source as the country lookup. This is NOT the client IP (which we
    // don't have/forward); it's the owning org, e.g. "Amazon.com", "Google Cloud",
    // "Hetzner Online GmbH". A hosting/cloud ASN behind a browser user-agent is a
    // strong bot signal, used downstream to separate datacenter scrapers from real
    // visitors. Not PII.
    const as_org = (request.cf?.asOrganization || "").slice(0, 100)
    const asn = request.cf?.asn ?? 0

    // Cloudflare bot-detection signals, also on `request.cf`. We're on Super Bot
    // Fight Mode (Pro/Business), NOT Enterprise Bot Management, so the numeric
    // `score` and JA3/JA4 fingerprints are very likely absent — these fields are
    // captured to empirically confirm what actually populates on our plan, and
    // would start carrying real data automatically if we ever add the Enterprise
    // add-on. `bot_score` uses a -1 sentinel so "field absent" stays
    // distinguishable from a real score (which is always 1–99). `verified_bot`
    // flags Cloudflare's Verified Bots program (authoritative Googlebot/Bingbot/
    // etc.), with the category in `verified_bot_category`. Not PII.
    const bot_score = request.cf?.botManagement?.score ?? -1
    const verified_bot = request.cf?.botManagement?.verifiedBot ? 1 : 0
    // verifiedBotCategory isn't in this @cloudflare/workers-types version yet, so
    // it surfaces via the cf index signature as `unknown`; String() keeps it
    // type-safe without an `as` cast.
    const verified_bot_category = String(
        request.cf?.verifiedBotCategory ?? ""
    ).slice(0, 100)

    const params: Record<string, string | number> = {
        host: url.hostname,
        pathname: url.pathname,
        referrer,
        user_agent,
        accept,
        method: request.method,
        country: request.headers.get("cf-ipcountry") || "",
        as_org,
        asn,
        bot_score,
        verified_bot,
        verified_bot_category,
        // Stamp the sampling rate that was active when this event fired, so periods
        // with different rates can be combined correctly downstream
        // (events / sampling ≈ unbiased request count).
        sampling: getSamplingRate(env, url.pathname),
    }

    // If user-agent is longer than 100 chars, capture the next 100 chars
    if (fullUserAgent.length > 100) {
        params.user_agent_next = fullUserAgent.slice(100, 200)
    }

    // Prefix every URL query parameter so user-supplied params can't clobber
    // structured event params such as `host`, `country`, or `status_code`.
    for (const [key, value] of url.searchParams) {
        params[`q_${key}`] = value.slice(0, 100)
    }

    return params
}

function validateAnalyticsEnvVariables(env: Env): boolean {
    return (
        !!env.CLOUDFLARE_GOOGLE_ANALYTICS_MEASUREMENT_PROTOCOL_KEY &&
        !!env.CLOUDFLARE_GOOGLE_ANALYTICS_MEASUREMENT_ID &&
        !!env.CLOUDFLARE_GOOGLE_ANALYTICS_SAMPLING_RATE
    )
}

export const analyticsMiddleware: PagesFunction<Env> = async (context) => {
    const { request, env } = context
    if (!validateAnalyticsEnvVariables(env)) {
        return context.next()
    }
    if (shouldSample(env, new URL(request.url).pathname)) {
        // Get the response first to capture status code
        const response = await context.next()

        const event = {
            name: "cf_function_invocation",
            params: {
                ...getCommonEventParams(request, env),
                status_code: response.status,
            },
        }

        // Use waitUntil to send analytics without blocking the response
        context.waitUntil(sendEventToGA4(event, request, env))

        return response
    }

    return context.next()
}

function shouldSample(env: Env, pathname: string): boolean {
    return Math.random() < getSamplingRate(env, pathname)
}

// The search API logs every request, not a sample: its callers are scripts,
// agents and other sites, which GA4's browser-side site_search events never
// see, and a per-query view of what they search for needs all of them. Pages
// Functions only; the cloudflare-workers mirror has no such route. A configured
// rate of 0 (preview deployments) still turns analytics off everywhere.
const FULLY_SAMPLED_PATHS = new Set(["/api/search"])

function getSamplingRate(
    env: Pick<Env, "CLOUDFLARE_GOOGLE_ANALYTICS_SAMPLING_RATE">,
    pathname: string
): number {
    const rate = parseFloat(env.CLOUDFLARE_GOOGLE_ANALYTICS_SAMPLING_RATE)
    if (rate > 0 && FULLY_SAMPLED_PATHS.has(pathname)) return 1
    return rate
}

// e.g. GA1.1.156980023.1749503476 -> 156980023.1749503476
function extractClientIdFromGACookie(cookieValue?: string): string | null {
    if (!cookieValue) return null
    const parts = cookieValue.split(".")
    if (parts.length >= 4) return `${parts[2]}.${parts[3]}`
    return cookieValue
}
