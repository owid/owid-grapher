import * as R from "remeda"
import { Color, ColorRamp } from "@ourworldindata/types"
import { OklabColor, oklabDistance, oklabToHex, toOklab } from "./Oklab"

/**
 * Color ramps are gradients that are defined by a few key colors.
 *
 * We draw a smooth curve through the key colors in OKLab, and sample it at even
 * steps along its length. The key colors therefore only decide which colors the
 * ramp passes through, and not how quickly it does so.
 */

/** The number of bins on either side of a diverging ramp's midpoint */
export interface BinsAroundMidpoint {
    numBelow: number
    numAbove: number
    /** Whether there is a bin that contains the midpoint */
    hasMidpointBin: boolean
}

type OklabInterpolator = (t: number) => OklabColor

const NUM_CURVE_SAMPLES = 200

/**
 * Smoothly interpolates between the given points, without ever overshooting
 * them. If the values only go down, then so does the curve, which means that a
 * ramp whose key colors get darker gets darker throughout.
 *
 * This is the Fritsch–Butland monotone cubic, also known as PCHIP.
 */
export function makeMonotoneSpline(
    xs: readonly number[],
    ys: readonly number[]
): (x: number) => number {
    const last = xs.length - 1
    const widths = R.range(0, last).map((i) => xs[i + 1] - xs[i])
    const slopes = widths.map((width, i) => (ys[i + 1] - ys[i]) / width)

    if (last === 1) return (x) => ys[0] + slopes[0] * (x - xs[0])

    const endTangent = (i: number, neighbor: number): number => {
        const tangent =
            ((2 * widths[i] + widths[neighbor]) * slopes[i] -
                widths[i] * slopes[neighbor]) /
            (widths[i] + widths[neighbor])
        if (tangent * slopes[i] <= 0) return 0
        const hasTurningPoint = slopes[i] * slopes[neighbor] <= 0
        if (hasTurningPoint && Math.abs(tangent) > 3 * Math.abs(slopes[i]))
            return 3 * slopes[i]
        return tangent
    }

    const tangents = xs.map((_, i) => {
        if (i === 0) return endTangent(0, 1)
        if (i === last) return endTangent(last - 1, last - 2)
        const [before, after] = [slopes[i - 1], slopes[i]]
        if (before * after <= 0) return 0
        const weightBefore = 2 * widths[i] + widths[i - 1]
        const weightAfter = widths[i] + 2 * widths[i - 1]
        return (
            (weightBefore + weightAfter) /
            (weightBefore / before + weightAfter / after)
        )
    })

    return (x) => {
        let i = 0
        while (i < last - 1 && x > xs[i + 1]) i++
        const s = (x - xs[i]) / widths[i]
        const s2 = s * s
        const s3 = s2 * s
        return (
            (2 * s3 - 3 * s2 + 1) * ys[i] +
            (s3 - 2 * s2 + s) * widths[i] * tangents[i] +
            (-2 * s3 + 3 * s2) * ys[i + 1] +
            (s3 - s2) * widths[i] * tangents[i + 1]
        )
    }
}

/** The total distance traveled at each point */
function cumulativeDistances(points: readonly OklabColor[]): number[] {
    const distances = [0]
    for (let i = 1; i < points.length; i++)
        distances.push(
            distances[i - 1] + oklabDistance(points[i - 1], points[i])
        )
    return distances
}

function makeInterpolator(keyColors: readonly Color[]): OklabInterpolator {
    const keyPoints = keyColors.map(toOklab)
    const keyDistances = cumulativeDistances(keyPoints)
    const [splineL, splineA, splineB] = R.range(0, 3).map((channel) =>
        makeMonotoneSpline(
            keyDistances,
            keyPoints.map((point) => point[channel])
        )
    )

    const curve = R.range(0, NUM_CURVE_SAMPLES + 1).map((i): OklabColor => {
        const x = (i / NUM_CURVE_SAMPLES) * keyDistances[keyPoints.length - 1]
        return [splineL(x), splineA(x), splineB(x)]
    })
    const curveDistances = cumulativeDistances(curve)
    const curveLength = curveDistances[NUM_CURVE_SAMPLES]

    // Look up colors by distance traveled along the curve, so that equal steps
    // in t are equal steps in color
    return (t) => {
        const target = t * curveLength
        let i = 1
        while (i < NUM_CURVE_SAMPLES && curveDistances[i] < target) i++
        const segmentLength = curveDistances[i] - curveDistances[i - 1]
        const s = (target - curveDistances[i - 1]) / segmentLength
        const [from, to] = [curve[i - 1], curve[i]]
        return [
            from[0] + (to[0] - from[0]) * s,
            from[1] + (to[1] - from[1]) * s,
            from[2] + (to[2] - from[2]) * s,
        ]
    }
}

function makeRampInterpolator(ramp: ColorRamp): OklabInterpolator {
    if (ramp.type !== "diverging") return makeInterpolator(ramp.keyColors)

    // Interpolate the two sides separately to keep the neutral color at 0.5,
    // even if one side covers a longer distance than the other
    const low = makeInterpolator([...ramp.lowKeyColors, ramp.neutralColor])
    const high = makeInterpolator([ramp.neutralColor, ...ramp.highKeyColors])
    return (t) => (t <= 0.5 ? low(t * 2) : high(t * 2 - 1))
}

const interpolatorCache = new WeakMap<ColorRamp, OklabInterpolator>()

function getInterpolator(ramp: ColorRamp): OklabInterpolator {
    const interpolator =
        interpolatorCache.get(ramp) ?? makeRampInterpolator(ramp)
    interpolatorCache.set(ramp, interpolator)
    return interpolator
}

/**
 * The part of the ramp to use. With only a few colors, we leave out the
 * outermost ones, since very pale colors are hard to tell apart from the
 * background, and very dark ones look too heavy. The numbers approximate how
 * the ColorBrewer schemes do this.
 */
function getSampleRange(
    type: ColorRamp["type"],
    numColors: number
): [start: number, end: number] {
    // 1 for three colors, 0 for nine or more colors
    const trim = Math.max(0, (9 - numColors) / 6)
    switch (type) {
        case "sequential":
            return [0.07 * trim, 1 - 0.4 * trim ** 1.6]
        case "darkToLight":
            return [0.2 * trim, 1]
        case "fullRange":
            return [0, 1]
        case "diverging": {
            const extent =
                numColors <= 3
                    ? 0.4
                    : Math.min(1, 0.4 + 0.6 * ((numColors - 3) / 8) ** 0.6)
            return [0.5 - extent / 2, 0.5 + extent / 2]
        }
    }
}

export function getRampColors(ramp: ColorRamp, numColors: number): Color[] {
    const interpolate = getInterpolator(ramp)
    if (numColors === 1) {
        // The middle of a diverging ramp is too pale to use on its own
        const position = ramp.type === "diverging" ? 0.25 : 0.5
        return [oklabToHex(interpolate(position))]
    }

    const [start, end] = getSampleRange(ramp.type, numColors)
    return R.range(0, numColors).map((i) =>
        oklabToHex(interpolate(start + ((end - start) * i) / (numColors - 1)))
    )
}

/**
 * Colors for bins that aren't split evenly around the midpoint: bins below the
 * midpoint only use the low side of the ramp, and bins above it only use the
 * high side. Bins that are equally far from the midpoint are equally strong, so
 * the side with fewer bins doesn't reach its outermost colors.
 */
export function getRampColorsAroundMidpoint(
    ramp: ColorRamp,
    { numBelow, numAbove, hasMidpointBin }: BinsAroundMidpoint
): Color[] {
    const numPerSide = Math.max(numBelow, numAbove)
    const numMidpointBins = hasMidpointBin ? 1 : 0

    const isLoneMidpointBin = hasMidpointBin && numPerSide === 0
    if (isLoneMidpointBin && ramp.type === "diverging")
        return [ramp.neutralColor]

    const symmetricColors = getRampColors(
        ramp,
        2 * numPerSide + numMidpointBins
    )
    return symmetricColors.slice(
        numPerSide - numBelow,
        numPerSide + numMidpointBins + numAbove
    )
}
