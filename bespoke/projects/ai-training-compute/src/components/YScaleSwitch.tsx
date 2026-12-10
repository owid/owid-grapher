import { DualLabeledSwitch, TextWrap } from "@ourworldindata/components"

import { useTippyContainer } from "../../../../hooks/useTippyContainer.js"

import { FONT_SIZE, YScaleType } from "../core/constants.js"

const LEFT_LABEL = "Y axis: linear"
const RIGHT_LABEL = "logarithmic"
const GAP = 8
const TRACK_WIDTH = 29
/** Font Awesome's 1.25em width plus 0.333em padding on each side, at 0.875em */
const INFO_ICON_WIDTH = (1.25 + 2 * 0.333) * 0.875 * FONT_SIZE

const TOOLTIP =
    "A linear scale evenly spaces values, where each increment represents a consistent change. A logarithmic scale uses multiples of the starting value, with each increment representing the same percentage increase."

/** Width of the switch, from its labels and its DualLabeledSwitch.scss sizes */
export function getYScaleSwitchWidth(): number {
    const labelWidth = (text: string): number =>
        new TextWrap({ text, maxWidth: Infinity, fontSize: FONT_SIZE }).width
    return (
        labelWidth(LEFT_LABEL) +
        GAP +
        TRACK_WIDTH +
        GAP +
        labelWidth(RIGHT_LABEL) +
        INFO_ICON_WIDTH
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
    const { ref, getTippyContainer } = useTippyContainer<HTMLDivElement>()

    return (
        <div ref={ref} className="y-scale-switch">
            <DualLabeledSwitch
                leftLabel={LEFT_LABEL}
                rightLabel={RIGHT_LABEL}
                value={yScaleType === "log"}
                onChange={(isLog) => onChange(isLog ? "log" : "linear")}
                tooltip={TOOLTIP}
                tooltipTheme="light"
                tooltipAppendTo={getTippyContainer}
            />
        </div>
    )
}
