import { IS_ARCHIVE } from "../settings/clientSettings.mjs"
import { PROD_URL } from "./SiteConstants.js"

export enum NewsletterSubscriptionContext {
    Homepage = "homepage",
    /** The dropdown behind the "Subscribe" button in the site header. */
    Header = "header",
    /** The bottom-right site tools button. */
    Floating = "floating",
    HomepageDataInsights = "homepageDataInsights",
    FloatingDataInsights = "floatingDataInsights",
    Latest = "latest",
    SubscribePage = "subscribePage",
    DataInsightsIndex = "dataInsightsIndex",
}

// Served by a Cloudflare function that redirects to the newest edition in the
// Mailchimp archive (functions/subscribe/latest/[newsletter].ts)
export const LATEST_OWID_BRIEF_PATH = "/subscribe/latest/owid-brief"
export const LATEST_DATA_INSIGHTS_NEWSLETTER_PATH =
    "/subscribe/latest/data-insights"

// The latest-edition redirects are Cloudflare functions, which don't run on
// the archive
export const makeLatestEditionUrl = (path: string): string =>
    `${IS_ARCHIVE ? PROD_URL : ""}${path}`
