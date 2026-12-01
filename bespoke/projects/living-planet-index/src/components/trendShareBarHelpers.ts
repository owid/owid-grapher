import { Bounds } from "@ourworldindata/utils"

import type { SpeciesRow } from "../core/speciesTableHelpers.js"
import type { TrendClass } from "../core/populationHelpers.js"

export interface TrendShareBarSegment {
    trend: TrendClass
    count: number
    widthPx: number
    shareText: string
    labelSide?: "start" | "end"
}

const SEGMENT_GAP_PX = 1
const LABEL_PADDING_PX = 6
const LABEL_FONT = { fontSize: 13, fontWeight: 500 }

const TRENDS_IN_ORDER: TrendClass[] = [
    "declining",
    "littleChange",
    "increasing",
]

export function layoutTrendShareBar(
    counts: Pick<SpeciesRow, "declining" | "littleChange" | "increasing">,
    barWidthPx: number
): TrendShareBarSegment[] {
    const presentTrends = TRENDS_IN_ORDER.filter((trend) => counts[trend] > 0)
    const total = presentTrends.reduce((sum, trend) => sum + counts[trend], 0)
    const gapsWidthPx = (presentTrends.length - 1) * SEGMENT_GAP_PX
    const availableWidthPx = barWidthPx - gapsWidthPx

    return presentTrends.map((trend, index) => {
        const count = counts[trend]
        const widthPx = (count / total) * availableWidthPx
        const shareText = `${Math.round((100 * count) / total)}%`
        const segment: TrendShareBarSegment = {
            trend,
            count,
            widthPx,
            shareText,
        }
        const labelSide = getLabelSide(index, presentTrends.length)
        if (!labelSide) return segment
        if (!doesLabelFit(shareText, widthPx)) return segment
        return { ...segment, labelSide }
    })
}

function getLabelSide(
    index: number,
    segmentCount: number
): "start" | "end" | undefined {
    if (index === 0) return "start"
    if (index === segmentCount - 1) return "end"
    return undefined
}

function doesLabelFit(text: string, segmentWidthPx: number): boolean {
    const textWidthPx = Bounds.forText(text, LABEL_FONT).width
    return textWidthPx + 2 * LABEL_PADDING_PX <= segmentWidthPx
}
