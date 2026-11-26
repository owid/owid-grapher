import * as React from "react"
import { select } from "d3-selection"
import "d3-transition"
import type { Transition } from "d3-transition"
import { zoom, zoomIdentity, zoomTransform } from "d3-zoom"
import type { ZoomBehavior, ZoomTransform } from "d3-zoom"
import { match } from "ts-pattern"
import { getPrefersReducedMotion } from "@ourworldindata/components"
import {
    GeoBounds,
    IDENTITY_ZOOM_TRANSFORM,
    WorldMapZoomAction,
    WorldMapLayout,
    WorldMapZoomTransform,
    areZoomTransformsEqual,
    findWorldMapKeyAction,
    rescaleZoomTransform,
    shouldStartWorldMapGesture,
    zoomTransformForGeoBounds,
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
    zoomTransform?: WorldMapZoomTransform
    onZoomTransformChange?: (zoomTransform: WorldMapZoomTransform) => void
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
    zoomToBounds: (geoBounds: GeoBounds) => void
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
    const [internalZoomTransform, setInternalZoomTransform] =
        React.useState<WorldMapZoomTransform>(IDENTITY_ZOOM_TRANSFORM)
    const controlledZoomTransformRef = React.useRef(options.zoomTransform)
    const onZoomTransformChangeRef = React.useRef(options.onZoomTransformChange)
    React.useLayoutEffect(() => {
        controlledZoomTransformRef.current = options.zoomTransform
        onZoomTransformChangeRef.current = options.onZoomTransformChange
    })
    const currentZoomTransform = options.zoomTransform ?? internalZoomTransform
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
            .on("zoom", (event) => {
                const next: WorldMapZoomTransform = {
                    scale: event.transform.k,
                    x: event.transform.x,
                    y: event.transform.y,
                }
                if (controlledZoomTransformRef.current === undefined)
                    setInternalZoomTransform(next)
                onZoomTransformChangeRef.current?.(next)
            })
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
            behavior.transform(selection, toD3Transform(rescaled))
        }
        previousFittedLayoutRef.current = fittedLayout

        return () => {
            behaviorRef.current = null
            selection.on(".zoom", null)
        }
    }, [fittedLayout, maxScale, isWheelZoomEnabled])

    const controlledScale = options.zoomTransform?.scale
    const controlledX = options.zoomTransform?.x
    const controlledY = options.zoomTransform?.y
    React.useLayoutEffect(() => {
        const container = containerRef.current
        const behavior = behaviorRef.current
        if (
            !container ||
            !behavior ||
            controlledScale === undefined ||
            controlledX === undefined ||
            controlledY === undefined
        )
            return
        const controlled = {
            scale: controlledScale,
            x: controlledX,
            y: controlledY,
        }
        if (isHeldByD3(container, controlled)) return
        behavior.transform(select(container), toD3Transform(controlled))
    }, [controlledScale, controlledX, controlledY])

    const layout = React.useMemo(
        () => zoomWorldMapLayout(fittedLayout, currentZoomTransform),
        [fittedLayout, currentZoomTransform]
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
                        behavior.translateBy(
                            transition,
                            function () {
                                return (
                                    (-dx *
                                        PAN_STEP_FRACTION *
                                        fittedLayout.width) /
                                    zoomTransform(this).k
                                )
                            },
                            function () {
                                return (
                                    (-dy *
                                        PAN_STEP_FRACTION *
                                        fittedLayout.height) /
                                    zoomTransform(this).k
                                )
                            }
                        )
                    )
                    .with({ kind: "reset" }, () =>
                        behavior.transform(transition, zoomIdentity)
                    )
                    .with({ kind: "bounds" }, ({ geoBounds }) =>
                        behavior.transform(
                            transition,
                            toD3Transform(
                                zoomTransformForGeoBounds(
                                    fittedLayout,
                                    geoBounds,
                                    maxScale
                                )
                            )
                        )
                    )
                    .exhaustive()
            ),
        [animateZoom, stepFactor, fittedLayout, maxScale]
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
    const zoomToBounds = React.useCallback(
        (geoBounds: GeoBounds) => runZoomAction({ kind: "bounds", geoBounds }),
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

    const isAtMinZoom = isMinZoomScale(currentZoomTransform.scale)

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
        isAtMaxZoom: currentZoomTransform.scale >= maxScale - SCALE_EPSILON,
        isInteracting,
        zoomIn,
        zoomOut,
        reset,
        zoomToBounds,
    }
}

function isMinZoomScale(scale: number): boolean {
    return scale <= 1 + SCALE_EPSILON
}

function toD3Transform(zoomTransform: WorldMapZoomTransform): ZoomTransform {
    return zoomIdentity
        .translate(zoomTransform.x, zoomTransform.y)
        .scale(zoomTransform.scale)
}

function isHeldByD3(
    container: HTMLDivElement,
    controlled: WorldMapZoomTransform
): boolean {
    const held = zoomTransform(container)
    return areZoomTransformsEqual(controlled, {
        scale: held.k,
        x: held.x,
        y: held.y,
    })
}
