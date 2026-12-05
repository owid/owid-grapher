/**
 * @vitest-environment happy-dom
 */

import { describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import { DualLabeledSwitch } from "./DualLabeledSwitch.js"

function renderSwitch(value: boolean): ReturnType<typeof vi.fn> {
    const onChange = vi.fn()
    render(
        <DualLabeledSwitch
            leftLabel="Linear"
            rightLabel="Logarithmic"
            value={value}
            onChange={onChange}
        />
    )
    return onChange
}

describe(DualLabeledSwitch, () => {
    it.each([
        { value: false, clicked: "Linear", expected: false },
        { value: false, clicked: "Logarithmic", expected: true },
        { value: true, clicked: "Linear", expected: false },
        { value: true, clicked: "Logarithmic", expected: true },
    ])(
        "clicking $clicked when value is $value selects that side rather than toggling",
        ({ value, clicked, expected }) => {
            const onChange = renderSwitch(value)
            fireEvent.click(screen.getByText(clicked))
            expect(onChange.mock.calls).toEqual([[expected]])
        }
    )

    it("toggles when the switch itself is clicked", () => {
        const onChange = renderSwitch(false)
        fireEvent.click(screen.getByRole("switch"))
        expect(onChange.mock.calls).toEqual([[true]])
    })

    it.each([
        { value: false, active: "Linear", inactive: "Logarithmic" },
        { value: true, active: "Logarithmic", inactive: "Linear" },
    ])(
        "marks only $active as active when value is $value",
        ({ value, active, inactive }) => {
            renderSwitch(value)
            const activeClass = "dual-labeled-switch__label--active"
            expect(screen.getByText(active).classList).toContain(activeClass)
            expect(screen.getByText(inactive).classList).not.toContain(
                activeClass
            )
        }
    )

    it("is one switch named by both labels", () => {
        renderSwitch(false)
        expect(
            screen.getByRole("switch", { name: "Linear Logarithmic" })
        ).toBeTruthy()
    })
})
