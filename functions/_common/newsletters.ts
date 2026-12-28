// Public Mailchimp campaign archive for our newsletter audience (newest first).
export const NEWSLETTER_ARCHIVE_URL =
    "https://us8.campaign-archive.com/home/?u=18058af086319ba6afad752ec&id=2e166c1fc1"

// Match The OWID Brief by campaign title prefix so standalone sends are skipped
const OWID_BRIEF_TITLE_PREFIX = "the owid brief"

const CAMPAIGN_LINK_REGEX =
    /<li class="campaign">[^<]*<a href="([^"]+)" title="([^"]*)"/g

function decodeHtmlAttribute(value: string): string {
    return value
        .replace(/&quot;/g, '"')
        .replace(/&#0?39;/g, "'")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&")
}

export function findLatestOwidBriefUrl(
    archiveHtml: string
): string | undefined {
    for (const [, href, title] of archiveHtml.matchAll(CAMPAIGN_LINK_REGEX)) {
        if (
            decodeHtmlAttribute(title)
                .toLowerCase()
                .startsWith(OWID_BRIEF_TITLE_PREFIX)
        ) {
            // The archive links to http:// eepurl.com short links
            const upgraded = decodeHtmlAttribute(href).replace(
                /^http:\/\//,
                "https://"
            )
            try {
                const parsed = new URL(upgraded)
                if (parsed.protocol === "https:") return parsed.href
            } catch {
                // Ignore malformed hrefs and fall through to the archive fallback
            }
        }
    }
    return undefined
}
