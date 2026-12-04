import { Env, extensions, Etag } from "../_common/env.js"
import {
    fetchCsvForGrapher,
    fetchDataValuesForGrapher,
    fetchMarkdownForGrapher,
    fetchMetadataForGrapher,
    fetchReadmeForGrapher,
    fetchSearchResultDataForGrapher,
    fetchZipForGrapher,
} from "../_common/downloadFunctions.js"
import { handleThumbnailRequest } from "../_common/reusableHandlers.js"
import { prefersMarkdown } from "../_common/pageMarkdownTools.js"
import {
    handlePageNotFound,
    getRedirectForUrl,
} from "../_common/redirectTools.js"
import {
    fetchUnparsedGrapherConfig,
    MultiDimCompanionLoader,
    rewriteMetaTags,
} from "../_common/grapherTools.js"
import {
    MULTI_DIM_COMPANION_FILE_SUFFIX,
    MultiDimPageCompanion,
} from "@ourworldindata/types"
import { StatusError, error } from "itty-router"
import { errorToResponse } from "../_common/errorHandling.js"
import { createRouter } from "../_common/router.js"
import { grapherNotFound } from "../_common/grapherNotFound.js"

const router = createRouter<
    [URL, Env, Etag, EventContext<unknown, any, Record<string, unknown>>]
>({
    catch: async (e, _request, url, env) => {
        // Only check _grapherRedirects.json for redirects if a 404 occurs.
        // Otherwise, skip the extra fetch in the happy path.
        if (e instanceof StatusError && e.status === 404) {
            console.log("Handling 404 for", url.pathname)
            const redirect = await getRedirectForUrl(env, url)
            return redirect || grapherNotFound(url, e.message)
        }
        return errorToResponse(e)
    },
})
router
    .get(
        `/grapher/:slug${extensions.configJson}`,
        async ({ params: { slug } }, { searchParams }, env, etag) =>
            handleConfigRequest(slug, searchParams, env, etag)
    )
    .get(
        `/grapher/:slug${extensions.png}`,
        async ({ params: { slug } }, { searchParams }, env, _etag, ctx) =>
            handleThumbnailRequest(
                { type: "slug", id: slug },
                searchParams,
                env,
                ctx,
                "png"
            )
    )
    .get(
        `/grapher/:slug${extensions.svg}`,
        async ({ params: { slug } }, { searchParams }, env, _etag, ctx) =>
            handleThumbnailRequest(
                { type: "slug", id: slug },
                searchParams,
                env,
                ctx,
                "svg"
            )
    )
    .get(
        `/grapher/:slug${extensions.csv}`,
        async ({ params: { slug } }, { searchParams }, env) =>
            fetchCsvForGrapher({ type: "slug", id: slug }, env, searchParams)
    )
    .get(
        `/grapher/:slug${extensions.metadata}`,
        async ({ params: { slug } }, { searchParams }, env) =>
            fetchMetadataForGrapher(
                { type: "slug", id: slug },
                env,
                searchParams
            )
    )
    .get(
        `/grapher/:slug${extensions.readme}`,
        async ({ params: { slug } }, { searchParams }, env) =>
            fetchReadmeForGrapher({ type: "slug", id: slug }, env, searchParams)
    )
    .get(
        `/grapher/:slug${extensions.zip}`,
        async ({ params: { slug } }, { searchParams }, env) =>
            fetchZipForGrapher({ type: "slug", id: slug }, env, searchParams)
    )
    // Declared after `.readme.md` so that route claims its own suffix first.
    .get(
        `/grapher/:slug${extensions.markdown}`,
        async ({ params: { slug } }, { searchParams }, env, _etag, ctx) =>
            fetchMarkdownForGrapher(
                { type: "slug", id: slug },
                env,
                searchParams,
                ctx
            )
    )
    .get(
        `/grapher/:slug${extensions.values}`,
        async ({ params: { slug } }, { searchParams }, env, _etag, ctx) =>
            fetchDataValuesForGrapher(
                { type: "slug", id: slug },
                env,
                searchParams,
                ctx
            )
    )
    .get(
        `/grapher/:slug${extensions.searchResult}`,
        async ({ params: { slug } }, { searchParams }, env, _etag, ctx) =>
            fetchSearchResultDataForGrapher(
                { type: "slug", id: slug },
                env,
                searchParams,
                ctx
            )
    )
    // The page URL itself serves the markdown document to clients that ask for
    // it (Claude Code's fetcher sends `Accept: text/markdown, text/html, */*`),
    // so agents get the numbers without knowing about the .md suffix. Both
    // variants vary on Accept so caches keep them apart.
    .get(
        "/grapher/:slug",
        async (request, { searchParams }, env, _etag, ctx) => {
            const { slug } = request.params
            if (prefersMarkdown(request.headers.get("accept"))) {
                try {
                    return withVaryAccept(
                        await fetchMarkdownForGrapher(
                            { type: "slug", id: slug },
                            env,
                            searchParams,
                            ctx
                        )
                    )
                } catch (e) {
                    // If the markdown can't be built, the page itself is still
                    // fine to serve; only a missing chart (404) should fall
                    // through to the redirect handling.
                    if (e instanceof StatusError && e.status === 404) throw e
                    console.error("Falling back to the HTML page", e)
                }
            }
            return withVaryAccept(
                await handleHtmlPageRequest(slug, searchParams, env)
            )
        }
    )
    .all("*", () => error(404, "Route not defined"))

export const onRequest: PagesFunction<Env> = async (context) => {
    const { request, env } = context
    const url = new URL(request.url)

    return router.fetch(
        request,
        url,
        { ...env, url },
        request.headers.get("if-none-match"),
        context
    )
}

/** Response headers are immutable on fetched responses, so copy before adding Vary. */
function withVaryAccept(response: Response): Response {
    const copy = new Response(response.body, response)
    const vary = copy.headers.get("vary")
    // Compare whole field names: "Accept-Encoding" is not "Accept".
    const varyFields = (vary ?? "")
        .split(",")
        .map((field) => field.trim().toLowerCase())
    if (!vary) copy.headers.set("vary", "Accept")
    else if (!varyFields.includes("accept") && !varyFields.includes("*"))
        copy.headers.set("vary", `${vary}, Accept`)
    return copy
}

async function handleHtmlPageRequest(
    slug: string,
    _searchParams: URLSearchParams,
    env: Env
) {
    const url = env.url

    // For local testing
    // const grapherPageResp = await fetch(
    //     `https://ourworldindata.org/grapher/${currentSlug}`,
    //     { redirect: "manual" }
    // )

    const grapherPageResp = await env.ASSETS.fetch(env.url, {
        redirect: "manual",
    })

    if (grapherPageResp.status === 404) {
        // grapherPageResp should be a static 404 HTML page.
        const notFound = await handlePageNotFound(env, grapherPageResp)
        // A dot in the slug means a data URL with an extension grapher
        // doesn't serve (/grapher/x.json), not a chart page: answer it like
        // the other data URLs, with the hint, instead of the HTML 404 page.
        if (notFound.status === 404 && slug.includes("."))
            return grapherNotFound(url)
        return notFound
    }

    // A non-200 status code is most likely a redirect (301 or 302), all of which we want to pass through as-is.
    // In the case of the redirect, the browser will then request the new URL which will again be handled by this worker.
    if (grapherPageResp.status !== 200) return grapherPageResp

    const openGraphThumbnailUrl = `/grapher/${slug}.png?imPreset=og${
        url.search ? "&" + url.search.slice(1) : ""
    }`
    const twitterThumbnailUrl = `/grapher/${slug}.png?imPreset=twitter${
        url.search ? "&" + url.search.slice(1) : ""
    }`

    // Every multi-dim page is baked with a companion file, so failing to load
    // it is an error; rewriteMetaTags reports it and falls back to the
    // generic page title.
    const loadMultiDimCompanion: MultiDimCompanionLoader = async () => {
        const resp = await env.ASSETS.fetch(
            new URL(`/grapher/${slug}${MULTI_DIM_COMPANION_FILE_SUFFIX}`, url)
        )
        if (resp.status !== 200) {
            throw new Error(
                `Failed to load companion file of multi-dim ${slug}: HTTP ${resp.status}`
            )
        }
        return await resp.json<MultiDimPageCompanion>()
    }

    return rewriteMetaTags(
        url,
        openGraphThumbnailUrl,
        twitterThumbnailUrl,
        grapherPageResp,
        loadMultiDimCompanion
    )
}

async function handleConfigRequest(
    slug: string,
    searchParams: URLSearchParams,
    env: Env,
    etag: string | undefined
) {
    const shouldCache = searchParams.get("nocache") === null
    console.log("Preparing json response for ", slug)

    const grapherPageResp = await fetchUnparsedGrapherConfig(
        { type: "slug", id: slug },
        env,
        etag
    )

    if (grapherPageResp.status === 304) {
        console.log("Returning 304 for ", slug)
        return new Response(null, { status: 304 })
    }

    if (grapherPageResp.status === 404) {
        throw new StatusError(404)
    }

    if (grapherPageResp.status !== 200) {
        console.log(
            "Returning non-200 config response for",
            slug,
            grapherPageResp.status
        )
        return new Response(grapherPageResp.body as any, {
            status: grapherPageResp.status,
            headers: {
                "Cache-Control": "no-cache",
                "Content-Type":
                    grapherPageResp.headers.get("Content-Type") ??
                    "application/json",
            },
        })
    }

    const cacheControl = shouldCache
        ? "s-maxage=300, max-age=0, must-revalidate"
        : "no-cache"

    //grapherPageResp.headers.set("Cache-Control", cacheControl)
    return new Response(grapherPageResp.body as any, {
        status: grapherPageResp.status,
        headers: {
            "Content-Type": "application/json",
            "Cache-Control": cacheControl,
            ETag: grapherPageResp.headers.get("ETag") ?? "",
        },
    })
}
