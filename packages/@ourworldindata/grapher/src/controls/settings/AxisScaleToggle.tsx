import * as React from "react"
import { action, makeObservable } from "mobx"
import { observer } from "mobx-react"
import { ChartSettingTrackNote, ScaleType } from "@ourworldindata/types"
import { AxisConfig } from "../../axis/AxisConfig"
import classnames from "clsx"

export interface ScaleSetting {
    description: string
    tracking: ChartSettingTrackNote
    scaleType: ScaleType
    setScaleType: (scaleType: ScaleType) => void
}

interface AxisScaleToggleProps {
    axis: AxisConfig
    subtitle?: string
    prefix?: string
}

@observer
export class AxisScaleToggle extends React.Component<AxisScaleToggleProps> {
    constructor(props: AxisScaleToggleProps) {
        super(props)
        makeObservable(this)
    }

    static makeSetting(axis: AxisConfig): ScaleSetting {
        return {
            description:
                "A linear scale evenly spaces values, where each increment represents a consistent change. A logarithmic scale uses multiples of the starting value, with each increment representing the same percentage increase.",
            tracking: "chart_toggle_scale",
            scaleType: axis.scaleType ?? ScaleType.linear,
            setScaleType: (scaleType) => {
                axis.scaleType = scaleType
            },
        }
    }

    @action.bound private setAxisScale(scale: ScaleType): void {
        AxisScaleToggle.makeSetting(this.props.axis).setScaleType(scale)
    }

    override render(): React.ReactElement {
        const { linear, log } = ScaleType,
            { axis, prefix, subtitle } = this.props,
            setting = AxisScaleToggle.makeSetting(axis),
            isLinear = setting.scaleType === linear,
            label = prefix ? `${prefix}: ` : undefined

        return (
            <>
                <div className="config-toggle">
                    {subtitle && <label>{subtitle}</label>}
                    <button
                        className={classnames({ active: isLinear })}
                        onClick={(): void => this.setAxisScale(linear)}
                        data-track-note={setting.tracking}
                    >
                        <span className="label">{label}Linear</span>
                    </button>
                    <button
                        className={classnames({ active: !isLinear })}
                        onClick={(): void => this.setAxisScale(log)}
                        data-track-note={setting.tracking}
                    >
                        <span className="label">{label}Logarithmic</span>
                    </button>
                </div>
            </>
        )
    }
}
