import { TextWrap } from "@ourworldindata/components"

import { DualLabeledSwitch } from "../../../../components/DualLabeledSwitch/DualLabeledSwitch.js"

import { YScaleType } from "../core/constants.js"

const LEFT_LABEL = "Y axis: linear"
const RIGHT_LABEL = "logarithmic"
const FONT_SIZE = 12
const GAP = 8
const TRACK_WIDTH = 29

/** Width of the switch, from its labels and its DualLabeledSwitch.scss sizes */
export function getYScaleSwitchWidth(): number {
    const labelWidth = (text: string): number =>
        new TextWrap({ text, maxWidth: Infinity, fontSize: FONT_SIZE }).width
    return (
        labelWidth(LEFT_LABEL) +
        GAP +
        TRACK_WIDTH +
        GAP +
        labelWidth(RIGHT_LABEL)
    )
}

/** Logarithmic or linear y axis */
export function YScaleSwitch({
    yScaleType,
    onChange,
}: {
    yScaleType: YScaleType
    onChange: (type: YScaleType) => void
}) {
    return (
        <DualLabeledSwitch
            className="y-scale-switch"
            leftLabel={LEFT_LABEL}
            rightLabel={RIGHT_LABEL}
            value={yScaleType === "log"}
            onChange={(isLog) => onChange(isLog ? "log" : "linear")}
        />
    )
}
