import { encodeXML } from "entities"
import {
    BAKED_BASE_URL,
    BAKED_GRAPHER_URL,
} from "../settings/serverSettings.js"
import {
    dayjs,
    getEntitiesForProfile,
    multiDimDimensionsToViewQueryStr,
} from "@ourworldindata/utils"
import {
    DbPlainChart,
    DbPlainSlideshow,
    DbRawPostGdoc,
    OwidGdocType,
    SlideshowsTableName,
} from "@ourworldindata/types"
import {
    EXPLORERS_ROUTE_FOLDER,
    ExplorerProgram,
} from "@ourworldindata/explorer"
import * as db from "../db/db.js"
import urljoin from "url-join"
import { ExplorerAdminServer } from "../explorerAdminServer/ExplorerAdminServer.js"
import { getAllPublishedMultiDimDataPages } from "../db/model/MultiDimDataPage.js"

import { getMinimalAuthors } from "../db/model/Gdoc/GdocAuthor.js"
import {
    GdocProfile,
    getSlugForProfileEntity,
} from "../db/model/Gdoc/GdocProfile.js"
import { getCanonicalUrl } from "@ourworldindata/components"
import { gdocFromJSON } from "../db/model/Gdoc/GdocFactory.js"
import { SEARCH_BASE_PATH } from "../site/search/searchUtils.js"
import {
    fetchDatasetPageList,
    getDatasetPageSlug,
    type DatasetPageListEntry,
} from "./datasetPage/datasetPageFiles.js"
import { formatVersionDate } from "./datasetPage/datasetPageMapping.js"
import { logErrorAndMaybeCaptureInSentry } from "../serverUtils/errorLog.js"

interface SitemapUrl {
    loc: string
    lastmod?: string
}

const xmlify = (url: SitemapUrl) => {
    const escapedUrl = encodeXML(url.loc)

    if (url.lastmod)
        return `    <url>
        <loc>${escapedUrl}</loc>
        <lastmod>${url.lastmod}</lastmod>
    </url>`

    return `    <url>
        <loc>${escapedUrl}</loc>
    </url>`
}

const explorerToSitemapUrl = (program: ExplorerProgram): SitemapUrl => {
    const url = `${BAKED_BASE_URL}/${EXPLORERS_ROUTE_FOLDER}/${program.slug}`
    const lastmod = program.lastCommit?.date
        ? dayjs(program.lastCommit.date).format("YYYY-MM-DD")
        : undefined

    return {
        loc: url,
        lastmod,
    }
}

async function getPublishedGdocPosts(knex: db.KnexReadonlyTransaction) {
    return db.knexRaw<DbRawPostGdoc>(
        knex,
        `-- sql
        SELECT
        slug,
        updatedAt
    FROM
        posts_gdocs
    WHERE
        published = 1
        AND type IN (:types)
        AND publishedAt <= NOW()
    ORDER BY publishedAt DESC`,
        {
            types: [
                OwidGdocType.Article,
                OwidGdocType.LinearTopicPage,
                OwidGdocType.TopicPage,
                OwidGdocType.AboutPage,
                OwidGdocType.FeaturedViz,
            ],
        }
    )
}

export const makeSitemap = async (
    explorerAdminServer: ExplorerAdminServer,
    knex: db.KnexReadonlyTransaction
) => {
    const gdocPosts = await getPublishedGdocPosts(knex)
    const authorPages = await getMinimalAuthors(knex)
    const profileTemplates = (await db
        .getPublishedGdocsWithTags(knex, [OwidGdocType.Profile])
        .then((gdocs) => gdocs.map(gdocFromJSON))) as GdocProfile[]

    const publishedDataInsights = await db.getPublishedDataInsights(knex)

    const charts = await db.knexRaw<
        Pick<DbPlainChart, "updatedAt"> & { slug: string }
    >(
        knex,
        `-- sql
            SELECT c.updatedAt, cc.slug
            FROM charts c
            JOIN chart_configs cc ON cc.id = c.configId
            WHERE
                cc.config->"$.isPublished" = true
        `
    )

    const STATIC_PAGES = [
        "/explorers",
        SEARCH_BASE_PATH,
        "/donate",
        "/subscribe",
    ]

    const explorers = await explorerAdminServer.getAllPublishedExplorers(knex)
    const multiDims = await getAllPublishedMultiDimDataPages(knex)
    const slideshows = await knex<DbPlainSlideshow>(SlideshowsTableName)
        .select("slug", "updatedAt")
        .where("isPublished", 1)

    // Like the bake step, leave the dataset pages out rather than fail if the
    // ETL's list of them can't be read
    let datasetPages: DatasetPageListEntry[] = []
    try {
        datasetPages = await fetchDatasetPageList()
    } catch (e) {
        await logErrorAndMaybeCaptureInSentry(
            new Error(`Error reading the list of dataset pages: ${e}`)
        )
    }

    const profileUrls = profileTemplates.flatMap((profileTemplate) => {
        const lastmod = profileTemplate.updatedAt
            ? dayjs(profileTemplate.updatedAt).format("YYYY-MM-DD")
            : undefined

        return getEntitiesForProfile(
            profileTemplate.content.scope,
            profileTemplate.content.exclude
        ).map((entity) => ({
            loc: getCanonicalUrl(BAKED_BASE_URL, {
                slug: getSlugForProfileEntity(profileTemplate, entity),
                content: { type: OwidGdocType.Profile },
            }),
            lastmod,
        }))
    })

    const urls: SitemapUrl[] = STATIC_PAGES.map((path) => ({
        loc: urljoin(BAKED_BASE_URL, path),
    }))
        .concat(
            gdocPosts.map((p) => ({
                loc: urljoin(BAKED_BASE_URL, p.slug),
                lastmod: dayjs(p.updatedAt).format("YYYY-MM-DD"),
            }))
        )
        .concat(
            publishedDataInsights.map((d) => ({
                loc: urljoin(BAKED_BASE_URL, "data-insights", d.slug),
                lastmod: dayjs(d.updatedAt).format("YYYY-MM-DD"),
            }))
        )
        .concat(
            charts.map((c) => ({
                loc: urljoin(BAKED_GRAPHER_URL, c.slug),
                lastmod: dayjs(c.updatedAt).format("YYYY-MM-DD"),
            }))
        )
        .concat(explorers.map(explorerToSitemapUrl))
        .concat(
            multiDims.flatMap((multiDim) => {
                const lastmod = dayjs(multiDim.updatedAt).format("YYYY-MM-DD")

                const { slug, config } = multiDim
                if (!slug) return []

                const mdimEntry: SitemapUrl = {
                    loc: urljoin(BAKED_GRAPHER_URL, slug),
                    lastmod,
                }
                const individualViews = config.views.map((view) => ({
                    loc: urljoin(
                        BAKED_GRAPHER_URL,
                        `${slug}?${multiDimDimensionsToViewQueryStr(view.dimensions)}`
                    ),
                    lastmod,
                }))
                return [mdimEntry, ...individualViews]
            })
        )
        .concat(
            authorPages.map((a) => ({
                loc: urljoin(BAKED_BASE_URL, "team", a.slug),
                lastmod: dayjs(a.updatedAt).format("YYYY-MM-DD"),
            }))
        )
        .concat(profileUrls)
        .concat(
            slideshows.map((s) => ({
                loc: urljoin(BAKED_BASE_URL, "slideshows", s.slug),
                lastmod: dayjs(s.updatedAt).format("YYYY-MM-DD"),
            }))
        )
        .concat(
            datasetPages.map(({ key, version }) => ({
                loc: urljoin(
                    BAKED_BASE_URL,
                    "datasets",
                    getDatasetPageSlug(key)
                ),
                // A version like "latest" says nothing about when it changed
                lastmod: formatVersionDate(version) ? version : undefined,
            }))
        )

    const sitemap = `<?xml version="1.0" encoding="utf-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => xmlify(url)).join("\n")}
</urlset>`

    return sitemap
}
