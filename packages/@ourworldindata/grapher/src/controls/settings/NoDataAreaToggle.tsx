import * as React from "react"
import { computed, action, makeObservable } from "mobx"
import { observer } from "mobx-react"
import { LabeledSwitch } from "@ourworldindata/components"
import { ToggleSetting } from "../SettingsMenuHelpers"

export interface NoDataAreaToggleManager {
    showNoDataArea?: boolean
}

@observer
export class NoDataAreaToggle extends React.Component<{
    manager: NoDataAreaToggleManager
}> {
    constructor(props: { manager: NoDataAreaToggleManager }) {
        super(props)
        makeObservable(this)
    }

    static makeSetting(manager: NoDataAreaToggleManager): ToggleSetting {
        return {
            label: "Show ‘no data’ area",
            description:
                "Include entities for which ‘no data’ is available in the chart.",
            tracking: "chart_no_data_area_toggle",
            isOn: !!manager.showNoDataArea,
            toggle: () => {
                manager.showNoDataArea = !manager.showNoDataArea
            },
        }
    }

    @action.bound onToggle(): void {
        NoDataAreaToggle.makeSetting(this.manager).toggle()
    }

    @computed get manager(): NoDataAreaToggleManager {
        return this.props.manager
    }

    override render(): React.ReactElement {
        const setting = NoDataAreaToggle.makeSetting(this.manager)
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
