/**
 * @vitest-environment happy-dom
 */

import { expect, it, describe } from "vitest"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { observable } from "mobx"
import { ActionButtons, ActionButtonsManager } from "./ActionButtons"
import { ActionMenu } from "../core/GrapherConstants"

function renderActionButtons(): ActionButtonsManager {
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
    }
    const manager = observable(fields, { base: false, rasterize: false })
    render(<ActionButtons manager={manager} />)
    return manager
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
    it("closes the share menu when the screenshot menu opens", async () => {
        const manager = renderActionButtons()

        await press(getActionButton("Share"))
        expect(manager.activeActionMenu).toBe(ActionMenu.Share)
        expect(getActionButton("Share")).toHaveClass("active")

        await press(getActionButton("Screenshot"))
        expect(manager.activeActionMenu).toBe(ActionMenu.Screenshot)
        expect(getActionButton("Screenshot")).toHaveClass("active")
        expect(getActionButton("Share")).not.toHaveClass("active")
        expect(screen.getByRole("dialog")).toBeInTheDocument()
    })

    it("only closes the screenshot menu on a press of the share button", async () => {
        const manager = renderActionButtons()

        await press(getActionButton("Screenshot"))
        await press(getActionButton("Share"))

        expect(manager.activeActionMenu).toBeUndefined()
        expect(getActionButton("Screenshot")).not.toHaveClass("active")
        expect(getActionButton("Share")).not.toHaveClass("active")
        expect(screen.queryByRole("dialog")).toBeNull()
    })

    it("closes the screenshot menu when its button is pressed again", async () => {
        const manager = renderActionButtons()

        await press(getActionButton("Screenshot"))
        expect(screen.getByRole("dialog")).toBeInTheDocument()

        await press(getActionButton("Screenshot"))
        expect(manager.activeActionMenu).toBeUndefined()
        expect(getActionButton("Screenshot")).not.toHaveClass("active")
        expect(screen.queryByRole("dialog")).toBeNull()
    })
})
