import { ReactElement, ReactNode, useCallback, useState } from "react"
import { LoadMoreTrigger } from "./LoadMoreTrigger.js"

const BATCH_SIZE = 50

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
    const [count, setCount] = useState(BATCH_SIZE)
    const [countedFor, setCountedFor] = useState(resetKey)
    if (resetKey !== countedFor) {
        setCountedFor(resetKey)
        setCount(BATCH_SIZE)
    }
    const showMore = useCallback(
        () => setCount((count) => count + BATCH_SIZE),
        []
    )
    return (
        <>
            {children(rows.slice(0, count))}
            {count < rows.length && (
                // Remounted after each batch, so a fresh observer checks again
                // whether the end of the list is still in reach
                <LoadMoreTrigger key={count} onVisible={showMore} />
            )}
        </>
    )
}
