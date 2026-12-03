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
