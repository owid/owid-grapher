/**
 * @vitest-environment happy-dom
 */
import { act, fireEvent, render, screen } from "@testing-library/react"
import { use } from "react"
import { createMemoryRouter, RouterProvider, useLocation } from "react-router"
import { expect, it } from "vitest"
import { useSearchQueryParam } from "./useSearchQueryParam.js"

it("keeps typing responsive and restores the search when Back interrupts a filter change", async () => {
    // Hold the list render open after the router has written the new URL.
    let finishLoading!: () => void
    const pending = new Promise<void>((resolve) => {
        finishLoading = resolve
    })
    function SearchPage() {
        const [search, setSearch] = useSearchQueryParam()
        const location = useLocation()
        if (location.search.includes("private")) use(pending)
        return (
            <>
                <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                />
                <button
                    onClick={() =>
                        setSearch(search + " is:private", { push: true })
                    }
                >
                    Private
                </button>
            </>
        )
    }

    const router = createMemoryRouter([{ path: "*", Component: SearchPage }], {
        initialEntries: ["/datasets?search=energy"],
    })
    render(<RouterProvider router={router} />)
    const input = screen.getByRole("textbox")
    await act(async () => {
        fireEvent.click(screen.getByText("Private"))
    })
    expect(input).toHaveValue("energy is:private")
    await act(async () => {
        fireEvent.change(input, { target: { value: "energy is:private uk" } })
    })
    expect(input).toHaveValue("energy is:private uk")
    expect(router.state.location.search).toBe("?search=energy+is%3Aprivate+uk")

    await act(() => router.navigate(-1))
    expect(router.state.location.search).toBe("?search=energy")
    expect(input).toHaveValue("energy")

    await act(async () => {
        finishLoading()
        await router.navigate(1)
    })
    expect(input).toHaveValue("energy is:private uk")
})
