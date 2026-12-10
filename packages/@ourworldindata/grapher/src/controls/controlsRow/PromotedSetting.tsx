import * as React from "react"
import { action, computed, makeObservable } from "mobx"
import { observer } from "mobx-react"
import { ChartSettingTrackNote, ScaleType } from "@ourworldindata/types"
import { Bounds } from "@ourworldindata/utils"
import { DualLabeledSwitch, LabeledSwitch } from "@ourworldindata/components"
import { AxisConfig } from "../../axis/AxisConfig"
import { SettingsMenuManager } from "../SettingsMenu"
import { PromotableSettingId, ToggleSetting } from "../SettingsMenuHelpers"
import { AbsRelToggle } from "../settings/AbsRelToggle"
import { AxisScaleToggle, ScaleSetting } from "../settings/AxisScaleToggle"
import { FacetYDomainToggle } from "../settings/FacetYDomainToggle"
import { NoDataAreaToggle } from "../settings/NoDataAreaToggle"
import { ZoomToggle } from "../settings/ZoomToggle"

const LABELED_SWITCH_FONT_SIZE_PX = 13
const LABELED_SWITCH_TRACK_WIDTH_PX = 35
const LABELED_SWITCH_INFO_ICON_WIDTH_PX =
    13 + 2 * 0.333 * LABELED_SWITCH_FONT_SIZE_PX

const DUAL_SWITCH_FONT_SIZE_PX = 12
const DUAL_SWITCH_GAP_PX = 8
const DUAL_SWITCH_TRACK_WIDTH_PX = 29
const DUAL_SWITCH_INFO_ICON_WIDTH_PX = 13 + 2 * 0.333 * DUAL_SWITCH_FONT_SIZE_PX

type PromotedSettingSpec =
    | { kind: "toggle"; toggle: ToggleSetting }
    | {
          kind: "scale"
          scale: ScaleSetting
          leftLabel: string
          rightLabel: string
      }

interface PromotedSettingProps {
    manager: SettingsMenuManager
    settingId: PromotableSettingId
}

@observer
export class PromotedSetting extends React.Component<PromotedSettingProps> {
    constructor(props: PromotedSettingProps) {
        super(props)
        makeObservable(this)
    }

    static measureWidth(
        manager: SettingsMenuManager,
        settingId: PromotableSettingId
    ): number {
        const spec = resolveSpec(manager, settingId)
        if (spec.kind === "toggle") {
            return (
                LABELED_SWITCH_TRACK_WIDTH_PX +
                Bounds.forText(spec.toggle.label, {
                    fontSize: LABELED_SWITCH_FONT_SIZE_PX,
                }).width +
                LABELED_SWITCH_INFO_ICON_WIDTH_PX
            )
        }
        const fontSize = DUAL_SWITCH_FONT_SIZE_PX
        return (
            Bounds.forText(spec.leftLabel, { fontSize }).width +
            DUAL_SWITCH_GAP_PX +
            DUAL_SWITCH_TRACK_WIDTH_PX +
            DUAL_SWITCH_GAP_PX +
            Bounds.forText(spec.rightLabel, { fontSize }).width +
            DUAL_SWITCH_INFO_ICON_WIDTH_PX
        )
    }

    @computed private get spec(): PromotedSettingSpec {
        return resolveSpec(this.props.manager, this.props.settingId)
    }

    @action.bound private onToggle(): void {
        if (this.spec.kind === "toggle") this.spec.toggle.toggle()
    }

    @action.bound private onChangeScale(isLog: boolean): void {
        if (this.spec.kind !== "scale") return
        this.spec.scale.setScaleType(isLog ? ScaleType.log : ScaleType.linear)
    }

    override render(): React.ReactElement {
        const { spec } = this
        if (spec.kind === "toggle") {
            return (
                <div className="promoted-setting">
                    <LabeledSwitch
                        label={spec.toggle.label}
                        value={spec.toggle.isOn}
                        tooltip={spec.toggle.description}
                        onToggle={this.onToggle}
                        tracking={toControlsRowTracking(spec.toggle.tracking)}
                    />
                </div>
            )
        }
        return (
            <div className="promoted-setting">
                <DualLabeledSwitch
                    leftLabel={spec.leftLabel}
                    rightLabel={spec.rightLabel}
                    value={spec.scale.scaleType === ScaleType.log}
                    onChange={this.onChangeScale}
                    tooltip={spec.scale.description}
                    tracking={toControlsRowTracking(spec.scale.tracking)}
                />
            </div>
        )
    }
}

function resolveSpec(
    manager: SettingsMenuManager,
    settingId: PromotableSettingId
): PromotedSettingSpec {
    switch (settingId) {
        case "relative":
            return { kind: "toggle", toggle: AbsRelToggle.makeSetting(manager) }
        case "zoom":
            return { kind: "toggle", toggle: ZoomToggle.makeSetting(manager) }
        case "noDataArea":
            return {
                kind: "toggle",
                toggle: NoDataAreaToggle.makeSetting(manager),
            }
        case "facetYDomain":
            return {
                kind: "toggle",
                toggle: FacetYDomainToggle.makeSetting(manager),
            }
        case "yScale":
            return makeScaleSpec(manager.yAxis, "y")
        case "xScale":
            return makeScaleSpec(manager.xAxis, "x")
        default: {
            const unreachable: never = settingId
            throw new Error(`Unhandled setting: ${unreachable}`)
        }
    }
}

function makeScaleSpec(
    axis: AxisConfig,
    axisLetter: "x" | "y"
): PromotedSettingSpec {
    return {
        kind: "scale",
        scale: AxisScaleToggle.makeSetting(axis),
        leftLabel: `${axisLetter}: linear`,
        rightLabel: `${axisLetter}: logarithmic`,
    }
}

function toControlsRowTracking(
    tracking: ChartSettingTrackNote
): `${ChartSettingTrackNote}_controls_row` {
    return `${tracking}_controls_row`
}
