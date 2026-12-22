import * as R from "remeda"

import { Bounds } from "@ourworldindata/utils"

import { AiModel } from "./constants.js"
import { getComputeRange } from "./uncertainty.js"

const HOVER_RADIUS = 14
/** How far from a range, horizontally, the pointer still hovers it */
const RANGE_HOVER_DISTANCE = 8

/** A model's dot, in px */
export interface ModelPosition {
    model: AiModel
    x: number
    y: number
}

/** The nearest dot within reach, or else the nearest range under the pointer */
export function findModelAt(
    x: number,
    y: number,
    {
        dots,
        yScale,
        plot,
        showUncertainty,
    }: {
        /** The dots that can be hovered */
        dots: ModelPosition[]
        yScale: (value: number) => number
        plot: Bounds
        showUncertainty: boolean
    }
): AiModel | undefined {
    const nearestDot = R.firstBy(
        dots
            .map((dot) => ({
                model: dot.model,
                distance: Math.hypot(dot.x - x, dot.y - y),
            }))
            .filter(({ distance }) => distance < HOVER_RADIUS),
        ({ distance }) => distance
    )
    if (nearestDot || !showUncertainty) return nearestDot?.model

    /** Horizontal distance to the dot's range, if the pointer is level with it */
    const distanceToRange = (dot: ModelPosition): number | undefined => {
        const range = getComputeRange(dot.model)
        if (!range) return undefined
        const top = Math.max(yScale(range[1]), plot.top)
        const bottom = Math.min(yScale(range[0]), plot.bottom)
        if (y < top || y > bottom) return undefined
        return Math.abs(dot.x - x)
    }

    const nearestRange = R.firstBy(
        dots
            .map((dot) => ({
                model: dot.model,
                distance: distanceToRange(dot),
            }))
            .filter(
                (
                    candidate
                ): candidate is { model: AiModel; distance: number } =>
                    candidate.distance !== undefined &&
                    candidate.distance < RANGE_HOVER_DISTANCE
            ),
        ({ distance }) => distance
    )
    return nearestRange?.model
}
