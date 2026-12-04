import { AiModel } from "./constants.js"

/**
 * Epoch's confidence labels for a training compute estimate, as 90%
 * confidence intervals, from its documentation ("Estimating confidence",
 * https://epoch.ai/data/ai-models-documentation/estimation):
 * Confident ±3×, Likely ±10×, Speculative ±31× (about 0.5, 1 and 1.5 orders
 * of magnitude). The factors are multiplicative, so the interval runs from
 * the estimate divided by the factor to the estimate times it.
 */
export const CONFIDENCE_FACTORS: Record<string, number> = {
    Confident: 3,
    Likely: 10,
    Speculative: 31,
}

function getConfidenceFactor(
    confidence: string | undefined
): number | undefined {
    return confidence ? CONFIDENCE_FACTORS[confidence] : undefined
}

/** The 90% range for a model's compute, if its confidence label has one */
export function getComputeRange({
    trainingComputeFlop,
    confidence,
}: Pick<AiModel, "trainingComputeFlop" | "confidence">):
    | [number, number]
    | undefined {
    const factor = getConfidenceFactor(confidence)
    if (!factor) return undefined
    return [trainingComputeFlop / factor, trainingComputeFlop * factor]
}

/** Whether any model's range runs above `value` */
export function hasRangeAbove(models: AiModel[], value: number): boolean {
    return models.some((model) => {
        const range = getComputeRange(model)
        return range !== undefined && range[1] > value
    })
}

export const RANGE_END_OPACITY = 0.2

export interface RangeGradient {
    color: string
    /** Where the estimate sits along the range, from its top, in % */
    peakPercent: number
    /** Opacity at the estimate */
    peakOpacity: number
}

/** A gradient id that is valid for any color string */
export function rangeGradientId({
    color,
    peakPercent,
    peakOpacity,
}: RangeGradient): string {
    return `compute-chart-range-${color.replace(/[^a-zA-Z0-9]/g, "")}-${Math.round(peakPercent)}-${Math.round(peakOpacity * 100)}`
}

/**
 * Where the dot sits along its vertical uncertainty bar (from top, in %).
 * On a log scale [v/f, v*f] is symmetric around v (50%); on a linear scale
 * (v*f - v) / (v*f - v/f) simplifies to f / (f + 1), independent of v.
 */
export function rangePeakPercent(isLog: boolean, confidence?: string): number {
    if (isLog) return 50
    const factor = getConfidenceFactor(confidence)
    return factor ? (factor / (factor + 1)) * 100 : 50
}

/** A range's opacity `share` of the way down from its top end */
export function rangeOpacityAt(
    share: number,
    { peakPercent, peakOpacity }: RangeGradient
): number {
    const peak = peakPercent / 100
    const span = peakOpacity - RANGE_END_OPACITY
    return share <= peak
        ? RANGE_END_OPACITY + (span * share) / peak
        : peakOpacity - (span * (share - peak)) / (1 - peak)
}
