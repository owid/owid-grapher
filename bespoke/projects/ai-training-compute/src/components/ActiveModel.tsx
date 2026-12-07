import { useEffect, useId, useRef, useState } from "react"
import { useMediaQuery } from "usehooks-ts"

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
import { ModelMarks, RangeEnd, Rect } from "../core/modelMarks.js"

/** Padding of the box behind a range's end label */
const RANGE_END_LABEL_BOX_PADDING = 2
/** Gap between a range's line and its end label's box */
const RANGE_END_LABEL_BOX_GAP = 2
/** Radius of the corners of the box behind a range's end label */
const RANGE_END_LABEL_BOX_RADIUS = 2

const RANGE_GROWTH_DURATION_MS = 700
const REDUCED_MOTION_MEDIA_QUERY = "(prefers-reduced-motion: reduce)"

/**
 * The active model on top of the others: its range, clipped like the others
 * or growing to its full length, the labels at the ends of a selected range,
 * and its dot with a ring around it
 */
export function ActiveModel({
    model,
    marks,
    colorBy,
    rangeEnds,
    showRange,
    showFullRange,
    isLeft,
}: {
    model: AiModel
    marks: ModelMarks
    colorBy: ColorBy
    /** The ends of its range that are labeled once it has grown */
    rangeEnds: RangeEnd[]
    showRange: boolean
    showFullRange: boolean
    /** Whether the end labels go on the range's left */
    isLeft: boolean
}) {
    const dotProps = marks.getDotProps(model, true)
    const group = getGroup(colorBy, model)
    const rangeProps = showRange ? marks.getRangeProps(model, true) : undefined
    const overflow = showRange ? marks.getRangeOverflow(model, true) : undefined
    const endLabels = rangeEnds.map((end) => (
        <RangeEndLabel
            key={end.key}
            end={end}
            color={group?.color ?? GRAY_50}
            backgroundColor={group?.backgroundColor ?? "#fff"}
            isLeft={isLeft}
        />
    ))
    return (
        <>
            {rangeProps &&
                (showFullRange ? (
                    <GrowingRange
                        rangeProps={rangeProps}
                        startClipRect={marks.rangeClipRect}
                    >
                        {endLabels}
                    </GrowingRange>
                ) : (
                    <g pointerEvents="none">
                        <rect
                            {...rangeProps}
                            clipPath="url(#compute-chart-range-clip)"
                        />
                        {overflow && <line {...overflow} />}
                    </g>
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

/**
 * A range revealed from the clip area outwards, then its end labels. The
 * grown distance rises exponentially, so the part near the plot grows slowly
 * enough to see before the rest speeds off the page
 */
function GrowingRange({
    rangeProps,
    startClipRect,
    children,
}: {
    rangeProps: Rect & { fill: string }
    startClipRect: Rect
    /** Drawn once the range has grown */
    children: React.ReactNode
}) {
    const prefersReducedMotion = useMediaQuery(REDUCED_MOTION_MEDIA_QUERY)
    const [hasFinishedGrowing, setHasFinishedGrowing] = useState(false)
    const hasGrown = hasFinishedGrowing || prefersReducedMotion
    const clipRectRef = useRef<SVGRectElement>(null)
    const clipId = `compute-chart-range-growth-${useId().replace(/[^a-zA-Z0-9]/g, "")}`

    const growthUp = Math.max(0, startClipRect.y - rangeProps.y)
    const growthDown = Math.max(
        0,
        rangeProps.y +
            rangeProps.height -
            (startClipRect.y + startClipRect.height)
    )

    useEffect(() => {
        const clipRect = clipRectRef.current
        if (hasGrown || !clipRect) return
        const grownAt = (distance: number, progress: number): number =>
            (distance + 1) ** progress - 1
        let frame = 0
        const start = performance.now()
        const step = (now: number): void => {
            const progress = Math.min(
                1,
                (now - start) / RANGE_GROWTH_DURATION_MS
            )
            const up = grownAt(growthUp, progress)
            const down = grownAt(growthDown, progress)
            clipRect.setAttribute("y", String(startClipRect.y - up))
            clipRect.setAttribute(
                "height",
                String(startClipRect.height + up + down)
            )
            if (progress < 1) frame = requestAnimationFrame(step)
            else setHasFinishedGrowing(true)
        }
        frame = requestAnimationFrame(step)
        return () => cancelAnimationFrame(frame)
    }, [hasGrown, growthUp, growthDown, startClipRect])

    if (hasGrown)
        return (
            <>
                <rect {...rangeProps} pointerEvents="none" />
                {children}
            </>
        )
    return (
        <>
            <defs>
                <clipPath id={clipId}>
                    <rect ref={clipRectRef} {...startClipRect} />
                </clipPath>
            </defs>
            <rect
                {...rangeProps}
                clipPath={`url(#${clipId})`}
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
    const lineOffset = RANGE_WIDTH / 2 + RANGE_END_LABEL_BOX_GAP
    const boxX = isLeft ? end.x - lineOffset - boxWidth : end.x + lineOffset
    const boxY = end.isTop ? end.y : end.y - boxHeight
    const textY = end.isTop ? boxY + padding : boxY + padding + 0.8 * FONT_SIZE
    return (
        <g pointerEvents="none">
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
