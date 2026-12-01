export interface RowWindow {
    startIndex: number
    endIndex: number
}

export function getRowWindow({
    scrollTopPx,
    viewportHeightPx,
    rowCount,
    rowHeightPx,
    overscanRowCount,
}: {
    scrollTopPx: number
    viewportHeightPx: number
    rowCount: number
    rowHeightPx: number
    overscanRowCount: number
}): RowWindow {
    const firstVisibleIndex = Math.floor(scrollTopPx / rowHeightPx)
    const endVisibleIndex = Math.ceil(
        (scrollTopPx + viewportHeightPx) / rowHeightPx
    )
    return {
        startIndex: Math.max(0, firstVisibleIndex - overscanRowCount),
        endIndex: Math.min(rowCount, endVisibleIndex + overscanRowCount),
    }
}
