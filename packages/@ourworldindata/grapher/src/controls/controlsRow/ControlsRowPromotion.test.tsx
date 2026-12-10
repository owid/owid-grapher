/**
 * @vitest-environment happy-dom
 */

import { describe, expect, it } from "vitest"
import { render, screen } from "@testing-library/react"
import { Bounds } from "@ourworldindata/utils"
import { LifeExpectancyGrapher } from "../../testData/OwidTestData.sample"
import { GrapherProgrammaticInterface } from "../../core/Grapher"
import { GrapherState } from "../../core/GrapherState"
import { ControlsRow } from "./ControlsRow"
import { ControlsRowLayout } from "./ControlsRowHelpers"

const RELATIVE_LABEL = "Display relative change"
const WIDE_ROW_PX = 2000

function makeRelativeOnlyChart(
    overrides: Partial<GrapherProgrammaticInterface> = {}
): GrapherState {
    return LifeExpectancyGrapher({
        hideEntityControls: true,
        hideRelativeToggle: false,
        selectedEntityNames: ["France"],
        ...overrides,
    })
}

function renderRow(grapherState: GrapherState, maxWidth: number): void {
    render(<ControlsRow manager={grapherState} maxWidth={maxWidth} />)
}

function querySettingsButton(): HTMLElement | null {
    return screen.queryByRole("button", { name: "Chart settings" })
}

function queryRelativeSwitch(): HTMLElement | null {
    return screen.queryByRole("checkbox", { name: RELATIVE_LABEL })
}

describe("promoting a lone setting into the controls row", () => {
    it("shows the switch and no Settings button when it fits", () => {
        renderRow(makeRelativeOnlyChart(), WIDE_ROW_PX)
        expect(queryRelativeSwitch()).not.toBeNull()
        expect(querySettingsButton()).toBeNull()
    })

    it("brings Settings back before the tabs lose their labels when the switch doesn't fit", () => {
        const grapherState = makeRelativeOnlyChart()
        const promotedLayout: ControlsRowLayout = {
            tabs: {
                labelMode: "label",
                visibleTabCount: grapherState.availableTabs.length,
            },
            entityLabel: "full",
            settingsDisplay: "promoted",
            showTableFilter: true,
            fieldWidth: "full",
        }
        renderRow(
            grapherState,
            ControlsRow.measureWidth(grapherState, promotedLayout) - 1
        )
        expect(queryRelativeSwitch()).toBeNull()
        expect(querySettingsButton()).not.toBeNull()
        expect(screen.getByText("Settings")).not.toBeNull()
        expect(screen.getByText("Table")).not.toBeNull()
        expect(screen.getByText("Line")).not.toBeNull()
    })

    it("shows Settings on a frame of 550px or narrower", () => {
        const grapherState = makeRelativeOnlyChart({
            bounds: new Bounds(0, 0, 550, 500),
        })
        expect(grapherState.isSemiNarrow).toBe(true)
        renderRow(grapherState, WIDE_ROW_PX)
        expect(queryRelativeSwitch()).toBeNull()
        expect(querySettingsButton()).not.toBeNull()
    })

    it("shows the switch on a frame just wider than 550px", () => {
        const grapherState = makeRelativeOnlyChart({
            bounds: new Bounds(0, 0, 551, 500),
        })
        expect(grapherState.isSemiNarrow).toBe(false)
        renderRow(grapherState, WIDE_ROW_PX)
        expect(queryRelativeSwitch()).not.toBeNull()
        expect(querySettingsButton()).toBeNull()
    })

    it("shows Settings when the row has the entity button", () => {
        renderRow(
            makeRelativeOnlyChart({ hideEntityControls: false }),
            WIDE_ROW_PX
        )
        expect(queryRelativeSwitch()).toBeNull()
        expect(querySettingsButton()).not.toBeNull()
        expect(screen.getByText(/countries/)).not.toBeNull()
    })

    it("shows Settings when the chart plots no entities", () => {
        renderRow(
            makeRelativeOnlyChart({ selectedEntityNames: [] }),
            WIDE_ROW_PX
        )
        expect(queryRelativeSwitch()).toBeNull()
        expect(querySettingsButton()).not.toBeNull()
    })

    it("shows Settings when the drawer holds more than one setting", () => {
        renderRow(
            makeRelativeOnlyChart({ yAxis: { canChangeScaleType: true } }),
            WIDE_ROW_PX
        )
        expect(queryRelativeSwitch()).toBeNull()
        expect(querySettingsButton()).not.toBeNull()
    })
})
