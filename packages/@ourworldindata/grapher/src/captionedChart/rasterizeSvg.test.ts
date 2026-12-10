/**
 * @vitest-environment happy-dom
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
    EMBEDDED_FONTS_CSS,
    rasterizeSvg,
    resetEmbeddedFontsCache,
} from "./rasterizeSvg"

describe(rasterizeSvg, () => {
    let toDataURLSpy: ReturnType<typeof vi.spyOn>
    let toBlobSpy: ReturnType<typeof vi.spyOn>

    beforeEach(() => {
        resetEmbeddedFontsCache()
        const whitePixels = new Uint8ClampedArray(10 * 10 * 4).fill(255)
        vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
            imageSmoothingEnabled: true,
            setTransform: vi.fn(),
            drawImage: vi.fn(),
            getImageData: (): { data: Uint8ClampedArray } => ({
                data: whitePixels,
            }),
        } as unknown as CanvasRenderingContext2D)
        toDataURLSpy = vi
            .spyOn(HTMLCanvasElement.prototype, "toDataURL")
            .mockReturnValue("data:image/png;base64,unused")
        toBlobSpy = vi
            .spyOn(HTMLCanvasElement.prototype, "toBlob")
            .mockImplementation((callback: BlobCallback, type?: string) => {
                callback(new Blob(["png"], { type: type ?? "image/png" }))
            })

        vi.stubGlobal(
            "Image",
            class MockImage {
                onload: (() => void) | null = null
                onerror: ((err: unknown) => void) | null = null
                set src(_value: string) {
                    queueMicrotask(() => this.onload?.())
                }
            }
        )
    })

    afterEach(() => {
        resetEmbeddedFontsCache()
        vi.restoreAllMocks()
        vi.unstubAllGlobals()
    })

    it("caches embedded fonts across calls so repeat renders only fetch once", async () => {
        const fetchMock = vi.fn().mockResolvedValue({
            ok: true,
            text: () => Promise.resolve("@font-face { font-family: Lato; }"),
        })
        vi.stubGlobal("fetch", fetchMock)

        const svg =
            '<svg xmlns="http://www.w3.org/2000/svg"><style>@import url(https://example.com/fonts.css)</style></svg>'

        await rasterizeSvg(svg, 400, 300)
        await rasterizeSvg(svg, 400, 300)

        expect(fetchMock).toHaveBeenCalledOnce()
        expect(fetchMock).toHaveBeenCalledWith(EMBEDDED_FONTS_CSS)
    })

    it("does not cache a failed font fetch so a later render can retry", async () => {
        const consoleErrorSpy = vi
            .spyOn(console, "error")
            .mockImplementation(() => undefined)
        const fetchMock = vi
            .fn()
            .mockRejectedValueOnce(new Error("network down"))
            .mockResolvedValueOnce({
                ok: true,
                text: () =>
                    Promise.resolve("@font-face { font-family: Lato; }"),
            })
        vi.stubGlobal("fetch", fetchMock)

        const svg = '<svg xmlns="http://www.w3.org/2000/svg"></svg>'

        await rasterizeSvg(svg, 400, 300)
        await rasterizeSvg(svg, 400, 300)
        await rasterizeSvg(svg, 400, 300)

        expect(fetchMock).toHaveBeenCalledTimes(2)
        expect(consoleErrorSpy).toHaveBeenCalledOnce()
    })

    it("encodes PNG once via toBlob without calling toDataURL and returns pure blobs", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn().mockResolvedValue({
                ok: true,
                text: () => Promise.resolve(""),
            })
        )

        const exported = await rasterizeSvg(
            '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
            400,
            300,
            "image/png"
        )

        expect(toDataURLSpy).not.toHaveBeenCalled()
        expect(toBlobSpy).toHaveBeenCalledOnce()
        expect(toBlobSpy.mock.calls[0][1]).toBe("image/png")
        expect(exported.blob.type).toBe("image/png")
        expect(exported.svgBlob.type).toContain("image/svg+xml")
    })
})
