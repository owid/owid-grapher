/**
 * @vitest-environment happy-dom
 */

import { describe, expect, it } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import {
    FacetAxisDomain,
    GRAPHER_CHART_TYPES,
    ScaleType,
    StackMode,
} from "@ourworldindata/types"
import { LifeExpectancyGrapher } from "../../testData/OwidTestData.sample"
import { GrapherState } from "../../core/GrapherState"
import { PromotableSettingId } from "../SettingsMenuHelpers"
import { PromotedSetting } from "./PromotedSetting"

interface PromotedSettingCase {
    settingId: PromotableSettingId
    clickedLabel: string
    clickedBackLabel: string
    readState: (grapherState: GrapherState) => unknown
    before: unknown
    after: unknown
}

const CASES: PromotedSettingCase[] = [
    {
        settingId: "relative",
        clickedLabel: "Display relative change",
        clickedBackLabel: "Display relative change",
        readState: (grapherState) => grapherState.stackMode,
        before: StackMode.absolute,
        after: StackMode.relative,
    },
    {
        settingId: "zoom",
        clickedLabel: "Zoom to selection",
        clickedBackLabel: "Zoom to selection",
        readState: (grapherState) => !!grapherState.zoomToSelection,
        before: false,
        after: true,
    },
    {
        settingId: "noDataArea",
        clickedLabel: "Show ‘no data’ area",
        clickedBackLabel: "Show ‘no data’ area",
        readState: (grapherState) => !!grapherState.showNoDataArea,
        before: true,
        after: false,
    },
    {
        settingId: "facetYDomain",
        clickedLabel: "Align axis scales",
        clickedBackLabel: "Align axis scales",
        readState: (grapherState) =>
            grapherState.yAxis.facetDomain ?? FacetAxisDomain.shared,
        before: FacetAxisDomain.shared,
        after: FacetAxisDomain.independent,
    },
    {
        settingId: "yScale",
        clickedLabel: "y: logarithmic",
        clickedBackLabel: "y: linear",
        readState: (grapherState) => [
            grapherState.yAxis.scaleType,
            grapherState.xAxis.scaleType,
        ],
        before: [ScaleType.linear, ScaleType.linear],
        after: [ScaleType.log, ScaleType.linear],
    },
    {
        settingId: "xScale",
        clickedLabel: "x: logarithmic",
        clickedBackLabel: "x: linear",
        readState: (grapherState) => [
            grapherState.yAxis.scaleType,
            grapherState.xAxis.scaleType,
        ],
        before: [ScaleType.linear, ScaleType.linear],
        after: [ScaleType.linear, ScaleType.log],
    },
]

function makeLineChart(): GrapherState {
    return LifeExpectancyGrapher({
        chartTypes: [GRAPHER_CHART_TYPES.LineChart],
        yAxis: { scaleType: ScaleType.linear },
        xAxis: { scaleType: ScaleType.linear },
    })
}

describe(PromotedSetting, () => {
    it.each(CASES)(
        "$settingId shows '$clickedLabel' and clicking it writes the drawer's state and back",
        ({
            settingId,
            clickedLabel,
            clickedBackLabel,
            readState,
            before,
            after,
        }) => {
            const grapherState = makeLineChart()
            render(
                <PromotedSetting manager={grapherState} settingId={settingId} />
            )
            expect(readState(grapherState)).toEqual(before)

            fireEvent.click(screen.getByText(clickedLabel))
            expect(readState(grapherState)).toEqual(after)

            fireEvent.click(screen.getByText(clickedBackLabel))
            expect(readState(grapherState)).toEqual(before)
        }
    )

    it.each([
        ["relative", true],
        ["zoom", true],
        ["noDataArea", true],
        ["facetYDomain", true],
        ["yScale", false],
        ["xScale", false],
    ] as const)(
        "%s shows an info icon: %s",
        (settingId, shouldShowInfoIcon) => {
            render(
                <PromotedSetting
                    manager={makeLineChart()}
                    settingId={settingId}
                />
            )
            expect(
                screen.queryByRole("button", {
                    name: "More information about this setting",
                }) !== null
            ).toBe(shouldShowInfoIcon)
        }
    )

    it("measures a longer label as wider", () => {
        const scatter = LifeExpectancyGrapher({
            chartTypes: [GRAPHER_CHART_TYPES.ScatterPlot],
        })
        expect(scatter.relativeToggleLabel).toBe(
            "Display average annual change"
        )
        expect(makeLineChart().relativeToggleLabel).toBe(
            "Display relative change"
        )

        expect(
            PromotedSetting.measureWidth(scatter, "relative")
        ).toBeGreaterThan(
            PromotedSetting.measureWidth(makeLineChart(), "relative")
        )
    })
})
