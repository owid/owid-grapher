import {
    useCallback,
    useEffectEvent,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from "react"
import type { CSSProperties, KeyboardEvent } from "react"
import { easePolyInOut, easePolyOut } from "d3-ease"
import { pointer, select } from "d3-selection"
import "d3-transition"
import type { Transition } from "d3-transition"
import { zoom, zoomIdentity, zoomTransform } from "d3-zoom"
import type { ZoomBehavior, ZoomTransform } from "d3-zoom"
import { match } from "ts-pattern"
import type { MapRenderFeature } from "@ourworldindata/grapher/src/mapCharts/MapChartConstants.js"
import {
    getPrefersReducedMotion,
    usePrefersReducedMotion,
} from "@ourworldindata/components"
import {
    GeoBounds,
    IDENTITY_ZOOM_TRANSFORM,
    WorldMapZoomAction,
    WorldMapLayout,
    WorldMapZoomTransform,
    areZoomTransformsEqual,
    findWorldMapKeyAction,
    isWheelNotch,
    rescaleZoomTransform,
    shouldStartWorldMapGesture,
    wheelZoomFactor,
    zoomFlightDurationMs,
    zoomTransformForCountry,
    zoomTransformForGeoBounds,
    zoomWorldMapLayout,
} from "./WorldMapHelpers.js"

const DEFAULT_MAX_SCALE = 8
const DEFAULT_IS_WHEEL_ZOOM_ENABLED = true
const DEFAULT_STEP_FACTOR = 2
const DOUBLE_CLICK_DURATION_MS = 250
const SCALE_EPSILON = 1e-6
const PAN_STEP_FRACTION = 0.2
const CLICK_DISTANCE_PX = 5
const WHEEL_GESTURE_HOLD_MS = 300

export interface UseWorldMapZoomOptions {
    maxScale?: number
    isWheelZoomEnabled?: boolean
    stepFactor?: number
    zoomTransform?: WorldMapZoomTransform
    onZoomTransformChange?: (zoomTransform: WorldMapZoomTransform) => void
    onReaderMove?: () => void
}

export interface WorldMapZoom {
    layout: WorldMapLayout
    containerProps: {
        ref: (element: HTMLDivElement | null) => void
        style: CSSProperties
        tabIndex: 0
        onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void
    }
    isAtMinZoom: boolean
    isAtMaxZoom: boolean
    isInteracting: boolean
    zoomIn: () => void
    zoomOut: () => void
    reset: () => void
    flyTo: (target: WorldMapZoomTransform) => Promise<void>
    zoomToBounds: (geoBounds: GeoBounds) => void
    zoomToCountry: (feature: MapRenderFeature) => void
}

type ZoomTransition = Transition<HTMLDivElement, unknown, null, undefined>

interface ZoomTiming {
    durationMs: number
    ease: (normalizedTime: number) => number
}

type ZoomTrigger = "button" | "key" | "keyRepeat"

const STEP_EASE = easePolyOut.exponent(5)

const STEP_TIMINGS: Record<ZoomTrigger, ZoomTiming> = {
    button: { durationMs: 250, ease: STEP_EASE },
    key: { durationMs: 150, ease: STEP_EASE },
    keyRepeat: { durationMs: 0, ease: STEP_EASE },
}

const FLIGHT_EASE = easePolyInOut.exponent(4)
const RESET_TIMING: ZoomTiming = { durationMs: 300, ease: FLIGHT_EASE }
const WHEEL_NOTCH_TIMING: ZoomTiming = { durationMs: 150, ease: STEP_EASE }

const MIN_ZOOM_CONTAINER_STYLE: CSSProperties = { touchAction: "pan-y" }
const ZOOMED_CONTAINER_STYLE: CSSProperties = { touchAction: "none" }

export function useWorldMapZoom(
    fittedLayout: WorldMapLayout,
    options: UseWorldMapZoomOptions = {}
): WorldMapZoom {
    const {
        maxScale = DEFAULT_MAX_SCALE,
        isWheelZoomEnabled = DEFAULT_IS_WHEEL_ZOOM_ENABLED,
        stepFactor = DEFAULT_STEP_FACTOR,
        onReaderMove,
    } = options

    const [container, setContainer] = useState<HTMLDivElement | null>(null)
    const [behavior] = useState(() => zoom<HTMLDivElement, unknown>())
    const previousFittedLayoutRef = useRef<WorldMapLayout | null>(null)
    const pendingWheelScaleRef = useRef<number | null>(null)
    const lastHeldWheelTimeStampRef = useRef<number | null>(null)
    const gestureStartRef = useRef<ZoomTransform | null>(null)
    const prefersReducedMotion = usePrefersReducedMotion()
    const [internalZoomTransform, setInternalZoomTransform] =
        useState<WorldMapZoomTransform>(IDENTITY_ZOOM_TRANSFORM)
    const currentZoomTransform = options.zoomTransform ?? internalZoomTransform
    const [isInteracting, setIsInteracting] = useState(false)

    const shouldStartGesture = useEffectEvent(
        (
            event: MouseEvent | WheelEvent | TouchEvent,
            element: HTMLDivElement
        ): boolean =>
            !(
                event.type === "wheel" &&
                "deltaMode" in event &&
                isWheelNotch(event)
            ) &&
            shouldStartWorldMapGesture(
                {
                    type: event.type,
                    touchCount: "touches" in event ? event.touches.length : 0,
                    ctrlKey: event.ctrlKey,
                    button: "button" in event ? event.button : 0,
                    isOnButton:
                        event.target instanceof Element &&
                        event.target.closest("button") !== null,
                },
                {
                    isAtMinZoom: isMinZoomScale(zoomTransform(element).k),
                    isWheelZoomEnabled,
                }
            )
    )

    const onD3Zoom = useEffectEvent((transform: ZoomTransform): void => {
        const next: WorldMapZoomTransform = {
            scale: transform.k,
            x: transform.x,
            y: transform.y,
        }
        if (options.zoomTransform === undefined) setInternalZoomTransform(next)
        options.onZoomTransformChange?.(next)
    })

    const reportReaderMove = useEffectEvent((): void => onReaderMove?.())

    const animateZoom = useCallback(
        (
            timing: ZoomTiming,
            applyToTransition: (
                behavior: ZoomBehavior<HTMLDivElement, unknown>,
                transition: ZoomTransition
            ) => void
        ): ZoomTransition | null => {
            if (!container) return null
            const transition = select(container)
                .transition()
                .duration(getPrefersReducedMotion() ? 0 : timing.durationMs)
                .ease(timing.ease)
            applyToTransition(behavior, transition)
            return transition
        },
        [container, behavior]
    )

    const onWheelNotch = useEffectEvent(
        (event: WheelEvent, element: HTMLDivElement): void => {
            if (!isWheelZoomEnabled || !isWheelNotch(event)) return
            const isOnButton =
                event.target instanceof Element &&
                event.target.closest("button") !== null
            const currentScale = zoomTransform(element).k
            const fromScale = pendingWheelScaleRef.current ?? currentScale
            const targetScale = Math.min(
                Math.max(fromScale * wheelZoomFactor(event), 1),
                maxScale
            )
            const isZooming =
                !isOnButton &&
                Math.abs(targetScale - fromScale) >= SCALE_EPSILON
            const lastHeldTimeStamp = lastHeldWheelTimeStampRef.current
            const isGestureHeld =
                lastHeldTimeStamp !== null &&
                event.timeStamp - lastHeldTimeStamp < WHEEL_GESTURE_HOLD_MS
            if (!isZooming && !isGestureHeld) return
            event.preventDefault()
            lastHeldWheelTimeStampRef.current = event.timeStamp
            if (!isZooming) return
            pendingWheelScaleRef.current = targetScale
            reportReaderMove()
            const point = pointer(event, element)
            animateZoom(WHEEL_NOTCH_TIMING, (behavior, transition) => {
                behavior.scaleTo(transition, targetScale, point)
                transition.on("end.wheel interrupt.wheel", () => {
                    if (pendingWheelScaleRef.current === targetScale)
                        pendingWheelScaleRef.current = null
                })
            })
        }
    )

    useLayoutEffect(() => {
        if (!container) return
        const selection = select(container)
        behavior
            .clickDistance(CLICK_DISTANCE_PX)
            .filter(function (
                this: HTMLDivElement,
                event: MouseEvent | WheelEvent | TouchEvent
            ): boolean {
                return shouldStartGesture(event, this)
            })
            .on("start", (event) => {
                setIsInteracting(true)
                gestureStartRef.current = event.transform
            })
            .on("zoom", (event) => {
                onD3Zoom(event.transform)
                if (
                    event.sourceEvent &&
                    hasGestureMoved(gestureStartRef.current, event.transform)
                )
                    reportReaderMove()
            })
            .on("end", () => setIsInteracting(false))
        selection.call(behavior)
        const onWheel = (event: WheelEvent): void =>
            onWheelNotch(event, container)
        container.addEventListener("wheel", onWheel, { passive: false })
        return () => {
            selection.on(".zoom", null)
            container.removeEventListener("wheel", onWheel)
        }
    }, [container, behavior])

    useLayoutEffect(() => {
        behavior.duration(prefersReducedMotion ? 0 : DOUBLE_CLICK_DURATION_MS)
    }, [behavior, prefersReducedMotion])

    useLayoutEffect(() => {
        const { width, height } = fittedLayout
        behavior
            .scaleExtent([1, maxScale])
            .extent([
                [0, 0],
                [width, height],
            ])
            .translateExtent([
                [0, 0],
                [width, height],
            ])

        const previousFittedLayout = previousFittedLayoutRef.current
        previousFittedLayoutRef.current = fittedLayout
        if (!container || !previousFittedLayout) return
        if (
            previousFittedLayout.width === width &&
            previousFittedLayout.height === height
        )
            return
        const current = zoomTransform(container)
        const rescaled = rescaleZoomTransform(
            { scale: current.k, x: current.x, y: current.y },
            previousFittedLayout,
            fittedLayout
        )
        behavior.transform(select(container), toD3Transform(rescaled))
    }, [container, behavior, fittedLayout, maxScale])

    const controlledScale = options.zoomTransform?.scale
    const controlledX = options.zoomTransform?.x
    const controlledY = options.zoomTransform?.y
    useLayoutEffect(() => {
        if (
            !container ||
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
    }, [container, behavior, controlledScale, controlledX, controlledY])

    const layout = useMemo(
        () => zoomWorldMapLayout(fittedLayout, currentZoomTransform),
        [fittedLayout, currentZoomTransform]
    )

    const runZoomAction = useCallback(
        (
            action: WorldMapZoomAction,
            trigger: ZoomTrigger = "button"
        ): ZoomTransition | null =>
            match(action)
                .with({ kind: "zoom" }, ({ direction }) =>
                    animateZoom(STEP_TIMINGS[trigger], (behavior, transition) =>
                        behavior.scaleBy(
                            transition,
                            direction === "in" ? stepFactor : 1 / stepFactor
                        )
                    )
                )
                .with({ kind: "pan" }, ({ dx, dy }) =>
                    animateZoom(STEP_TIMINGS[trigger], (behavior, transition) =>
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
                )
                .with({ kind: "reset" }, () =>
                    animateZoom(RESET_TIMING, (behavior, transition) =>
                        behavior.transform(transition, zoomIdentity)
                    )
                )
                .with({ kind: "flight" }, ({ target }) => {
                    if (!container) return null
                    const timing: ZoomTiming = {
                        durationMs: zoomFlightDurationMs(
                            fromD3Transform(zoomTransform(container)),
                            target,
                            fittedLayout.width,
                            fittedLayout.height
                        ),
                        ease: FLIGHT_EASE,
                    }
                    return animateZoom(timing, (behavior, transition) =>
                        behavior.transform(transition, toD3Transform(target))
                    )
                })
                .exhaustive(),
        [animateZoom, container, stepFactor, fittedLayout]
    )

    const zoomIn = useCallback((): void => {
        onReaderMove?.()
        runZoomAction({ kind: "zoom", direction: "in" })
    }, [onReaderMove, runZoomAction])
    const zoomOut = useCallback((): void => {
        onReaderMove?.()
        runZoomAction({ kind: "zoom", direction: "out" })
    }, [onReaderMove, runZoomAction])
    const reset = useCallback(
        () => runZoomAction({ kind: "reset" }),
        [runZoomAction]
    )
    const flyTo = useCallback(
        (target: WorldMapZoomTransform): Promise<void> =>
            waitForTransitionEnd(runZoomAction({ kind: "flight", target })),
        [runZoomAction]
    )
    const zoomToBounds = useCallback(
        (geoBounds: GeoBounds) =>
            flyTo(zoomTransformForGeoBounds(fittedLayout, geoBounds, maxScale)),
        [flyTo, fittedLayout, maxScale]
    )
    const zoomToCountry = useCallback(
        (feature: MapRenderFeature) =>
            flyTo(zoomTransformForCountry(fittedLayout, feature, maxScale)),
        [flyTo, fittedLayout, maxScale]
    )
    const onKeyDown = useCallback(
        (event: KeyboardEvent<HTMLDivElement>): void => {
            const action = findWorldMapKeyAction(event)
            if (!action) return
            event.preventDefault()
            onReaderMove?.()
            runZoomAction(action, event.repeat ? "keyRepeat" : "key")
        },
        [onReaderMove, runZoomAction]
    )

    const isAtMinZoom = isMinZoomScale(currentZoomTransform.scale)

    return {
        layout,
        containerProps: {
            ref: setContainer,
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
        flyTo,
        zoomToBounds,
        zoomToCountry,
    }
}

function waitForTransitionEnd(
    transition: ZoomTransition | null
): Promise<void> {
    if (!transition) return Promise.resolve()
    return transition.end().catch(() => undefined)
}

/** d3 emits zoom events for pointer jitter inside the click distance too */
function hasGestureMoved(
    start: ZoomTransform | null,
    current: ZoomTransform
): boolean {
    if (!start) return true
    return (
        Math.abs(current.k - start.k) > SCALE_EPSILON ||
        Math.hypot(current.x - start.x, current.y - start.y) > CLICK_DISTANCE_PX
    )
}

function isMinZoomScale(scale: number): boolean {
    return scale <= 1 + SCALE_EPSILON
}

function fromD3Transform(transform: ZoomTransform): WorldMapZoomTransform {
    return { scale: transform.k, x: transform.x, y: transform.y }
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
