import { beforeEach, describe, expect, it, vi } from "vitest"
import { Bounds } from "@ourworldindata/utils"
import { GrapherState } from "./GrapherState"
import { DEFAULT_GRAPHER_BOUNDS_SQUARE } from "./GrapherConstants.js"
import {
    GrapherExport,
    StaticChartRasterizer,
} from "../captionedChart/StaticChartRasterizer.js"

vi.mock(import("../captionedChart/StaticChartRasterizer.js"), () => ({
    StaticChartRasterizer: vi.fn(),
}))

describe("GrapherState.rasterize", () => {
    let resolveRender: (exported: GrapherExport) => void
    const rasterizeOptions = { includeDetails: false }

    beforeEach(() => {
        vi.mocked(StaticChartRasterizer).mockReset()
        vi.mocked(StaticChartRasterizer).mockImplementation(function (): Pick<
            StaticChartRasterizer,
            "render"
        > {
            return {
                render: () =>
                    new Promise<GrapherExport>((resolve) => {
                        resolveRender = resolve
                    }),
            }
        })
    })

    it("applies the passed bounds to the SVG and the rasterizer, and restores staticBounds before the rasterizer finishes", async () => {
        const grapher = new GrapherState({})
        const originalBounds = grapher.staticBounds
        const boundsSeenBySvg: Bounds[] = []
        vi.spyOn(grapher, "generateStaticSvg").mockImplementation(async () => {
            boundsSeenBySvg.push(grapher.staticBounds)
            return "<svg/>"
        })

        const done = grapher.rasterize({
            ...rasterizeOptions,
            bounds: DEFAULT_GRAPHER_BOUNDS_SQUARE,
        })
        await vi.waitFor(() => expect(StaticChartRasterizer).toHaveBeenCalled())

        expect(boundsSeenBySvg).toEqual([DEFAULT_GRAPHER_BOUNDS_SQUARE])
        expect(StaticChartRasterizer).toHaveBeenCalledWith("<svg/>", 540, 540)
        expect(grapher.staticBounds).toBe(originalBounds)

        resolveRender({} as GrapherExport)
        await done
    })

    it("leaves a staticBounds change made during the export alone when no bounds are passed", async () => {
        const grapher = new GrapherState({})
        vi.spyOn(grapher, "generateStaticSvg").mockImplementation(async () => {
            grapher.staticBounds = DEFAULT_GRAPHER_BOUNDS_SQUARE
            return "<svg/>"
        })

        const done = grapher.rasterize(rasterizeOptions)
        await vi.waitFor(() => expect(StaticChartRasterizer).toHaveBeenCalled())

        resolveRender({} as GrapherExport)
        await done

        expect(grapher.staticBounds).toBe(DEFAULT_GRAPHER_BOUNDS_SQUARE)
    })

    it("restores staticBounds when SVG generation throws", async () => {
        const grapher = new GrapherState({})
        const originalBounds = grapher.staticBounds
        vi.spyOn(grapher, "generateStaticSvg").mockRejectedValue(
            new Error("render failed")
        )

        await expect(
            grapher.rasterize({
                ...rasterizeOptions,
                bounds: DEFAULT_GRAPHER_BOUNDS_SQUARE,
            })
        ).rejects.toThrow("render failed")

        expect(grapher.staticBounds).toBe(originalBounds)
        expect(StaticChartRasterizer).not.toHaveBeenCalled()
    })
})
