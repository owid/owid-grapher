/** Initializes Sentry for error tracking and session replay
 *
 * Configures Sentry with the appropriate settings and either samples a session
 * to be recorded (if consent provided) or starts the recording if sampling has
 * already been conducted this session.
 */

import * as Sentry from "@sentry/react"
import { TimeoutError, SENTRY_DATA_COLLECTION } from "@ourworldindata/utils"
import {
    BAKED_BASE_URL,
    SENTRY_DSN,
    LOAD_SENTRY,
} from "../settings/clientSettings.mjs"
import {
    getSessionSampleRate,
    hasSessionBeenSampled,
    maybeSampleSession,
    updateSentryUser,
    updateSentryTags,
} from "./SentryUtils.js"

if (LOAD_SENTRY) {
    const sampleRate = getSessionSampleRate()

    // note: if hasSessionBeenSampled() is false, then Sentry.init(...) will do
    // the initial sampling (if consent provided). If hasSessionBeenSampled() is
    // true, we want to give this session a chance to be re-sampled before Sentry
    // initialization, using the logic in maybeSampleSession.
    if (hasSessionBeenSampled()) {
        maybeSampleSession(sampleRate)
    }

    Sentry.init({
        dataCollection: SENTRY_DATA_COLLECTION,
        dsn: SENTRY_DSN,
        // Labs sessions are kept apart from staging and production in Sentry
        environment: "labs",
        // `release` is injected into the bundle at build time by sentryVitePlugin (via window.SENTRY_RELEASE).
        integrations: [
            Sentry.browserTracingIntegration(),
            // Records performance.measure() calls (e.g. Grapher's) as spans
            // on pageload/navigation traces
            Sentry.userTimingIntegration(),
            Sentry.replayIntegration({
                maskAllText: false,
                maskAllInputs: false,
                blockAllMedia: false,
                mask: [".sentry-mask"],
            }),
        ],
        tracesSampleRate: 0.1,
        // Translation proxies such as Google Translate add a <base> tag that
        // makes our relative fetches cross-origin. Sentry ignores the tag,
        // takes them for same-origin and adds tracing headers, which trigger a
        // CORS preflight that our static files can't answer. So only propagate
        // traces on our own origin; `undefined` is Sentry's default behavior.
        tracePropagationTargets:
            window.location.origin === new URL(BAKED_BASE_URL).origin
                ? undefined
                : [],
        replaysSessionSampleRate: sampleRate,
        replaysOnErrorSampleRate: 0,
        beforeSend(event, hint) {
            if (hint.originalException instanceof TimeoutError) return null
            return event
        },
    })
    updateSentryTags()
    updateSentryUser()
}
