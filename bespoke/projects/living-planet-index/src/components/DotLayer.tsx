import { curveCatmullRomClosed, line } from "d3-shape"
import { memo, useLayoutEffect, useRef } from "react"

import { GRAY_50 } from "@ourworldindata/grapher/src/color/ColorConstants.js"

import type { WorldMapZoomTransform } from "../../../../components/WorldMap/WorldMapHelpers.js"
import { MAP_TREND_COLORS } from "../core/constants.js"
import {
    DOT_FILL_COLORS,
    FADED_DOT_FILL_COLORS,
    FADED_DOT_SCALE,
    getDotOutlineRadiusPx,
    getDotCoreRadiusPx,
    getVisibleFittedBounds,
    type DrawnDot,
    type PlacedDot,
} from "./dotLayerHelpers.js"
import type { FittedPoint } from "./stackOutlineHelpers.js"
import type { TrendClass } from "../core/populationHelpers.js"

const OUTLINE_COLOR = "#fff"
const STACK_OUTLINE_COLOR = GRAY_50
const STACK_OUTLINE_WIDTH_PX = 0.5
const STACK_OUTLINE_DASH_PX = [3, 2]
const RING = {
    color: "#2d2e2d",
    opacity: 0.9,
    dotRadiusOffsetPx: 1.5,
    gapWidthPx: 1,
    lineWidthPx: 1,
}

interface DrawOptions {
    drawnDots: readonly DrawnDot[]
    stackOutlines: readonly FittedPoint[][]
    highlightedDotScale: number
    areHighlightedDotsOpaque: boolean
    hoveredDot: DrawnDot | null
    ringedDot: PlacedDot | null
    zoomTransform: WorldMapZoomTransform
    size: { width: number; height: number }
}

export const DotLayer = memo(function DotLayer({
    width,
    height,
    drawnDots,
    stackOutlines,
    highlightedDotScale,
    areHighlightedDotsOpaque,
    hoveredDot,
    ringedDot,
    zoomTransform,
}: {
    width: number
    height: number
    drawnDots: readonly DrawnDot[]
    stackOutlines: readonly FittedPoint[][]
    highlightedDotScale: number
    areHighlightedDotsOpaque: boolean
    hoveredDot: DrawnDot | null
    ringedDot: PlacedDot | null
    zoomTransform: WorldMapZoomTransform
}): React.ReactElement {
    const canvasRef = useRef<HTMLCanvasElement>(null)

    useLayoutEffect(() => {
        const canvas = canvasRef.current
        if (!canvas) return
        drawDots(canvas, {
            drawnDots,
            stackOutlines,
            highlightedDotScale,
            areHighlightedDotsOpaque,
            hoveredDot,
            ringedDot,
            zoomTransform,
            size: { width, height },
        })
    }, [
        drawnDots,
        stackOutlines,
        highlightedDotScale,
        areHighlightedDotsOpaque,
        hoveredDot,
        ringedDot,
        zoomTransform,
        width,
        height,
    ])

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
    {
        drawnDots,
        stackOutlines,
        highlightedDotScale,
        areHighlightedDotsOpaque,
        hoveredDot,
        ringedDot,
        zoomTransform,
        size,
    }: DrawOptions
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
    drawStackOutlines(context, stackOutlines, zoomTransform, pixelRatio)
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
        Math.max(highlightedDotScale, FADED_DOT_SCALE)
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
    const opaqueStyle = getDotStyle(
        scale,
        highlightedDotScale,
        MAP_TREND_COLORS
    )
    const highlightedStyle = areHighlightedDotsOpaque
        ? opaqueStyle
        : getDotStyle(scale, highlightedDotScale, DOT_FILL_COLORS)

    for (const dot of drawnDots) {
        if (
            dot.fittedX < bounds.minX ||
            dot.fittedX > bounds.maxX ||
            dot.fittedY < bounds.minY ||
            dot.fittedY > bounds.maxY
        )
            continue
        drawDot(context, dot, dot.isHighlighted ? highlightedStyle : fadedStyle)
    }

    if (hoveredDot) drawDot(context, hoveredDot, opaqueStyle)

    if (!ringedDot) return
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
    drawRing(context, {
        centerXPx: x + scale * ringedDot.fittedX,
        centerYPx: y + scale * ringedDot.fittedY,
        dotRadiusPx: getDotCoreRadiusPx(scale, highlightedDotScale),
        fillColor: MAP_TREND_COLORS[ringedDot.trend],
    })
}

function drawStackOutlines(
    context: CanvasRenderingContext2D,
    stackOutlines: readonly FittedPoint[][],
    { scale, x, y }: WorldMapZoomTransform,
    pixelRatio: number
): void {
    if (stackOutlines.length === 0) return
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
    const drawSmoothClosedPath = line<FittedPoint>()
        .curve(curveCatmullRomClosed.alpha(0.5))
        .context(context)
    context.beginPath()
    for (const outline of stackOutlines) {
        drawSmoothClosedPath(
            outline.map(([fittedX, fittedY]) => [
                x + scale * fittedX,
                y + scale * fittedY,
            ])
        )
    }
    context.strokeStyle = STACK_OUTLINE_COLOR
    context.lineWidth = STACK_OUTLINE_WIDTH_PX
    context.setLineDash(STACK_OUTLINE_DASH_PX)
    context.stroke()
    context.setLineDash([])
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

function drawDot(
    context: CanvasRenderingContext2D,
    dot: DrawnDot,
    { coreRadius, outlineRadius, fillColors }: DotStyle
): void {
    context.fillStyle = OUTLINE_COLOR
    context.beginPath()
    context.arc(dot.fittedX, dot.fittedY, outlineRadius, 0, 2 * Math.PI)
    context.fill()
    context.fillStyle = fillColors[dot.trend]
    context.beginPath()
    context.arc(dot.fittedX, dot.fittedY, coreRadius, 0, 2 * Math.PI)
    context.fill()
}

function drawRing(
    context: CanvasRenderingContext2D,
    {
        centerXPx,
        centerYPx,
        dotRadiusPx,
        fillColor,
    }: {
        centerXPx: number
        centerYPx: number
        dotRadiusPx: number
        fillColor: string
    }
): void {
    const { color, opacity, dotRadiusOffsetPx, gapWidthPx, lineWidthPx } = RING
    const discRadiusPx = dotRadiusPx + dotRadiusOffsetPx
    context.globalAlpha = opacity
    context.beginPath()
    context.arc(centerXPx, centerYPx, discRadiusPx, 0, 2 * Math.PI)
    context.fillStyle = fillColor
    context.fill()
    context.beginPath()
    context.arc(
        centerXPx,
        centerYPx,
        discRadiusPx + gapWidthPx + lineWidthPx / 2,
        0,
        2 * Math.PI
    )
    context.strokeStyle = color
    context.lineWidth = lineWidthPx
    context.stroke()
    context.globalAlpha = 1
    context.beginPath()
    context.arc(
        centerXPx,
        centerYPx,
        discRadiusPx + gapWidthPx / 2,
        0,
        2 * Math.PI
    )
    context.strokeStyle = OUTLINE_COLOR
    context.lineWidth = gapWidthPx
    context.stroke()
}
