import { useLayoutEffect, useRef, useState } from "react"

/** Room to keep between the subtitle's last word and the buttons, in px */
const GAP = 12
/** How far below the last line's top the buttons start, in px */
const LINE_DROP = 7

/**
 * Narrow charts: how far to pull the row of buttons under the header up, so
 * they sit beside the subtitle's last line, right-aligned, when they fit
 * beside it; 0 when they don't. The header doesn't move with the row (it
 * comes first), so the row's natural place is its current one plus the pull.
 */
export function useToolbarBesideSubtitle(
    header: HTMLElement | null,
    toolbar: HTMLElement | null
): number {
    const [pull, setPull] = useState(0)
    // Mirrors `pull` for the effect, which is its only writer
    const pullRef = useRef(0)

    useLayoutEffect(() => {
        if (!header || !toolbar) return
        const update = (): void => {
            const next = measurePull(header, toolbar, pullRef.current)
            if (next !== pullRef.current) {
                pullRef.current = next
                setPull(next)
            }
        }
        update()
        const observers: { disconnect: () => void }[] = []
        if (typeof ResizeObserver !== "undefined") {
            const resizeObserver = new ResizeObserver(update)
            resizeObserver.observe(header)
            resizeObserver.observe(toolbar)
            observers.push(resizeObserver)
        }
        // The subtitle's text can change without changing the header's size,
        // e.g. with the currency, and still move its last line's end
        if (typeof MutationObserver !== "undefined") {
            const mutationObserver = new MutationObserver(update)
            mutationObserver.observe(header, {
                childList: true,
                characterData: true,
                subtree: true,
            })
            observers.push(mutationObserver)
        }
        return () => observers.forEach((observer) => observer.disconnect())
    }, [header, toolbar])

    return header && toolbar ? pull : 0
}

function measurePull(
    header: HTMLElement,
    toolbar: HTMLElement,
    currentPull: number
): number {
    const subtitle = header.querySelector(".chart-header__subtitle")
    const actions = toolbar.querySelector(
        ".income-distribution-captioned-chart__toolbar-actions"
    )
    if (!subtitle || !actions) return 0

    const range = document.createRange()
    range.selectNodeContents(subtitle)
    const lines = [...range.getClientRects()].filter((rect) => rect.width > 0)
    const lastLine = lines[lines.length - 1]
    if (!lastLine) return 0

    const row = toolbar.getBoundingClientRect()
    const buttons = actions.getBoundingClientRect()
    if (row.right - buttons.width - GAP < lastLine.right) return 0

    // Level with the last line's top: the buttons are taller than a line,
    // so they reach down into the space under the subtitle rather than up
    // into the line above
    const naturalTop = row.top + currentPull
    const pull = naturalTop - (lastLine.top + LINE_DROP)
    return Math.max(Math.round(pull), 0)
}
