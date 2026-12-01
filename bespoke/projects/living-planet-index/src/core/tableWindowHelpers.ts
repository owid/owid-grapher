export interface RowWindow {
    startIndex: number
    endIndex: number
}

export interface RowHeightModel {
    rowCount: number
    rowHeightPx: number
    openItem: { index: number; heightPx: number } | null
}

export function getRowOffsetPx(model: RowHeightModel, index: number): number {
    const { rowHeightPx, openItem } = model
    if (!openItem || index <= openItem.index) return index * rowHeightPx
    return index * rowHeightPx + (openItem.heightPx - rowHeightPx)
}

export function getTableHeightPx(model: RowHeightModel): number {
    return getRowOffsetPx(model, model.rowCount)
}

export function getRowWindow({
    scrollTopPx,
    viewportHeightPx,
    model,
    overscanRowCount,
}: {
    scrollTopPx: number
    viewportHeightPx: number
    model: RowHeightModel
    overscanRowCount: number
}): RowWindow {
    const firstVisibleIndex = getRowIndexAtOffset(model, scrollTopPx)
    const endVisibleIndex = getRowCountAboveOffset(
        model,
        scrollTopPx + viewportHeightPx
    )
    return {
        startIndex: Math.max(0, firstVisibleIndex - overscanRowCount),
        endIndex: Math.min(model.rowCount, endVisibleIndex + overscanRowCount),
    }
}

export function isOpenBlockScrolledUnderPinnedRow({
    scrollTopPx,
    model,
    blockHeightPx,
}: {
    scrollTopPx: number
    model: RowHeightModel
    blockHeightPx: number
}): boolean {
    if (!model.openItem) return false
    const itemTopPx = getRowOffsetPx(model, model.openItem.index)
    return scrollTopPx >= itemTopPx + blockHeightPx
}

export function getOpenSpeciesScrollTopPx({
    openItemTopPx,
    openPopulationSpanPx,
    viewportHeightPx,
    pinnedHeightPx,
}: {
    openItemTopPx: number
    openPopulationSpanPx: { topPx: number; bottomPx: number } | null
    viewportHeightPx: number
    pinnedHeightPx: number
}): number {
    if (
        !openPopulationSpanPx ||
        openPopulationSpanPx.bottomPx <= viewportHeightPx
    )
        return openItemTopPx
    return openItemTopPx + openPopulationSpanPx.topPx - pinnedHeightPx
}

function getRowIndexAtOffset(model: RowHeightModel, offsetPx: number): number {
    const { rowHeightPx, openItem } = model
    if (!openItem) return Math.floor(offsetPx / rowHeightPx)
    const itemTopPx = openItem.index * rowHeightPx
    if (offsetPx < itemTopPx) return Math.floor(offsetPx / rowHeightPx)
    const itemBottomPx = itemTopPx + openItem.heightPx
    if (offsetPx < itemBottomPx) return openItem.index
    return (
        openItem.index + 1 + Math.floor((offsetPx - itemBottomPx) / rowHeightPx)
    )
}

function getRowCountAboveOffset(
    model: RowHeightModel,
    offsetPx: number
): number {
    const { rowHeightPx, openItem } = model
    if (!openItem) return Math.ceil(offsetPx / rowHeightPx)
    const itemTopPx = openItem.index * rowHeightPx
    if (offsetPx <= itemTopPx) return Math.ceil(offsetPx / rowHeightPx)
    const itemBottomPx = itemTopPx + openItem.heightPx
    if (offsetPx <= itemBottomPx) return openItem.index + 1
    return (
        openItem.index + 1 + Math.ceil((offsetPx - itemBottomPx) / rowHeightPx)
    )
}
