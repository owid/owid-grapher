import { memo, useLayoutEffect, useRef } from "react"

import type { WorldMapZoomTransform } from "../../../../components/WorldMap/WorldMapHelpers.js"
import {
    DOT_FILL_COLORS,
    FADED_DOT_FILL_COLORS,
    FADED_DOT_SCALE,
    getDotOutlineRadiusPx,
    getDotCoreRadiusPx,
    getVisibleFittedBounds,
    type DrawnDot,
} from "./dotLayerHelpers.js"
import type { TrendClass } from "../core/populationHelpers.js"

const OUTLINE_COLOR = "#fff"

export const DotLayer = memo(function DotLayer({
    width,
    height,
    drawnDots,
    shownDotScale,
    zoomTransform,
}: {
    width: number
    height: number
    drawnDots: readonly DrawnDot[]
    shownDotScale: number
    zoomTransform: WorldMapZoomTransform
}): React.ReactElement {
    const canvasRef = useRef<HTMLCanvasElement>(null)

    useLayoutEffect(() => {
        const canvas = canvasRef.current
        if (!canvas) return
        drawDots(canvas, drawnDots, shownDotScale, zoomTransform, {
            width,
            height,
        })
    }, [drawnDots, shownDotScale, zoomTransform, width, height])

    return (
        <canvas
            ref={canvasRef}
            className="living-planet-index-map__dots"
            style={{ width, height }}
            aria-hidden
        />
    )
})

function drawDots(
    canvas: HTMLCanvasElement,
    dots: readonly DrawnDot[],
    shownDotScale: number,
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

    const largestOutlineRadiusPx = getDotOutlineRadiusPx(
        scale,
        Math.max(shownDotScale, FADED_DOT_SCALE)
    )
    const bounds = getVisibleFittedBounds(
        zoomTransform,
        size,
        largestOutlineRadiusPx
    )
    const fadedStyle = getDotStyle(
        scale,
        FADED_DOT_SCALE,
        FADED_DOT_FILL_COLORS
    )
    const shownStyle = getDotStyle(scale, shownDotScale, DOT_FILL_COLORS)

    for (const dot of dots) {
        if (
            dot.fittedX < bounds.minX ||
            dot.fittedX > bounds.maxX ||
            dot.fittedY < bounds.minY ||
            dot.fittedY > bounds.maxY
        )
            continue
        const { coreRadius, outlineRadius, fillColors } = pickDotStyle(
            dot,
            shownStyle,
            fadedStyle
        )
        context.fillStyle = OUTLINE_COLOR
        context.beginPath()
        context.arc(dot.fittedX, dot.fittedY, outlineRadius, 0, 2 * Math.PI)
        context.fill()
        context.fillStyle = fillColors[dot.trend]
        context.beginPath()
        context.arc(dot.fittedX, dot.fittedY, coreRadius, 0, 2 * Math.PI)
        context.fill()
    }
}

interface DotStyle {
    coreRadius: number
    outlineRadius: number
    fillColors: Record<TrendClass, string>
}

function getDotStyle(
    zoomScale: number,
    dotScale: number,
    fillColors: Record<TrendClass, string>
): DotStyle {
    return {
        coreRadius: getDotCoreRadiusPx(zoomScale, dotScale) / zoomScale,
        outlineRadius: getDotOutlineRadiusPx(zoomScale, dotScale) / zoomScale,
        fillColors,
    }
}

function pickDotStyle(
    dot: DrawnDot,
    shownStyle: DotStyle,
    fadedStyle: DotStyle
): DotStyle {
    if (dot.isShown) return shownStyle
    return fadedStyle
}
