/**
 * @vitest-environment happy-dom
 */

import { afterEach, beforeEach, expect, it, describe, vi } from "vitest"
import { act, fireEvent, render, screen } from "@testing-library/react"
import * as React from "react"
import { observable, runInAction } from "mobx"
import {
    ScreenshotMenu,
    ScreenshotMenuManager,
    ScreenshotPreview,
} from "./ScreenshotMenu"
import { GrapherExport } from "../captionedChart/rasterizeSvg.js"
import {
    DEFAULT_GRAPHER_BOUNDS,
    DEFAULT_GRAPHER_BOUNDS_SQUARE,
} from "../core/GrapherConstants"

const COPY_LABEL = "Copy to clipboard"
const COPYING_LABEL = "Copying…"
const COPIED_LABEL = "Copied to clipboard"
const COPY_ERROR_LABEL = "Couldn't copy"
const DOWNLOAD_LABEL = "Download image"

describe("ScreenshotPreview buttons", () => {
    let resolveExport: (result: GrapherExport) => void
    let rejectExport: (err: Error) => void
    let clipboardWrite: ReturnType<typeof vi.fn>
    let rasterize: ReturnType<typeof vi.fn<ScreenshotMenuManager["rasterize"]>>

    const exportResult: GrapherExport = {
        blob: new Blob(["png"], { type: "image/png" }),
        svgBlob: new Blob(["svg"], { type: "image/svg+xml" }),
        width: 850,
        height: 600,
    }

    beforeEach(() => {
        vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] })
        clipboardWrite = vi.fn().mockResolvedValue(undefined)
        Object.defineProperty(navigator, "clipboard", {
            value: { write: clipboardWrite },
            configurable: true,
        })
        Object.defineProperty(navigator, "permissions", {
            value: { query: () => Promise.resolve({ state: "granted" }) },
            configurable: true,
        })
        vi.stubGlobal(
            "ClipboardItem",
            class {
                constructor(readonly items: Record<string, Promise<Blob>>) {}
            }
        )
        vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:png-preview")
        vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined)
    })

    afterEach(() => {
        vi.useRealTimers()
        vi.restoreAllMocks()
        vi.unstubAllGlobals()
    })

    function renderMenuWithPendingExport(
        initialExport?: GrapherExport
    ): ReturnType<typeof render> {
        rasterize = vi.fn<ScreenshotMenuManager["rasterize"]>(
            () =>
                new Promise((resolve, reject) => {
                    resolveExport = resolve
                    rejectExport = reject
                })
        )
        const manager: ScreenshotMenuManager = {
            displaySlug: "chart",
            rasterize,
            isPortrait: false,
            base: React.createRef<HTMLDivElement>(),
        }
        return render(
            <ScreenshotPreview
                manager={manager}
                initialExport={initialExport}
            />
        )
    }

    async function finishExport(): Promise<void> {
        await act(async () => resolveExport(exportResult))
    }

    function getButton(name: string): HTMLElement {
        return screen.getByRole("button", { name })
    }

    it("shows Copy enabled immediately while keeping Download disabled until the export resolves", async () => {
        renderMenuWithPendingExport()
        // Copy is rendered synchronously (no post-mount layout jump) and ready
        // to accept the pending promise, while Download waits for the blob.
        expect(getButton(COPY_LABEL)).toBeEnabled()
        expect(getButton(DOWNLOAD_LABEL)).toBeDisabled()

        await finishExport()
        expect(getButton(COPY_LABEL)).toBeEnabled()
        expect(getButton(DOWNLOAD_LABEL)).toBeEnabled()
    })

    it("writes to the clipboard within the click, even before the export finishes", async () => {
        let resolveClipboardWrite: () => void = () => undefined
        clipboardWrite.mockImplementation(
            () =>
                new Promise<void>((resolve) => {
                    resolveClipboardWrite = resolve
                })
        )
        renderMenuWithPendingExport()

        fireEvent.click(getButton(COPY_LABEL))

        expect(clipboardWrite).toHaveBeenCalledOnce()
        expect(getButton(COPYING_LABEL)).toBeDisabled()
        const [[item]] = clipboardWrite.mock.calls[0]

        await finishExport()
        await expect(item.items["image/png"]).resolves.toBe(exportResult.blob)

        await act(async () => resolveClipboardWrite())
        expect(getButton(COPIED_LABEL)).toBeInTheDocument()
    })

    it("reads Copied to clipboard after a copy, then reverts", async () => {
        renderMenuWithPendingExport()
        await finishExport()

        await act(async () => fireEvent.click(getButton(COPY_LABEL)))
        expect(getButton(COPIED_LABEL)).toBeInTheDocument()

        await act(async () => vi.advanceTimersByTime(2000))
        expect(getButton(COPY_LABEL)).toBeInTheDocument()
        expect(screen.queryByRole("button", { name: COPIED_LABEL })).toBeNull()
    })

    it("shows feedback when copying fails, then reverts", async () => {
        vi.spyOn(console, "error").mockImplementation(() => undefined)
        clipboardWrite.mockRejectedValueOnce(new Error("denied"))
        renderMenuWithPendingExport()
        await finishExport()

        await act(async () => fireEvent.click(getButton(COPY_LABEL)))
        expect(getButton(COPY_ERROR_LABEL)).toBeInTheDocument()

        await act(async () => vi.advanceTimersByTime(2000))
        expect(getButton(COPY_LABEL)).toBeInTheDocument()
    })

    it("shows an error state with retry when rasterization fails", async () => {
        vi.spyOn(console, "error").mockImplementation(() => undefined)
        renderMenuWithPendingExport()

        await act(async () => rejectExport(new Error("canvas failed")))

        expect(screen.getByRole("alert")).toHaveTextContent(
            "Couldn’t render screenshot"
        )
        expect(getButton(COPY_LABEL)).toBeDisabled()
        expect(getButton(DOWNLOAD_LABEL)).toBeDisabled()

        fireEvent.click(getButton("Try again"))
        expect(rasterize).toHaveBeenCalledTimes(2)
        expect(screen.queryByRole("alert")).toBeNull()

        await finishExport()
        expect(getButton(DOWNLOAD_LABEL)).toBeEnabled()
    })

    it("reuses an initialExport without rasterizing again", () => {
        renderMenuWithPendingExport(exportResult)

        expect(rasterize).not.toHaveBeenCalled()
        expect(getButton(COPY_LABEL)).toBeEnabled()
        expect(getButton(DOWNLOAD_LABEL)).toBeEnabled()
        expect(screen.getByRole("img")).toHaveAttribute(
            "src",
            "blob:png-preview"
        )
    })

    it("revokes its preview object URL on unmount", async () => {
        const { unmount } = renderMenuWithPendingExport()
        await finishExport()

        expect(URL.createObjectURL).toHaveBeenCalledWith(exportResult.blob)
        expect(URL.revokeObjectURL).not.toHaveBeenCalled()

        unmount()
        expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:png-preview")
    })

    it("avoids flashing the loading indicator when the preview loads quickly", async () => {
        const { container } = renderMenuWithPendingExport()
        const thumbnail = container.querySelector(".screenshot-menu__thumbnail")

        expect(screen.queryByTitle("Rendering screenshot...")).toBeNull()

        await act(async () => vi.advanceTimersByTime(100))
        expect(screen.queryByTitle("Rendering screenshot...")).toBeNull()

        await finishExport()
        fireEvent.load(screen.getByRole("img"))

        await act(async () => vi.advanceTimersByTime(500))
        expect(screen.queryByTitle("Rendering screenshot...")).toBeNull()
        expect(thumbnail).toHaveClass("screenshot-menu__thumbnail--loaded")
    })

    it("shows the loading indicator after the delay and holds it for minDuration before revealing the image", async () => {
        const { container } = renderMenuWithPendingExport()
        const thumbnail = container.querySelector(".screenshot-menu__thumbnail")

        await act(async () => vi.advanceTimersByTime(200))
        expect(screen.getByTitle("Rendering screenshot...")).toBeInTheDocument()

        await finishExport()
        fireEvent.load(screen.getByRole("img"))
        // Still within minDuration, so the indicator stays up instead of flickering.
        expect(screen.getByTitle("Rendering screenshot...")).toBeInTheDocument()
        expect(thumbnail).not.toHaveClass("screenshot-menu__thumbnail--loaded")

        await act(async () => vi.advanceTimersByTime(300))
        expect(screen.queryByTitle("Rendering screenshot...")).toBeNull()
        expect(thumbnail).toHaveClass("screenshot-menu__thumbnail--loaded")
    })
})

describe("ScreenshotMenu popover", () => {
    let base: HTMLDivElement

    beforeEach(() => {
        base = document.createElement("div")
        document.body.appendChild(base)
    })

    afterEach(() => {
        base.remove()
    })

    function renderOpenMenu(
        manager: ScreenshotMenuManager,
        onOpenChange: (isOpen: boolean) => void = (): void => undefined
    ): void {
        const triggerRef = React.createRef<HTMLButtonElement>()
        render(
            <>
                <button ref={triggerRef}>Screenshot</button>
                <p>Outside</p>
                <ScreenshotMenu
                    manager={manager}
                    triggerRef={triggerRef}
                    isOpen
                    onOpenChange={onOpenChange}
                />
            </>
        )
    }

    function makeManager(
        rasterize: ScreenshotMenuManager["rasterize"] = () =>
            new Promise(() => undefined)
    ): ScreenshotMenuManager {
        return observable({
            displaySlug: "chart",
            rasterize,
            isPortrait: false,
            base: { current: base },
        })
    }

    it("renders the card inside the grapher root", () => {
        renderOpenMenu(makeManager())
        expect(base.contains(screen.getByRole("dialog"))).toBe(true)
    })

    it("closes on an interaction outside, but not on one with the trigger", async () => {
        const onOpenChange = vi.fn()
        renderOpenMenu(makeManager(), onOpenChange)
        const press = (element: Element): void => {
            fireEvent.pointerDown(element)
            fireEvent.click(element)
        }

        await act(async () => press(screen.getByText("Screenshot")))
        expect(onOpenChange).not.toHaveBeenCalled()

        await act(async () => press(screen.getByText("Outside")))
        expect(onOpenChange).toHaveBeenCalledWith(false)
    })

    it("exports again in the square format when the chart turns portrait", async () => {
        const rasterize = vi.fn<ScreenshotMenuManager["rasterize"]>(
            () => new Promise(() => undefined)
        )
        const manager = makeManager(rasterize)
        renderOpenMenu(manager)

        await act(async () => runInAction(() => (manager.isPortrait = true)))

        expect(rasterize.mock.calls.map(([options]) => options.bounds)).toEqual(
            [DEFAULT_GRAPHER_BOUNDS, DEFAULT_GRAPHER_BOUNDS_SQUARE]
        )
    })
})
