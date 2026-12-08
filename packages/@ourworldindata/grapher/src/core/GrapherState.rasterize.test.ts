import { beforeEach, describe, expect, it, vi } from "vitest"
import { autorun } from "mobx"
import { Bounds } from "@ourworldindata/utils"
import { GrapherState } from "./GrapherState"
import {
    DEFAULT_GRAPHER_BOUNDS,
    DEFAULT_GRAPHER_BOUNDS_SQUARE,
} from "./GrapherConstants.js"
import { GrapherExport, rasterizeSvg } from "../captionedChart/rasterizeSvg.js"

vi.mock(import("../captionedChart/rasterizeSvg.js"), () => ({
    rasterizeSvg: vi.fn(),
}))

describe("GrapherState.rasterize", () => {
    let pendingRenders: ((exported: GrapherExport) => void)[] = []
    const resolveRenders = (): void =>
        pendingRenders.forEach((resolve) => resolve({} as GrapherExport))
    const rasterizeOptions = { includeDetails: false }

    beforeEach(() => {
        pendingRenders = []
        vi.mocked(rasterizeSvg).mockReset()
        vi.mocked(rasterizeSvg).mockImplementation(
            () =>
                new Promise<GrapherExport>((resolve) => {
                    pendingRenders.push(resolve)
                })
        )
    })

    it("applies the passed bounds to the SVG and rasterizer, and restores staticBounds before rasterizing finishes", async () => {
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
        await vi.waitFor(() => expect(rasterizeSvg).toHaveBeenCalled())

        expect(boundsSeenBySvg).toEqual([DEFAULT_GRAPHER_BOUNDS_SQUARE])
        expect(rasterizeSvg).toHaveBeenCalledWith("<svg/>", 540, 540)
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
        await vi.waitFor(() => expect(rasterizeSvg).toHaveBeenCalled())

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
        expect(rasterizeSvg).not.toHaveBeenCalled()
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
        await vi.waitFor(() => expect(rasterizeSvg).toHaveBeenCalledTimes(2))

        expect(boundsSeenBySvg).toEqual([
            DEFAULT_GRAPHER_BOUNDS_SQUARE,
            DEFAULT_GRAPHER_BOUNDS,
        ])
        expect(rasterizeSvg).toHaveBeenNthCalledWith(
            1,
            "<svg/>",
            DEFAULT_GRAPHER_BOUNDS_SQUARE.width,
            DEFAULT_GRAPHER_BOUNDS_SQUARE.height
        )
        expect(rasterizeSvg).toHaveBeenNthCalledWith(
            2,
            "<svg/>",
            DEFAULT_GRAPHER_BOUNDS.width,
            DEFAULT_GRAPHER_BOUNDS.height
        )
        expect(grapher.staticBounds).toBe(originalBounds)

        resolveRenders()
        await Promise.all([squareExport, landscapeExport])
    })

    it("hides temporary bounds, details, and wikimedia overrides from MobX observers during rasterize", async () => {
        const grapher = new GrapherState({})
        const originalBounds = grapher.staticBounds
        const boundsSeenByObservers: Bounds[] = []
        const detailsSeenByObservers: boolean[] = []
        const wikimediaSeenByObservers: boolean[] = []
        let wikimediaSeenBySvg: boolean | undefined
        const stopObserving = autorun(() => {
            boundsSeenByObservers.push(grapher.staticBounds)
            detailsSeenByObservers.push(
                grapher.shouldIncludeDetailsInStaticExport
            )
            wikimediaSeenByObservers.push(grapher.isWikimediaExport)
        })
        vi.spyOn(grapher, "renderStaticSvg").mockImplementation(() => {
            wikimediaSeenBySvg = grapher.isWikimediaExport
            return "<svg/>"
        })

        const done = grapher.rasterize({
            includeDetails: false,
            bounds: DEFAULT_GRAPHER_BOUNDS_SQUARE,
            isWikimediaExport: true,
        })
        await vi.waitFor(() => expect(rasterizeSvg).toHaveBeenCalled())
        stopObserving()

        expect(wikimediaSeenBySvg).toBe(true)
        expect(boundsSeenByObservers).not.toContainEqual(
            DEFAULT_GRAPHER_BOUNDS_SQUARE
        )
        expect(detailsSeenByObservers).not.toContain(false)
        expect(wikimediaSeenByObservers).not.toContain(true)
        expect(grapher.staticBounds).toBe(originalBounds)
        expect(grapher.shouldIncludeDetailsInStaticExport).toBe(true)
        expect(grapher.isWikimediaExport).toBe(false)

        resolveRenders()
        await done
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
        let renderingGuardSeenByRender: boolean | undefined

        await grapher.generateStaticSvg(() => {
            flagSeenByRender = grapher.isExportingToSvgOrPng
            renderingGuardSeenByRender = grapher.isRenderingStaticSvg
            return "<svg/>"
        })
        stopObserving()

        expect(flagSeenByRender).toBe(true)
        expect(renderingGuardSeenByRender).toBe(true)
        expect(grapher.isRenderingStaticSvg).toBe(false)
        expect(flagSeenByObservers).not.toContain(true)
    })

    it("restores isExportingToSvgOrPng and isRenderingStaticSvg when rendering throws", async () => {
        const grapher = new GrapherState({})

        await expect(
            grapher.generateStaticSvg(() => {
                throw new Error("boom")
            })
        ).rejects.toThrow("boom")

        expect(grapher.isExportingToSvgOrPng).toBe(false)
        expect(grapher.isRenderingStaticSvg).toBe(false)
    })
})
