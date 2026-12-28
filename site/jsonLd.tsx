import {
    DataPageDataV2,
    GrapherInterface,
    OwidGdocType,
    serializeJSONForInlineScript,
    spansToUnformattedPlainText,
} from "@ourworldindata/utils"
import {
    CHART_LICENSES,
    DEFAULT_CHART_LICENSE,
    OwidGdocAuthorInterface,
    OwidGdocDataInsightInterface,
    OwidGdocPostInterface,
    OwidGdocProfileInterface,
} from "@ourworldindata/types"
import { getCanonicalUrl } from "@ourworldindata/components"
import type {
    Article,
    ImageObject,
    Organization,
    Person,
    ProfilePage,
    Thing,
    WebPage,
    WithContext,
} from "schema-dts"
import {
    makeJsonLdOwidOrganization,
    makeJsonLdGrapherCreditText,
} from "./jsonLdHelpers.js"

function JsonLdScript({ data }: { data: WithContext<Thing> }) {
    return (
        <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
                __html: serializeJSONForInlineScript(data),
            }}
        />
    )
}

type JsonLdAuthor = Person | Organization

function makeJsonLdAuthors(
    baseUrl: string,
    gdoc:
        | OwidGdocPostInterface
        | OwidGdocProfileInterface
        | OwidGdocDataInsightInterface
): JsonLdAuthor[] {
    return gdoc.content.authors.map((gdocAuthor) => {
        if (gdocAuthor.toLowerCase().includes("our world in data")) {
            return makeJsonLdOwidOrganization(baseUrl)
        }
        const author: Person = {
            "@type": "Person",
            name: gdocAuthor,
        }
        const linkedAuthor = gdoc.linkedAuthors?.find(
            (linkedAuthor) => linkedAuthor.name === gdocAuthor
        )
        // URLs serve as unique IDs for authors, so we don't use the team page
        // URL for authors, who don't have their own page.
        if (linkedAuthor?.slug) {
            author.url = getCanonicalUrl(baseUrl, {
                slug: linkedAuthor.slug,
                content: { type: OwidGdocType.Author },
            })
        }
        return author
    })
}

export function JsonLdDataPage({
    baseUrl,
    grapher,
    datapageData,
    canonicalUrl,
    imageUrl,
    pageProducers,
}: {
    baseUrl: string
    grapher: GrapherInterface | undefined
    datapageData?: DataPageDataV2
    canonicalUrl: string
    imageUrl?: string
    /** See makeJsonLdGrapherCreditText */
    pageProducers?: string[]
}) {
    const image: ImageObject | undefined = imageUrl
        ? {
              "@type": "ImageObject",
              contentUrl: imageUrl,
              creator: makeJsonLdOwidOrganization(baseUrl),
              creditText: makeJsonLdGrapherCreditText(
                  grapher,
                  datapageData,
                  pageProducers
              ),
              copyrightNotice: "Our World in Data",
              license:
                  CHART_LICENSES[grapher?.license ?? DEFAULT_CHART_LICENSE].url,
              acquireLicensePage: `${baseUrl}/faqs#can-i-reuse-or-republish-your-charts`,
          }
        : undefined

    const data: WithContext<WebPage> = {
        "@context": "https://schema.org",
        "@type": "WebPage",
        url: canonicalUrl,
        image,
    }

    return <JsonLdScript data={data} />
}

export function JsonLdArticle({
    gdoc,
    baseUrl,
    imageUrl,
    description,
    canonicalUrl,
}: {
    gdoc:
        | OwidGdocPostInterface
        | OwidGdocProfileInterface
        | OwidGdocDataInsightInterface
    baseUrl: string
    imageUrl?: string
    description?: string
    canonicalUrl: string
}) {
    const data: WithContext<Article> = {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: gdoc.content.title,
        description,
        image: imageUrl ? [imageUrl] : [],
        mainEntityOfPage: {
            "@type": "WebPage",
            "@id": canonicalUrl,
        },
        // NOTE: We don't set dateModified. We have gdoc.updatedAt, but that's
        // not correct because the semantics of these fields is different.
        // gdoc.updatedAt is the time the gdoc row was updated in the database,
        // even if the content hasn't changed and can be even earlier than
        // gdoc.publishedAt for articles scheduled for publication into the
        // future. Emitting unreliable dates is worse than emitting none: if
        // Google notices they don't match actual content changes, it can
        // start distrusting our dates altogether. If we ever want
        // dateModified, the right fix is a contentUpdatedAt column on
        // posts_gdocs that's only bumped on ingest when the content actually
        // changed (e.g. when revisionId differs), backfilled to publishedAt.
        datePublished: gdoc.publishedAt?.toISOString(),
        author: makeJsonLdAuthors(baseUrl, gdoc),
        publisher: makeJsonLdOwidOrganization(baseUrl),
    }
    return <JsonLdScript data={data} />
}

export function JsonLdProfilePage({
    gdoc,
    baseUrl,
    imageUrl,
}: {
    gdoc: OwidGdocAuthorInterface
    baseUrl: string
    imageUrl?: string
}) {
    const mainAuthorId = `#${gdoc.slug}`
    const data: WithContext<ProfilePage> = {
        "@context": "https://schema.org",
        "@type": "ProfilePage",
        // NOTE: We don't set dateModified. We have gdoc.updatedAt, but that's
        // not correct because the semantics of these fields is different.
        // gdoc.updatedAt is the time the gdoc row was updated in the database,
        // even if the content hasn't changed and can be even earlier than
        // gdoc.publishedAt for articles scheduled for publication into the
        // future.
        dateCreated: gdoc.publishedAt?.toISOString(),
        mainEntity: {
            "@id": mainAuthorId,
            "@type": "Person",
            name: gdoc.content.title,
            jobTitle: gdoc.content.role,
            description: gdoc.content.bio
                ?.map((block) => spansToUnformattedPlainText(block.value))
                .join(" "),
            image: imageUrl,
            url: getCanonicalUrl(baseUrl, gdoc),
        },
        hasPart: gdoc.latestWorkLinks?.slice(0, 10).map((work) => {
            return {
                "@type": "Article",
                headline: work.title,
                url: getCanonicalUrl(baseUrl, {
                    slug: work.slug,
                    content: { type: OwidGdocType.Article },
                }),
                datePublished: work.publishedAt,
                author: { "@id": mainAuthorId },
            }
        }),
    }
    return <JsonLdScript data={data} />
}
