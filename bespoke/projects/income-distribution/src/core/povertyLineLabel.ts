import * as R from "remeda"
import { Bounds } from "@ourworldindata/utils"

import { overlaps, type LabelBox } from "./curveLabels.js"

/** The poverty line's label metrics, in px (see PovertyLine in components/chart/PovertyLine.tsx) */
export const POVERTY_LINE_LABEL = {
    fontSize: 12,
    ballRadius: 5,
    gap: 6,
    clearSize: 14,
    lineHeight: 14,
} as const

interface PovertyLineLabelLayout {
    /** Whether the label sits right of the ball (else left of it) */
    fitsRight: boolean
    /**
     * Where the ball sits on the line: `ballY`, or lower when there's no room
     * beside it up there
     */
    ballY: number
    /** Where the text is anchored: its start when right of the ball, its end when left */
    textX: number
    /** Left edge of the × */
    clearX: number
    clearCenterX: number
    /** Everything drawn at the top of the line: the ball, the text and the × */
    box: LabelBox
    /** Whether the `hint` line shows: it's left out where it would get in the way */
    showHint: boolean
}

type LayoutParams = Parameters<typeof layoutPovertyLineLabel>[0]

/** Room kept between the label and an obstacle, in px */
const OBSTACLE_PADDING = 4

/**
 * Lays out the label at the top of the poverty line: the ball at (`x`,
 * `ballY`), then the bold first line (`title`, or `label` without one), the ×
 * when there is one, `label` below a title, and a lighter `hint` below that.
 * It never leaves the chart's width, and goes on the side with room: not
 * running into an obstacle. With room on both, it takes the side where it
 * covers less of what's drawn (`curveTopAt`), else the right. With room on
 * neither, it first leaves out the hint, then moves the ball down the line,
 * no lower than `maxBallY`, until one side is clear, taking the side that
 * needs the smaller drop. Shared by the line's drawing and the curve labels
 * that keep clear of it.
 */
export function layoutPovertyLineLabel(params: {
    x: number
    /** Where the ball goes when there's room beside it: the line's top */
    ballY: number
    /** The lowest the ball may move to make room; default `ballY` (it stays) */
    maxBallY?: number
    width: number
    title?: string
    label: string
    hint?: string
    hasClear: boolean
    /**
     * The top of what's drawn at a pixel x, as a pixel y (the stack's top, or
     * the highest curve): the label goes where it covers less of it
     */
    curveTopAt?: (x: number) => number
    obstacles?: LabelBox[]
}): PovertyLineLabelLayout {
    const { hint, ballY } = params
    const atTop = { ...params, maxBallY: ballY }
    const attempts: LayoutParams[] = [
        atTop,
        ...(hint ? [{ ...atTop, hint: undefined }] : []),
        params,
        ...(hint ? [{ ...params, hint: undefined }] : []),
    ]
    let bestEffort: PlacedLabel | undefined
    for (const attempt of attempts) {
        const placed = placeLabel(attempt)
        if (placed.isClear) return placed
        // Without a clear spot, the label at the top, without its hint
        if (attempt.maxBallY === ballY) bestEffort = placed
    }
    return bestEffort ?? placeLabel(atTop)
}

type PlacedLabel = PovertyLineLabelLayout & {
    /** Whether it's clear of every obstacle */
    isClear: boolean
}

function placeLabel({
    x,
    ballY,
    maxBallY = ballY,
    width,
    title,
    label,
    hint,
    hasClear,
    curveTopAt,
    obstacles = [],
}: {
    x: number
    /** Where the ball goes when there's room beside it: the line's top */
    ballY: number
    /** The lowest the ball may move to make room; default `ballY` (it stays) */
    maxBallY?: number
    width: number
    title?: string
    label: string
    hint?: string
    hasClear: boolean
    /**
     * The top of what's drawn at a pixel x, as a pixel y (the stack's top, or
     * the highest curve): the label goes where it covers less of it
     */
    curveTopAt?: (x: number) => number
    obstacles?: LabelBox[]
}): PlacedLabel {
    const { fontSize, ballRadius, gap, clearSize, lineHeight } =
        POVERTY_LINE_LABEL
    const clearSpace = hasClear ? gap / 2 + clearSize : 0
    const titleWidth = Bounds.forText(title ?? label, {
        fontSize,
        fontWeight: 700,
    }).width
    const textWidth = Math.max(
        titleWidth,
        title ? Bounds.forText(label, { fontSize, fontWeight: 400 }).width : 0,
        hint
            ? Bounds.forText(hint, {
                  fontSize,
                  fontWeight: 400,
                  isItalic: true,
              }).width
            : 0
    )
    const extraLines = (title ? 1 : 0) + (hint ? 1 : 0)
    const above = clearSize / 2
    const below = clearSize / 2 + extraLines * lineHeight

    // The text's extent beside the ball on either side. The × sits beside the
    // first line (`title`), so extra lines only widen the label if they
    // extend past `titleWidth + clearSpace`
    const rightWidth = Math.max(textWidth, titleWidth + clearSpace)
    const leftWidth = gap + clearSpace + textWidth
    let rightStart = x + ballRadius + gap
    let rightEnd = rightStart + rightWidth
    let leftEnd = x - ballRadius
    let leftStart = leftEnd - leftWidth
    let roomRight = rightEnd <= width
    let roomLeft = leftStart >= 0
    // Too wide for either side (a very narrow chart): only the side with more
    // room, shifted back inside the chart, over the line if need be
    if (!roomRight && !roomLeft) {
        if (width - x >= x) {
            rightEnd = width
            rightStart = Math.max(0, width - rightWidth)
            roomRight = true
        } else {
            leftStart = 0
            leftEnd = Math.min(width, leftWidth)
            roomLeft = true
        }
    }
    // The sides within the chart's width, the right first
    const sides = (
        [
            { isRight: true, start: rightStart, end: rightEnd },
            { isRight: false, start: leftStart, end: leftEnd },
        ] as const
    ).filter(({ isRight }) => (isRight ? roomRight : roomLeft))
    // Where it goes when no side is clear at all
    const fallbackSide = sides[0]

    // The highest the ball can sit, from `ballY` down, with the side's text
    // clear of every obstacle; undefined when that's below `maxBallY`
    const clearBallY = (start: number, end: number): number | undefined => {
        let y = ballY
        for (let i = 0; i <= obstacles.length; i++) {
            const box = {
                left: start,
                right: end,
                top: y - above,
                bottom: y + below,
            }
            const hits = obstacles.filter((obstacle) =>
                overlaps(obstacle, box, OBSTACLE_PADDING)
            )
            if (hits.length === 0) return y
            y =
                Math.max(...hits.map((hit) => hit.bottom)) +
                OBSTACLE_PADDING +
                above
            if (y > maxBallY) return undefined
        }
        return undefined
    }
    // The ball counts too, so it never sits against an obstacle either
    const placed = sides.map((side) => ({
        ...side,
        y: side.isRight
            ? clearBallY(Math.min(side.start, x - ballRadius), side.end)
            : clearBallY(side.start, Math.max(side.end, x + ballRadius)),
    }))
    const clearAtTop = placed.filter((side) => side.y === ballY)
    const dropped = R.firstBy(
        placed.filter((side) => side.y !== undefined),
        (side) => side.y ?? Infinity
    )
    const chosen =
        clearAtTop.length === 2 && curveTopAt
            ? areaUnder(
                  curveTopAt,
                  rightStart,
                  rightEnd,
                  ballY - above,
                  ballY + below
              ) <=
              areaUnder(
                  curveTopAt,
                  leftStart,
                  leftEnd,
                  ballY - above,
                  ballY + below
              )
                ? clearAtTop[0]
                : clearAtTop[1]
            : (clearAtTop[0] ?? dropped ?? { ...fallbackSide, y: ballY })
    const fitsRight = chosen.isRight
    const y = chosen.y ?? ballY

    const textX = fitsRight ? chosen.start : chosen.end - gap - clearSpace
    const clearX = fitsRight
        ? textX + titleWidth + gap / 2
        : chosen.end - gap - clearSize
    const top = y - above
    const bottom = y + below
    const box: LabelBox = fitsRight
        ? {
              left: Math.min(x - ballRadius, chosen.start),
              right: chosen.end,
              top,
              bottom,
          }
        : {
              left: chosen.start,
              right: Math.max(x + ballRadius, chosen.end),
              top,
              bottom,
          }
    return {
        fitsRight,
        ballY: y,
        textX,
        clearX,
        clearCenterX: clearX + clearSize / 2,
        box,
        showHint: hint !== undefined,
        isClear: clearAtTop.length > 0 || dropped !== undefined,
    }
}

/**
 * The lowest the poverty line's ball moves to make room for its label: the
 * plot's upper half, so it still reads as the line's top
 */
export function povertyLineMaxBallY(
    plotTop: number,
    plotBottom: number
): number {
    return plotTop + (plotBottom - plotTop) / 2
}

/** Pixel step at which the label's overlap with the curve is sampled */
const OVERLAP_STEP = 2

/**
 * How much of the box from `start` to `end` (and `top` to `bottom`)
 * lies under the curve, in px², sampled every few px
 */
function areaUnder(
    curveTopAt: (x: number) => number,
    start: number,
    end: number,
    top: number,
    bottom: number
): number {
    let area = 0
    for (let x = start; x < end; x += OVERLAP_STEP) {
        const covered = bottom - Math.max(curveTopAt(x), top)
        if (covered > 0) area += covered * OVERLAP_STEP
    }
    return area
}

/**
 * The top of what's drawn at any pixel x, linearly interpolated between the
 * points (`xs` ascending); below the plot (`Infinity`) outside them
 */
export function makeCurveTopAt(
    xs: readonly number[],
    ys: readonly number[]
): (x: number) => number {
    return (x) => {
        const i = R.sortedIndex(xs, x)
        if (i >= xs.length) return Infinity
        if (i === 0) return xs[0] === x ? ys[0] : Infinity
        const t = (x - xs[i - 1]) / (xs[i] - xs[i - 1])
        return ys[i - 1] + t * (ys[i] - ys[i - 1])
    }
}
