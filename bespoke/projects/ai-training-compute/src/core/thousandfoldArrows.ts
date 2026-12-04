import * as R from "remeda"

import { Bounds } from "@ourworldindata/utils"

import { FONT_SIZE, SMALL_FONT_SIZE } from "./constants.js"
import { formatFlopInWords } from "./formatFlop.js"
import { Box } from "./labelPlacement.js"

const ARROW_TEXT_GAP = 4
export const ARROW_HEAD_LENGTH = 4
/** Half the arrowhead's width: BezierArrow's heads are at 45° */
const ARROW_HEAD_HALF_WIDTH = ARROW_HEAD_LENGTH * Math.SQRT1_2
/** Least space between an arrowhead and either end of its label */
const ARROW_LABEL_INSET = 2
/**
 * How far each 1,000× arrow's handles sit from its start and end, beside the
 * arrow towards its text and along it towards its middle, as a share of its
 * length
 */
export const ARROW_HANDLE_OFFSET_SHARE = 6 / 22

/** How far a curve this long bulges towards its text: ¾ of its handles' offset */
function getArrowBulge(arrowLength: number): number {
    return (3 / 4) * ARROW_HANDLE_OFFSET_SHARE * arrowLength
}
export const ARROW_TEXT_REST = "more compute"
export const ARROW_LINE_HEIGHT = SMALL_FONT_SIZE
/** An arrow is as long as its two lines of text */
const ARROW_LENGTH = 2 * ARROW_LINE_HEIGHT
/** Length of an arrow beside "1,000×" alone */
const ARROW_SHORT_LENGTH = 14
/** Least space between an arrow and its text and the tick labels around them */
const ARROW_MIN_LABEL_GAP = 6
/**
 * How far an arrow's text may reach left of the chart, into the frame's
 * padding, before the text moves to the arrow's right
 */
const ARROW_TEXT_OVERHANG = 8

export interface ThousandfoldArrowLayout {
    labels: {
        low: number
        /** Which side of the arrow its text is on */
        side: "left" | "right"
        showsRest: boolean
        textCenterX: number
        arrowX: number
        /** The arrow's tip; arrow and text center between the two ticks */
        tipY: number
        arrowLength: number
        factor: string
        box: Box
    }[]
}

/**
 * Curved arrows spelling out that each labeled gridline is a thousand times
 * the one below: between 1,000, 1 million and 1 billion when those are in
 * view, otherwise between the lowest labels in view. Each points up at the
 * upper tick's label, centered on its power of ten where it can, and never
 * nearer than ARROW_LABEL_INSET to either end of the label. Its text,
 * "1,000×" over "more compute", sits to its left, reaching at most
 * ARROW_TEXT_OVERHANG into the frame's padding and keeping
 * ARROW_MIN_LABEL_GAP from the tick labels above and below. Otherwise a
 * shorter arrow has "1,000×" alone on its left, or on its right, in the plot.
 */
export function layoutThousandfoldArrows({
    tickExponents,
    yScale,
    labelSpan,
}: {
    tickExponents: number[]
    yScale: (value: number) => number
    /** A tick label's left and right edges, and the middle of its power of ten */
    labelSpan: (value: number) => {
        left: number
        right: number
        anchor: number
    }
}): ThousandfoldArrowLayout | undefined {
    const steps = tickExponents
        .slice(0, -1)
        .map((exp, i) => [exp, tickExponents[i + 1]] as const)
    const preferred = steps.filter(([low]) => low === 3 || low === 6)
    const pairs = (preferred.length === 2 ? preferred : steps).slice(0, 2)
    if (pairs.length === 0) return undefined

    const widthOf = (text: string): number =>
        Bounds.forText(text, { fontSize: SMALL_FONT_SIZE }).width
    const labels = pairs.map(([low, high]) => {
        const factor = formatFlopInWords(10 ** (high - low), {
            significantDigits: 1,
        })
        const factorWidth = widthOf(`${factor}×`)
        const stackedWidth = Math.max(factorWidth, widthOf(ARROW_TEXT_REST))
        const span = labelSpan(10 ** high)
        const inset = ARROW_HEAD_HALF_WIDTH + ARROW_LABEL_INSET
        const minX = span.left + inset
        const maxX = span.right - inset
        /** The arrow's x with text this wide on its left, if it fits */
        const leftArrowXFor = (
            textWidth: number,
            arrowLength: number
        ): number | undefined => {
            const leastX =
                textWidth -
                ARROW_TEXT_OVERHANG +
                ARROW_TEXT_GAP +
                getArrowBulge(arrowLength)
            const x = Math.max(span.anchor, leastX, minX)
            return x <= maxX ? x : undefined
        }
        const spaceBetweenLabels =
            yScale(10 ** low) - yScale(10 ** high) - FONT_SIZE
        const hasRoomForTwoLines =
            spaceBetweenLabels - ARROW_LENGTH >= 2 * ARROW_MIN_LABEL_GAP

        const stackedX = hasRoomForTwoLines
            ? leftArrowXFor(stackedWidth, ARROW_LENGTH)
            : undefined
        const factorOnlyX =
            stackedX === undefined
                ? leftArrowXFor(factorWidth, ARROW_SHORT_LENGTH)
                : undefined
        const leftX = stackedX ?? factorOnlyX
        const side: "left" | "right" = leftX === undefined ? "right" : "left"
        const showsRest = stackedX !== undefined
        const textWidth = showsRest ? stackedWidth : factorWidth
        const arrowLength = showsRest ? ARROW_LENGTH : ARROW_SHORT_LENGTH
        const tipY =
            (yScale(10 ** low) + yScale(10 ** high)) / 2 - arrowLength / 2
        const arrowX =
            leftX ??
            R.clamp(span.anchor, { min: minX, max: Math.max(minX, maxX) })
        const toText = getArrowBulge(arrowLength) + ARROW_TEXT_GAP
        const textLeft =
            side === "left" ? arrowX - toText - textWidth : arrowX + toText
        const boxLeft = Math.min(textLeft, arrowX - 2)
        const boxRight = Math.max(textLeft + textWidth, arrowX + 2)
        return {
            low,
            side,
            showsRest,
            textCenterX: textLeft + textWidth / 2,
            arrowX,
            tipY,
            arrowLength,
            factor,
            box: {
                x: boxLeft,
                y: tipY,
                width: boxRight - boxLeft,
                height: arrowLength,
            },
        }
    })
    return { labels }
}
