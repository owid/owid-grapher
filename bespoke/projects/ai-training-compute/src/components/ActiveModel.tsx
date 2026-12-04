import { Bounds } from "@ourworldindata/utils"
import {
    GRAY_50,
    GRAY_80,
} from "@ourworldindata/grapher/src/color/ColorConstants.js"

import {
    AiModel,
    ColorBy,
    FONT_SIZE,
    LABELED_POINT_RADIUS,
    POINT_RADIUS,
    RANGE_WIDTH,
} from "../core/constants.js"
import { getGroup } from "../core/colorSchemes.js"
import { ModelMarks, RangeEnd } from "../core/modelMarks.js"

/** Padding of the box behind a range's end label */
const RANGE_END_LABEL_BOX_PADDING = 2
/** Gap between a range's line and its end label's box */
const RANGE_END_LABEL_BOX_GAP = 2
/** Radius of the corners of the box behind a range's end label */
const RANGE_END_LABEL_BOX_RADIUS = 2

/**
 * The active model on top of the others: its range in full, the labels at the
 * ends of a selected range, and its dot with a ring around it
 */
export function ActiveModel({
    model,
    marks,
    colorBy,
    rangeEnds,
    showRange,
    isLeft,
}: {
    model: AiModel
    marks: ModelMarks
    colorBy: ColorBy
    /** The ends of its range that are labeled */
    rangeEnds: RangeEnd[]
    showRange: boolean
    /** Whether the end labels go on the range's left */
    isLeft: boolean
}) {
    const dotProps = marks.getDotProps(model, true)
    const group = getGroup(colorBy, model)
    return (
        <>
            {showRange && (
                <rect
                    {...marks.getRangeProps(model, true)}
                    pointerEvents="none"
                />
            )}
            {rangeEnds.map((end) => (
                <RangeEndLabel
                    key={end.key}
                    end={end}
                    color={group?.color ?? GRAY_50}
                    backgroundColor={group?.backgroundColor ?? "#fff"}
                    isLeft={isLeft}
                />
            ))}
            <circle
                {...dotProps}
                r={LABELED_POINT_RADIUS}
                pointerEvents="none"
            />
            <circle
                cx={dotProps.cx}
                cy={dotProps.cy}
                r={POINT_RADIUS + 2}
                fill="none"
                stroke={GRAY_80}
                strokeWidth={1.5}
                pointerEvents="none"
            />
        </>
    )
}

function RangeEndLabel({
    end,
    color,
    backgroundColor,
    isLeft,
}: {
    end: RangeEnd
    color: string
    backgroundColor: string
    isLeft: boolean
}) {
    const padding = RANGE_END_LABEL_BOX_PADDING
    const textWidth = Bounds.forText(end.text, {
        fontSize: FONT_SIZE,
        fontWeight: 700,
    }).width
    const boxWidth = textWidth + 2 * padding
    const boxHeight = FONT_SIZE + 2 * padding
    // A box beside the line: on its left on small screens, where the newest
    // models' labels would run off the right, otherwise on its right. Its top
    // edge lines up with a top end, its bottom edge with a bottom end
    const lineOffset = RANGE_WIDTH / 2 + RANGE_END_LABEL_BOX_GAP
    const boxX = isLeft ? end.x - lineOffset - boxWidth : end.x + lineOffset
    const boxY = end.isTop ? end.y : end.y - boxHeight
    // The hanging baseline at a top end, the alphabetic one, about 0.2 em
    // above the text's bottom, at a bottom end
    const textY = end.isTop ? boxY + padding : boxY + padding + 0.8 * FONT_SIZE
    return (
        <g pointerEvents="none">
            {/* Legible over whatever the page has outside the chart */}
            <rect
                x={boxX}
                y={boxY}
                width={boxWidth}
                height={boxHeight}
                rx={RANGE_END_LABEL_BOX_RADIUS}
                fill={backgroundColor}
            />
            <text
                x={isLeft ? boxX + boxWidth - padding : boxX + padding}
                textAnchor={isLeft ? "end" : "start"}
                y={textY}
                dominantBaseline={end.isTop ? "hanging" : "auto"}
                fontSize={FONT_SIZE}
                fontWeight={700}
                fill={color}
            >
                {end.text}
            </text>
        </g>
    )
}
