// All of this information is available to the client-side code
// DO NOT retrieve sensitive information from the environment in here! :O
// Settings in here will be made available to the client-side code that is
// bundled and shipped out to our users.

import "./loadDotenv.mts"

const parseIntOrUndefined = (value: string | undefined): number | undefined => {
    try {
        return value ? parseInt(value) : undefined
    } catch {
        return undefined
    }
}

type Environment = "development" | "staging" | "production"
export const ENV: Environment = (process.env.ENV as Environment) || "production"
export const IS_ARCHIVE: boolean = process.env.IS_ARCHIVE === "true"

export const SENTRY_DSN: string | undefined = process.env.SENTRY_DSN
export const SENTRY_ADMIN_DSN: string | undefined = process.env.SENTRY_ADMIN_DSN
export const ADMIN_SERVER_PORT: number =
    parseIntOrUndefined(process.env.ADMIN_SERVER_PORT) ?? 3030
export const ADMIN_SERVER_HOST: string =
    process.env.ADMIN_SERVER_HOST ?? "localhost"
export const BAKED_BASE_URL: string =
    process.env.BAKED_BASE_URL ??
    `http://${ADMIN_SERVER_HOST}:${ADMIN_SERVER_PORT}`

export const ARCHIVE_BASE_URL: string | null =
    process.env.ARCHIVE_BASE_URL || null

export const BAKED_GRAPHER_URL: string =
    process.env.BAKED_GRAPHER_URL ?? `${BAKED_BASE_URL}/grapher`

export const FONTS_CSS_URL: string = `${BAKED_BASE_URL}/fonts.css`

// Thumbnails are rendered by Cloudflare functions, which the admin server doesn't
// serve, so in development they come from production unless set (e.g. to the
// local functions server, http://localhost:<WRANGLER_PORT>/grapher).
export const GRAPHER_DYNAMIC_THUMBNAIL_URL: string =
    process.env.GRAPHER_DYNAMIC_THUMBNAIL_URL ??
    (ENV === "development"
        ? "https://ourworldindata.org/grapher"
        : BAKED_GRAPHER_URL)

export const EXPLORER_DYNAMIC_THUMBNAIL_URL: string =
    process.env.EXPLORER_DYNAMIC_THUMBNAIL_URL ??
    (ENV === "development"
        ? "https://ourworldindata.org/explorers"
        : `${BAKED_BASE_URL}/explorers`)

export const GRAPHER_DYNAMIC_CONFIG_URL: string =
    process.env.GRAPHER_DYNAMIC_CONFIG_URL ?? `${BAKED_GRAPHER_URL}`

export const EXPLORER_DYNAMIC_CONFIG_URL: string =
    process.env.EXPLORER_DYNAMIC_CONFIG_URL ?? `${BAKED_BASE_URL}/explorers`

export const MULTI_DIM_DYNAMIC_CONFIG_URL: string =
    process.env.MULTI_DIM_DYNAMIC_CONFIG_URL ?? `${BAKED_BASE_URL}/multi-dim`

export const ADMIN_BASE_URL: string =
    process.env.ADMIN_BASE_URL ??
    `http://${ADMIN_SERVER_HOST}:${ADMIN_SERVER_PORT}`
// e.g. "https://api.ourworldindata.org/v1/indicators" or "https://api-staging.owid.io/user/v1/indicators"
export const DATA_API_URL: string =
    process.env.DATA_API_URL ?? "https://api.ourworldindata.org/v1/indicators"

const PRODUCTION_CATALOG_URL = "https://catalog.ourworldindata.org"

export const CATALOG_URL: string =
    process.env.CATALOG_URL ?? PRODUCTION_CATALOG_URL

export const ALGOLIA_ID: string = process.env.ALGOLIA_ID ?? ""
export const ALGOLIA_SEARCH_KEY: string = process.env.ALGOLIA_SEARCH_KEY ?? ""
export const ALGOLIA_INDEX_PREFIX: string =
    process.env.ALGOLIA_INDEX_PREFIX ?? ""
// Base URL of a server that speaks the Algolia REST API, e.g. a local stand-in.
// When empty, calls go to Algolia itself.
export const ALGOLIA_HOST: string = process.env.ALGOLIA_HOST ?? ""

// Endpoint of the Cloudflare function that proxies empty-query Algolia
// searches and caches their results aggressively (see
// functions/api/search/cached-queries.ts).
// Set it to http://localhost:8788/api/search/cached-queries to test against
// `yarn startLocalCloudflareFunctions`.
export const ALGOLIA_CACHED_QUERIES_URL: string =
    process.env.ALGOLIA_CACHED_QUERIES_URL ??
    (ENV === "development" ? "" : `${BAKED_BASE_URL}/api/search/cached-queries`)

// The search API (functions/api/search) the search bar's suggestions query.
// In development it's the local functions server that `make up.full` and
// `make up.worktree` start; with only `make up`, point it at a staging site's.
export const SEARCH_API_URL: string =
    process.env.SEARCH_API_URL ??
    (ENV === "development"
        ? `http://localhost:${process.env.WRANGLER_PORT || 8788}/api/search`
        : `${BAKED_BASE_URL}/api/search`)

// Cloudflare Images has one store shared by all environments, so in development
// images come from the production delivery URL unless set. `||` rather than `??`
// because .env.example-full sets it to an empty value.
export const CLOUDFLARE_IMAGES_URL: string =
    process.env.CLOUDFLARE_IMAGES_URL ||
    (ENV === "development"
        ? "https://ourworldindata.org/cdn-cgi/imagedelivery/qLq-8BTgXU8yG0N6HnOy8g"
        : "")

// "Configure with AI" prototype. In development, set it to the local functions
// server, e.g. http://localhost:<WRANGLER_PORT>/api/configure-with-ai
export const CONFIGURE_WITH_AI_API_URL: string =
    process.env.CONFIGURE_WITH_AI_API_URL ?? "/api/configure-with-ai"

export const DONATE_API_URL: string =
    process.env.DONATE_API_URL ?? "http://localhost:8788/donation/donate"

// The email notifications API (Cloudflare Functions) is served on the same
// host as the site in every deployed environment, so a relative URL works —
// except in local development, where the site and the functions dev server
// run on different ports.
export const EMAIL_NOTIFICATIONS_API_BASE_URL: string =
    ENV === "development"
        ? "http://localhost:8788/api/email-notifications"
        : "/api/email-notifications"

export const TURNSTILE_SITE_KEY: string =
    process.env.TURNSTILE_SITE_KEY ??
    (ENV === "development"
        ? "1x00000000000000000000AA" // Test key, always passes.
        : "0x4AAAAAADh7N4W5ajeRXkYb")

// e.g. "GTM-N2D4V8S" (our production GTM container)
export const GOOGLE_TAG_MANAGER_ID: string =
    process.env.GOOGLE_TAG_MANAGER_ID ?? ""

export const TOPICS_CONTENT_GRAPH: boolean =
    process.env.TOPICS_CONTENT_GRAPH === "true"

export const GDOCS_CLIENT_EMAIL: string = process.env.GDOCS_CLIENT_EMAIL ?? ""
export const GDOCS_ARTICLE_DUPLICATION_TEMPLATE_ID: string =
    process.env.GDOCS_ARTICLE_DUPLICATION_TEMPLATE_ID ?? ""
export const GDOCS_DATA_INSIGHT_DUPLICATION_TEMPLATE_ID: string =
    process.env.GDOCS_DATA_INSIGHT_DUPLICATION_TEMPLATE_ID ?? ""
export const GDOCS_ANNOUNCEMENT_DUPLICATION_TEMPLATE_ID: string =
    process.env.GDOCS_ANNOUNCEMENT_DUPLICATION_TEMPLATE_ID ?? ""
export const GDOCS_DATA_INSIGHT_API_TEMPLATE_ID: string =
    process.env.GDOCS_DATA_INSIGHT_API_TEMPLATE_ID ?? ""

// Link to production wizard.  You need Tailscale to access it in production.
export const ETL_WIZARD_URL: string =
    process.env.ETL_WIZARD_URL ?? `http://${ADMIN_SERVER_HOST}:8053`

export const PUBLISHED_AT_FORMAT = "ddd, MMM D, YYYY HH:mm"

/** A map of possible features which can be enabled or disabled. */
export const Features = {
    ExampleFeature: "ExampleFeature",
    EmailNotifications: "EmailNotifications",
} as const

type Feature = (typeof Features)[keyof typeof Features]

// process.env.FEATURE_FLAGS is a comma-separated list of flags, and they need
// to be a valid value in the Features object to be considered.
const featureFlagsRaw =
    (typeof process.env.FEATURE_FLAGS === "string" &&
        process.env.FEATURE_FLAGS.trim()?.split(",")) ||
    []
export const FEATURE_FLAGS: Array<Feature> = Object.values(Features).filter(
    (feature) => featureFlagsRaw.includes(feature)
)

export const SLACK_DI_PITCHES_CHANNEL_ID: string =
    process.env.SLACK_DI_PITCHES_CHANNEL_ID ?? ""

export const IS_RUNNING_INSIDE_VITEST: boolean = !!process.env.VITEST

// Port of the bespoke dev server (bespoke/server/devServer.ts)
export const BESPOKE_PORT: number =
    parseIntOrUndefined(process.env.BESPOKE_PORT) ?? 8089

// Base URL for bespoke component assets. When set, the scriptUrl from the
// bespoke component registry is resolved relative to this URL instead of
// the current origin. Defaults to the local bespoke dev server.
export const BESPOKE_BASE_URL: string =
    process.env.BESPOKE_BASE_URL ?? `http://localhost:${BESPOKE_PORT}`

// Root of the data feeds ETL builds for bespoke components, passed to each component's mount().
// ETL writes a feed to the API bucket of the environment it is building, so a staging server sets
// this to its own (owid/ops), and anything that server's ETL build didn't produce falls back to
// production's in the api-staging worker.
export const BESPOKE_DATA_URL: string =
    process.env.BESPOKE_DATA_URL ?? "https://api.ourworldindata.org/v1/bespoke"

/// Generated properties only, these cannot be overridden directly
// Whether to only enable cookie-less tracking & never show the cookie notice
export const REDUCED_TRACKING = IS_ARCHIVE
export const LOAD_SENTRY = !REDUCED_TRACKING && !IS_RUNNING_INSIDE_VITEST
