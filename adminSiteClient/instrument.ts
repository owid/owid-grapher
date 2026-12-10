// This is a weird thing, but we need to import the node types here to get
// the types for `process.env` to work correctly.
/// <reference types="node" />

import { SENTRY_DATA_COLLECTION } from "@ourworldindata/utils"
import * as Sentry from "@sentry/react"
import { ENV, SENTRY_ADMIN_DSN } from "../settings/clientSettings.mjs"

if (!process.env.VITEST) {
    Sentry.init({
        dataCollection: SENTRY_DATA_COLLECTION,
        dsn: SENTRY_ADMIN_DSN,
        environment: ENV,
        // `release` is injected into the bundle at build time by sentryVitePlugin (via window.SENTRY_RELEASE).
    })
}
