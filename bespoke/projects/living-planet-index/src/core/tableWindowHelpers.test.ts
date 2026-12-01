import { describe, it, expect } from "vitest"
import { getRowWindow } from "./tableWindowHelpers.js"

describe(getRowWindow, () => {
    const base = {
        viewportHeightPx: 100,
        rowCount: 1000,
        rowHeightPx: 10,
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
})
