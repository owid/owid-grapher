import { pairs } from "d3-array"
import * as R from "remeda"
import { BinsAroundMidpoint } from "./ColorRamp"

/**
 * Counts the bins on each side of the midpoint. Returns undefined unless there
 * are thresholds on both sides of the midpoint.
 */
export function countBinsAroundMidpoint(
    thresholds: number[],
    midpoint: number
): BinsAroundMidpoint | undefined {
    const isOnBothSides =
        thresholds.some((threshold) => threshold < midpoint) &&
        thresholds.some((threshold) => threshold > midpoint)
    if (!isOnBothSides) return undefined

    const bins = pairs(thresholds)
    const sides = bins.map(([min, max], index) => {
        // Many charts have a placeholder (often 0) as their first or last
        // threshold if that bin is open-ended, e.g. [0, -10, 0, 10, 0]
        const isOutOfOrder = min > max
        const lower = isOutOfOrder && index === 0 ? -Infinity : min
        const upper =
            isOutOfOrder && index === bins.length - 1 ? Infinity : max

        if (lower === midpoint && upper === midpoint) return "midpoint"
        if (upper <= midpoint) return "below"
        if (lower >= midpoint) return "above"
        return "midpoint"
    })

    return {
        numBelow: R.sumBy(sides, (side) => (side === "below" ? 1 : 0)),
        numAbove: R.sumBy(sides, (side) => (side === "above" ? 1 : 0)),
        hasMidpointBin: sides.includes("midpoint"),
    }
}
