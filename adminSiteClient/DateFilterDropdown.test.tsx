/**
 * @vitest-environment happy-dom
 */
import { fireEvent, render, screen } from "@testing-library/react"
import { expect, it, vi } from "vitest"
import { DateFilterDropdown } from "./DateFilterDropdown.js"

it.each(["Enter", "OK"])("clamps zero to one month on %s", (submit) => {
    const onChange = vi.fn()
    render(
        <DateFilterDropdown
            value={{ kind: "last", amount: 4, unit: "m" }}
            onChange={onChange}
            close={vi.fn()}
        />
    )
    const amount = screen.getByRole("spinbutton")
    fireEvent.focus(amount)
    fireEvent.change(amount, { target: { value: "0" } })
    if (submit === "Enter") fireEvent.keyDown(amount, { key: "Enter" })
    else {
        fireEvent.blur(amount)
        fireEvent.click(screen.getByRole("button", { name: "OK" }))
    }
    expect(onChange).toHaveBeenCalledExactlyOnceWith({
        kind: "last",
        amount: 1,
        unit: "m",
    })
})

function renderWithPreset() {
    const onChange = vi.fn()
    render(
        <DateFilterDropdown
            value={{ kind: "last", amount: 3, unit: "m" }}
            onChange={onChange}
            close={vi.fn()}
        />
    )
    return { onChange, ok: screen.getByRole("button", { name: "OK" }) }
}

it("keeps the filter when its other controls are only focused", () => {
    const { onChange, ok } = renderWithPreset()
    fireEvent.focus(screen.getByRole("spinbutton"))
    for (const day of screen.getAllByPlaceholderText(/date/i))
        fireEvent.focus(day)
    expect(screen.getByRole("radio", { name: "Last 3 months" })).toBeChecked()
    fireEvent.click(ok)
    expect(onChange).toHaveBeenCalledExactlyOnceWith({
        kind: "last",
        amount: 3,
        unit: "m",
    })
})

it("applies a preset on OK, not on picking it", () => {
    const { onChange, ok } = renderWithPreset()
    fireEvent.click(screen.getByRole("radio", { name: "Last 7 days" }))
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.click(ok)
    expect(onChange).toHaveBeenCalledExactlyOnceWith({
        kind: "last",
        amount: 7,
        unit: "d",
    })
})

it("can't apply an empty amount or range, which would clear the filter", () => {
    const { onChange, ok } = renderWithPreset()
    fireEvent.click(screen.getByRole("radio", { name: "Between" }))
    expect(ok).toBeDisabled()
    const amount = screen.getByRole("spinbutton")
    fireEvent.change(amount, { target: { value: "" } })
    expect(ok).toBeDisabled()
    fireEvent.keyDown(amount, { key: "Enter" })
    expect(onChange).not.toHaveBeenCalled()
})
