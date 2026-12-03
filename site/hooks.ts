import * as _ from "lodash-es"
import { useEffect, useMemo, useState, useSyncExternalStore } from "react"
import { MultiEmbedderSingleton } from "./multiembedder/MultiEmbedder.js"
import { getWindowQueryStr } from "@ourworldindata/utils"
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

export type SetSearchParams = (
    nextParams: URLSearchParams,
    options?: { replace?: boolean }
) => void

const searchParamsListeners = new Set<() => void>()

function notifySearchParamsListeners(): void {
    for (const listener of searchParamsListeners) {
        listener()
    }
}

function subscribeToSearchParams(callback: () => void): () => void {
    searchParamsListeners.add(callback)
    window.addEventListener("popstate", callback)
    return () => {
        searchParamsListeners.delete(callback)
        window.removeEventListener("popstate", callback)
    }
}

function subscribeToWindowQueryParams(callback: () => void): () => void {
    const navigation = window.navigation
    if (navigation) {
        navigation.addEventListener("navigatesuccess", callback)
        return () => {
            navigation.removeEventListener("navigatesuccess", callback)
        }
    }

    // Fall back to polling in browsers without the Navigation API (e.g. older
    // Firefox/Safari) so external history.replaceState calls (such as Grapher's
    // setWindowUrl) are still observed. Updates via setSearchParams and popstate
    // are already handled synchronously by subscribeToSearchParams.
    const unsubscribeBase = subscribeToSearchParams(callback)
    let lastQueryString = getWindowQueryStr()
    const interval = setInterval(() => {
        const currentQueryString = getWindowQueryStr()
        if (currentQueryString !== lastQueryString) {
            lastQueryString = currentQueryString
            callback()
        }
    }, 1000)
    return () => {
        unsubscribeBase()
        clearInterval(interval)
    }
}

function getWindowQuerySnapshot(): string {
    if (typeof window === "undefined") return ""
    return getWindowQueryStr()
}

const getServerQuerySnapshot = (): string => ""

const setSearchParams: SetSearchParams = (nextParams, options) => {
    if (typeof window === "undefined") return
    const serialized = nextParams.toString()
    const nextSearch = serialized ? `?${serialized}` : ""
    if (nextSearch === getWindowQueryStr()) return

    const nextUrl = `${window.location.pathname}${nextSearch}${window.location.hash}`
    if (options?.replace) {
        window.history.replaceState(window.history.state, "", nextUrl)
    } else {
        window.history.pushState(null, "", nextUrl)
    }
    notifySearchParamsListeners()
}

export const useWindowQueryParams = (): string =>
    useSyncExternalStore(
        subscribeToWindowQueryParams,
        getWindowQuerySnapshot,
        getServerQuerySnapshot
    )

export const useSearchParams = (): readonly [
    URLSearchParams,
    SetSearchParams,
] => {
    const queryStr = useSyncExternalStore(
        subscribeToSearchParams,
        getWindowQuerySnapshot,
        getServerQuerySnapshot
    )
    const searchParams = useMemo(
        () => new URLSearchParams(queryStr),
        [queryStr]
    )
    return [searchParams, setSearchParams] as const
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
