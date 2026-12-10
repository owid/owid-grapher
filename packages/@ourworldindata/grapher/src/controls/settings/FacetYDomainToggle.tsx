import * as React from "react"
import { action, makeObservable } from "mobx"
import { observer } from "mobx-react"
import { FacetAxisDomain, FacetStrategy } from "@ourworldindata/types"
import { AxisConfig } from "../../axis/AxisConfig"
import { LabeledSwitch } from "@ourworldindata/components"
import { ToggleSetting } from "../SettingsMenuHelpers"

export interface FacetYDomainToggleManager {
    facetStrategy?: FacetStrategy
    yAxis?: AxisConfig
}

@observer
export class FacetYDomainToggle extends React.Component<{
    manager: FacetYDomainToggleManager
}> {
    constructor(props: { manager: FacetYDomainToggleManager }) {
        super(props)
        makeObservable(this)
    }

    static makeSetting(manager: FacetYDomainToggleManager): ToggleSetting {
        const { yAxis } = manager
        const facetDomain = yAxis?.facetDomain || FacetAxisDomain.shared
        const isShared = facetDomain === FacetAxisDomain.shared
        return {
            label: "Align axis scales",
            description:
                "Use the same minimum and maximum values on all charts or scale axes to fit the data in each chart",
            tracking: "chart_facet_ydomain_toggle",
            isOn: isShared,
            toggle: () => {
                if (yAxis) {
                    yAxis.facetDomain = isShared
                        ? FacetAxisDomain.independent
                        : FacetAxisDomain.shared
                }
            },
        }
    }

    @action.bound onToggle(): void {
        FacetYDomainToggle.makeSetting(this.props.manager).toggle()
    }

    override render(): React.ReactElement | null {
        const { yAxis, facetStrategy } = this.props.manager
        if (!yAxis || facetStrategy === "none") return null

        const setting = FacetYDomainToggle.makeSetting(this.props.manager)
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
