import { expect, it, describe } from "vitest"
import { BlockSize, EnrichedBlockText, Span } from "@ourworldindata/types"
import {
    EmailNotificationsSubscriber,
    NotificationEmailItem,
} from "./emailNotificationsUtils.js"
import {
    makeNotificationEmailSubject,
    renderNotificationEmail,
} from "./NotificationEmail.js"

// Unit tests checking basic rendering, and article and announcement-specific behaviours.
// Also snapshot tests to check for regressions. The snapshot reference is:
// baker/emailNotifications/__snapshots__/NotificationEmail.test.ts.snap

const NOW = new Date("2026-08-07T06:00:00Z")
const BASE_URL = "https://ourworldindata.org"
const API_BASE_URL = `${BASE_URL}/api/email-notifications`
const SUBSCRIBER: EmailNotificationsSubscriber = {
    userId: 1,
    email: "reader@example.com",
    token: "user-token",
    topicTags: [],
    contentTypes: ["article", "data-insight", "data-update", "announcement"],
    frequency: "weekly",
    lastSentAt: null,
}

const simpleText = (text: string): Span => ({
    spanType: "span-simple-text",
    text,
})

const textBlock = (spans: Span[]): EnrichedBlockText => ({
    type: "text",
    value: spans,
    parseErrors: [],
})

/** One item of each content type, exercising every branch of the template. */
const ITEMS: NotificationEmailItem[] = [
    {
        type: "data-update",
        latestType: "data-update",
        slug: "guinea-worm",
        title: "How close is the world to eradicating guinea worm disease?",
        url: `${BASE_URL}/guinea-worm`,
        publishedAt: new Date("2026-08-06T09:00:00Z"),
        topicNames: ["Health"],
        topicLabel: "Health",
        authors: ["Saloni Dattani"],
        excerpt: "Guinea worm disease is a painful parasitic infection.",
        // Published data updates run to several paragraphs and end with a cta
        // block, and the email carries all of it.
        body: [
            textBlock([
                simpleText("Cases have fallen from 3.5 million a year."),
            ]),
            textBlock([simpleText("Only a handful of cases remain.")]),
            textBlock([simpleText("The last cases are the hardest to reach.")]),
            {
                type: "cta",
                text: "Explore our data on guinea worm",
                url: `${BASE_URL}/grapher/guinea-worm-cases`,
                parseErrors: [],
            },
            {
                type: "image",
                filename: "guinea-worm.png",
                alt: "Reported guinea worm cases since 1986",
                size: BlockSize.Wide,
                hasOutline: true,
                parseErrors: [],
            },
        ],
        imageUrlsByFilename: {
            "guinea-worm.png": "https://images.ourworldindata.org/ghi/w=1200",
        },
    },
    {
        type: "data-insight",
        latestType: "data-insight",
        slug: "cereal-yields",
        title: "Cereal yields have increased in all regions",
        url: `${BASE_URL}/data-insights/cereal-yields`,
        publishedAt: new Date("2026-08-05T09:00:00Z"),
        topicNames: ["Food and Agriculture"],
        topicLabel: "Food and Agriculture",
        authors: ["Hannah Ritchie"],
        // Data insights lead with their chart image, as every published one
        // does, and end with a cta.
        body: [
            {
                type: "image",
                filename: "cereal-yields.png",
                alt: "Cereal yields by region",
                size: BlockSize.Wide,
                hasOutline: true,
                parseErrors: [],
            },
            textBlock([
                simpleText("Global yields of cereal crops have tripled since "),
                {
                    spanType: "span-link",
                    url: `${BASE_URL}/crop-yields`,
                    children: [simpleText("1961")],
                },
                simpleText("."),
            ]),
            {
                type: "cta",
                text: "Explore this data in our interactive chart",
                url: `${BASE_URL}/grapher/cereal-yields`,
                parseErrors: [],
            },
        ],
        imageUrlsByFilename: {
            "cereal-yields.png": "https://images.ourworldindata.org/abc/w=1200",
        },
    },
    {
        type: "article",
        latestType: "article",
        slug: "deforestation-drivers",
        title: "What has driven deforestation in the 21st century?",
        url: `${BASE_URL}/deforestation-drivers`,
        publishedAt: new Date("2026-08-03T09:00:00Z"),
        topicNames: ["Energy and Environment"],
        topicLabel: "Energy and Environment",
        authors: ["Hannah Ritchie"],
        excerpt: "The largest cause of deforestation is farmland expansion.",
        // An authored latest-feed-excerpt takes precedence over `excerpt`.
        excerptBlocks: [
            textBlock([
                { spanType: "span-bold", children: [simpleText("Beef")] },
                simpleText(" was by far the largest driver of deforestation."),
            ]),
            textBlock([
                simpleText("The second-largest was "),
                // Links arrive already resolved to public URLs (see
                // excerptLinks.ts).
                {
                    spanType: "span-link",
                    url: `${BASE_URL}/palm-oil`,
                    children: [simpleText("oilseeds")],
                },
                simpleText("."),
            ]),
        ],
        thumbnailUrl: "https://images.ourworldindata.org/def/w=1200",
    },
    {
        // Announcements are usually untagged, so this one has no topic label
        // and, being an announcement, no thumbnail either.
        type: "announcement",
        latestType: "announcement",
        slug: "new-site-search",
        title: "We've rebuilt our site search",
        url: `${BASE_URL}/new-site-search`,
        publishedAt: new Date("2026-08-01T09:00:00Z"),
        topicNames: [],
        authors: [],
        excerpt: "Finding a chart on our site should now be much faster.",
        // No closing cta, so this one's only link out is its title.
        body: [
            textBlock([simpleText("Finding a chart should now be faster.")]),
            {
                type: "list",
                items: [
                    textBlock([simpleText("Results are grouped by type.")]),
                    textBlock([simpleText("Filters are remembered.")]),
                ],
                parseErrors: [],
            },
            textBlock([simpleText("Results are grouped by content type.")]),
        ],
    },
    {
        // Topic updates are announcements that subscribers receive under the
        // "article" content type, but they are laid out like announcements.
        type: "article",
        latestType: "topic-update",
        slug: "malaria-topic-update",
        title: "We've updated our work on malaria",
        url: `${BASE_URL}/malaria-topic-update`,
        publishedAt: new Date("2026-07-31T09:00:00Z"),
        topicNames: ["Malaria", "Health"],
        topicLabel: "Malaria",
        authors: ["Saloni Dattani"],
        excerpt: "Our malaria topic page now covers the new vaccines.",
        // Topic updates usually close with a cta, then an image.
        body: [
            textBlock([simpleText("The topic page now covers the vaccines.")]),
            textBlock([simpleText("We have also refreshed every chart.")]),
            {
                type: "cta",
                text: "Explore our work on malaria",
                url: `${BASE_URL}/malaria`,
                parseErrors: [],
            },
            {
                type: "image",
                filename: "malaria.png",
                alt: "Malaria deaths by world region",
                size: BlockSize.Wide,
                hasOutline: true,
                parseErrors: [],
            },
        ],
        imageUrlsByFilename: {
            "malaria.png": "https://images.ourworldindata.org/mal/w=1200",
        },
    },
]

/**
 * The rendered HTML of one item, from its title up to the next item's title.
 * Searches past the preview text, which lists every title up front.
 */
const itemHtml = (html: string, title: string, nextTitle: string): string => {
    const bodyStart = html.indexOf("<!--body-->")
    return html.slice(
        html.indexOf(title, bodyStart),
        html.indexOf(nextTitle, bodyStart)
    )
}

const renderFixture = (items = ITEMS) =>
    renderNotificationEmail({
        subscriber: SUBSCRIBER,
        items,
        baseUrl: BASE_URL,
        apiBaseUrl: API_BASE_URL,
        now: NOW,
    })

describe(renderNotificationEmail, () => {
    it("renders every content type", async () => {
        const { html } = await renderFixture()
        expect(html).toMatchSnapshot()
    })

    it("renders the plain-text alternative", async () => {
        const { text } = await renderFixture()
        expect(text).toMatchSnapshot()
    })

    it("puts a lone item's title in the subject, or the first title and a count", async () => {
        expect(
            makeNotificationEmailSubject([{ title: "Cereal yields rose" }])
        ).toBe("Cereal yields rose")
        expect(
            makeNotificationEmailSubject([
                { title: "Cereal yields rose" },
                { title: "Guinea worm is nearly gone" },
                { title: "We rebuilt search" },
            ])
        ).toBe("New on OWID: Cereal yields rose and 2 more")
    })

    it("includes the subscriber's preferences link", async () => {
        const { html, text } = await renderFixture()
        for (const body of [html, text]) {
            expect(body).toContain(
                `${API_BASE_URL}/request-link?token=${SUBSCRIBER.token}`
            )
            expect(body).toContain(SUBSCRIBER.email)
        }
    })

    it("prefers an article's authored excerpt over the derived one", async () => {
        const { html } = await renderFixture()
        expect(html).toContain(
            "was by far the largest driver of deforestation."
        )
        expect(html).not.toContain(
            "The largest cause of deforestation is farmland expansion."
        )
        // Links the excerpt carries survive into the email.
        expect(html).toContain(`href="${BASE_URL}/palm-oil?`)
    })

    it("tags links to the site with the send and the part of the email they're in", async () => {
        const { html, text } = await renderFixture()
        const utm = (content: string) =>
            `utm_source=OWID%20Topic%20Notifications&amp;utm_medium=email&amp;utm_campaign=weekly-2026-08-07&amp;utm_content=${content}`
        // An item's links, its excerpt's included, name the item.
        expect(html).toContain(
            `href="${BASE_URL}/deforestation-drivers?${utm("deforestation-drivers")}"`
        )
        expect(html).toContain(
            `href="${BASE_URL}/palm-oil?${utm("deforestation-drivers")}"`
        )
        expect(html).toContain(`href="${BASE_URL}/?${utm("header")}"`)
        expect(html).toContain(`href="${BASE_URL}/donate?${utm("footer")}"`)
        expect(text).toContain(`${BASE_URL}/latest?utm_source=`)
        // The preferences link isn't a site page.
        expect(html).toContain(
            `href="${API_BASE_URL}/request-link?token=${SUBSCRIBER.token}"`
        )
    })

    it("shows an announcement's whole body, not its excerpt", async () => {
        const { html } = await renderFixture()
        expect(html).toContain("Cases have fallen from 3.5 million a year.")
        expect(html).toContain("Only a handful of cases remain.")
        expect(html).toContain("The last cases are the hardest to reach.")
        // Its closing cta block carries the link out, so nothing else does.
        expect(html).toMatch(/Explore our data on guinea worm[\s\S]{0,40}→/)
        expect(html).toContain("https://images.ourworldindata.org/ghi/w=1200")
        expect(html).not.toContain(
            "Guinea worm disease is a painful parasitic infection."
        )
        expect(html).not.toContain("Read more")
    })

    it("leads a data update with its chart, wherever the body places it", async () => {
        const { html } = await renderFixture()
        const bodyStart = html.indexOf("<!--body-->")
        const imageIndex = html.indexOf(
            "https://images.ourworldindata.org/ghi/w=1200",
            bodyStart
        )
        const titleIndex = html.indexOf(
            "How close is the world to eradicating guinea worm disease?",
            bodyStart
        )
        expect(imageIndex).toBeGreaterThan(-1)
        expect(imageIndex).toBeLessThan(titleIndex)
        // Shown once, not again at its place in the body.
        expect(
            html
                .slice(bodyStart)
                .split("https://images.ourworldindata.org/ghi/w=1200")
        ).toHaveLength(2)
    })

    it("puts a byline after the cta but before the image that closes the body", async () => {
        const { html } = await renderFixture()
        const topicUpdate = html.slice(
            html.indexOf(
                "updated our work on malaria",
                html.indexOf("<!--body-->")
            )
        )
        const bylineIndex = topicUpdate.indexOf("Saloni Dattani")
        expect(bylineIndex).toBeGreaterThan(
            topicUpdate.indexOf("Explore our work on malaria")
        )
        expect(bylineIndex).toBeLessThan(
            topicUpdate.indexOf("https://images.ourworldindata.org/mal/w=1200")
        )
    })

    it("puts an announcement's byline before its last image, as on /latest", async () => {
        const { html } = await renderFixture([
            {
                type: "announcement",
                latestType: "announcement",
                slug: "image-then-cta",
                title: "An announcement with its call to action last",
                url: `${BASE_URL}/image-then-cta`,
                publishedAt: new Date("2026-08-02T09:00:00Z"),
                topicNames: [],
                authors: ["Max Roser"],
                body: [
                    textBlock([simpleText("Our new book is out.")]),
                    {
                        type: "image",
                        filename: "book.png",
                        alt: "The book's cover",
                        size: BlockSize.Wide,
                        hasOutline: false,
                        parseErrors: [],
                    },
                    {
                        type: "cta",
                        text: "Pre-order the book",
                        url: `${BASE_URL}/book`,
                        parseErrors: [],
                    },
                ],
                imageUrlsByFilename: {
                    "book.png": "https://images.ourworldindata.org/book/w=1200",
                },
            },
        ])
        const body = html.slice(html.indexOf("<!--body-->"))
        const bylineIndex = body.indexOf("Max Roser")
        expect(bylineIndex).toBeGreaterThan(
            body.indexOf("Our new book is out.")
        )
        expect(bylineIndex).toBeLessThan(
            body.indexOf("https://images.ourworldindata.org/book/w=1200")
        )
        expect(bylineIndex).toBeLessThan(body.indexOf("Pre-order the book"))
    })

    it("closes a data update with its byline", async () => {
        const { html } = await renderFixture()
        const dataUpdate = itemHtml(
            html,
            "How close is the world to eradicating guinea worm disease?",
            "Cereal yields have increased in all regions"
        )
        expect(dataUpdate.indexOf("Saloni Dattani")).toBeGreaterThan(
            dataUpdate.indexOf("Explore our data on guinea worm")
        )
    })

    it("falls back to the excerpt for an announcement with no body", async () => {
        const { html } = await renderFixture([
            {
                type: "announcement",
                latestType: "announcement",
                slug: "cta-only",
                title: "An announcement that is only a call to action",
                url: `${BASE_URL}/cta-only`,
                publishedAt: new Date("2026-08-02T09:00:00Z"),
                topicNames: [],
                authors: [],
                excerpt: "Pre-order our book.",
            },
        ])
        expect(html).toContain("Pre-order our book.")
        expect(html).toMatch(/Read more[\s\S]{0,40}→/)
    })

    it("renders list blocks", async () => {
        const { html, text } = await renderFixture()
        expect(html).toMatch(
            /<ul[^>]*><li[^>]*>Results are grouped by type\.<\/li><li[^>]*>Filters are remembered\.<\/li><\/ul>/
        )
        expect(text).toContain("Filters are remembered.")
    })

    it("lays a topic update out like an announcement", async () => {
        const { html } = await renderFixture()
        expect(html).toMatch(/Topic update[\s\S]{0,200}Malaria/)
        expect(html).toContain("The topic page now covers the vaccines.")
        expect(html).toContain("We have also refreshed every chart.")
        expect(html).not.toContain(
            "Our malaria topic page now covers the new vaccines."
        )
        // It's the last item, so nothing after its title should be an
        // article card's link.
        const topicUpdate = html.slice(
            html.indexOf("updated our work on malaria")
        )
        expect(topicUpdate).not.toContain("Read the article")
        expect(topicUpdate).not.toContain("Read more")
    })

    it("puts a data insight's chart above its title", async () => {
        const { html } = await renderFixture()
        const imageIndex = html.indexOf(
            "https://images.ourworldindata.org/abc/w=1200",
            html.indexOf("<!--body-->")
        )
        const titleIndex = html.indexOf(
            "Cereal yields have increased in all regions",
            html.indexOf("<!--body-->")
        )
        expect(imageIndex).toBeGreaterThan(-1)
        expect(imageIndex).toBeLessThan(titleIndex)
    })

    it("closes a data insight with its byline, after the cta", async () => {
        const { html } = await renderFixture()
        const insight = itemHtml(
            html,
            "Cereal yields have increased in all regions",
            "What has driven deforestation in the 21st century?"
        )
        expect(insight.indexOf("Hannah Ritchie")).toBeGreaterThan(
            insight.indexOf("Explore this data in our interactive chart")
        )
    })

    it("closes an article with its byline, after its link", async () => {
        const { html } = await renderFixture()
        const article = itemHtml(
            html,
            "What has driven deforestation in the 21st century?",
            "We've rebuilt our site search"
        )
        expect(article.indexOf("Hannah Ritchie")).toBeGreaterThan(
            article.indexOf("Read the article")
        )
    })

    it("renders the data insight's cta block with the arrow treatment", async () => {
        const { html } = await renderFixture()
        expect(html).toMatch(
            /Explore this data in our interactive chart[\s\S]{0,40}→/
        )
    })

    it("leaves no undefined or NaN values in the output", async () => {
        const { html, text } = await renderFixture()
        for (const body of [html, text]) {
            expect(body).not.toMatch(/undefined|NaN|\[object Object\]/)
        }
    })

    it("omits optional item fields that are missing", async () => {
        const { html } = await renderFixture([
            {
                type: "article",
                latestType: "article",
                slug: "bare",
                title: "An article with nothing optional set",
                url: `${BASE_URL}/bare`,
                publishedAt: new Date("2026-08-02T09:00:00Z"),
                topicNames: [],
                authors: [],
            },
        ])
        expect(html).toContain("An article with nothing optional set")
        // The only image is the header wordmark.
        expect(html.match(/<img/g)).toHaveLength(1)
        expect(html).toContain("owid-email-whats-new-header.png")
    })

    it("stays well clear of Gmail's ~102KB clipping threshold", async () => {
        const { html } = await renderFixture()
        const bytes = Buffer.byteLength(html)
        console.log(`Rendered fixture email: ${bytes} bytes of HTML`)
        expect(bytes).toBeLessThan(102 * 1024)
    })
})
