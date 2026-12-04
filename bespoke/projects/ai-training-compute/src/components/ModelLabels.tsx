import { BezierArrow } from "@ourworldindata/grapher"
import {
    GRAY_70,
    GRAY_80,
} from "@ourworldindata/grapher/src/color/ColorConstants.js"

import {
    BACKGROUND_COLOR,
    FONT_SIZE,
    LABEL_RING_RADIUS,
    LABEL_RING_WIDTH,
} from "../core/constants.js"
import { getModelLabelArrow, ModelLabelPlacement } from "../core/modelLabels.js"

/** Background-colored outline around a label's text, in px */
const LABEL_HALO_WIDTH = 2.5
/** Background-colored outline around a label's arrow, in px */
const LABEL_ARROW_HALO_WIDTH = 1
const LABEL_ARROW_HEAD_LENGTH = 4

/** Name labels for the landmark models, each with an arrow to its dot */
export function ModelLabels({ labels }: { labels: ModelLabelPlacement[] }) {
    return (
        <>
            {labels.map((label) => (
                <ModelLabel key={`label-${label.model.model}`} label={label} />
            ))}
        </>
    )
}

function ModelLabel({ label }: { label: ModelLabelPlacement }) {
    const { box, textX, anchor, dotX, dotY, name } = label
    const textY = box.y + box.height / 2
    const arrow = getModelLabelArrow(box, anchor, { x: dotX, y: dotY })
    return (
        <g pointerEvents="none">
            <BezierArrow
                {...arrow}
                color={BACKGROUND_COLOR}
                width={1 + 2 * LABEL_ARROW_HALO_WIDTH}
                headLength={LABEL_ARROW_HEAD_LENGTH}
            />
            <BezierArrow
                {...arrow}
                color={GRAY_70}
                width={1}
                headLength={LABEL_ARROW_HEAD_LENGTH}
            />
            {/* Picks the labeled dot out of the crowd around it */}
            <circle
                cx={dotX}
                cy={dotY}
                r={LABEL_RING_RADIUS}
                fill="none"
                stroke={GRAY_80}
                strokeWidth={LABEL_RING_WIDTH}
            />
            <text
                x={textX}
                y={textY}
                textAnchor={anchor}
                dominantBaseline="middle"
                fontSize={FONT_SIZE}
                fill={GRAY_80}
                stroke={BACKGROUND_COLOR}
                strokeWidth={2 * LABEL_HALO_WIDTH}
                strokeLinejoin="round"
                paintOrder="stroke"
            >
                {name}
            </text>
        </g>
    )
}
