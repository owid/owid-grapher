import { useMemo, useSyncExternalStore } from "react"
import { getWindowQueryStr } from "@ourworldindata/utils"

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
const getNullServerSnapshot = (): null => null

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

/**
 * Read-only subscription to the raw window query string (e.g. `"?foo=bar"` or `""`).
 *
 * Unlike `useSearchParams`, this also observes external `history.pushState` /
 * `history.replaceState` calls (such as Grapher's `setWindowUrl`), using the
 * Navigation API where available and a 1s polling fallback otherwise. Use this
 * when a component only needs to react to URL changes made elsewhere on the page.
 */
export const useWindowQueryParams = (): string =>
    useSyncExternalStore(
        subscribeToWindowQueryParams,
        getWindowQuerySnapshot,
        getServerQuerySnapshot
    )

/**
 * Read/write hook for URL query parameters, returning a memoized `URLSearchParams`
 * instance (or `null` during SSR and the initial hydration render) and a setter.
 *
 * Unlike `useWindowQueryParams`, this does not listen to the Navigation API or
 * poll; it only updates synchronously on `setSearchParams` calls and browser
 * `popstate` events. Use this when React owns the query parameter state.
 *
 * Returning `null` until hydration completes makes the pre-hydration state
 * explicit so hydrated components don't mistake "not hydrated yet" for an empty
 * query string in effects or analytics. Components mounted via `createRoot`
 * receive a `URLSearchParams` instance on the first render.
 */
export const useSearchParams = (): readonly [
    URLSearchParams | null,
    SetSearchParams,
] => {
    const queryStr = useSyncExternalStore(
        subscribeToSearchParams,
        getWindowQuerySnapshot,
        getNullServerSnapshot
    )
    const searchParams = useMemo(
        () => (queryStr === null ? null : new URLSearchParams(queryStr)),
        [queryStr]
    )
    return [searchParams, setSearchParams] as const
}
