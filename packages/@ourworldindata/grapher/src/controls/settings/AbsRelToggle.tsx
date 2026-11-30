import * as React from "react"
import { computed, action, makeObservable } from "mobx"
import { observer } from "mobx-react"
import {
    GRAPHER_CHART_TYPES,
    GrapherChartType,
    StackMode,
} from "@ourworldindata/types"
import { LabeledSwitch } from "@ourworldindata/components"
import { ToggleSetting } from "./ToggleSetting"

const { LineChart, ScatterPlot, SlopeChart } = GRAPHER_CHART_TYPES

export interface AbsRelToggleManager {
    stackMode?: StackMode
    setStackMode: (stackMode: StackMode) => void
    relativeToggleLabel?: string
    activeChartType?: GrapherChartType
}

@observer
export class AbsRelToggle extends React.Component<{
    manager: AbsRelToggleManager
}> {
    constructor(props: { manager: AbsRelToggleManager }) {
        super(props)
        makeObservable(this)
    }

    static makeSetting(manager: AbsRelToggleManager): ToggleSetting {
        const { activeChartType } = manager
        const isOn = manager.stackMode === StackMode.relative
        return {
            label: manager.relativeToggleLabel ?? "Display relative values",
            description:
                activeChartType === ScatterPlot
                    ? "Show the percentage change per year over the selected time range."
                    : activeChartType === LineChart ||
                        activeChartType === SlopeChart
                      ? "Show proportional changes over time or actual values in their original units."
                      : "Show values as their share of the total or as actual values in their original units.",
            tracking: "chart_abs_rel_toggle",
            isOn,
            toggle: () =>
                manager.setStackMode(
                    isOn ? StackMode.absolute : StackMode.relative
                ),
        }
    }

    @action.bound onToggle(): void {
        AbsRelToggle.makeSetting(this.manager).toggle()
    }

    @computed get manager(): AbsRelToggleManager {
        return this.props.manager
    }

    override render(): React.ReactElement {
        const setting = AbsRelToggle.makeSetting(this.manager)
        return (
            <LabeledSwitch
                label={setting.label}
                value={setting.isOn}
                tooltip={setting.description}
                onToggle={this.onToggle}
                tracking={setting.tracking}
            />
        )
    }
}
