import * as R from "remeda"
import * as _ from "lodash-es"
import {
    sortNumeric,
    isArrayOfNumbers,
    omitUndefinedValues,
    AxisConfigInterface,
    Point,
} from "@ourworldindata/utils"
import {
    PlacedStackedAreaSeries,
    StackedPoint,
    StackedPointPositionType,
    StackedSeries,
    PlacedStackedBarSeries,
} from "./StackedConstants"
import { DualAxis, HorizontalAxis } from "../axis/Axis"
import { Time } from "@ourworldindata/types"
import { TimeColumn } from "@ourworldindata/core-table"
import { StackedBarChartState } from "./StackedBarChartState.js"

/** Stacks each series on top of the previous one by setting valueOffset on its points in place */
export const stackSeries = <PositionType extends StackedPointPositionType>(
    seriesArr: readonly StackedSeries<PositionType>[]
): readonly StackedSeries<PositionType>[] => {
    seriesArr.forEach((series, seriesIndex) => {
        if (!seriesIndex) return // The first series does not need to be shifted
        series.points.forEach((point, pointIndex) => {
            const pointBelowThisOne =
                seriesArr[seriesIndex - 1].points[pointIndex]
            point.valueOffset =
                pointBelowThisOne.value + pointBelowThisOne.valueOffset
        })
    })
    return seriesArr
}

/**
 * Orders series the way they appear in the stack at the given point, top to
 * bottom: non-negative values in reverse stacking order, followed by negative
 * values, which hang below zero in stacking order
 */
export function orderSeriesTopToBottomAt<
    PositionType extends StackedPointPositionType,
>(
    seriesArr: readonly StackedSeries<PositionType>[],
    pointIndex: number
): StackedSeries<PositionType>[] {
    const isNegative = (series: StackedSeries<PositionType>): boolean =>
        (series.points[pointIndex]?.value ?? 0) < 0
    return [
        ...seriesArr.filter((series) => !isNegative(series)).toReversed(),
        ...seriesArr.filter(isNegative),
    ]
}

/** Stacks non-negative values up and negative values down from zero by setting valueOffset in place */
export const stackSeriesInBothDirections = <
    PositionType extends StackedPointPositionType,
>(
    seriesArr: readonly StackedSeries<PositionType>[]
): readonly StackedSeries<PositionType>[] => {
    const pointCount = _.max(seriesArr.map((series) => series.points.length))
    const topOfPositiveStack = new Array<number>(pointCount ?? 0).fill(0)
    const bottomOfNegativeStack = new Array<number>(pointCount ?? 0).fill(0)
    seriesArr.forEach((series) => {
        series.points.forEach((point, pointIndex) => {
            if (point.value < 0) {
                point.valueOffset = bottomOfNegativeStack[pointIndex]
                bottomOfNegativeStack[pointIndex] =
                    point.value + point.valueOffset
            } else {
                point.valueOffset = topOfPositiveStack[pointIndex]
                topOfPositiveStack[pointIndex] = point.value + point.valueOffset
            }
        })
    })
    return seriesArr
}

// When enforcing uniform spacing, a `timeColumn` is required: its
// `getUniformlySpacedTimes` fills gaps so positions are evenly spaced (e.g. one
// position per missing month).
type WithMissingValuesAsZeroesOptions =
    | { enforceUniformSpacing: true; timeColumn: TimeColumn }
    | { enforceUniformSpacing?: false }

// Adds a Y = 0 value for each missing x value (where X is usually Time)
export const withMissingValuesAsZeroes = <
    PositionType extends StackedPointPositionType,
>(
    seriesArr: readonly StackedSeries<PositionType>[],
    options: WithMissingValuesAsZeroesOptions = {}
): StackedSeries<PositionType>[] => {
    let allXValuesSorted = sortNumeric(
        _.uniq(
            seriesArr
                .flatMap((series) => series.points)
                .map((point) => point.position)
        )
    )

    if (options.enforceUniformSpacing && isArrayOfNumbers(allXValuesSorted)) {
        allXValuesSorted = options.timeColumn.getUniformlySpacedTimes(
            allXValuesSorted
        ) as PositionType[]
    }

    return seriesArr.map((series) => {
        const pointsByPosition = _.keyBy(series.points, "position")
        return {
            ...series,
            points: allXValuesSorted.map((position) => {
                const point = pointsByPosition[position]
                const value = point?.value ?? 0
                const time = point?.time ?? 0
                return omitUndefinedValues({
                    time,
                    position,
                    value,
                    valueOffset: 0,
                    formattedTime: point?.formattedTime,
                    missing: !point,
                    interpolated: point?.interpolated,
                    color: point?.color,
                })
            }),
        }
    })
}

export function resolveCollision(
    s1: StackedSeries<number>,
    s2: StackedSeries<number>
): StackedSeries<number> | undefined {
    // Early return if one series is all zeroes
    if (s1.isAllZeros && !s2.isAllZeros) return s2
    if (s2.isAllZeros && !s1.isAllZeros) return s1

    // Prefer series with a higher maximum value
    const yMax1 = _.maxBy(s1.points, (p) => p.value)?.value ?? 0
    const yMax2 = _.maxBy(s2.points, (p) => p.value)?.value ?? 0
    if (yMax1 > yMax2) return s1
    if (yMax2 > yMax1) return s2

    // Prefer series with a higher last value
    const yLast1 = R.last(s1.points)?.value ?? 0
    const yLast2 = R.last(s2.points)?.value ?? 0
    if (yLast1 > yLast2) return s1
    if (yLast2 > yLast1) return s2

    // Prefer series with a higher total area
    const area1 = _.sumBy(s1.points, (p) => p.value)
    const area2 = _.sumBy(s2.points, (p) => p.value)
    if (area1 > area2) return s1
    if (area2 > area1) return s2

    return undefined // no preference
}

export function getXAxisConfigDefaultsForStackedBar(
    chartState: StackedBarChartState
): AxisConfigInterface {
    return { hideGridlines: true, bandValues: chartState.xValues }
}

interface HorizontallyPlacedPoint {
    x: number
    point: StackedPoint<number>
    index: number
}

function placeSeriesHorizontally(
    series: StackedSeries<number>,
    horizontalAxis: HorizontalAxis
): HorizontallyPlacedPoint[] {
    if (series.points.length === 0) return []

    if (series.points.length > 1)
        return series.points.map((point, index) => ({
            x: horizontalAxis.place(point.position),
            point,
            index,
        }))

    // We only have one point, so make it so it stretches out over the whole x axis range
    // There are two cases here that we need to consider:
    // (1) In unfaceted charts, the x domain will be a single year, so we need to ensure that the area stretches
    //     out over the full range of the x axis.
    // (2) In faceted charts, the x domain may span multiple years, so we need to ensure that the area stretches
    //     out only over year - 0.5 to year + 0.5, additionally making sure we don't put points outside the x range.
    //
    // -@marcelgerber, 2023-04-24
    const point = series.points[0]
    const singleValueXDomain =
        horizontalAxis.domain[0] === horizontalAxis.domain[1]

    // Case (1)
    if (singleValueXDomain)
        return [
            { x: horizontalAxis.range[0], point, index: 0 },
            { x: horizontalAxis.range[1], point, index: 0 },
        ]

    // Case (2)
    const leftX = Math.max(
        horizontalAxis.place(point.position - 0.5),
        horizontalAxis.range[0]
    )
    const rightX = Math.min(
        horizontalAxis.place(point.position + 0.5),
        horizontalAxis.range[1]
    )
    return [
        { x: leftX, point, index: 0 },
        { x: rightX, point, index: 0 },
    ]
}

type Sign = "positive" | "negative"

interface SignRun {
    sign: Sign
    /** Index of the first point in the run */
    start: number
    /** Index of the last point in the run (inclusive) */
    end: number
}

/**
 * Splits a series' points into runs of the same sign. Zeros count as positive,
 * and a zero-valued point where the sign flips belongs to both runs, so that
 * each run tapers off to nothing on its own side of the zero line.
 */
export function findSignRuns(points: StackedPoint<number>[]): SignRun[] {
    const runs: SignRun[] = []
    points.forEach((point, index) => {
        const sign: Sign = point.value < 0 ? "negative" : "positive"
        const current = R.last(runs)
        if (current?.sign === sign) {
            current.end = index
            return
        }
        if (current && point.value === 0) current.end = index
        const startsAtZero = index > 0 && points[index - 1].value === 0
        runs.push({ sign, start: startsAtZero ? index - 1 : index, end: index })
    })
    return runs
}

interface Baselines {
    /** Top of the positive stack below each point, by series and point index */
    positive: number[][]
    /** Bottom of the negative stack below each point, by series and point index */
    negative: number[][]
}

/** For every point, computes where it starts if it is drawn above or below zero */
function computeBaselines(
    seriesArr: readonly StackedSeries<number>[]
): Baselines {
    const pointCount = _.max(seriesArr.map((s) => s.points.length)) ?? 0
    const topOfPositiveStack = new Array<number>(pointCount).fill(0)
    const bottomOfNegativeStack = new Array<number>(pointCount).fill(0)
    const positive: number[][] = []
    const negative: number[][] = []
    for (const series of seriesArr) {
        positive.push(series.points.map((_p, i) => topOfPositiveStack[i]))
        negative.push(series.points.map((_p, i) => bottomOfNegativeStack[i]))
        series.points.forEach((point, i) => {
            if (point.value < 0) bottomOfNegativeStack[i] += point.value
            else topOfPositiveStack[i] += point.value
        })
    }
    return { positive, negative }
}

function simplifyFlatEdge(edge: Point[]): Point[] {
    if (edge.length < 3) return edge
    const [first] = edge
    return edge.every(({ y }) => y === first.y)
        ? [first, edge[edge.length - 1]]
        : edge
}

function isCrossingZeroLine(
    before: StackedPoint<Time>,
    after: StackedPoint<Time>
): boolean {
    return (
        (before.value < 0 && after.value > 0) ||
        (before.value > 0 && after.value < 0)
    )
}

/** Interpolates the times between consecutive points at which a series' value changes sign */
function findZeroLineCrossings(points: StackedPoint<Time>[]): Time[] {
    return R.zip(points, points.slice(1))
        .filter(([before, after]) => isCrossingZeroLine(before, after))
        .map(([before, after]) => {
            const fractionOfInterval =
                before.value / (before.value - after.value)
            return (
                before.position +
                fractionOfInterval * (after.position - before.position)
            )
        })
}

/** Groups crossings by the interval between two points they fall in, indexed by its first point */
function groupCrossingsByInterval(
    points: StackedPoint<Time>[],
    crossingPositions: Time[]
): Time[][] {
    const positions = points.map((point) => point.position)
    const crossingsByInterval: Time[][] = points.map(() => [])
    for (const position of crossingPositions)
        crossingsByInterval[_.sortedIndex(positions, position) - 1].push(
            position
        )
    return crossingsByInterval
}

/**
 * Copies a series' points, inserting a point at each crossing with this
 * series' value interpolated (or exactly zero at its own crossings)
 */
function copyWithZeroLineCrossingPoints(
    points: StackedPoint<Time>[],
    crossingsByInterval: Time[][],
    ownCrossings: Set<Time>
): StackedPoint<Time>[] {
    const pointsWithCrossings: StackedPoint<Time>[] = []
    points.forEach((point, index) => {
        pointsWithCrossings.push({ ...point })

        const next = points[index + 1]
        if (!next) return

        for (const position of crossingsByInterval[index]) {
            const fractionOfInterval =
                (position - point.position) / (next.position - point.position)
            pointsWithCrossings.push({
                position,
                time: position,
                value: ownCrossings.has(position)
                    ? 0
                    : point.value +
                      fractionOfInterval * (next.value - point.value),
                valueOffset: 0,
            })
        }
    })
    return pointsWithCrossings
}

/**
 * Adds a point to every series wherever any series crosses zero, so that the
 * series around it move smoothly while it switches sides, then restacks
 */
export function withPointsAtZeroLineCrossings(
    series: readonly StackedSeries<Time>[]
): readonly StackedSeries<Time>[] {
    if (series.length === 0) return series

    const crossingsBySeries = series.map((s) => findZeroLineCrossings(s.points))
    const allCrossings = sortNumeric(_.uniq(crossingsBySeries.flat()))
    if (allCrossings.length === 0) return series

    const crossingsByInterval = groupCrossingsByInterval(
        series[0].points,
        allCrossings
    )

    return stackSeriesInBothDirections(
        series.map((s, index) => ({
            ...s,
            points: copyWithZeroLineCrossingPoints(
                s.points,
                crossingsByInterval,
                new Set(crossingsBySeries[index])
            ),
        }))
    )
}

/**
 * Places each series as one or more areas: negative values are stacked below
 * zero and non-negative values above, so a series that changes sign is split
 * into separate pieces on either side of the zero line
 */
export function toPlacedStackedAreaSeries(
    series: readonly StackedSeries<Time>[],
    dualAxis: DualAxis
): PlacedStackedAreaSeries<Time>[] {
    const seriesWithCrossings = withPointsAtZeroLineCrossings(
        series.filter((series) => !series.isAllZeros)
    )
    const baselines = computeBaselines(seriesWithCrossings)
    const { horizontalAxis, verticalAxis } = dualAxis

    return seriesWithCrossings.map((series, seriesIndex) => {
        const placed = placeSeriesHorizontally(series, horizontalAxis)
        const runs = findSignRuns(series.points)

        const topEdges: Point[][] = []
        const areas: Point[][] = []
        for (const run of runs) {
            const runBaselines =
                run.sign === "negative"
                    ? baselines.negative[seriesIndex]
                    : baselines.positive[seriesIndex]
            const placedRun = placed.filter(
                ({ index }) => index >= run.start && index <= run.end
            )
            const bottomEdge = placedRun.map(({ x, index }) => ({
                x,
                y: verticalAxis.place(runBaselines[index]),
            }))
            const topEdge = placedRun.map(({ x, point, index }) => ({
                x,
                y: verticalAxis.place(runBaselines[index] + point.value),
            }))
            topEdges.push(topEdge)
            areas.push([
                ...topEdge,
                ...simplifyFlatEdge(bottomEdge).toReversed(),
            ])
        }

        return { ...series, placedPoints: topEdges, areaPoints: areas }
    })
}

export function toPlacedStackedBarSeries(
    series: readonly StackedSeries<Time>[],
    dualAxis: DualAxis
): readonly PlacedStackedBarSeries<Time>[] {
    const { horizontalAxis, verticalAxis } = dualAxis
    const barWidth = (horizontalAxis.bandWidth ?? 0) * 0.8

    return series.map((series) => ({
        ...series,
        placedPoints: series.points.map((bar) => {
            const x = horizontalAxis.place(bar.position) - barWidth / 2
            const y1 = verticalAxis.place(bar.valueOffset)
            const y2 = verticalAxis.place(bar.value + bar.valueOffset)
            const y = Math.min(y1, y2)
            const barHeight = Math.abs(y2 - y1)
            return { ...bar, x, y, barWidth, barHeight }
        }),
    }))
}
