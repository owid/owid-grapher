import { useCallback, useRef, useState } from "react"

import { getRelativeMouse, isTouchDevice } from "@ourworldindata/utils"

import { usePinnedTooltip } from "../../../../hooks/usePinnedTooltip.js"
import { AiModel } from "./constants.js"
import { useDismissOnOutsideClick } from "./useDismissOnOutsideClick.js"

export interface ModelAtPosition {
    model: AiModel
    position: { x: number; y: number }
}

export interface ActiveModelState {
    model: AiModel
    /** Whether its range is drawn past the plot, as against clipped like the others */
    showsFullRange: boolean
    /** Whether the ends of its range are labeled where they leave the plot */
    showsRangeEnds: boolean
}

/**
 * The model under the pointer, and the one a click keeps active while the
 * pointer moves elsewhere
 */
export function useActiveModel({
    findModelAt,
    isActivatable,
    isSelectable,
}: {
    findModelAt: (x: number, y: number) => AiModel | undefined
    /** Whether the model is in view and can be active */
    isActivatable: (model: AiModel) => boolean
    /** Whether a click keeps the model active */
    isSelectable: (model: AiModel) => boolean
}): {
    svgRef: React.RefObject<SVGSVGElement | null>
    containerRef: React.RefObject<HTMLDivElement | null>
    hover: ModelAtPosition | undefined
    isPinned: boolean
    /** The selected model, then the hovered one, in drawing order */
    activeModels: ActiveModelState[]
    tooltipTarget: ModelAtPosition | undefined
    onMouseMove: (event: React.MouseEvent<SVGSVGElement>) => void
    onClick: (event: React.MouseEvent<SVGSVGElement>) => void
    onMouseLeave: () => void
} {
    const svgRef = useRef<SVGSVGElement>(null)
    const [hover, setHover] = useState<ModelAtPosition | undefined>()
    /** A dot clicked to keep it active while the pointer moves elsewhere */
    const [selection, setSelection] = useState<ModelAtPosition | undefined>()
    const clearHover = useCallback((): void => setHover(undefined), [])
    const { ref: containerRef, isPinned } = usePinnedTooltip<HTMLDivElement>(
        hover !== undefined,
        clearHover
    )

    const isInsideChart = useCallback(
        (path: EventTarget[]): boolean =>
            !containerRef.current || path.includes(containerRef.current),
        [containerRef]
    )
    const clearSelection = useCallback((): void => setSelection(undefined), [])
    useDismissOnOutsideClick(
        selection !== undefined,
        isInsideChart,
        clearSelection
    )

    const onMouseMove = (event: React.MouseEvent<SVGSVGElement>): void => {
        if (!svgRef.current) return
        const position = getRelativeMouse(svgRef.current, event.nativeEvent)
        const model = findModelAt(position.x, position.y)
        if (model) setHover({ model, position })
        else if (!isTouchDevice()) setHover(undefined)
    }

    const onClick = (event: React.MouseEvent<SVGSVGElement>): void => {
        if (!svgRef.current) return
        const position = getRelativeMouse(svgRef.current, event.nativeEvent)
        const model = findModelAt(position.x, position.y)
        if (isTouchDevice() && !model) setHover(undefined)
        setSelection(
            model && isSelectable(model) ? { model, position } : undefined
        )
    }

    const onMouseLeave = (): void => {
        if (!isTouchDevice()) setHover(undefined)
    }

    const selectedModel =
        selection &&
        isActivatable(selection.model) &&
        isSelectable(selection.model)
            ? selection.model
            : undefined
    const hoveredModel =
        hover && isActivatable(hover.model) ? hover.model : undefined
    const activeModels: ActiveModelState[] = []
    if (selectedModel)
        activeModels.push({
            model: selectedModel,
            showsFullRange: true,
            showsRangeEnds: !hoveredModel || hoveredModel === selectedModel,
        })
    if (hoveredModel && hoveredModel !== selectedModel)
        activeModels.push({
            model: hoveredModel,
            showsFullRange: false,
            showsRangeEnds: false,
        })
    const tooltipTarget =
        hover && hoveredModel && (isPinned || hoveredModel !== selectedModel)
            ? hover
            : undefined

    return {
        svgRef,
        containerRef,
        hover,
        isPinned,
        activeModels,
        tooltipTarget,
        onMouseMove,
        onClick,
        onMouseLeave,
    }
}
