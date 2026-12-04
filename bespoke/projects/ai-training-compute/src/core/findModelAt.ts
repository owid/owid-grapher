import * as R from "remeda"

import { Bounds } from "@ourworldindata/utils"

import { AiModel } from "./constants.js"
import { getComputeRange } from "./uncertainty.js"

const HOVER_RADIUS = 14
/** How far from a range, horizontally, the pointer still hovers it */
const RANGE_HOVER_DISTANCE = 8

/** The nearest dot within reach, or else the nearest range under the pointer */
export function findModelAt(
    x: number,
    y: number,
    {
        models,
        xScale,
        yScale,
        plot,
        showUncertainty,
    }: {
        /** The models that can be hovered */
        models: AiModel[]
        xScale: (year: number) => number
        yScale: (value: number) => number
        plot: Bounds
        showUncertainty: boolean
    }
): AiModel | undefined {
    const nearestDot = R.firstBy(
        models
            .map((model) => ({
                model,
                distance: Math.hypot(
                    xScale(model.year) - x,
                    yScale(model.trainingComputeFlop) - y
                ),
            }))
            .filter(({ distance }) => distance < HOVER_RADIUS),
        ({ distance }) => distance
    )
    if (nearestDot || !showUncertainty) return nearestDot?.model

    /** Horizontal distance to the model's range, if the pointer is level with it */
    const distanceToRange = (model: AiModel): number | undefined => {
        const range = getComputeRange(
            model.trainingComputeFlop,
            model.confidence
        )
        if (!range) return undefined
        const top = Math.max(yScale(range[1]), plot.top)
        const bottom = Math.min(yScale(range[0]), plot.bottom)
        if (y < top || y > bottom) return undefined
        return Math.abs(xScale(model.year) - x)
    }

    const nearestRange = R.firstBy(
        models
            .map((model) => ({ model, distance: distanceToRange(model) }))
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
