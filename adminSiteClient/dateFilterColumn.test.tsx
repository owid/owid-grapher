/**
 * @vitest-environment happy-dom
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { ConfigProvider, Table } from "antd"
import { expect, it, vi } from "vitest"
import { DateFilter } from "./dateFilter.js"
import { dateFilterColumn } from "./dateFilterColumn.js"

it("reopens with the search's filter after the search changed", async () => {
    const table = (filter: DateFilter | undefined) => (
        // The test DOM never ends an animation, so the dropdown wouldn't close
        <ConfigProvider theme={{ token: { motion: false } }}>
            <Table
                columns={[
                    { title: "Updated", ...dateFilterColumn(filter, vi.fn()) },
                ]}
            />
        </ConfigProvider>
    )
    const toggleFilter = () =>
        fireEvent.click(screen.getByRole("button", { name: "filter" }))

    const { rerender } = render(table({ kind: "last", amount: 12, unit: "m" }))
    toggleFilter()
    expect(
        await screen.findByRole("radio", { name: "Last 12 months" })
    ).toBeChecked()
    toggleFilter()

    rerender(table(undefined))
    await waitFor(() => expect(screen.queryByRole("radio")).toBeNull())
    toggleFilter()
    expect(await screen.findByRole("radio", { name: "Any time" })).toBeChecked()
})
