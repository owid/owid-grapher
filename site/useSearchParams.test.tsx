/**
 * @vitest-environment happy-dom
 */

/**
 * Behavioral contract for `useSearchParams` and `useWindowQueryParams`:
 * - `useSearchParams` consumers share a module-level listener set so
 *   `setSearchParams` updates all mounted consumers synchronously without a
 *   router wrapper, and `popstate` updates them on browser navigation.
 * - `searchParams` keeps referential stability across re-renders when the query
 *   string has not changed; `setSearchParams` preserves pathname/hash, skips
 *   no-op writes, clears params without leaving a trailing `?`, and preserves
 *   `history.state` on `replace`.
 * - `useWindowQueryParams` uses `window.navigation` (`navigatesuccess`) when
 *   available without starting a polling timer, and falls back to polling when
 *   the Navigation API is unavailable so external `history.replaceState` calls
 *   are still observed.
 */

import { StrictMode, useEffect } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, renderHook } from "@testing-library/react"
import { hydrateRoot } from "react-dom/client"
import { renderToString } from "react-dom/server"
import { useHasHydrated } from "./hooks.js"
import { useSearchParams, useWindowQueryParams } from "./useSearchParams.js"

describe("useSearchParams and useWindowQueryParams", () => {
    beforeEach(() => {
        window.history.replaceState(null, "", "/search")
    })

    afterEach(() => {
        vi.restoreAllMocks()
        vi.useRealTimers()
    })

    it("reads initial params and keeps searchParams referentially stable when unchanged", () => {
        window.history.replaceState(null, "", "/search?q=energy&type=data")
        const { result, rerender } = renderHook(() => useSearchParams())

        const [initialParams, initialSetter] = result.current
        expect(initialParams.get("q")).toBe("energy")
        expect(initialParams.get("type")).toBe("data")

        rerender()
        expect(result.current[0]).toBe(initialParams)
        expect(result.current[1]).toBe(initialSetter)
    })

    it("pushes by default, replaces when requested, skips no-ops, clears cleanly, and preserves pathname, hash, and state", () => {
        window.history.replaceState(
            { preserved: true },
            "",
            "/grapher/co2#sources"
        )
        const pushSpy = vi.spyOn(window.history, "pushState")
        const replaceSpy = vi.spyOn(window.history, "replaceState")

        const { result } = renderHook(() => useSearchParams())

        act(() => {
            result.current[1](new URLSearchParams({ country: "FRA" }))
        })
        expect(pushSpy).toHaveBeenCalledOnce()
        expect(pushSpy).toHaveBeenCalledWith(
            null,
            "",
            "/grapher/co2?country=FRA#sources"
        )
        expect(result.current[0].toString()).toBe("country=FRA")

        // No-op write should not touch history or replace the URLSearchParams ref.
        const stableParams = result.current[0]
        act(() => {
            result.current[1](new URLSearchParams({ country: "FRA" }))
        })
        expect(pushSpy).toHaveBeenCalledOnce()
        expect(replaceSpy).not.toHaveBeenCalled()
        expect(result.current[0]).toBe(stableParams)

        window.history.replaceState(
            { keepMe: 42 },
            "",
            "/grapher/co2?country=FRA#sources"
        )
        replaceSpy.mockClear()

        act(() => {
            result.current[1](new URLSearchParams({ country: "DEU" }), {
                replace: true,
            })
        })
        expect(replaceSpy).toHaveBeenCalledOnce()
        expect(replaceSpy).toHaveBeenCalledWith(
            { keepMe: 42 },
            "",
            "/grapher/co2?country=DEU#sources"
        )
        expect(result.current[0].toString()).toBe("country=DEU")

        // Clearing all params should omit "?" while preserving pathname and hash.
        act(() => {
            result.current[1](new URLSearchParams(), { replace: true })
        })
        expect(window.location.pathname).toBe("/grapher/co2")
        expect(window.location.search).toBe("")
        expect(window.location.hash).toBe("#sources")
        expect(result.current[0].toString()).toBe("")
    })

    it("synchronizes updates across separate useSearchParams consumers", () => {
        const writer = renderHook(() => useSearchParams())
        const reader = renderHook(() => useSearchParams())

        expect(reader.result.current[0].toString()).toBe("")

        act(() => {
            writer.result.current[1](new URLSearchParams({ tab: "map" }), {
                replace: true,
            })
        })
        expect(reader.result.current[0].get("tab")).toBe("map")
    })

    it("reacts synchronously to popstate navigation", () => {
        window.history.replaceState(null, "", "/latest?topics=Health")
        const { result } = renderHook(() => useSearchParams())

        act(() => {
            window.history.replaceState(null, "", "/latest?topics=Energy")
            window.dispatchEvent(new PopStateEvent("popstate"))
        })

        expect(result.current[0].get("topics")).toBe("Energy")
    })

    it("uses window.navigation without starting a polling timer when Navigation API is available", () => {
        vi.useFakeTimers()
        const originalNavigation = window.navigation
        const mockNavigation = new EventTarget()
        Object.defineProperty(window, "navigation", {
            value: mockNavigation,
            configurable: true,
        })

        try {
            const { result, unmount } = renderHook(() => useWindowQueryParams())
            expect(result.current).toBe("")
            expect(vi.getTimerCount()).toBe(0)

            window.history.replaceState(null, "", "/search?country=FRA")
            act(() => {
                mockNavigation.dispatchEvent(new Event("navigatesuccess"))
            })
            expect(result.current).toBe("?country=FRA")

            unmount()
        } finally {
            Object.defineProperty(window, "navigation", {
                value: originalNavigation,
                configurable: true,
            })
        }
    })

    it("observes external history.replaceState changes via polling fallback when Navigation API is absent", () => {
        vi.useFakeTimers()
        const originalNavigation = window.navigation
        Object.defineProperty(window, "navigation", {
            value: undefined,
            configurable: true,
        })

        try {
            const { result, unmount } = renderHook(() => useWindowQueryParams())
            expect(result.current).toBe("")

            window.history.replaceState(null, "", "/search?country=USA")
            act(() => {
                vi.advanceTimersByTime(1000)
            })
            expect(result.current).toBe("?country=USA")

            unmount()
            expect(vi.getTimerCount()).toBe(0)
        } finally {
            Object.defineProperty(window, "navigation", {
                value: originalNavigation,
                configurable: true,
            })
        }
    })

    it("renders safely during SSR and hydrates without mismatch before exposing client query params", () => {
        const renderedStates: Array<{
            hasHydrated: boolean
            params: string
        }> = []
        const observedOnClient: string[] = []
        function HydratedComponent() {
            const [searchParams] = useSearchParams()
            const queryStr = useWindowQueryParams()
            const hasHydrated = useHasHydrated()

            renderedStates.push({
                hasHydrated,
                params: searchParams.toString(),
            })

            useEffect(() => {
                if (hasHydrated) {
                    observedOnClient.push(searchParams.toString())
                }
            }, [hasHydrated, searchParams])

            return <div>{`${searchParams.toString()}|${queryStr}`}</div>
        }

        const serverHtml = renderToString(<HydratedComponent />)
        expect(serverHtml).toBe("<div>|</div>")
        renderedStates.length = 0

        window.history.replaceState(
            null,
            "",
            "/grapher/co2?metric=per-capita&country=FRA"
        )
        const container = document.createElement("div")
        container.innerHTML = serverHtml
        document.body.appendChild(container)
        const consoleErrorSpy = vi.spyOn(console, "error")

        let root: ReturnType<typeof hydrateRoot> | undefined
        try {
            act(() => {
                root = hydrateRoot(
                    container,
                    <StrictMode>
                        <HydratedComponent />
                    </StrictMode>
                )
            })
            expect(consoleErrorSpy).not.toHaveBeenCalled()
            expect(container.innerHTML).toBe(
                "<div>metric=per-capita&amp;country=FRA|?metric=per-capita&amp;country=FRA</div>"
            )
            // Every render has `hasHydrated` and `searchParams` in lockstep (no
            // intermediate render with real params while `hasHydrated` is false).
            expect(
                renderedStates.every(
                    (s) =>
                        (s.hasHydrated &&
                            s.params === "metric=per-capita&country=FRA") ||
                        (!s.hasHydrated && s.params === "")
                )
            ).toBe(true)
            expect(observedOnClient.length).toBeGreaterThan(0)
            expect(
                observedOnClient.every(
                    (p) => p === "metric=per-capita&country=FRA"
                )
            ).toBe(true)
        } finally {
            act(() => {
                root?.unmount()
            })
            container.remove()
        }
    })
})
