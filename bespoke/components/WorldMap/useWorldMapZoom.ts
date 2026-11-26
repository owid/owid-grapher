import * as React from "react"
import { select } from "d3-selection"
import "d3-transition"
import type { Transition } from "d3-transition"
import { zoom, zoomIdentity, zoomTransform } from "d3-zoom"
import type { ZoomBehavior } from "d3-zoom"
import { match } from "ts-pattern"
import { getPrefersReducedMotion } from "@ourworldindata/components"
import {
    IDENTITY_ZOOM_TRANSFORM,
    WorldMapZoomAction,
    WorldMapLayout,
    WorldMapZoomTransform,
    findWorldMapKeyAction,
    rescaleZoomTransform,
    shouldStartWorldMapGesture,
    zoomWorldMapLayout,
} from "./WorldMapHelpers.js"

const DEFAULT_MAX_SCALE = 8
const DEFAULT_IS_WHEEL_ZOOM_ENABLED = true
const DEFAULT_STEP_FACTOR = 2
const ZOOM_TRANSITION_DURATION_MS = 300
const SCALE_EPSILON = 1e-6
const PAN_STEP_FRACTION = 0.2

export interface UseWorldMapZoomOptions {
    maxScale?: number
    isWheelZoomEnabled?: boolean
    stepFactor?: number
}

export interface WorldMapZoom {
    layout: WorldMapLayout
    containerProps: {
        ref: React.RefObject<HTMLDivElement | null>
        style: React.CSSProperties
        tabIndex: 0
        onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => void
    }
    isAtMinZoom: boolean
    isAtMaxZoom: boolean
    isInteracting: boolean
    zoomIn: () => void
    zoomOut: () => void
    reset: () => void
}

const MIN_ZOOM_CONTAINER_STYLE: React.CSSProperties = { touchAction: "pan-y" }
const ZOOMED_CONTAINER_STYLE: React.CSSProperties = { touchAction: "none" }

export function useWorldMapZoom(
    fittedLayout: WorldMapLayout,
    options: UseWorldMapZoomOptions = {}
): WorldMapZoom {
    const {
        maxScale = DEFAULT_MAX_SCALE,
        isWheelZoomEnabled = DEFAULT_IS_WHEEL_ZOOM_ENABLED,
        stepFactor = DEFAULT_STEP_FACTOR,
    } = options

    const containerRef = React.useRef<HTMLDivElement | null>(null)
    const behaviorRef = React.useRef<ZoomBehavior<
        HTMLDivElement,
        unknown
    > | null>(null)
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
            .filter(function (
                this: HTMLDivElement,
                event: MouseEvent | WheelEvent | TouchEvent
            ): boolean {
                return shouldStartWorldMapGesture(
                    {
                        type: event.type,
                        touchCount:
                            "touches" in event ? event.touches.length : 0,
                        ctrlKey: event.ctrlKey,
                        button: "button" in event ? event.button : 0,
                        isOnButton:
                            event.target instanceof Element &&
                            event.target.closest("button") !== null,
                    },
                    {
                        isAtMinZoom: isMinZoomScale(zoomTransform(this).k),
                        isWheelZoomEnabled,
                    }
                )
            })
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
        behaviorRef.current = behavior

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
            behaviorRef.current = null
            selection.on(".zoom", null)
        }
    }, [fittedLayout, maxScale, isWheelZoomEnabled])

    const layout = React.useMemo(
        () => zoomWorldMapLayout(fittedLayout, zoomTransformState),
        [fittedLayout, zoomTransformState]
    )

    const animateZoom = React.useCallback(
        (
            applyToTransition: (
                behavior: ZoomBehavior<HTMLDivElement, unknown>,
                transition: Transition<HTMLDivElement, unknown, null, undefined>
            ) => void
        ): void => {
            const container = containerRef.current
            const behavior = behaviorRef.current
            if (!container || !behavior) return
            const transition = select(container)
                .transition()
                .duration(
                    getPrefersReducedMotion() ? 0 : ZOOM_TRANSITION_DURATION_MS
                )
            applyToTransition(behavior, transition)
        },
        []
    )

    const runZoomAction = React.useCallback(
        (action: WorldMapZoomAction): void =>
            animateZoom((behavior, transition) =>
                match(action)
                    .with({ kind: "zoom" }, ({ direction }) =>
                        behavior.scaleBy(
                            transition,
                            direction === "in" ? stepFactor : 1 / stepFactor
                        )
                    )
                    .with({ kind: "pan" }, ({ dx, dy }) =>
                        behavior.transform(transition, function () {
                            const current = zoomTransform(this)
                            return zoomIdentity
                                .translate(
                                    current.x -
                                        dx *
                                            PAN_STEP_FRACTION *
                                            fittedLayout.width,
                                    current.y -
                                        dy *
                                            PAN_STEP_FRACTION *
                                            fittedLayout.height
                                )
                                .scale(current.k)
                        })
                    )
                    .with({ kind: "reset" }, () =>
                        behavior.transform(transition, zoomIdentity)
                    )
                    .exhaustive()
            ),
        [animateZoom, stepFactor, fittedLayout]
    )

    const zoomIn = React.useCallback(
        () => runZoomAction({ kind: "zoom", direction: "in" }),
        [runZoomAction]
    )
    const zoomOut = React.useCallback(
        () => runZoomAction({ kind: "zoom", direction: "out" }),
        [runZoomAction]
    )
    const reset = React.useCallback(
        () => runZoomAction({ kind: "reset" }),
        [runZoomAction]
    )
    const onKeyDown = React.useCallback(
        (event: React.KeyboardEvent<HTMLDivElement>): void => {
            const action = findWorldMapKeyAction(event)
            if (!action) return
            event.preventDefault()
            runZoomAction(action)
        },
        [runZoomAction]
    )

    const isAtMinZoom = isMinZoomScale(zoomTransformState.scale)

    return {
        layout,
        containerProps: {
            ref: containerRef,
            style: isAtMinZoom
                ? MIN_ZOOM_CONTAINER_STYLE
                : ZOOMED_CONTAINER_STYLE,
            tabIndex: 0,
            onKeyDown,
        },
        isAtMinZoom,
        isAtMaxZoom: zoomTransformState.scale >= maxScale - SCALE_EPSILON,
        isInteracting,
        zoomIn,
        zoomOut,
        reset,
    }
}

function isMinZoomScale(scale: number): boolean {
    return scale <= 1 + SCALE_EPSILON
}
