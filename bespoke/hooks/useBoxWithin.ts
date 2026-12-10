import { useLayoutEffect, useState } from "react"

/** An axis-aligned box in px, relative to a container's top-left corner */
export interface Box {
    left: number
    right: number
    top: number
    bottom: number
}

function isSameBox(a: Box, b: Box): boolean {
    return (
        a.left === b.left &&
        a.right === b.right &&
        a.top === b.top &&
        a.bottom === b.bottom
    )
}

interface MeasuredBox {
    container: HTMLElement
    element: HTMLElement
    box: Box
}

/**
 * Where `element` sits within `container` (both laid out), kept up to date as
 * `container`, `element`, or `element`'s parent resizes; undefined while either
 * is missing. The box object is kept while nothing moves, so it can be a memo
 * dependency, e.g. of a label layout that keeps clear of it.
 */
export function useBoxWithin(
    container: HTMLElement | null,
    element: HTMLElement | null
): Box | undefined {
    const [measured, setMeasured] = useState<MeasuredBox | undefined>(undefined)

    useLayoutEffect(() => {
        if (!container || !element) return
        const update = (): void => {
            const outer = container.getBoundingClientRect()
            const inner = element.getBoundingClientRect()
            const next: Box = {
                left: inner.left - outer.left,
                right: inner.right - outer.left,
                top: inner.top - outer.top,
                bottom: inner.bottom - outer.top,
            }
            setMeasured((prev) =>
                prev &&
                prev.container === container &&
                prev.element === element &&
                isSameBox(prev.box, next)
                    ? prev
                    : { container, element, box: next }
            )
        }
        update()
        if (typeof ResizeObserver === "undefined") return
        const observer = new ResizeObserver(update)
        observer.observe(container)
        observer.observe(element)
        // Also observe `element`'s parent when it sits in a wrapper inside
        // `container`, so a sibling mounting/unmounting above it re-measures
        if (element.parentElement && element.parentElement !== container)
            observer.observe(element.parentElement)
        return () => observer.disconnect()
    }, [container, element])

    return measured &&
        measured.container === container &&
        measured.element === element
        ? measured.box
        : undefined
}
