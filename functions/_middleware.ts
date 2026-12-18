import { SENTRY_DATA_COLLECTION } from "@ourworldindata/utils"
import * as Sentry from "@sentry/cloudflare"
import { Env } from "./_common/env.js"
import { analyticsMiddleware } from "./_common/analytics.js"
import { asnDataLayerMiddleware } from "./_common/asnDataLayer.js"
import { errorResponseMiddleware } from "./_common/errorHandling.js"
import { experimentsMiddleware } from "./_common/experiments.js"
import { isolateDiagMiddleware } from "./_common/isolateDiag.js"

export const onRequest = [
    // Outermost, so it counts every request this isolate serves.
    isolateDiagMiddleware,
    // Make sure Sentry is the first of the remaining middlewares.
    Sentry.sentryPagesPlugin<Env>((context) => ({
        dataCollection: SENTRY_DATA_COLLECTION,
        dsn: context.env.SENTRY_DSN,
        environment: context.env.ENV,
        // /api/search is traced more, to break down turbopuffer's latency
        // by region and cache (see recordSearchTiming); ~10k requests a day.
        // A request from a traced page keeps the page's decision, so its
        // trace stays whole. Match on url.path: the SDK streams spans, so the
        // root span is named only "GET" when the sampler runs.
        tracesSampler: ({ attributes, inheritOrSampleWith }) =>
            inheritOrSampleWith(
                attributes?.["url.path"] === "/api/search" ? 0.1 : 0.01
            ),
    })),
    // Inside Sentry, so that the errors it reports carry the request context
    errorResponseMiddleware,
    analyticsMiddleware,
    experimentsMiddleware,
    asnDataLayerMiddleware,
]
