import { useImperativeHandle, useState } from "react"

import type { Point } from "@ourworldindata/utils"

import type { Population, Species } from "../core/livingPlanetDataHelpers.js"
import {
    PopulationTooltip,
    type PopulationTooltipPlacement,
} from "./PopulationTooltip.js"

const CLICK_HIDE_DISTANCE_PX = 4

export interface HoveredDotTooltipHandle {
    followPointer: (pointer: Point) => void
    hideUntilPointerMoves: (pointer: Point) => void
}

export function HoveredDotTooltip({
    ref,
    populationIndex,
    populations,
    species,
    isPinned,
    containerBounds,
}: {
    ref: React.Ref<HoveredDotTooltipHandle>
    populationIndex: number | null
    populations: readonly Population[]
    species: readonly Species[]
    isPinned: boolean
    containerBounds: { width: number; height: number }
}): React.ReactElement | null {
    const [position, setPosition] = useState<Point | null>(null)
    const [clickPosition, setClickPosition] = useState<Point | null>(null)

    useImperativeHandle(
        ref,
        () => ({
            followPointer(pointer: Point): void {
                setPosition(pointer)
                setClickPosition((click) => {
                    if (!click) return null
                    const distance = Math.hypot(
                        pointer.x - click.x,
                        pointer.y - click.y
                    )
                    return distance >= CLICK_HIDE_DISTANCE_PX ? null : click
                })
            },
            hideUntilPointerMoves: setClickPosition,
        }),
        []
    )

    if (populationIndex === null) return null
    const placement = getTooltipPlacement(isPinned, position, clickPosition)
    if (!placement) return null
    const population = populations[populationIndex]
    return (
        <PopulationTooltip
            population={population}
            species={species[population.speciesIndex]}
            placement={placement}
            containerBounds={containerBounds}
        />
    )
}

function getTooltipPlacement(
    isPinned: boolean,
    position: Point | null,
    clickPosition: Point | null
): PopulationTooltipPlacement | null {
    if (isPinned) return { kind: "pinned" }
    if (!position || clickPosition) return null
    return { kind: "hovering", position }
}
