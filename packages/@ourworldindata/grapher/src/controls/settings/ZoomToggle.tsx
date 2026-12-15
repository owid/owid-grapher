import * as React from "react"
import { action, makeObservable } from "mobx"
import { observer } from "mobx-react"
import { LabeledSwitch } from "@ourworldindata/components"
import { ToggleSetting } from "../SettingsMenuHelpers"

export interface ZoomToggleManager {
    zoomToSelection?: boolean
}

@observer
export class ZoomToggle extends React.Component<{
    manager: ZoomToggleManager
}> {
    constructor(props: { manager: ZoomToggleManager }) {
        super(props)
        makeObservable(this)
    }

    static makeSetting(manager: ZoomToggleManager): ToggleSetting {
        return {
            label: "Zoom to selection",
            description:
                "Scale axes to focus on the currently highlighted data points.",
            tracking: "chart_zoom_to_selection",
            isOn: !!manager.zoomToSelection,
            toggle: () => {
                manager.zoomToSelection = manager.zoomToSelection
                    ? undefined
                    : true
            },
        }
    }

    @action.bound onToggle(): void {
        ZoomToggle.makeSetting(this.props.manager).toggle()
    }

    override render(): React.ReactElement {
        const setting = ZoomToggle.makeSetting(this.props.manager)
        return (
            <LabeledSwitch
                label={setting.label}
                tooltip={setting.description}
                value={setting.isOn}
                onToggle={this.onToggle}
                tracking={setting.tracking}
            />
        )
    }
}
