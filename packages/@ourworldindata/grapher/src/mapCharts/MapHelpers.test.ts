import { describe, expect, it } from "vitest"
import { Bounds } from "@ourworldindata/utils"
import { fitMapViewportToBounds } from "./MapHelpers"

describe(fitMapViewportToBounds, () => {
    const mapBounds = new Bounds(100, 50, 200, 100)
    const viewport = { x: 0.25, y: 0.75, width: 0.5, height: 0.25, ratio: 4 }

    it("scales to the height when the container is wider than the viewport", () => {
        const bounds = new Bounds(10, 20, 400, 50)
        expect(fitMapViewportToBounds({ bounds, mapBounds, viewport })).toEqual(
            { scale: 2, translateX: -91, translateY: -206 }
        )
    })

    it("scales to the width when the container is taller than the viewport", () => {
        const bounds = new Bounds(0, 0, 100, 400)
        expect(fitMapViewportToBounds({ bounds, mapBounds, viewport })).toEqual(
            { scale: 1, translateX: -101, translateY: 74 }
        )
    })

    it("puts the viewport center one pixel up and left of the container center", () => {
        const bounds = new Bounds(10, 20, 400, 50)
        const { scale, translateX, translateY } = fitMapViewportToBounds({
            bounds,
            mapBounds,
            viewport,
        })
        expect([150 * scale + translateX, 125 * scale + translateY]).toEqual([
            209, 44,
        ])
    })
})
