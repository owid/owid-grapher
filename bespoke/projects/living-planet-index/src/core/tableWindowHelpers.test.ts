import { describe, it, expect } from "vitest"
import {
    getOpenSpeciesScrollTopPx,
    getRowOffsetPx,
    getRowWindow,
    getTableHeightPx,
    isOpenBlockScrolledUnderPinnedRow,
    type RowHeightModel,
} from "./tableWindowHelpers.js"

const CLOSED: RowHeightModel = {
    rowCount: 1000,
    rowHeightPx: 10,
    openItem: null,
}

const OPEN: RowHeightModel = {
    rowCount: 1000,
    rowHeightPx: 10,
    openItem: { index: 50, heightPx: 210 },
}

describe(getRowOffsetPx, () => {
    it("is linear without an open item", () => {
        expect(getRowOffsetPx(CLOSED, 7)).toBe(70)
    })

    it("leaves rows above the open item and its own top in place", () => {
        expect(getRowOffsetPx(OPEN, 49)).toBe(490)
        expect(getRowOffsetPx(OPEN, 50)).toBe(500)
    })

    it("shifts rows below the open item by its extra height", () => {
        expect(getRowOffsetPx(OPEN, 51)).toBe(710)
        expect(getRowOffsetPx(OPEN, 60)).toBe(800)
    })
})

describe(getTableHeightPx, () => {
    it("adds the open item's extra height to the rows' total", () => {
        expect(getTableHeightPx(CLOSED)).toBe(10000)
        expect(getTableHeightPx(OPEN)).toBe(10200)
    })
})

describe(getRowWindow, () => {
    const base = {
        viewportHeightPx: 100,
        model: CLOSED,
        overscanRowCount: 3,
    }

    it("covers the scrolled-to rows plus the overscan", () => {
        expect(getRowWindow({ ...base, scrollTopPx: 200 })).toEqual({
            startIndex: 17,
            endIndex: 33,
        })
    })

    it("includes a partly visible row at either edge", () => {
        expect(getRowWindow({ ...base, scrollTopPx: 205 })).toEqual({
            startIndex: 17,
            endIndex: 34,
        })
    })

    it("clamps at the top of the table", () => {
        expect(getRowWindow({ ...base, scrollTopPx: 0 })).toEqual({
            startIndex: 0,
            endIndex: 13,
        })
    })

    it("clamps at the bottom of the table", () => {
        expect(getRowWindow({ ...base, scrollTopPx: 9900 })).toEqual({
            startIndex: 987,
            endIndex: 1000,
        })
    })

    it("keeps rows above the open item unshifted", () => {
        expect(
            getRowWindow({ ...base, model: OPEN, scrollTopPx: 200 })
        ).toEqual({ startIndex: 17, endIndex: 33 })
    })

    it("stays on the open item while scrolling inside it", () => {
        expect(
            getRowWindow({
                ...base,
                model: OPEN,
                viewportHeightPx: 50,
                scrollTopPx: 600,
            })
        ).toEqual({ startIndex: 47, endIndex: 54 })
    })

    it("maps scroll positions past the open item through its extra height", () => {
        expect(
            getRowWindow({ ...base, model: OPEN, scrollTopPx: 800 })
        ).toEqual({ startIndex: 57, endIndex: 73 })
    })

    it("starts at the row right after the open item when scrolled to its end", () => {
        expect(
            getRowWindow({
                ...base,
                model: OPEN,
                overscanRowCount: 0,
                scrollTopPx: 710,
            }).startIndex
        ).toBe(51)
    })

    it("leaves out the open item when the viewport ends at its top", () => {
        expect(
            getRowWindow({
                ...base,
                model: OPEN,
                overscanRowCount: 0,
                scrollTopPx: 400,
            }).endIndex
        ).toBe(50)
    })

    it("clamps at the bottom of a table with an open item", () => {
        expect(
            getRowWindow({ ...base, model: OPEN, scrollTopPx: 10100 })
        ).toEqual({ startIndex: 987, endIndex: 1000 })
    })
})

describe(isOpenBlockScrolledUnderPinnedRow, () => {
    const blockHeightPx = 170

    it("is false without an open item", () => {
        expect(
            isOpenBlockScrolledUnderPinnedRow({
                scrollTopPx: 9999,
                model: CLOSED,
                blockHeightPx,
            })
        ).toBe(false)
    })

    it("turns true once the scroll position reaches the block's end", () => {
        const isStuckAt = (scrollTopPx: number): boolean =>
            isOpenBlockScrolledUnderPinnedRow({
                scrollTopPx,
                model: OPEN,
                blockHeightPx,
            })
        expect(isStuckAt(0)).toBe(false)
        expect(isStuckAt(669)).toBe(false)
        expect(isStuckAt(670)).toBe(true)
        expect(isStuckAt(900)).toBe(true)
    })
})

describe(getOpenSpeciesScrollTopPx, () => {
    const base = {
        openItemTopPx: 500,
        viewportHeightPx: 300,
        pinnedHeightPx: 80,
    }

    it("scrolls to the species when its open population fits in the viewport", () => {
        expect(
            getOpenSpeciesScrollTopPx({
                ...base,
                openPopulationSpanPx: { topPx: 200, bottomPx: 300 },
            })
        ).toBe(500)
        expect(
            getOpenSpeciesScrollTopPx({
                ...base,
                openPopulationSpanPx: { topPx: 200, bottomPx: 301 },
            })
        ).toBe(620)
    })

    it("scrolls the open population under the pinned rows when its bottom is past the viewport", () => {
        expect(
            getOpenSpeciesScrollTopPx({
                ...base,
                openPopulationSpanPx: { topPx: 250, bottomPx: 420 },
            })
        ).toBe(670)
    })

    it("scrolls to the species without an open population", () => {
        expect(
            getOpenSpeciesScrollTopPx({ ...base, openPopulationSpanPx: null })
        ).toBe(500)
    })
})
