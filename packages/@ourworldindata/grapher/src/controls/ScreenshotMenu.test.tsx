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
import { GrapherExport } from "../captionedChart/StaticChartRasterizer.js"
import {
    DEFAULT_GRAPHER_BOUNDS,
    DEFAULT_GRAPHER_BOUNDS_SQUARE,
} from "../core/GrapherConstants"

const COPY_LABEL = "Copy to clipboard"
const COPIED_LABEL = "Copied to clipboard"
const DOWNLOAD_LABEL = "Download image"

const makeMenu = (isPortrait: boolean): ScreenshotPreview => {
    const manager: ScreenshotMenuManager = {
        displaySlug: "chart",
        rasterize: () => new Promise(() => undefined),
        isPortrait,
        base: React.createRef<HTMLDivElement>(),
    }
    return new ScreenshotPreview({ manager })
}

describe("ScreenshotPreview export bounds", () => {
    it("uses the square format for a portrait chart", () => {
        expect(makeMenu(true).exportBounds).toEqual(
            DEFAULT_GRAPHER_BOUNDS_SQUARE
        )
    })

    it("uses the default format otherwise", () => {
        expect(makeMenu(false).exportBounds).toEqual(DEFAULT_GRAPHER_BOUNDS)
    })
})

describe("ScreenshotPreview buttons", () => {
    let resolveExport: (result: GrapherExport) => void
    let clipboardWrite: ReturnType<typeof vi.fn>

    const exportResult: GrapherExport = {
        url: "blob:png",
        blob: new Blob(["png"], { type: "image/png" }),
        svgUrl: "blob:svg",
        svgBlob: new Blob(["svg"], { type: "image/svg+xml" }),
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
    })

    afterEach(() => {
        vi.useRealTimers()
        vi.unstubAllGlobals()
    })

    async function renderMenuWithPendingExport(): Promise<void> {
        const manager: ScreenshotMenuManager = {
            displaySlug: "chart",
            rasterize: () =>
                new Promise((resolve) => {
                    resolveExport = resolve
                }),
            isPortrait: false,
            base: React.createRef<HTMLDivElement>(),
        }
        render(<ScreenshotPreview manager={manager} />)
        await act(async () => {
            vi.runOnlyPendingTimers()
        })
    }

    async function finishExport(): Promise<void> {
        await act(async () => resolveExport(exportResult))
    }

    function getButton(name: string): HTMLElement {
        return screen.getByRole("button", { name })
    }

    it("disables both buttons until the export resolves", async () => {
        await renderMenuWithPendingExport()
        expect(getButton(COPY_LABEL)).toBeDisabled()
        expect(getButton(DOWNLOAD_LABEL)).toBeDisabled()

        await finishExport()
        expect(getButton(COPY_LABEL)).toBeEnabled()
        expect(getButton(DOWNLOAD_LABEL)).toBeEnabled()
    })

    it("writes to the clipboard within the click, handing it a promised PNG", async () => {
        await renderMenuWithPendingExport()
        await finishExport()

        fireEvent.click(getButton(COPY_LABEL))

        expect(clipboardWrite).toHaveBeenCalledOnce()
        const [[item]] = clipboardWrite.mock.calls[0]
        await expect(item.items["image/png"]).resolves.toBe(exportResult.blob)
    })

    it("reads Copied to clipboard after a copy, then reverts", async () => {
        await renderMenuWithPendingExport()
        await finishExport()

        await act(async () => fireEvent.click(getButton(COPY_LABEL)))
        expect(getButton(COPIED_LABEL)).toBeInTheDocument()

        await act(async () => vi.advanceTimersByTime(2000))
        expect(getButton(COPY_LABEL)).toBeInTheDocument()
        expect(screen.queryByRole("button", { name: COPIED_LABEL })).toBeNull()
    })
})

describe("ScreenshotMenu popover", () => {
    let base: HTMLDivElement

    beforeEach(() => {
        vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] })
        base = document.createElement("div")
        document.body.appendChild(base)
    })

    afterEach(() => {
        vi.useRealTimers()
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
        await act(async () => vi.runOnlyPendingTimers())

        await act(async () => runInAction(() => (manager.isPortrait = true)))
        await act(async () => vi.runOnlyPendingTimers())

        expect(rasterize.mock.calls.map(([options]) => options.bounds)).toEqual(
            [DEFAULT_GRAPHER_BOUNDS, DEFAULT_GRAPHER_BOUNDS_SQUARE]
        )
    })
})
