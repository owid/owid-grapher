// Used in GrapherPage.tsx
export const HIDE_IF_JS_ENABLED_CLASSNAME = "js--hide-if-js-enabled"

export const HIDE_IF_JS_DISABLED_CLASSNAME = "js--hide-if-js-disabled"

// Used in GrapherWithFallback.tsx
export const GRAPHER_PREVIEW_CLASS = "grapherPreview"

export const MAILCHIMP_API_SERVER = "us8"
export const MAILCHIMP_DONOR_LIST_ID = "c713e5a741"
export const MAILCHIMP_NEWSLETTER_LIST_ID = "2e166c1fc1"
export const MAILCHIMP_OWID_BRIEF_INTEREST_ID = "7aa5a63b3f"
// The interests the "Data Insights" and "Article Updates" RSS campaigns send
// to, which email notifications are replacing.
export const MAILCHIMP_DATA_INSIGHTS_INTEREST_ID = "7f9fa4b5c4"
export const MAILCHIMP_ARTICLES_INTEREST_ID = "800640889b"

// Sentry constants
// Labs records every session (of staff who accepted analytics cookies)
export const SENTRY_DEFAULT_REPLAYS_SESSION_SAMPLE_RATE = 1
export const SENTRY_SESSION_STORAGE_KEY = "sentryReplaySession"
export const SENTRY_SAMPLED_RATE_KEY = "sentrySampledRate"

// The subscribe page is baked in its initial state and hydrated as a whole, so
// that submitting the form can swap out the hero and aside as well as the form.
export const SUBSCRIBE_PAGE_ROOT_ID = "subscribe-page-root"
export const OLD_SUBSCRIBE_PAGE_FORM_CONTAINER_ID =
    "old-subscribe-page-form-container"
export const PREFERENCES_PAGE_ROOT_ID = "email-notifications-preferences-root"

// The production catalog, whatever environment this is
export const PRODUCTION_CATALOG_URL = "https://catalog.ourworldindata.org"
