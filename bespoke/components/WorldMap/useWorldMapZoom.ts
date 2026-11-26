import * as React from "react"
import { select } from "d3-selection"
import { zoom, zoomIdentity, zoomTransform } from "d3-zoom"
import {
    IDENTITY_ZOOM_TRANSFORM,
    WorldMapLayout,
    WorldMapZoomTransform,
    rescaleZoomTransform,
    zoomWorldMapLayout,
} from "./WorldMapHelpers.js"

const DEFAULT_MAX_SCALE = 8
const DEFAULT_IS_WHEEL_ZOOM_ENABLED = true
const SCALE_EPSILON = 1e-6

export interface UseWorldMapZoomOptions {
    maxScale?: number
    isWheelZoomEnabled?: boolean
}

export interface WorldMapZoom {
    layout: WorldMapLayout
    containerProps: {
        ref: React.RefObject<HTMLDivElement | null>
        style: React.CSSProperties
    }
    isAtMinZoom: boolean
    isAtMaxZoom: boolean
    isInteracting: boolean
}

const CONTAINER_STYLE: React.CSSProperties = { touchAction: "none" }

export function useWorldMapZoom(
    fittedLayout: WorldMapLayout,
    options: UseWorldMapZoomOptions = {}
): WorldMapZoom {
    const {
        maxScale = DEFAULT_MAX_SCALE,
        isWheelZoomEnabled = DEFAULT_IS_WHEEL_ZOOM_ENABLED,
    } = options

    const containerRef = React.useRef<HTMLDivElement | null>(null)
    const previousFittedLayoutRef = React.useRef<WorldMapLayout | null>(null)
    const [zoomTransformState, setZoomTransformState] =
        React.useState<WorldMapZoomTransform>(IDENTITY_ZOOM_TRANSFORM)
    const [isInteracting, setIsInteracting] = React.useState(false)

    React.useLayoutEffect(() => {
        const container = containerRef.current
        if (!container) return

        const { width, height } = fittedLayout
        const behavior = zoom<HTMLDivElement, unknown>()
            .scaleExtent([1, maxScale])
            .extent([
                [0, 0],
                [width, height],
            ])
            .translateExtent([
                [0, 0],
                [width, height],
            ])
            .filter(
                (event: Event) =>
                    (isWheelZoomEnabled || event.type !== "wheel") &&
                    (!(event as MouseEvent).ctrlKey ||
                        event.type === "wheel") &&
                    !(event as MouseEvent).button
            )
            .on("start", () => setIsInteracting(true))
            .on("zoom", (event) =>
                setZoomTransformState({
                    scale: event.transform.k,
                    x: event.transform.x,
                    y: event.transform.y,
                })
            )
            .on("end", () => setIsInteracting(false))

        const selection = select(container)
        selection.call(behavior)

        const previousFittedLayout = previousFittedLayoutRef.current
        if (previousFittedLayout && previousFittedLayout.width !== width) {
            const current = zoomTransform(container)
            const rescaled = rescaleZoomTransform(
                { scale: current.k, x: current.x, y: current.y },
                previousFittedLayout,
                fittedLayout
            )
            behavior.transform(
                selection,
                zoomIdentity
                    .translate(rescaled.x, rescaled.y)
                    .scale(rescaled.scale)
            )
        }
        previousFittedLayoutRef.current = fittedLayout

        return () => {
            selection.on(".zoom", null)
        }
    }, [fittedLayout, maxScale, isWheelZoomEnabled])

    const layout = React.useMemo(
        () => zoomWorldMapLayout(fittedLayout, zoomTransformState),
        [fittedLayout, zoomTransformState]
    )

    return {
        layout,
        containerProps: { ref: containerRef, style: CONTAINER_STYLE },
        isAtMinZoom: zoomTransformState.scale <= 1 + SCALE_EPSILON,
        isAtMaxZoom: zoomTransformState.scale >= maxScale - SCALE_EPSILON,
        isInteracting,
    }
}
