import { expect, it, describe } from "vitest"
import * as React from "react"
import { ScreenshotModal, ScreenshotModalManager } from "./ScreenshotModal"
import {
    DEFAULT_GRAPHER_BOUNDS,
    DEFAULT_GRAPHER_BOUNDS_SQUARE,
} from "../core/GrapherConstants"

const makeModal = (isPortrait: boolean): ScreenshotModal => {
    const manager: ScreenshotModalManager = {
        displaySlug: "chart",
        rasterize: () => new Promise(() => undefined),
        isPortrait,
        base: React.createRef<HTMLDivElement>(),
    }
    return new ScreenshotModal({ manager })
}

describe("ScreenshotModal export bounds", () => {
    it("uses the square format for a portrait chart", () => {
        expect(makeModal(true).exportBounds).toEqual(
            DEFAULT_GRAPHER_BOUNDS_SQUARE
        )
    })

    it("uses the default format otherwise", () => {
        expect(makeModal(false).exportBounds).toEqual(DEFAULT_GRAPHER_BOUNDS)
    })
})
