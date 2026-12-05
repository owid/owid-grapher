import { useCallback, useSyncExternalStore } from "react"

/** Whether a media query matches, kept up to date as the viewport changes */
export function useMediaQuery(query: string): boolean {
    const subscribe = useCallback(
        (onChange: () => void) => {
            const mediaQueryList = window.matchMedia(query)
            mediaQueryList.addEventListener("change", onChange)
            return () => mediaQueryList.removeEventListener("change", onChange)
        },
        [query]
    )
    return useSyncExternalStore(
        subscribe,
        () => window.matchMedia(query).matches,
        () => false
    )
}
