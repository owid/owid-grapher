import { useCallback, useEffect, useRef, useState } from "react"

import { getRelativeMouse, isTouchDevice } from "@ourworldindata/utils"

import { usePinnedTooltip } from "../../../../hooks/usePinnedTooltip.js"
import { AiModel } from "./constants.js"

export interface ModelAtPosition {
    model: AiModel
    position: { x: number; y: number }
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
    activeSelection: ModelAtPosition | undefined
    activeHover: ModelAtPosition | undefined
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

    // A click outside the chart dismisses the selection
    useEffect(() => {
        if (!selection) return
        const onDocumentClick = (event: MouseEvent): void => {
            // The event's target is retargeted to the Shadow DOM host by the
            // time it reaches the document, so check its path instead
            const container = containerRef.current
            if (container && !event.composedPath().includes(container))
                setSelection(undefined)
        }
        document.addEventListener("click", onDocumentClick)
        return () => document.removeEventListener("click", onDocumentClick)
    }, [selection, containerRef])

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
        // On touch devices a tap also hovers, and the tooltip it pins
        // dismisses itself
        if (isTouchDevice() && !model) setHover(undefined)
        setSelection(
            model && isSelectable(model) ? { model, position } : undefined
        )
    }

    const onMouseLeave = (): void => {
        if (!isTouchDevice()) setHover(undefined)
    }

    const activeSelection =
        selection &&
        isActivatable(selection.model) &&
        isSelectable(selection.model)
            ? selection
            : undefined
    const activeHover =
        hover && isActivatable(hover.model) ? hover : activeSelection
    // With a pointer, a selected dot shows its range's end labels in place of
    // a tooltip. A tap pins the tooltip alongside them
    const tooltipTarget =
        hover &&
        isActivatable(hover.model) &&
        (isPinned || hover.model !== activeSelection?.model)
            ? hover
            : undefined

    return {
        svgRef,
        containerRef,
        hover,
        isPinned,
        activeSelection,
        activeHover,
        tooltipTarget,
        onMouseMove,
        onClick,
        onMouseLeave,
    }
}
