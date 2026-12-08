/**
 * @vitest-environment happy-dom
 */

import { afterEach, beforeEach, expect, it, describe, vi } from "vitest"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { observable } from "mobx"
import { ActionButtons, ActionButtonsManager } from "./ActionButtons"
import { ActionMenu, GrapherModal } from "../core/GrapherConstants"
import { GrapherExport } from "../captionedChart/rasterizeSvg.js"

function renderActionButtons(overrides: Partial<ActionButtonsManager> = {}): {
    manager: ActionButtonsManager
    unmount: () => void
    base: HTMLDivElement
} {
    const base = document.createElement("div")
    document.body.appendChild(base)
    const fields: ActionButtonsManager = {
        displaySlug: "chart",
        canonicalUrl: "https://ourworldindata.org/grapher/chart",
        rasterize: () => new Promise(() => undefined),
        isPortrait: false,
        base: { current: base },
        hideExploreTheDataButton: true,
        activeActionMenu: undefined,
        activeModal: undefined,
        ...overrides,
    }
    const manager = observable(fields, { base: false, rasterize: false })
    const { unmount } = render(<ActionButtons manager={manager} />)
    return { manager, unmount, base }
}

function getActionButton(label: string): HTMLElement {
    return screen.getByRole("button", { name: label })
}

async function press(element: Element): Promise<void> {
    await act(async () => {
        fireEvent.pointerDown(element)
        fireEvent.pointerUp(element)
        fireEvent.click(element)
    })
}

describe("ActionButtons menus", () => {
    it("only closes the share menu on a press of the screenshot button", async () => {
        const { manager } = renderActionButtons()

        await press(getActionButton("Share"))
        expect(manager.activeActionMenu).toBe(ActionMenu.Share)
        expect(getActionButton("Share")).toHaveClass("active")

        await press(getActionButton("Screenshot"))
        expect(manager.activeActionMenu).toBeUndefined()
        expect(getActionButton("Screenshot")).not.toHaveClass("active")
        expect(getActionButton("Share")).not.toHaveClass("active")
        expect(screen.queryByRole("dialog")).toBeNull()
    })

    it("only closes the screenshot menu on a press of the share button", async () => {
        const { manager } = renderActionButtons()

        await press(getActionButton("Screenshot"))
        await press(getActionButton("Share"))

        expect(manager.activeActionMenu).toBeUndefined()
        expect(getActionButton("Screenshot")).not.toHaveClass("active")
        expect(getActionButton("Share")).not.toHaveClass("active")
        expect(screen.queryByRole("dialog")).toBeNull()
    })

    it("closes the screenshot menu when its button is pressed again", async () => {
        const { manager } = renderActionButtons()

        await press(getActionButton("Screenshot"))
        expect(screen.getByRole("dialog")).toBeInTheDocument()

        await press(getActionButton("Screenshot"))
        expect(manager.activeActionMenu).toBeUndefined()
        expect(getActionButton("Screenshot")).not.toHaveClass("active")
        expect(screen.queryByRole("dialog")).toBeNull()
    })
})

describe("ActionButtons mobile screenshot share", () => {
    const originalUserAgent = navigator.userAgent
    const exported: GrapherExport = {
        blob: new Blob(["png"], { type: "image/png" }),
        svgBlob: new Blob(["svg"], { type: "image/svg+xml" }),
    }

    function stubMobileShareApi(
        shareImpl: (data: ShareData) => Promise<void>
    ): void {
        Object.defineProperty(navigator, "userAgent", {
            value: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)",
            configurable: true,
        })
        Object.defineProperty(navigator, "canShare", {
            value: () => true,
            configurable: true,
        })
        Object.defineProperty(navigator, "share", {
            value: vi.fn(shareImpl),
            configurable: true,
        })
    }

    afterEach(() => {
        Object.defineProperty(navigator, "userAgent", {
            value: originalUserAgent,
            configurable: true,
        })
        Reflect.deleteProperty(navigator, "canShare")
        Reflect.deleteProperty(navigator, "share")
        vi.restoreAllMocks()
    })

    it("shows busy state while rasterizing and reuses the rendered image in the fallback menu if navigator.share fails", async () => {
        vi.spyOn(console, "error").mockImplementation(() => undefined)
        vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:mobile-preview")
        const revokeSpy = vi
            .spyOn(URL, "revokeObjectURL")
            .mockImplementation(() => undefined)
        stubMobileShareApi(() =>
            Promise.reject(
                new DOMException("User gesture expired", "NotAllowedError")
            )
        )

        let resolveRasterize: (result: GrapherExport) => void = () => undefined
        const rasterize = vi.fn<ActionButtonsManager["rasterize"]>(
            () =>
                new Promise((resolve) => {
                    resolveRasterize = resolve
                })
        )
        const { manager } = renderActionButtons({ rasterize })

        await press(getActionButton("Screenshot"))

        expect(getActionButton("Screenshot")).toBeDisabled()
        expect(getActionButton("Screenshot")).toHaveAttribute(
            "aria-busy",
            "true"
        )
        expect(rasterize).toHaveBeenCalledOnce()

        await act(async () => resolveRasterize(exported))

        expect(manager.activeActionMenu).toBe(ActionMenu.Screenshot)
        expect(getActionButton("Screenshot")).toBeEnabled()
        expect(screen.getByRole("dialog")).toBeInTheDocument()
        expect(screen.getByRole("img")).toHaveAttribute(
            "src",
            "blob:mobile-preview"
        )
        // Fallback menu reuses the already-rendered export without rasterizing again.
        expect(rasterize).toHaveBeenCalledOnce()
        expect(revokeSpy).not.toHaveBeenCalled()

        await press(getActionButton("Screenshot"))
        expect(manager.activeActionMenu).toBeUndefined()
        expect(revokeSpy).toHaveBeenCalledWith("blob:mobile-preview")
    })

    it("does not open the fallback menu if unmounted while sharing", async () => {
        vi.spyOn(console, "error").mockImplementation(() => undefined)
        stubMobileShareApi(() =>
            Promise.reject(
                new DOMException("User gesture expired", "NotAllowedError")
            )
        )

        let resolveRasterize: (result: GrapherExport) => void = () => undefined
        const { manager, unmount } = renderActionButtons({
            rasterize: () =>
                new Promise((resolve) => {
                    resolveRasterize = resolve
                }),
        })

        await press(getActionButton("Screenshot"))
        unmount()
        await act(async () => resolveRasterize(exported))

        expect(manager.activeActionMenu).toBeUndefined()
    })
})

describe("share menu", () => {
    let clipboardWriteText: ReturnType<typeof vi.fn>

    beforeEach(() => {
        clipboardWriteText = vi.fn().mockResolvedValue(undefined)
        Object.defineProperty(navigator, "clipboard", {
            value: { writeText: clipboardWriteText },
            configurable: true,
        })
        Object.defineProperty(navigator, "permissions", {
            value: { query: () => Promise.resolve({ state: "granted" }) },
            configurable: true,
        })
    })

    afterEach(() => {
        document.body.innerHTML = ""
    })

    it("opens on a press of the share button and closes on the next", async () => {
        const { manager } = renderActionButtons()

        await press(getActionButton("Share"))
        expect(screen.getByText("Embed this chart")).toBeInTheDocument()
        expect(screen.getByText("Copy link to chart")).toBeInTheDocument()

        await press(getActionButton("Share"))
        expect(manager.activeActionMenu).toBeUndefined()
        expect(screen.queryByText("Embed this chart")).toBeNull()
    })

    it("closes on a press outside the menu", async () => {
        const { manager } = renderActionButtons()
        const outside = document.createElement("p")
        document.body.appendChild(outside)

        await press(getActionButton("Share"))
        await press(outside)

        expect(manager.activeActionMenu).toBeUndefined()
        expect(screen.queryByText("Embed this chart")).toBeNull()
    })

    it("stays open on a press inside the menu", async () => {
        const { manager } = renderActionButtons()

        await press(getActionButton("Share"))
        await press(screen.getByText("Share", { selector: "h2" }))

        expect(manager.activeActionMenu).toBe(ActionMenu.Share)
    })

    it("opens the embed modal and closes the menu", async () => {
        const { manager } = renderActionButtons()

        await press(getActionButton("Share"))
        await press(screen.getByText("Embed this chart"))

        expect(manager.activeModal).toBe(GrapherModal.Embed)
        expect(manager.activeActionMenu).toBeUndefined()
        expect(screen.queryByText("Embed this chart")).toBeNull()
    })

    it("copies the chart link and says so", async () => {
        renderActionButtons()

        await press(getActionButton("Share"))
        await press(screen.getByText("Copy link to chart"))

        expect(clipboardWriteText).toHaveBeenCalledWith(
            "https://ourworldindata.org/grapher/chart"
        )
        expect(screen.getByText("Link copied!")).toBeInTheDocument()
    })

    it("links to the editor and to narrative chart creation for admins", async () => {
        renderActionButtons({
            editUrl: "/admin/charts/1/edit",
            createNarrativeChartUrl: "/admin/narrative-charts/create",
        })

        await press(getActionButton("Share"))

        expect(screen.getByText("Edit").closest("a")).toHaveAttribute(
            "href",
            "/admin/charts/1/edit"
        )
        expect(
            screen.getByText("Create narrative chart").closest("a")
        ).toHaveAttribute("href", "/admin/narrative-charts/create")
    })
})
