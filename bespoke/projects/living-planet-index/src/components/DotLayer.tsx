import { useLayoutEffect, useMemo, useRef } from "react"

import type { WorldMapZoomTransform } from "../../../../components/WorldMap/WorldMapHelpers.js"
import {
    DOT_FILL_COLORS,
    DOT_OUTLINE_WIDTH_PX,
    dropCoveredDots,
    getDotCoreRadiusPx,
    getVisibleFittedBounds,
    type PlacedDot,
} from "./dotLayerHelpers.js"

const OUTLINE_COLOR = "#fff"

export function DotLayer({
    width,
    height,
    dotsInDrawOrder,
    zoomTransform,
}: {
    width: number
    height: number
    dotsInDrawOrder: readonly PlacedDot[]
    zoomTransform: WorldMapZoomTransform
}): React.ReactElement {
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const drawnDots = useMemo(
        () => dropCoveredDots(dotsInDrawOrder),
        [dotsInDrawOrder]
    )

    useLayoutEffect(() => {
        const canvas = canvasRef.current
        if (!canvas) return
        drawDots(canvas, drawnDots, zoomTransform, { width, height })
    }, [drawnDots, zoomTransform, width, height])

    return (
        <canvas
            ref={canvasRef}
            className="living-planet-index-map__dots"
            style={{ width, height }}
            aria-hidden
        />
    )
}

function drawDots(
    canvas: HTMLCanvasElement,
    dots: readonly PlacedDot[],
    zoomTransform: WorldMapZoomTransform,
    size: { width: number; height: number }
): void {
    const pixelRatio = canvas.ownerDocument.defaultView?.devicePixelRatio ?? 1
    const backingWidth = Math.round(size.width * pixelRatio)
    const backingHeight = Math.round(size.height * pixelRatio)
    const context = canvas.getContext("2d")
    if (!context) return

    if (canvas.width !== backingWidth || canvas.height !== backingHeight) {
        canvas.width = backingWidth
        canvas.height = backingHeight
    } else {
        context.setTransform(1, 0, 0, 1, 0, 0)
        context.clearRect(0, 0, canvas.width, canvas.height)
    }

    const { scale, x, y } = zoomTransform
    context.setTransform(
        pixelRatio * scale,
        0,
        0,
        pixelRatio * scale,
        pixelRatio * x,
        pixelRatio * y
    )

    const coreRadiusPx = getDotCoreRadiusPx(scale)
    const outlineRadiusPx = coreRadiusPx + DOT_OUTLINE_WIDTH_PX
    const coreRadius = coreRadiusPx / scale
    const outlineRadius = outlineRadiusPx / scale
    const bounds = getVisibleFittedBounds(zoomTransform, size, outlineRadiusPx)

    for (const dot of dots) {
        if (
            dot.fittedX < bounds.minX ||
            dot.fittedX > bounds.maxX ||
            dot.fittedY < bounds.minY ||
            dot.fittedY > bounds.maxY
        )
            continue
        context.fillStyle = OUTLINE_COLOR
        context.beginPath()
        context.arc(dot.fittedX, dot.fittedY, outlineRadius, 0, 2 * Math.PI)
        context.fill()
        context.fillStyle = DOT_FILL_COLORS[dot.trend]
        context.beginPath()
        context.arc(dot.fittedX, dot.fittedY, coreRadius, 0, 2 * Math.PI)
        context.fill()
    }
}
