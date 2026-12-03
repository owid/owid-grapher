import { DualLabeledSwitch } from "../../../../components/DualLabeledSwitch/DualLabeledSwitch.js"

import { YScaleType } from "../core/constants.js"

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
            leftLabel="Y axis: linear"
            rightLabel="logarithmic"
            value={yScaleType === "log"}
            onChange={(isLog) => onChange(isLog ? "log" : "linear")}
        />
    )
}
