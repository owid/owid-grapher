/**
 * Stray tails of a country's distribution. Some countries' lowest incomes
 * run far below the rest (income surveys record near-zero and bottom-coded
 * incomes, around $0.28 a day, for the poorest half-percent), and a single
 * top bin can sit far above it; the density estimate draws these as small
 * bumps past a gap, trailing off to the chart's edge. Rather than claim
 * precision there, the chart fades such a tail out.
 */

/**
 * A dip only counts below this share of the curve's peak, so a low point in
 * the body of the distribution (between two modes, or a wiggle) isn't one
 */
export const ALMOST_ZERO_SHARE = 0.005

/**
 * The least a fade runs past its dip, in log terms, when the country's
 * outermost income is closer
 */
const MIN_FADE_LOG_WIDTH = 0.3

/** Where a fade runs, in int-$/day: fully faded at `from`, fully drawn at `to` */
export interface TailFade {
    from: number
    to: number
}

export interface TailFades {
    left?: TailFade
    right?: TailFade
}

/**
 * The bin just inside the `p` quantile (0–1) of equally populated, ascending
 * bin means: the last bin of the poorest `p` (`side: "lower"`), or the first
 * bin of the richest `1 - p` (`side: "upper"`), so a run of odd values at
 * either end is caught at the boundary
 */
function quantile(avgs: number[], p: number, side: "lower" | "upper"): number {
    const boundary = Math.round(p * avgs.length)
    const index = side === "lower" ? boundary - 1 : boundary
    return avgs[Math.min(avgs.length - 1, Math.max(0, index))]
}

/** A country's density curve: its heights at the grid's incomes (ascending) */
export interface DensityCurve {
    incomes: number[]
    y: number[]
}

/**
 * At most this share of the population lies beyond a tail's dip: more, and
 * what's beyond it is part of the distribution rather than a stray tail
 */
export const MAX_TAIL_POPULATION_SHARE = 0.02

/**
 * The fades a country's curve needs, if any. Going out from the median on
 * either side, a tail starts at the curve's first local minimum that's
 * almost zero (see tailDips); when only a small share of the population
 * lies beyond it, the tail fades from there out to the country's outermost
 * income.
 */
export function tailFades(avgs: number[], curve: DensityCurve): TailFades {
    if (avgs.length < 1000) return {}
    const dips = tailDips(curve, quantile(avgs, 0.5, "upper"))
    const fades: TailFades = {}
    if (dips.left !== undefined) {
        const dip = dips.left
        const share = avgs.filter((avg) => avg < dip).length / avgs.length
        if (share <= MAX_TAIL_POPULATION_SHARE)
            fades.left = {
                from: Math.min(avgs[0], dip * Math.exp(-MIN_FADE_LOG_WIDTH)),
                to: dip,
            }
    }
    if (dips.right !== undefined) {
        const dip = dips.right
        const share = avgs.filter((avg) => avg > dip).length / avgs.length
        if (share <= MAX_TAIL_POPULATION_SHARE)
            fades.right = {
                from: Math.max(
                    avgs[avgs.length - 1],
                    dip * Math.exp(MIN_FADE_LOG_WIDTH)
                ),
                to: dip,
            }
    }
    return fades
}

/**
 * Going out from the median on either side, the income at the first local
 * minimum that's almost zero: where the curve stops falling and the tail's
 * first bump begins. A flat bottom counts too (a clean gap, where the curve
 * sits at zero), from where the curve first reaches it.
 */
export function tailDips(
    { incomes, y }: DensityCurve,
    median: number
): { left?: number; right?: number } {
    const peak = Math.max(...y)
    if (!(peak > 0)) return {}
    const start = incomes.findIndex((income) => income >= median)
    if (start < 0) return {}
    const dipFrom = (step: 1 | -1): number | undefined => {
        const inRange = (i: number): boolean => i >= 0 && i < y.length
        for (let i = start + step; inRange(i + step); i += step) {
            if (!(y[i] < y[i - step]) || y[i] >= ALMOST_ZERO_SHARE * peak)
                continue
            // A local minimum, or the start of a flat bottom (a clean gap,
            // where the curve sits at zero) that it rises out of further out
            let j = i + step
            while (inRange(j) && y[j] === y[i]) j += step
            if (inRange(j) && y[j] > y[i]) return incomes[i]
        }
        return undefined
    }
    const dips: { left?: number; right?: number } = {}
    const left = dipFrom(-1)
    if (left !== undefined) dips.left = left
    const right = dipFrom(1)
    if (right !== undefined) dips.right = right
    return dips
}
