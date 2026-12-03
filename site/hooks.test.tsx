/**
 * @vitest-environment happy-dom
 */

/**
 * Behavioral contract for `useSearchParams` and `useWindowQueryParams`:
 * - Both hooks share a module-level subscription store so `setSearchParams`
 *   updates all mounted consumers synchronously without needing a router wrapper.
 * - `searchParams` keeps referential stability across re-renders when the query
 *   string has not changed, while `setSearchParams` preserves pathname/hash,
 *   skips no-op writes, and respects `replace`.
 * - `popstate` updates both hooks immediately; `useWindowQueryParams` additionally
 *   observes external `history.replaceState` mutations when the Navigation API is
 *   unavailable.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, renderHook } from "@testing-library/react"
import { renderToString } from "react-dom/server"
import { useSearchParams, useWindowQueryParams } from "./hooks.js"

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

    it("pushes by default, replaces when requested, and preserves pathname, hash, and state on replace", () => {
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
    })

    it("supports clearing all params", () => {
        window.history.replaceState(null, "", "/search?q=solar")
        const { result } = renderHook(() => useSearchParams())

        act(() => {
            result.current[1](new URLSearchParams())
        })
        expect(window.location.search).toBe("")
        expect(window.location.pathname).toBe("/search")
        expect(result.current[0].toString()).toBe("")
    })

    it("synchronizes updates across separate useSearchParams and useWindowQueryParams consumers", () => {
        const writer = renderHook(() => useSearchParams())
        const reader = renderHook(() => useWindowQueryParams())

        expect(reader.result.current).toBe("")

        act(() => {
            writer.result.current[1](new URLSearchParams({ tab: "map" }), {
                replace: true,
            })
        })
        expect(reader.result.current).toBe("?tab=map")
    })

    it("reacts synchronously to popstate navigation", () => {
        window.history.replaceState(null, "", "/latest?topics=Health")
        const paramsHook = renderHook(() => useSearchParams())
        const queryHook = renderHook(() => useWindowQueryParams())

        act(() => {
            window.history.replaceState(null, "", "/latest?topics=Energy")
            window.dispatchEvent(new PopStateEvent("popstate"))
        })

        expect(paramsHook.result.current[0].get("topics")).toBe("Energy")
        expect(queryHook.result.current).toBe("?topics=Energy")
    })

    it("subscribes only to window.navigation navigatesuccess in useWindowQueryParams when Navigation API is available", () => {
        vi.useFakeTimers()
        const originalNavigation = window.navigation
        const mockNavigation = new EventTarget()
        const removeListenerSpy = vi.spyOn(
            mockNavigation,
            "removeEventListener"
        )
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
            expect(removeListenerSpy).toHaveBeenCalledWith(
                "navigatesuccess",
                expect.any(Function)
            )
        } finally {
            Object.defineProperty(window, "navigation", {
                value: originalNavigation,
                configurable: true,
            })
        }
    })

    it("observes external history.replaceState changes in useWindowQueryParams via polling fallback when Navigation API is absent", () => {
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

    it("renders safely during SSR via getServerSnapshot without a router wrapper", () => {
        function ServerComponent() {
            const [searchParams] = useSearchParams()
            const queryStr = useWindowQueryParams()
            return <div>{`${searchParams.toString()}|${queryStr}`}</div>
        }

        expect(renderToString(<ServerComponent />)).toBe("<div>|</div>")
    })
})
