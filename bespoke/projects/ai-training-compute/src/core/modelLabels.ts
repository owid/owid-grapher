import * as R from "remeda"

import { Box } from "@ourworldindata/types"
import { Bounds, Point } from "@ourworldindata/utils"

import {
    AiModel,
    FONT_SIZE,
    LABEL_RING_RADIUS,
    LABEL_RING_WIDTH,
    POINT_RADIUS,
} from "./constants.js"
import { PlacedLabel, placeLabels } from "./labelPlacement.js"
import { LANDMARKS } from "./landmarks.js"

/** Space between a label's arrowhead and the ring around its dot */
const LABEL_ARROW_GAP = 2
/**
 * What covering an unlabeled dot costs a label, against 1 for each step further
 * from its own dot: labels have a halo, so dots under them stay readable
 */
const LABEL_DOT_COST = 0.1
/** What an arrow crossing another label or labeled dot costs a label */
const LABEL_CROSSING_COST = 3
const OPTIONS_PER_DISTANCE = 4

export type LabelArrow = {
    start: Point
    end: Point
    startHandle: Point
    endHandle: Point
}

/** Points along an arrow's curve, from start to end */
function sampleLabelArrow(
    { start, startHandle, endHandle, end }: LabelArrow,
    count = 16
): Point[] {
    return R.range(0, count + 1).map((i) => {
        const t = i / count
        const u = 1 - t
        const at = (key: "x" | "y"): number =>
            u * u * u * start[key] +
            3 * u * u * t * startHandle[key] +
            3 * u * t * t * endHandle[key] +
            t * t * t * end[key]
        return { x: at("x"), y: at("y") }
    })
}

function isInBox(point: Point, box: Box): boolean {
    return (
        point.x > box.x &&
        point.x < box.x + box.width &&
        point.y > box.y &&
        point.y < box.y + box.height
    )
}

/**
 * How far a label's arrow turns away from the straight line as it leaves the
 * label, in radians: more for short arrows, which would look straight otherwise
 */
const LABEL_ARROW_TURN = {
    short: { length: 20, angle: (50 * Math.PI) / 180 },
    long: { length: 80, angle: (30 * Math.PI) / 180 },
}

/** Handle lengths as shares of the distance from the label to the dot */
const LABEL_ARROW_START_HANDLE = 0.5
const LABEL_ARROW_END_HANDLE = 0.25

/**
 * A curved arrow from a label to its dot, stopping short of the ring around
 * the dot. It leaves the label turned away from the straight line, to
 * whichever side is nearer horizontal, bends near the label and runs straight
 * into the dot, heading for its center
 */
export function getModelLabelArrow(
    box: Box,
    anchor: "start" | "end",
    dot: Point
): LabelArrow {
    const start = {
        x: anchor === "end" ? box.x + box.width + 3 : box.x - 3,
        y: box.y + box.height / 2,
    }
    const gap = LABEL_RING_RADIUS + LABEL_RING_WIDTH / 2 + LABEL_ARROW_GAP
    const length = Math.hypot(dot.x - start.x, dot.y - start.y)
    if (length <= gap)
        return { start, end: start, startHandle: start, endHandle: start }
    const direction = {
        x: (dot.x - start.x) / length,
        y: (dot.y - start.y) / length,
    }

    const { short, long } = LABEL_ARROW_TURN
    const progress = R.clamp(
        (length - short.length) / (long.length - short.length),
        {
            min: 0,
            max: 1,
        }
    )
    const turn = short.angle + (long.angle - short.angle) * progress
    // Leave on the side nearer horizontal
    const departureTurn =
        Math.abs(rotate(direction, -turn).y) <=
        Math.abs(rotate(direction, turn).y)
            ? -turn
            : turn
    const departure = rotate(direction, departureTurn)
    const startHandle = {
        x: start.x + departure.x * length * LABEL_ARROW_START_HANDLE,
        y: start.y + departure.y * length * LABEL_ARROW_START_HANDLE,
    }

    // Start handle, end handle and end on one line, so the curve is straight
    // where it meets the head
    const towardsDot = {
        x: dot.x - startHandle.x,
        y: dot.y - startHandle.y,
    }
    const towardsDotLength = Math.hypot(towardsDot.x, towardsDot.y)
    const arrival = {
        x: towardsDot.x / towardsDotLength,
        y: towardsDot.y / towardsDotLength,
    }
    const end = { x: dot.x - arrival.x * gap, y: dot.y - arrival.y * gap }
    return {
        start,
        startHandle,
        end,
        endHandle: {
            x: end.x - arrival.x * length * LABEL_ARROW_END_HANDLE,
            y: end.y - arrival.y * length * LABEL_ARROW_END_HANDLE,
        },
    }
}

function rotate(vector: Point, angle: number): Point {
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    return {
        x: vector.x * cos - vector.y * sin,
        y: vector.x * sin + vector.y * cos,
    }
}

export interface ModelLabelPlacement {
    model: AiModel
    name: string
    box: Box
    textX: number
    anchor: "start" | "end"
    dotX: number
    dotY: number
}

/**
 * Name labels for the landmark models in view, in priority order, each with
 * a curved arrow to its dot. Each takes the nearest free spot diagonally off
 * its dot, the one covering fewer dots among equally near ones. Its arrow
 * avoids other labels and labeled dots where it can, and it never covers a
 * labeled dot. A label is dropped when no spot is free.
 */
export function layoutModelLabels({
    models,
    labeledModels,
    dots,
    xScale,
    yScale,
    plot,
    obstacles,
    padding,
}: {
    models: AiModel[]
    labeledModels: string[]
    /** Every dot drawn in full, which labels try not to cover */
    dots: { x: number; y: number }[]
    xScale: (year: number) => number
    yScale: (value: number) => number
    plot: Bounds
    obstacles: Box[]
    /** Minimum gap between labels */
    padding: number
}): ModelLabelPlacement[] {
    const candidates = labeledModels.flatMap((name) => {
        const model = models.find((m) => m.model === name)
        if (!model) return []
        const label = LANDMARKS[name]?.displayName ?? name
        const width = Bounds.forText(label, { fontSize: FONT_SIZE }).width
        const x = xScale(model.year)
        const y = yScale(model.trainingComputeFlop)
        const height = FONT_SIZE + 2
        // Above-left on the crowded right side of the chart, as the frontier
        // rises to the right; below-right elsewhere
        const sides =
            x > plot.left + plot.width * 0.5
                ? (["left", "right"] as const)
                : (["right", "left"] as const)
        // OPTIONS_PER_DISTANCE spots at each distance: two sides, above and below
        const positions = [
            [14, 18],
            [24, 30],
            [40, 44],
        ].flatMap(([gap, rise]) =>
            sides.flatMap((side) =>
                (side === "left" ? [-rise, rise] : [rise, -rise]).map((dy) => {
                    const textX = side === "left" ? x - gap : x + gap
                    const anchor: "start" | "end" =
                        side === "left" ? "end" : "start"
                    return {
                        box: {
                            x: side === "left" ? textX - width : textX,
                            y: y + dy - height / 2,
                            width,
                            height,
                        },
                        textX,
                        anchor,
                    }
                })
            )
        )
        return [{ model, label, x, y, positions }]
    })

    const sampledArrows = new Map<number, Point[]>()
    const sampleArrowOf = (
        item: number,
        optionIndex: number,
        box: Box
    ): Point[] => {
        const candidate = candidates[item]
        return sampleLabelArrow(
            getModelLabelArrow(
                box,
                candidate.positions[optionIndex].anchor,
                candidate
            )
        )
    }
    /** The arrow of a label already placed, which keeps its spot */
    const placedArrowOf = ({
        item,
        optionIndex,
        box,
    }: PlacedLabel<number>): Point[] => {
        let arrow = sampledArrows.get(item)
        if (!arrow) {
            arrow = sampleArrowOf(item, optionIndex, box)
            sampledArrows.set(item, arrow)
        }
        return arrow
    }

    const placed = placeLabels(
        candidates.map((candidate, i) => ({
            item: i,
            options: candidate.positions.map((p) => p.box),
        })),
        // Up to the top of the chart, as the line above the plot holds only
        // the axis title, on the left
        { x: plot.left, y: 0, width: plot.width, height: plot.bottom },
        {
            obstacles,
            padding,
            cost: ({ item, box, optionIndex }, placedSoFar) => {
                const isOverLabeledDot = candidates.some((other) =>
                    coversDot(box, other, LABEL_RING_RADIUS + LABEL_RING_WIDTH)
                )
                if (isOverLabeledDot) return Infinity

                const candidate = candidates[item]
                const arrow = sampleArrowOf(item, optionIndex, box)
                const crossings =
                    placedSoFar.filter(
                        (other) =>
                            arrow.some((point) => isInBox(point, other.box)) ||
                            placedArrowOf(other).some((point) =>
                                isInBox(point, box)
                            )
                    ).length +
                    candidates.filter(
                        (other) =>
                            other !== candidate &&
                            arrow.some(
                                (point) =>
                                    Math.hypot(
                                        point.x - other.x,
                                        point.y - other.y
                                    ) <
                                    LABEL_RING_RADIUS + LABEL_RING_WIDTH
                            )
                    ).length
                return (
                    Math.floor(optionIndex / OPTIONS_PER_DISTANCE) +
                    dots.filter((dot) => coversDot(box, dot)).length *
                        LABEL_DOT_COST +
                    crossings * LABEL_CROSSING_COST
                )
            },
        }
    )

    return placed.map(({ item, optionIndex }) => {
        const candidate = candidates[item]
        const position = candidate.positions[optionIndex]
        return {
            model: candidate.model,
            name: candidate.label,
            dotX: candidate.x,
            dotY: candidate.y,
            ...position,
        }
    })
}

function coversDot(
    box: Box,
    dot: { x: number; y: number },
    radius = POINT_RADIUS
): boolean {
    return (
        dot.x > box.x - radius &&
        dot.x < box.x + box.width + radius &&
        dot.y > box.y - radius &&
        dot.y < box.y + box.height + radius
    )
}
