export interface Env {
    ASSETS: Fetcher
    url: URL
    // Public site origin. In local development, Pages Functions and the
    // site run on different ports.
    BAKED_BASE_URL?: string
    GRAPHER_CONFIG_R2_BUCKET?: R2Bucket
    GRAPHER_CONFIG_R2_BUCKET_FALLBACK?: R2Bucket
    GRAPHER_CONFIG_R2_BUCKET_PATH?: string
    GRAPHER_CONFIG_R2_BUCKET_FALLBACK_PATH?: string
    MAILGUN_SENDING_KEY: string
    MAILGUN_DOMAIN: string
    MAILCHIMP_API_KEY: string
    // Postmark server API token used to send email notifications.
    POSTMARK_SERVER_TOKEN: string
    // Override for Postmark's API base URL. Point it at the local Postmark
    // catcher (yarn postmarkCatcher) to inspect emails during development
    // without sending anything.
    POSTMARK_API_BASE_URL?: string
    // Basic-auth password for Postmark webhooks (Postmark has no HMAC
    // signatures).
    POSTMARK_WEBHOOK_SECRET: string
    EMAIL_NOTIFICATIONS_DB: D1Database
    CF_PAGES_BRANCH: string
    CLOUDFLARE_IMAGES_API_KEY: string
    CLOUDFLARE_IMAGES_URL: string
    CLOUDFLARE_GOOGLE_ANALYTICS_MEASUREMENT_PROTOCOL_KEY: string
    CLOUDFLARE_GOOGLE_ANALYTICS_MEASUREMENT_ID: string
    CLOUDFLARE_GOOGLE_ANALYTICS_SAMPLING_RATE: string
    ENV: string
    DATA_API_URL_COMPLETE?: string
    DATA_API_URL_PARTIAL_PREFIX?: string
    DATA_API_URL_PARTIAL_POSTFIX?: string
    SENTRY_DSN: string
    SLACK_BOT_OAUTH_TOKEN?: string
    SLACK_ERROR_CHANNEL_ID?: string
    STRIPE_WEBHOOK_SECRET: string
    STRIPE_API_KEY: string
    TURNSTILE_SECRET_KEY: string
    ALGOLIA_ID: string
    ALGOLIA_SEARCH_KEY: string
    ALGOLIA_INDEX_PREFIX?: string
    ALGOLIA_HOST?: string
    // /api/search
    TURBOPUFFER_API_KEY: string
    /** Searches each namespace under this prefix (prefixedIndex); unset is production's */
    TURBOPUFFER_NAMESPACE_PREFIX?: string
    /** The loaded regions, comma-separated (parseTurbopufferRegions); unset is Frankfurt alone */
    TURBOPUFFER_REGIONS?: string
    CATALOG_URL: string
    USER_SURVEYS_R2?: R2Bucket
    ANTHROPIC_API_KEY?: string
}
// We collect the possible extensions here so we can easily take them into account
// when handling redirects
export const extensions = {
    configJson: ".config.json",
    png: ".png",
    svg: ".svg",
    csv: ".csv",
    metadata: ".metadata.json",
    readme: ".readme.md",
    zip: ".zip",
    values: ".values.json",
    searchResult: ".search-result.json",
}
export type Etag = string
