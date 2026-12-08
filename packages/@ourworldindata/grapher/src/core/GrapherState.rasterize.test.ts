import { beforeEach, describe, expect, it, vi } from "vitest"
import { autorun } from "mobx"
import { Bounds } from "@ourworldindata/utils"
import { GrapherState } from "./GrapherState"
import {
    DEFAULT_GRAPHER_BOUNDS,
    DEFAULT_GRAPHER_BOUNDS_SQUARE,
} from "./GrapherConstants.js"
import {
    GrapherExport,
    StaticChartRasterizer,
} from "../captionedChart/StaticChartRasterizer.js"

vi.mock(import("../captionedChart/StaticChartRasterizer.js"), () => ({
    StaticChartRasterizer: vi.fn(),
}))

describe("GrapherState.rasterize", () => {
    let pendingRenders: ((exported: GrapherExport) => void)[] = []
    const resolveRenders = (): void =>
        pendingRenders.forEach((resolve) => resolve({} as GrapherExport))
    const rasterizeOptions = { includeDetails: false }

    beforeEach(() => {
        pendingRenders = []
        vi.mocked(StaticChartRasterizer).mockReset()
        vi.mocked(StaticChartRasterizer).mockImplementation(function (): Pick<
            StaticChartRasterizer,
            "render"
        > {
            return {
                render: () =>
                    new Promise<GrapherExport>((resolve) => {
                        pendingRenders.push(resolve)
                    }),
            }
        })
    })

    it("applies the passed bounds to the SVG and the rasterizer, and restores staticBounds before the rasterizer finishes", async () => {
        const grapher = new GrapherState({})
        const originalBounds = grapher.staticBounds
        const boundsSeenBySvg: Bounds[] = []
        vi.spyOn(grapher, "renderStaticSvg").mockImplementation(() => {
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

        resolveRenders()
        await done
    })

    it("leaves a staticBounds change made during the export alone when no bounds are passed", async () => {
        const grapher = new GrapherState({})
        vi.spyOn(grapher, "renderStaticSvg").mockImplementation(() => {
            grapher.staticBounds = DEFAULT_GRAPHER_BOUNDS_SQUARE
            return "<svg/>"
        })

        const done = grapher.rasterize(rasterizeOptions)
        await vi.waitFor(() => expect(StaticChartRasterizer).toHaveBeenCalled())

        resolveRenders()
        await done

        expect(grapher.staticBounds).toBe(DEFAULT_GRAPHER_BOUNDS_SQUARE)
    })

    it("restores staticBounds when SVG generation throws", async () => {
        const grapher = new GrapherState({})
        const originalBounds = grapher.staticBounds
        vi.spyOn(grapher, "renderStaticSvg").mockImplementation(() => {
            throw new Error("render failed")
        })

        await expect(
            grapher.rasterize({
                ...rasterizeOptions,
                bounds: DEFAULT_GRAPHER_BOUNDS_SQUARE,
            })
        ).rejects.toThrow("render failed")

        expect(grapher.staticBounds).toBe(originalBounds)
        expect(StaticChartRasterizer).not.toHaveBeenCalled()
    })

    it("renders overlapping exports at their own bounds and restores staticBounds when both wait for peer countries", async () => {
        const grapher = new GrapherState({})
        const originalBounds = new Bounds(0, 0, 1000, 700)
        grapher.staticBounds = originalBounds
        let resolvePeerCountries = (): void => undefined
        const peerCountriesApplied = new Promise<void>((resolve) => {
            resolvePeerCountries = resolve
        })
        vi.spyOn(grapher, "waitForPeerCountries").mockReturnValue(
            peerCountriesApplied
        )
        const boundsSeenBySvg: Bounds[] = []
        vi.spyOn(grapher, "renderStaticSvg").mockImplementation(() => {
            boundsSeenBySvg.push(grapher.staticBounds)
            return "<svg/>"
        })

        const squareExport = grapher.rasterize({
            ...rasterizeOptions,
            bounds: DEFAULT_GRAPHER_BOUNDS_SQUARE,
        })
        const landscapeExport = grapher.rasterize({
            ...rasterizeOptions,
            bounds: DEFAULT_GRAPHER_BOUNDS,
        })
        resolvePeerCountries()
        await vi.waitFor(() =>
            expect(StaticChartRasterizer).toHaveBeenCalledTimes(2)
        )

        expect(boundsSeenBySvg).toEqual([
            DEFAULT_GRAPHER_BOUNDS_SQUARE,
            DEFAULT_GRAPHER_BOUNDS,
        ])
        expect(StaticChartRasterizer).toHaveBeenNthCalledWith(
            1,
            "<svg/>",
            DEFAULT_GRAPHER_BOUNDS_SQUARE.width,
            DEFAULT_GRAPHER_BOUNDS_SQUARE.height
        )
        expect(StaticChartRasterizer).toHaveBeenNthCalledWith(
            2,
            "<svg/>",
            DEFAULT_GRAPHER_BOUNDS.width,
            DEFAULT_GRAPHER_BOUNDS.height
        )
        expect(grapher.staticBounds).toBe(originalBounds)

        resolveRenders()
        await Promise.all([squareExport, landscapeExport])
    })
})

describe("GrapherState.generateStaticSvg", () => {
    it("turns isExportingToSvgOrPng on for the render without observers ever seeing it", async () => {
        const grapher = new GrapherState({})
        const flagSeenByObservers: boolean[] = []
        const stopObserving = autorun(() =>
            flagSeenByObservers.push(grapher.isExportingToSvgOrPng)
        )
        let flagSeenByRender: boolean | undefined

        await grapher.generateStaticSvg(() => {
            flagSeenByRender = grapher.isExportingToSvgOrPng
            return "<svg/>"
        })
        stopObserving()

        expect(flagSeenByRender).toBe(true)
        expect(flagSeenByObservers).not.toContain(true)
    })
})
