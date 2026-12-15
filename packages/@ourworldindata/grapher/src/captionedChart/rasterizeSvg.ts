import { Bounds, sleep } from "@ourworldindata/utils"

export const EMBEDDED_FONTS_CSS = "/fonts/embedded.css"
export const IMPORT_FONTS_REGEX = /@import url\([^)]*?fonts\.css\)/

const RASTER_DENSITY = 4 // overscaling factor for bitmap generation

export interface GrapherExport {
    blob: Blob
    svgBlob: Blob
    width: number
    height: number
}

export interface GrapherRasterizeOptions {
    includeDetails: boolean
    bounds?: Bounds
    isWikimediaExport?: boolean
}

export type GrapherRasterizeFn = (
    options: GrapherRasterizeOptions
) => Promise<GrapherExport>

// Cache the fetched and preloaded embedded-fonts stylesheet across exports so
// repeat screenshots/downloads don't re-fetch CSS or re-run the canvas
// font-polling loop.
let embeddedFontsPromise: Promise<string> | undefined

export const resetEmbeddedFontsCache = (): void => {
    embeddedFontsPromise = undefined
}

const loadEmbeddedFonts = (): Promise<string> => {
    if (embeddedFontsPromise) return embeddedFontsPromise

    const pending = fetch(EMBEDDED_FONTS_CSS)
        .then(async (response) => {
            if (!response.ok) {
                throw new Error(
                    `Failed to fetch embedded fonts (${response.status})`
                )
            }
            const css = await response.text()
            const didPreload = await preloadFonts(css)
            if (!didPreload) {
                if (embeddedFontsPromise === pending)
                    embeddedFontsPromise = undefined
                return ""
            }
            return css
        })
        .catch((err) => {
            console.error(err)
            if (embeddedFontsPromise === pending)
                embeddedFontsPromise = undefined
            return ""
        })

    embeddedFontsPromise = pending
    return pending
}

const preloadFonts = async (embeddedFonts: string): Promise<boolean> => {
    // Even though the font data is inlined in the font-face definitions, the browser may not
    // have fully loaded the fonts by the time it tries to render to canvas (in which case any
    // text drawn in non-loaded fonts will simply be invisible). This method will block rendering
    // for up to ~3.25s (with decelerating polling) or until it verifies that all the fonts in
    // the `faces` array are ready for use, whichever comes first.
    const MAX_RETRIES = 10,
        RETRY_DELAY_MS = 100

    const faces = [
        { font: "40px Lato", offset: 17 },
        { font: "bold 40px Lato", offset: 17 },
        { font: "600 75px 'Playfair Display'", offset: 27 },
    ]

    const canvas = document.createElement("canvas")

    for (let retry = 0; retry < MAX_RETRIES; retry++) {
        const ctx = canvas.getContext("2d", {
            alpha: false,
            willReadFrequently: true, // optimizes frequent calls to `getImageData` below
        })!
        const outcomes: boolean[] = []

        for (const { font, offset } of faces) {
            // draw a bullet character that's big enough to fill the entire 10×10 canvas
            const testSvg = `<svg xmlns="http://www.w3.org/2000/svg" version="1.1" style="font:${font};" width="10" height="10" viewBox="0 0 10 10">
                     <defs><style>${embeddedFonts}</style></defs>
                     <text x="5.0" y="${offset}.0" text-anchor="middle" fill="white">•</text>
                     </svg>`
            const testImage = await imageFromUrl(svgToDataUrl(testSvg))

            canvas.width = 10
            canvas.height = 10
            ctx.drawImage(testImage, 0, 0)

            // ensure that all the pixels have been painted opaque white; if the font hasn't loaded yet,
            // nothing will be drawn and the pixels will all be transparent black
            const pixels = ctx.getImageData(0, 0, 10, 10)?.data ?? [],
                didDraw = pixels.length && pixels.every((ch) => ch === 255)
            outcomes.push(!!didDraw)
        }

        // check that all the fonts rendered correctly and exit if so
        if (outcomes.every((result) => result)) return true

        // otherwise, keep retrying until we reach the time limit
        console.warn(
            "preloading fonts...",
            faces.filter((_f, i) => !outcomes[i]).map((f) => f.font)
        )
        await sleep(RETRY_DELAY_MS + (retry * RETRY_DELAY_MS) / 2)
    }

    // if the function didn't return from within the loop, the embedded fonts aren't usable
    // so don't try to insert them when rendering the chart
    return false
}

export async function rasterizeSvg(
    svg: string,
    width: number,
    height: number,
    format = "image/png"
): Promise<GrapherExport> {
    const embeddedFonts = await loadEmbeddedFonts()
    const canvas = document.createElement("canvas")
    const ctx = canvas.getContext("2d", { alpha: false })!

    // create an Image object using the chart's svg, but with embedded fonts swapped in for
    // its external `fonts.css` stylesheet
    const svgImage = await imageFromUrl(
        svgToDataUrl(svg.replace(IMPORT_FONTS_REGEX, embeddedFonts))
    )

    // render the bitmap version
    canvas.width = width * RASTER_DENSITY
    canvas.height = height * RASTER_DENSITY
    ctx.imageSmoothingEnabled = false
    ctx.setTransform(RASTER_DENSITY, 0, 0, RASTER_DENSITY, 0, 0)
    ctx.drawImage(svgImage, 0, 0)

    const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" })

    return new Promise((res, rej) => {
        try {
            canvas.toBlob((blob) => {
                if (!blob) {
                    rej(new Error("Failed to generate bitmap blob"))
                    return
                }
                res({ blob, svgBlob, width, height })
            }, format)
        } catch (err) {
            rej(err)
        }
    })
}

const svgToDataUrl = (svg: string): string =>
    `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

const imageFromUrl = (url: string): Promise<HTMLImageElement> =>
    new Promise((res, rej) => {
        const image = new Image()
        image.onload = (): void => res(image)
        image.onerror = rej
        image.src = url
    })
