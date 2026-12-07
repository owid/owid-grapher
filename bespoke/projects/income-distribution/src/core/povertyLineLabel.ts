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
    /** Where the text is anchored: its start when right of the ball, its end when left */
    textX: number
    /** Left edge of the × */
    clearX: number
    clearCenterX: number
    /** Everything drawn at the top of the line: the ball, the text and the × */
    box: LabelBox
}

/**
 * Lays out the label at the top of the poverty line: the ball at (`x`,
 * `ballY`), then the bold first line (`title`, or `label` without one), the ×
 * when there is one, `label` below a title, and a lighter `hint` below that.
 * It goes on the side with room: not overflowing `width` nor running into an
 * obstacle. With room on both, it takes the side where it covers less of
 * what's drawn (`curveTopAt`), else the right. Shared by the line's drawing
 * and the curve labels that keep clear of it.
 */
export function layoutPovertyLineLabel({
    x,
    ballY,
    width,
    title,
    label,
    hint,
    hasClear,
    curveTopAt,
    obstacles = [],
}: {
    x: number
    ballY: number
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

    const top = ballY - clearSize / 2
    const bottom = ballY + clearSize / 2 + extraLines * lineHeight
    const rightStart = x + ballRadius + gap
    // The × sits beside the first line (`title`), so extra lines only widen
    // the label if they extend past `titleWidth + clearSpace`
    const rightEnd = rightStart + Math.max(textWidth, titleWidth + clearSpace)
    const leftEnd = x - ballRadius
    const leftStart = leftEnd - gap - clearSpace - textWidth
    const isClear = (left: number, right: number): boolean =>
        !obstacles.some((box) => overlaps(box, { left, right, top, bottom }))
    const roomRight = rightEnd <= width && isClear(rightStart, rightEnd)
    const roomLeft = leftStart >= 0 && isClear(leftStart, leftEnd)
    const fitsRight =
        roomRight && roomLeft && curveTopAt
            ? areaUnder(curveTopAt, rightStart, rightEnd, top, bottom) <=
              areaUnder(curveTopAt, leftStart, leftEnd, top, bottom)
            : roomRight

    const textX = fitsRight ? rightStart : x - ballRadius - gap - clearSpace
    const clearX = fitsRight
        ? textX + titleWidth + gap / 2
        : x - ballRadius - gap - clearSize
    const box: LabelBox = fitsRight
        ? { left: x - ballRadius, right: rightEnd, top, bottom }
        : { left: textX - textWidth, right: x + ballRadius, top, bottom }
    return {
        fitsRight,
        textX,
        clearX,
        clearCenterX: clearX + clearSize / 2,
        box,
    }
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
