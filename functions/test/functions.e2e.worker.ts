import { onRequestPost as postmarkWebhookOnRequestPost } from "../api/email-notifications/postmark-webhook.js"
import { onRequest as grapherOnRequest } from "../grapher/[slug].js"
import type { Env } from "../_common/env.js"

interface SeedR2Body {
    bucket: "primary" | "fallback"
    key: string
    value: string
    contentType?: string
}

function getBucket(env: Env, bucket: "primary" | "fallback"): R2Bucket {
    if (bucket === "primary") {
        if (!env.GRAPHER_CONFIG_R2_BUCKET) {
            throw new Error("Missing GRAPHER_CONFIG_R2_BUCKET binding")
        }
        return env.GRAPHER_CONFIG_R2_BUCKET
    }

    if (!env.GRAPHER_CONFIG_R2_BUCKET_FALLBACK) {
        throw new Error("Missing GRAPHER_CONFIG_R2_BUCKET_FALLBACK binding")
    }
    return env.GRAPHER_CONFIG_R2_BUCKET_FALLBACK
}

async function deleteAllObjects(bucket: R2Bucket): Promise<void> {
    let cursor: string | undefined
    do {
        const listed = await bucket.list({ cursor })
        if (listed.objects.length > 0) {
            await bucket.delete(listed.objects.map((object) => object.key))
        }
        cursor = listed.truncated ? listed.cursor : undefined
    } while (cursor)
}

function makeGrapherContext(request: Request, env: Env) {
    const envWithAssets = {
        ...env,
        ASSETS: {
            // No static assets: every page is missing and there are no
            // redirects. Like real asset responses, the 404 carries its URL,
            // which the not-found handling reads.
            fetch: async (input: RequestInfo | URL) => {
                const url = input instanceof Request ? input.url : String(input)
                if (url.endsWith("/_grapherRedirects.json"))
                    return Response.json({})
                const response = new Response("Not found", { status: 404 })
                Object.defineProperty(response, "url", { value: url })
                return response
            },
            connect: () => {
                throw new Error("ASSETS.connect is not implemented in tests")
            },
        },
    } as unknown as Env

    const context = {
        request,
        env: envWithAssets,
        params: {},
        data: {},
        functionPath: "/grapher",
        waitUntil: (_promise: Promise<unknown>) => {
            // no-op for tests
        },
        passThroughOnException: () => {
            // no-op for tests
        },
        next: async () => new Response("Not implemented", { status: 500 }),
    }

    return context as unknown as Parameters<typeof grapherOnRequest>[0]
}

function makePostmarkWebhookContext(
    request: Request,
    env: Env
): Parameters<typeof postmarkWebhookOnRequestPost>[0] {
    return {
        request: request as Parameters<
            typeof postmarkWebhookOnRequestPost
        >[0]["request"],
        env,
        params: {},
        data: {},
        functionPath: "/api/email-notifications/postmark-webhook",
        waitUntil: (_promise: Promise<unknown>) => {
            // no-op for tests
        },
        passThroughOnException: () => {
            // no-op for tests
        },
        next: async () => new Response("Not implemented", { status: 500 }),
    }
}

export default {
    async fetch(request: Request, env: Env): Promise<Response> {
        const url = new URL(request.url)

        try {
            if (
                request.method === "POST" &&
                url.pathname === "/__test__/clear-r2"
            ) {
                await Promise.all([
                    deleteAllObjects(getBucket(env, "primary")),
                    deleteAllObjects(getBucket(env, "fallback")),
                ])
                return Response.json({ ok: true })
            }

            if (
                request.method === "POST" &&
                url.pathname === "/__test__/seed-r2"
            ) {
                const body: SeedR2Body = await request.json()
                const bucket = getBucket(env, body.bucket)
                await bucket.put(body.key, body.value, {
                    httpMetadata: body.contentType
                        ? { contentType: body.contentType }
                        : undefined,
                })
                return Response.json({ ok: true })
            }

            if (
                request.method === "GET" &&
                url.pathname === "/__test__/r2-has-key"
            ) {
                const bucket = url.searchParams.get("bucket") as
                    | "primary"
                    | "fallback"
                    | null
                const key = url.searchParams.get("key")
                if (!bucket || !key) {
                    return new Response("Missing bucket or key", {
                        status: 400,
                    })
                }

                const object = await getBucket(env, bucket).head(key)
                return Response.json({ exists: !!object })
            }

            if (
                request.method === "POST" &&
                url.pathname === "/api/email-notifications/postmark-webhook"
            ) {
                return postmarkWebhookOnRequestPost(
                    makePostmarkWebhookContext(request, env)
                )
            }

            if (url.pathname.startsWith("/grapher/")) {
                const context = makeGrapherContext(request, env)
                return grapherOnRequest(context)
            }

            return new Response("Not found", { status: 404 })
        } catch (error) {
            const message =
                error instanceof Error ? error.message : String(error)
            return Response.json({ error: message }, { status: 500 })
        }
    },
} satisfies ExportedHandler<Env>
