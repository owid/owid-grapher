/**
 * @vitest-environment happy-dom
 */
import { act, fireEvent, render, screen } from "@testing-library/react"
import { createMemoryRouter, RouterProvider } from "react-router"
import { expect, it } from "vitest"
import { ChartSearchToolbar } from "./ChartSearchToolbar.js"
import { useSearchQueryParam } from "./useSearchQueryParam.js"

it("undoes a filter's change on Back, but not each typed letter", async () => {
    function SearchPage() {
        const [search, setSearch] = useSearchQueryParam("chartSearch")
        return (
            <ChartSearchToolbar
                query={search}
                onQueryChange={setSearch}
                tags={[]}
                authors={[]}
            />
        )
    }
    const router = createMemoryRouter([{ path: "*", Component: SearchPage }], {
        initialEntries: ["/tags", "/charts?chartSearch=is:draft"],
    })
    render(<RouterProvider router={router} />)
    const input = screen.getAllByRole("combobox")[0]
    for (const value of ["is:draft u", "is:draft uk"])
        await act(async () => {
            fireEvent.change(input, { target: { value } })
        })
    await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Clear all" }))
    })
    expect(input).toHaveValue("")

    await act(() => router.navigate(-1))
    expect(input).toHaveValue("is:draft uk")
    await act(() => router.navigate(-1))
    expect(router.state.location.pathname).toBe("/tags")
})
