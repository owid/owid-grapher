import {
    ReactElement,
    ReactNode,
    useCallback,
    useEffect,
    useRef,
    useState,
} from "react"

const BATCH_SIZE = 50

/** Calls `onVisible` once it scrolls within reach of the viewport */
function LoadMoreTrigger({ onVisible }: { onVisible: () => void }) {
    const ref = useRef<HTMLDivElement>(null)
    useEffect(() => {
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) onVisible()
            },
            { rootMargin: "600px" }
        )
        if (ref.current) observer.observe(ref.current)
        return () => observer.disconnect()
    }, [onVisible])
    return <div ref={ref} />
}

/**
 * Hands `children` the first rows of a list, and 50 more each time the end of
 * them scrolls into reach. Drawing a list of thousands of rows at once
 * freezes the page.
 *
 * It starts again from the first rows when `resetKey` changes, e.g. with the
 * search and sort. Not when the rows do, so unpublishing a chart far down the
 * list doesn't send it back to the top.
 */
export function InBatches<Row>({
    rows,
    resetKey,
    children,
}: {
    rows: readonly Row[]
    resetKey: string
    children: (visibleRows: Row[]) => ReactNode
}): ReactElement {
    // Kept with the key it belongs to, so a new key starts from the first batch
    const [batch, setBatch] = useState({ key: resetKey, count: BATCH_SIZE })
    const visibleCount = batch.key === resetKey ? batch.count : BATCH_SIZE
    const showMore = useCallback(
        () => setBatch({ key: resetKey, count: visibleCount + BATCH_SIZE }),
        [resetKey, visibleCount]
    )
    return (
        <>
            {children(rows.slice(0, visibleCount))}
            {visibleCount < rows.length && (
                // Remounted after each batch, so a fresh observer checks again
                // whether the end of the list is still in reach
                <LoadMoreTrigger key={visibleCount} onVisible={showMore} />
            )}
        </>
    )
}
