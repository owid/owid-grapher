import { scaleLinear } from "d3-scale"

import { YScaleType } from "./constants.js"
import {
    formatFlopInWords,
    formatPowerOfTen,
    formatPowerOfTenTick,
    formatScientific,
} from "./formatFlop.js"
import {
    getWholeExponents,
    getYExponentDomain,
    getYTickExponents,
} from "./axes.js"

export interface YTickLabel {
    /** "1 million", or "10⁶" on narrow charts */
    text: string
    /** "10⁶", shown in brackets after the text */
    scientific?: string
}

export interface YTick extends YTickLabel {
    value: number
}

/** "1 million (10⁶)" */
export function formatYTickLabel({ text, scientific }: YTickLabel): string {
    return scientific ? `${text} (${scientific})` : text
}

export interface YAxis {
    domain: [number, number]
    ticksFor: (plotHeight: number) => YTick[]
    /** Gridlines apart from the ticks; without them, one per tick */
    gridValues?: number[]
    labelFor: (value: number) => YTickLabel
}

/**
 * The y axis's domain, labeled ticks and gridlines. Log: labels read
 * "1 million (10⁶)" at round powers of a thousand, with a gridline at every
 * thousandfold step. Linear: round values from zero, with a gridline per
 * label. Narrow charts label in powers of ten alone ("10⁶", "2 × 10²⁶").
 */
export function getYAxis({
    values,
    yScaleType,
    yBounds,
    isNarrow,
}: {
    values: number[]
    yScaleType: YScaleType
    yBounds: { min?: number; max?: number }
    isNarrow: boolean
}): YAxis {
    if (yScaleType === "log") {
        const [autoMin, autoMax] = getYExponentDomain(values)
        let minExp = yBounds.min ? Math.log10(yBounds.min) : autoMin
        let maxExp = yBounds.max ? Math.log10(yBounds.max) : autoMax
        if (maxExp <= minExp) {
            if (yBounds.max && !yBounds.min) minExp = maxExp - 3
            else maxExp = minExp + 3
        }
        const domain: [number, number] = [10 ** minExp, 10 ** maxExp]
        const labelFor = (value: number): YTickLabel => {
            const exp = Math.round(Math.log10(value))
            return isNarrow
                ? { text: formatPowerOfTen(exp) }
                : {
                      text: formatPowerOfTenTick(exp),
                      scientific: formatPowerOfTen(exp),
                  }
        }
        const ticksFor = (plotHeight: number): YTick[] =>
            getYTickExponents([minExp, maxExp], plotHeight).map((exp) => ({
                value: 10 ** exp,
                ...labelFor(10 ** exp),
            }))
        return {
            domain,
            ticksFor,
            gridValues: getWholeExponents([minExp, maxExp], 3).map(
                (exp) => 10 ** exp
            ),
            labelFor,
        }
    }

    const min = yBounds.min ?? 0
    // A little headroom over the largest value, rounded to a nice number, or 1
    // without any value above zero
    const autoMax =
        scaleLinear()
            .domain([min, Math.max(min * 1.1, ...values) * 1.05])
            .nice()
            .domain()[1] || 1
    const max = yBounds.max && yBounds.max > min ? yBounds.max : autoMax
    const domain: [number, number] = [min, max]
    const labelFor = (
        value: number,
        { showUnitMantissa = false } = {}
    ): YTickLabel => {
        if (value === 0) return { text: "0" }
        const scientific = formatScientific(value, {
            significantDigits: 3,
            showUnitMantissa,
        })
        if (isNarrow) return { text: scientific }
        return {
            text: formatFlopInWords(value, { significantDigits: 3 }),
            scientific,
        }
    }
    const ticksFor = (plotHeight: number): YTick[] => {
        // Spaced to leave room for each label
        const values = scaleLinear()
            .domain(domain)
            .ticks(Math.max(2, Math.floor(plotHeight / 50)))
        // "1 × 10²⁶" where other ticks read "2 × 10²⁶", so the columns align
        const showUnitMantissa = values.some(
            (value) =>
                value > 0 &&
                formatScientific(value, { significantDigits: 3 }).includes("×")
        )
        return values.map((value) => ({
            value,
            ...labelFor(value, { showUnitMantissa }),
        }))
    }
    return { domain, ticksFor, labelFor }
}
