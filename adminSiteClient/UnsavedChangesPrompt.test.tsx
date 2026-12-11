/**
 * @vitest-environment happy-dom
 */
import { act, render } from "@testing-library/react"
import { createMemoryRouter, RouterProvider } from "react-router"
import { afterEach, expect, it, vi } from "vitest"
import { UnsavedChangesPrompt } from "./UnsavedChangesPrompt.js"

afterEach(() => {
    vi.unstubAllGlobals()
})

it("asks before leaving the page, but not when only its query changes", async () => {
    const confirm = vi.fn(() => false)
    vi.stubGlobal("confirm", confirm)
    const router = createMemoryRouter(
        [{ path: "*", element: <UnsavedChangesPrompt when={true} /> }],
        { initialEntries: ["/tags/1"] }
    )
    render(<RouterProvider router={router} />)

    await act(() => router.navigate("/tags/1?chartSearch=energy"))
    expect(confirm).not.toHaveBeenCalled()
    expect(router.state.location.search).toBe("?chartSearch=energy")

    await act(() => router.navigate("/tags/2"))
    expect(confirm).toHaveBeenCalledOnce()
    expect(router.state.location.pathname).toBe("/tags/1")
})
