import * as _ from "lodash-es"
import { useEffect, useState, useSyncExternalStore } from "react"
import { MultiEmbedderSingleton } from "./multiembedder/MultiEmbedder.js"
import { reaction } from "mobx"

// True while the user is actively scrolling; flips back to false once
// scrolling has paused for `idleMs`. Lets consumers react to "scrolling
// settled" by watching for the transition back to false.
export const useIsScrolling = (idleMs: number): boolean => {
    const [isScrolling, setIsScrolling] = useState(false)

    useEffect(() => {
        const settle = _.debounce(() => setIsScrolling(false), idleMs)
        const onScroll = () => {
            setIsScrolling(true)
            settle()
        }
        document.addEventListener("scroll", onScroll, { passive: true })
        return () => {
            document.removeEventListener("scroll", onScroll)
            settle.cancel()
        }
    }, [idleMs])

    return isScrolling
}

export const useEmbedChart = (
    refChartContainer: React.RefObject<HTMLDivElement | null>,
    isPreviewing: boolean
) => {
    useEffect(() => {
        if (refChartContainer.current) {
            // Track newly injected <figure> elements in embedder
            MultiEmbedderSingleton.observeFigures(
                refChartContainer.current,
                isPreviewing
            )
        }
    }, [refChartContainer, isPreviewing])
}

export const useTriggerOnEscape = (
    trigger: VoidFunction,
    { active = true }: { active?: boolean } = {}
) => {
    useEffect(() => {
        if (!active) return

        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                trigger()
            }
        }
        document.addEventListener("keydown", handleEscape)
        return () => {
            document.removeEventListener("keydown", handleEscape)
        }
    }, [trigger, active])
}

// Transforms Mobx state into a functional React state, by setting up
// a listener with Mobx's `reaction` and updating the React state.
// Make sure that the `mobxStateGetter` function is wrapped in `useCallback`,
// otherwise the listener will be set up on every render, causing
// an infinite loop.
export const useMobxStateToReactState = <T>(
    mobxStateGetter: () => T,
    enabled: boolean = true
) => {
    const [state, setState] = useState(() =>
        enabled ? mobxStateGetter() : undefined
    )

    useEffect(() => {
        if (!enabled) return
        const disposer = reaction(mobxStateGetter, setState, {
            fireImmediately: true,
        })
        return disposer
    }, [enabled, mobxStateGetter])
    return state
}

const subscribeToNothing = () => () => undefined

/**
 * Returns false during server rendering and hydration, and true afterwards.
 * Unlike setting state in a mount effect, it doesn't need an extra render when
 * the component mounts on the client after hydration.
 */
export const useHasHydrated = (): boolean =>
    useSyncExternalStore(
        subscribeToNothing,
        () => true,
        () => false
    )
