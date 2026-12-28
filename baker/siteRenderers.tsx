import * as _ from "lodash-es"
import { LatestPage } from "../site/LatestPage.js"
import { buildLatestPagePath } from "../site/latest/latestUtils.js"
import { SearchPage } from "../site/search/SearchPage.js"
import NotFoundPage from "../site/NotFoundPage.js"
import { DonatePage } from "../site/DonatePage.js"
import { ExplorerIndexPage } from "../site/ExplorerIndexPage.js"
import { ExplorerIndexItem } from "../site/ExplorerIndex.js"
import { getAllPublishedMultiDimDataPages } from "../db/model/MultiDimDataPage.js"
import { SubscribePage } from "../site/Newsletter/SubscribePage.js"
import { OldSubscribePage } from "../site/Newsletter/OldSubscribePage.js"
import { EmailNotificationsPreferencesPage } from "../site/Newsletter/EmailNotificationsPreferencesPage.js"
import { ThankYouPage } from "../site/ThankYouPage.js"
import { DatasetPage } from "../site/datasetPage/DatasetPage.js"
import { fetchDatasetPageFiles } from "./datasetPage/datasetPageFiles.js"
import {
    getColumnCatalogPaths,
    makeDatasetPageData,
    makeRelatedResearch,
} from "./datasetPage/datasetPageMapping.js"
import {
    DatasetPageChartLookup,
    getChartsForDatasetPageTable,
    getPagesEmbeddingCharts,
} from "../db/model/DatasetPageCharts.js"
import TombstonePage from "../site/TombstonePage.js"
import OwidGdocPage from "../site/gdocs/OwidGdocPage.js"
import ReactDOMServer from "react-dom/server"
import {
    BAKED_BASE_URL,
    GDOCS_DONATE_FAQS_DOCUMENT_ID,
} from "../settings/serverSettings.js"
import {
    BAKED_GRAPHER_URL,
    GRAPHER_DYNAMIC_THUMBNAIL_URL,
    CLOUDFLARE_IMAGES_URL,
    FEATURE_FLAGS,
    Features,
} from "../settings/clientSettings.mjs"
import { FeedbackPage } from "../site/FeedbackPage.js"
import {
    OwidGdocType,
    OwidGdoc,
    TombstonePageData,
    isMultiDimDataExplorer,
} from "@ourworldindata/utils"
import {
    ArchiveContext,
    DEFAULT_THUMBNAIL_FILENAME,
    DbEnrichedImage,
    ImageMetadata,
    LinkedAuthor,
    OwidGdocMinimalPostInterface,
    OwidGdocPublicationContext,
    ResolvedSlideChartInfo,
    Slide,
    UNLISTED_TAG_NAME,
} from "@ourworldindata/types"
import {
    KnexReadonlyTransaction,
    getHomepageId,
    getImageMetadataByFilenames,
} from "../db/db.js"
import { loadTopicTagGraph } from "../db/model/TagGraph.js"
import { getLinkedAuthorsForOwners } from "./DatapageHelpers.js"

import { GdocPost } from "../db/model/Gdoc/GdocPost.js"
import { fetchAllChartsBlockResults } from "./allChartsBlockResults.js"
import {
    getAndLoadGdocBySlug,
    getAndLoadGdocById,
    getAndLoadLastPublishedDataInsights,
    getMinimalGdocBaseObjects,
} from "../db/model/Gdoc/GdocFactory.js"
import {
    Attachments,
    AttachmentsContext,
} from "../site/gdocs/AttachmentsContext.js"
import AtomArticleBlocks from "../site/gdocs/components/AtomArticleBlocks.js"
import { GdocDataInsight } from "../db/model/Gdoc/GdocDataInsight.js"
import { getImagesByFilenames } from "../db/model/Image.js"
import { getCanonicalUrl } from "@ourworldindata/components"
import { getLatestArchivedPostPageVersionsIfEnabled } from "../db/model/ArchivedPostVersion.js"
import { SlideshowPage } from "../site/slideshows/SlideshowPage.js"

export const renderToHtmlPage = (element: any) =>
    `<!doctype html>${ReactDOMServer.renderToString(element)}`

export const renderSearchPage = async (knex: KnexReadonlyTransaction) => {
    const topicTagGraph = await loadTopicTagGraph(knex)
    return renderToHtmlPage(
        <SearchPage baseUrl={BAKED_BASE_URL} topicTagGraph={topicTagGraph} />
    )
}

export const renderGdocsPageBySlug = async (
    knex: KnexReadonlyTransaction,
    slug: string,
    types: OwidGdocType[],
    isPreviewing: boolean = false
): Promise<string | undefined> => {
    const gdoc = await getAndLoadGdocBySlug(knex, slug, types)
    if (!gdoc) {
        throw new Error(`Failed to render an unknown GDocs post: ${slug}.`)
    }

    await gdoc.loadState(knex)

    if (gdoc instanceof GdocPost) {
        gdoc.allChartsBlockResults = await fetchAllChartsBlockResults(gdoc)
    }

    const archivedVersions = await getLatestArchivedPostPageVersionsIfEnabled(
        knex,
        [gdoc.id]
    )
    const archiveContext = archivedVersions[gdoc.id]

    return renderGdoc(gdoc, isPreviewing, archiveContext)
}

export const renderGdoc = (
    gdoc: OwidGdoc,
    isPreviewing: boolean = false,
    archiveContext?: ArchiveContext
) => {
    return renderToHtmlPage(
        <OwidGdocPage
            baseUrl={BAKED_BASE_URL}
            gdoc={gdoc}
            isPreviewing={isPreviewing}
            archiveContext={archiveContext}
        />
    )
}

export function renderGdocTombstone(
    tombstone: TombstonePageData,
    attachments: Attachments
) {
    return renderToHtmlPage(
        <AttachmentsContext.Provider value={attachments}>
            <TombstonePage baseUrl={BAKED_BASE_URL} tombstone={tombstone} />
        </AttachmentsContext.Provider>
    )
}

export const renderFrontPage = async (knex: KnexReadonlyTransaction) => {
    const gdocHomepageId = await getHomepageId(knex)

    if (gdocHomepageId) {
        const gdocHomepage = await getAndLoadGdocById(knex, gdocHomepageId)
        await gdocHomepage.loadState(knex)
        return renderGdoc(gdocHomepage)
    } else {
        throw new Error(
            `Failed to find homepage Gdoc with type "${OwidGdocType.Homepage}"`
        )
    }
}

export const renderDonatePage = async (knex: KnexReadonlyTransaction) => {
    const faqsGdoc = (await getAndLoadGdocById(
        knex,
        GDOCS_DONATE_FAQS_DOCUMENT_ID
    )) as GdocPost
    if (!faqsGdoc)
        throw new Error(
            `Failed to find donate FAQs Gdoc with id "${GDOCS_DONATE_FAQS_DOCUMENT_ID}"`
        )

    return renderToHtmlPage(
        <DonatePage baseUrl={BAKED_BASE_URL} faqsGdoc={faqsGdoc} />
    )
}

export const renderThankYouPage = async () => {
    return renderToHtmlPage(<ThankYouPage baseUrl={BAKED_BASE_URL} />)
}

export const renderLatestPage = async (knex: KnexReadonlyTransaction) => {
    const topicTagGraph = await loadTopicTagGraph(knex)
    return renderToHtmlPage(
        <LatestPage baseUrl={BAKED_BASE_URL} topicTagGraph={topicTagGraph} />
    )
}

export const renderNotFoundPage = () =>
    renderToHtmlPage(<NotFoundPage baseUrl={BAKED_BASE_URL} />)

export async function makeAtomFeed(knex: KnexReadonlyTransaction) {
    const posts = await getMinimalGdocBaseObjects(
        knex,
        10,
        OwidGdocPublicationContext.listed,
        [
            OwidGdocType.Article,
            OwidGdocType.TopicPage,
            OwidGdocType.LinearTopicPage,
        ]
    )
    const images = await getImagesByFilenames(
        knex,
        posts.map((post) => post["featured-image"]).filter(Boolean) as string[]
    ).then((images) => _.keyBy(images, "filename"))
    return makeAtomFeedFromPosts({ posts, images })
}

export async function makeDataInsightsAtomFeed(knex: KnexReadonlyTransaction) {
    const dataInsights = await getAndLoadLastPublishedDataInsights(knex)
    return makeAtomFeedFromDataInsights({
        dataInsights,
        htmlUrl: `${BAKED_BASE_URL}${buildLatestPagePath("data-insight")}`,
        feedUrl: `${BAKED_BASE_URL}/atom-data-insights.xml`,
    })
}

// We don't want to include topic pages in the atom feed that is being consumed
// by Mailchimp for sending the "immediate update" newsletter. Instead topic
// pages announcements are sent out manually.
export async function makeAtomFeedNoTopicPages(knex: KnexReadonlyTransaction) {
    const posts = await getMinimalGdocBaseObjects(
        knex,
        10,
        OwidGdocPublicationContext.listed,
        [OwidGdocType.Article]
    )
    const images = await getImagesByFilenames(
        knex,
        posts.map((post) => post["featured-image"]).filter(Boolean) as string[]
    ).then((images) => _.keyBy(images, "filename"))
    return makeAtomFeedFromPosts({ posts, images })
}

export async function makeAtomFeedFromPosts({
    posts,
    images,
    title = "Our World in Data",
    subtitle = "Research and data to make progress against the world’s largest problems",
    htmlUrl = BAKED_BASE_URL,
    feedUrl = `${BAKED_BASE_URL}/atom.xml`,
}: {
    posts: OwidGdocMinimalPostInterface[]
    images: Record<string, DbEnrichedImage>
    title?: string
    subtitle?: string
    htmlUrl?: string
    feedUrl?: string
}) {
    const updated = new Date(posts[0].publishedAt!).toISOString()
    const feed = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
<title>${title}</title>
<subtitle>${subtitle}</subtitle>
<id>${htmlUrl}/</id>
<link type="text/html" rel="alternate" href="${htmlUrl}"/>
<link type="application/atom+xml" rel="self" href="${feedUrl}"/>
<updated>${updated}</updated>
${posts
    .map((post) => {
        const postUrl = getCanonicalUrl(BAKED_BASE_URL, {
            slug: post.slug,
            content: { type: post.type },
        })
        const cloudflareId = images[post["featured-image"] || ""]?.cloudflareId
        const imageUrl = cloudflareId
            ? `${CLOUDFLARE_IMAGES_URL}/${cloudflareId}/w=1024`
            : `${BAKED_GRAPHER_URL}/${DEFAULT_THUMBNAIL_FILENAME}`
        const image = `<br><br><a href="${postUrl}"><img src="${encodeURI(
            imageUrl
        )}"/></a>`
        const summary = post.excerpt
            ? `<summary><![CDATA[${post.excerpt}${image}]]></summary>`
            : ``

        return `<entry>
            <title><![CDATA[${post.title}]]></title>
            <id>${postUrl}</id>
            <link rel="alternate" href="${postUrl}"/>
            <published>${new Date(post.publishedAt!).toISOString()}</published>
            ${post.authors
                .map(
                    (author: string) =>
                        `<author><name>${author}</name></author>`
                )
                .join("")}
            ${summary}
            </entry>`
    })
    .join("\n")}
</feed>
`

    return feed
}

export async function makeAtomFeedFromDataInsights({
    dataInsights,
    htmlUrl = BAKED_BASE_URL,
    feedUrl = `${BAKED_BASE_URL}/atom.xml`,
}: {
    dataInsights: GdocDataInsight[]
    htmlUrl?: string
    feedUrl?: string
}) {
    return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
<title>Our World in Data - Data Insights</title>
<subtitle>Bite-sized insights on how the world is changing, written by our team</subtitle>
<id>${feedUrl}</id>
<link type="text/html" rel="alternate" href="${htmlUrl}"/>
<link type="application/atom+xml" rel="self" href="${feedUrl}"/>
<updated>${dataInsights[0].publishedAt?.toISOString()}</updated>
${dataInsights
    .map((post) => {
        const postUrl = `${BAKED_BASE_URL}/data-insights/${post.slug}`
        const content = ReactDOMServer.renderToStaticMarkup(
            <AttachmentsContext.Provider
                value={{
                    linkedAuthors: _.get(post, "linkedAuthors", []),
                    linkedDocuments: _.get(post, "linkedDocuments", {}),
                    imageMetadata: _.get(post, "imageMetadata", {}),
                    linkedCharts: _.get(post, "linkedCharts", {}),
                    linkedIndicators: _.get(post, "linkedIndicators", {}),
                    latestDataInsights: _.get(post, "latestDataInsights", []),
                    homepageMetadata: _.get(post, "homepageMetadata", {}),
                    latestWorkLinks: _.get(post, "latestWorkLinks", []),
                    linkedNarrativeCharts: _.get(
                        post,
                        "linkedNarrativeCharts",
                        {}
                    ),
                    linkedStaticViz: _.get(post, "linkedStaticViz", {}),
                    // lodash doesn't use fallback when value is null
                    tags: post.tags ?? [],
                }}
            >
                <AtomArticleBlocks blocks={post.content.body} />
            </AttachmentsContext.Provider>
        )

        return `<entry>
            <title><![CDATA[${post.content.title}]]></title>
            <id>${postUrl}</id>
            <link rel="alternate" href="${postUrl}"/>
            <published>${post.publishedAt?.toISOString()}</published>
            <updated>${post.updatedAt?.toISOString()}</updated>
            ${post.content.authors
                .map(
                    (author: string) =>
                        `<author><name>${author}</name></author>`
                )
                .join("")}
            <content type="html"><![CDATA[${content}]]></content>
            </entry>`
    })
    .join("\n")}
</feed>`
}

export const feedbackPage = () =>
    renderToHtmlPage(<FeedbackPage baseUrl={BAKED_BASE_URL} />)

export const renderExplorerIndexPage = async (
    knex: KnexReadonlyTransaction
): Promise<string> => {
    // Lists the multi-dim data pages that present themselves as data explorers.
    // They live at their regular /grapher URLs. Those tagged "Unlisted" are
    // left out.
    const multiDims = await getAllPublishedMultiDimDataPages(knex)
    const items: ExplorerIndexItem[] = multiDims.flatMap(({ slug, config }) => {
        if (!isMultiDimDataExplorer(config)) return []
        if (config.topicTags?.includes(UNLISTED_TAG_NAME)) return []
        return {
            slug,
            title: config.title.title,
            subtitle: config.presentation.explorerSubtitle ?? "",
            href: `${BAKED_GRAPHER_URL}/${slug}`,
            thumbnailUrl: `${GRAPHER_DYNAMIC_THUMBNAIL_URL}/${slug}.png`,
        }
    })

    items.sort((a, b) => a.title.localeCompare(b.title))

    return renderToHtmlPage(
        <ExplorerIndexPage baseUrl={BAKED_BASE_URL} items={items} />
    )
}

/**
 * Renders the page of a dataset from the page files the ETL
 * publishes for it, with the charts that use its indicators. Returns undefined
 * if the dataset has no page files.
 */
export const renderDatasetPage = async (
    knex: KnexReadonlyTransaction,
    namespace: string,
    shortName: string
): Promise<string | undefined> => {
    // Both end up in the URL the files are fetched from
    const isValidPart = (part: string): boolean => /^[\w-]+$/.test(part)
    if (!isValidPart(namespace) || !isValidPart(shortName)) return undefined

    const files = await fetchDatasetPageFiles(namespace, shortName)
    if (!files) return undefined
    const chartLookups: DatasetPageChartLookup[] = []
    for (const filesTable of files.tables) {
        const catalogPathsByColumn = getColumnCatalogPaths(
            files.manifest.catalog_path,
            filesTable.manifestTable,
            filesTable.codebook.map((row) => row.column)
        )
        chartLookups.push(
            await getChartsForDatasetPageTable(knex, catalogPathsByColumn)
        )
    }
    // The articles and topic pages that embed the charts of any of the tables
    const relatedPages = await getPagesEmbeddingCharts(knex, {
        charts: chartLookups.flatMap((lookup) => lookup.charts),
        multiDims: chartLookups.flatMap((lookup) => lookup.multiDims),
    })
    const dataset = makeDatasetPageData(
        files,
        chartLookups,
        makeRelatedResearch(relatedPages, BAKED_BASE_URL)
    )
    // The owners and their photos, for the byline
    const linkedAuthors = await getLinkedAuthorsForOwners(
        knex,
        dataset.managedBy
    )
    // The owners' photos and the related research thumbnails
    const imageMetadata = await getImageMetadataByFilenames(
        knex,
        _.uniq([
            ...linkedAuthors.flatMap((author) => author.featuredImage ?? []),
            ...relatedPages.flatMap((page) => page.featuredImage ?? []),
        ])
    )
    return renderToHtmlPage(
        <DatasetPage
            dataset={dataset}
            linkedAuthors={linkedAuthors}
            imageMetadata={imageMetadata}
            baseUrl={BAKED_BASE_URL}
        />
    )
}

export const renderSubscribePage = (): string => {
    if (!FEATURE_FLAGS.includes(Features.EmailNotifications)) {
        return renderToHtmlPage(<OldSubscribePage baseUrl={BAKED_BASE_URL} />)
    }
    return renderToHtmlPage(<SubscribePage baseUrl={BAKED_BASE_URL} />)
}

export const renderEmailNotificationsPreferencesPage = (): string =>
    renderToHtmlPage(
        <EmailNotificationsPreferencesPage baseUrl={BAKED_BASE_URL} />
    )

export const renderSlideshowPage = async (
    slideshow: {
        title: string
        slug: string
        config: {
            slides: Slide[]
            authors?: string
            interactiveCharts?: boolean
        }
    },
    imageMetadata: Record<string, ImageMetadata>,
    linkedAuthors: LinkedAuthor[] = [],
    chartResolutions: Record<string, ResolvedSlideChartInfo> = {}
) => {
    return renderToHtmlPage(
        <SlideshowPage
            baseUrl={BAKED_BASE_URL}
            title={slideshow.title}
            slug={slideshow.slug}
            authors={slideshow.config.authors}
            linkedAuthors={linkedAuthors}
            slides={slideshow.config.slides}
            imageMetadata={imageMetadata}
            chartResolutions={chartResolutions}
            interactiveCharts={slideshow.config.interactiveCharts}
        />
    )
}
