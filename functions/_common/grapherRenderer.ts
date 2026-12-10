import { newContext, type Context } from "resvg-wasm"
import { TimeLogger } from "./timeLogger.js"
import { png } from "itty-router"

// these are regular .ttf files, but cloudflare needs the .bin extension to serve them correctly
import LatoRegular from "../_common/fonts/LatoLatin-Regular.ttf.bin"
import LatoMedium from "../_common/fonts/LatoLatin-Medium.ttf.bin"
import LatoItalic from "../_common/fonts/LatoLatin-Italic.ttf.bin"
import LatoBold from "../_common/fonts/LatoLatin-Bold.ttf.bin"
import PlayfairSemiBold from "../_common/fonts/PlayfairDisplayLatin-SemiBold.ttf.bin"
import { Env } from "./env.js"
import {
    getDataApiUrl,
    GrapherIdentifier,
    initGrapher,
} from "./grapherTools.js"
import { type DetailDictionary, GRAPHER_TAB_NAMES } from "@ourworldindata/types"
import {
    fetchInputTableForConfig,
    type ImageRequest,
} from "@ourworldindata/grapher"
import { type ImageLayout, resolveImageLayout } from "./imageLayout.js"
import ReactDOMServer from "react-dom/server"

declare global {
    var window: any
}

const DODS_PATH = "/dods.json"

// dods.json is baked with the site and served via the deployment's ASSETS
// binding, which is immutable per deploy (and every bake creates a new Pages
// deploy with fresh isolates), so fetching it once per isolate always matches
// the deploy. A failed fetch isn't cached, so the next request retries.
let dodsPromise: Promise<DetailDictionary> | undefined

function getDods(env: Env): Promise<DetailDictionary> {
    dodsPromise ??= env.ASSETS.fetch(new URL(DODS_PATH, env.url))
        .then((response) => {
            if (!response.ok)
                throw new Error(
                    `Fetching ${DODS_PATH} failed: ${response.status}`
                )
            return response.json<DetailDictionary>()
        })
        .catch((error) => {
            dodsPromise = undefined
            throw error
        })
    return dodsPromise
}

async function fetchAndRenderGrapherToSvg(
    identifier: GrapherIdentifier,
    imageRequest: ImageRequest,
    searchParams: URLSearchParams,
    env: Env
) {
    const grapherLogger = new TimeLogger("grapher")
    const { grapher } = await initGrapher(
        identifier,
        imageRequest,
        searchParams,
        env
    )

    // Prefer to render the default tab rather than an empty table
    if (grapher.grapherState.activeTab === GRAPHER_TAB_NAMES.Table) {
        grapher.grapherState.resetToDefaultTab()
    }

    grapherLogger.log("initGrapher")
    const fetchTablePromise = fetchInputTableForConfig({
        dimensions: grapher.grapherState.dimensionConfigs,
        selectedEntityColors: grapher.grapherState.selectedEntityColors,
        dataApiUrl: getDataApiUrl(env),
    })

    let fetchDodsPromise: Promise<void> | undefined
    if (
        grapher.grapherState.shouldIncludeDetailsInStaticExport &&
        grapher.grapherState.detailsOrderedByReference.length
    ) {
        fetchDodsPromise = getDods(env).then((details) => {
            globalThis.window = { details }
        })
    }

    const inputTable = await fetchTablePromise // Run these (potentially) two fetches in parallel
    await fetchDodsPromise
    grapherLogger.log("fetchDataAndDods")

    if (inputTable) grapher.grapherState.inputTable = inputTable

    const svg = await grapher.grapherState.generateStaticSvg(
        ReactDOMServer.renderToStaticMarkup
    )
    grapherLogger.log("generateStaticSvg")

    return svg
}

export const fetchAndRenderGrapher = async (
    id: GrapherIdentifier,
    imageRequest: ImageRequest,
    searchParams: URLSearchParams,
    outType: "png" | "svg",
    env: Env
) => {
    console.log("Rendering", id.id, outType, imageRequest)
    const svg = await fetchAndRenderGrapherToSvg(
        id,
        imageRequest,
        searchParams,
        env
    )
    console.log("fetched svg")

    switch (outType) {
        case "png":
            return png(
                await renderSvgToPng(svg, resolveImageLayout(imageRequest))
            )
        case "svg":
            return new Response(svg, {
                headers: {
                    "Content-Type": "image/svg+xml",
                },
            })
    }
}

let resvgContext: Promise<Context> | undefined

function getResvgContext(): Promise<Context> {
    resvgContext ??= newContext().then((context) => {
        for (const fontData of [
            LatoRegular,
            LatoMedium,
            LatoItalic,
            LatoBold,
            PlayfairSemiBold,
        ]) {
            context.registerFontData(new Uint8Array(fontData))
        }
        return context
    })
    return resvgContext
}

export async function renderSvgToPng(svg: string, layout: ImageLayout) {
    const context = await getResvgContext()

    // resvg-wasm only takes a scale factor, so compute it such that the
    // resulting png is layout.pngWidth pixels wide
    const scale = layout.pngWidth / layout.svgWidth

    const pngLogger = new TimeLogger("png")
    const pngData = context.render(svg, scale)
    if (!pngData) throw new Error("Failed to render SVG to PNG")
    pngLogger.log("svg2png")
    return pngData
}
