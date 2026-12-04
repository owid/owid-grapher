import { BezierArrow } from "@ourworldindata/grapher"
import { GRAY_70 } from "@ourworldindata/grapher/src/color/ColorConstants.js"

import { SMALL_FONT_SIZE } from "../core/constants.js"
import {
    ARROW_HANDLE_OFFSET_SHARE,
    ARROW_HEAD_LENGTH,
    ARROW_LINE_HEIGHT,
    ARROW_TEXT_REST,
    ThousandfoldArrowLayout,
} from "../core/thousandfoldArrows.js"

export function ThousandfoldArrows({
    layout,
}: {
    layout: ThousandfoldArrowLayout
}) {
    return (
        <g pointerEvents="none">
            {layout.labels.map(
                ({
                    low,
                    side,
                    showsRest,
                    textCenterX,
                    arrowX,
                    tipY,
                    arrowLength,
                    factor,
                }) => {
                    const midY = tipY + arrowLength / 2
                    const handleOffset = ARROW_HANDLE_OFFSET_SHARE * arrowLength
                    const towardsText =
                        side === "left" ? -handleOffset : handleOffset
                    return (
                        <g key={low}>
                            <BezierArrow
                                start={{ x: arrowX, y: tipY + arrowLength }}
                                startHandleOffset={{
                                    x: towardsText,
                                    y: -handleOffset,
                                }}
                                endHandleOffset={{
                                    x: towardsText,
                                    y: handleOffset,
                                }}
                                end={{ x: arrowX, y: tipY }}
                                color={GRAY_70}
                                width={1}
                                headLength={ARROW_HEAD_LENGTH}
                                headDirection="chord"
                            />
                            <text
                                x={textCenterX}
                                y={
                                    showsRest
                                        ? midY - ARROW_LINE_HEIGHT / 2
                                        : midY
                                }
                                textAnchor="middle"
                                dominantBaseline="middle"
                                fontSize={SMALL_FONT_SIZE}
                                fill={GRAY_70}
                            >
                                <tspan fontWeight={500}>{factor}×</tspan>
                                {showsRest && (
                                    <tspan
                                        x={textCenterX}
                                        dy={ARROW_LINE_HEIGHT}
                                    >
                                        {ARROW_TEXT_REST}
                                    </tspan>
                                )}
                            </text>
                        </g>
                    )
                }
            )}
        </g>
    )
}
