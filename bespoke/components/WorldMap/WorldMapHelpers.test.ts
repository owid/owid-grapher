import { describe, expect, it } from "vitest"
import { geoPath } from "d3-geo"
import { zoom } from "d3-zoom"
import { Bounds } from "@ourworldindata/utils"
import { MAP_PROJECTIONS } from "@ourworldindata/grapher/src/mapCharts/MapProjections.js"
import {
    RenderFeatureType,
    type MapRenderFeature,
} from "@ourworldindata/grapher/src/mapCharts/MapChartConstants.js"
import {
    IDENTITY_ZOOM_TRANSFORM,
    findCountryFeature,
    WORLD_MAP_ASPECT_RATIO,
    areZoomTransformsEqual,
    findWorldMapKeyAction,
    fitWorldMap,
    worldMapViewToZoomTransform,
    isWheelNotch,
    rescaleZoomTransform,
    shouldStartWorldMapGesture,
    wheelZoomFactor,
    zoomFlightDurationMs,
    zoomTransformForCountry,
    zoomTransformForGeoBounds,
    zoomTransformToWorldMapView,
    zoomWorldMapLayout,
    type GeoBounds,
    type WorldMapGestureStart,
    type WorldMapZoomAction,
    type WorldMapLayout,
} from "./WorldMapHelpers.js"

const NAIROBI = { longitude: 36.82, latitude: -1.29 }

function projectNairobi(layout: WorldMapLayout): [number, number] {
    return layout.projectToContainer(NAIROBI.longitude, NAIROBI.latitude)
}

describe(fitWorldMap, () => {
    const PADDING_PX = 10
    const CENTRING_OFFSET_PX = 1 + 1e-6

    function projectedSphereBox(layout: WorldMapLayout): {
        left: number
        top: number
        right: number
        bottom: number
    } {
        const [[west, north], [east, south]] = geoPath(
            MAP_PROJECTIONS.World
        ).bounds({ type: "Sphere" })
        const { scale, translateX, translateY } = layout.transform
        return {
            left: west * scale + translateX,
            top: north * scale + translateY,
            right: east * scale + translateX,
            bottom: south * scale + translateY,
        }
    }

    it("pads the limiting height and centres horizontally in a wide container", () => {
        const width = 940
        const height = 262
        const globeHeight = height - 2 * PADDING_PX
        const globeWidth = globeHeight * WORLD_MAP_ASPECT_RATIO

        const box = projectedSphereBox(fitWorldMap(width, height))

        expect(box.bottom - box.top).toBeCloseTo(globeHeight, 6)
        expect(box.right - box.left).toBeCloseTo(globeWidth, 6)
        expect(Math.abs(box.top - PADDING_PX)).toBeLessThanOrEqual(
            CENTRING_OFFSET_PX
        )
        expect(Math.abs(height - box.bottom - PADDING_PX)).toBeLessThanOrEqual(
            CENTRING_OFFSET_PX
        )
        expect(
            Math.abs((box.left + box.right) / 2 - width / 2)
        ).toBeLessThanOrEqual(CENTRING_OFFSET_PX)
    })

    it("pads the limiting width and centres vertically in a tall container", () => {
        const width = 436
        const height = 540
        const globeWidth = width - 2 * PADDING_PX
        const globeHeight = globeWidth / WORLD_MAP_ASPECT_RATIO

        const box = projectedSphereBox(fitWorldMap(width, height))

        expect(box.right - box.left).toBeCloseTo(globeWidth, 6)
        expect(box.bottom - box.top).toBeCloseTo(globeHeight, 6)
        expect(Math.abs(box.left - PADDING_PX)).toBeLessThanOrEqual(
            CENTRING_OFFSET_PX
        )
        expect(Math.abs(width - box.right - PADDING_PX)).toBeLessThanOrEqual(
            CENTRING_OFFSET_PX
        )
        expect(
            Math.abs((box.top + box.bottom) / 2 - height / 2)
        ).toBeLessThanOrEqual(CENTRING_OFFSET_PX)
    })

    it("fits a globe that fills the height between the top and bottom insets", () => {
        const width = 1000
        const height = 400

        const box = projectedSphereBox(
            fitWorldMap(width, height, { topInsetPx: 112, bottomInsetPx: 92 })
        )

        expect(Math.abs(box.top - 112)).toBeLessThanOrEqual(CENTRING_OFFSET_PX)
        expect(Math.abs(height - box.bottom - 92)).toBeLessThanOrEqual(
            CENTRING_OFFSET_PX
        )
        expect(
            Math.abs((box.left + box.right) / 2 - width / 2)
        ).toBeLessThanOrEqual(CENTRING_OFFSET_PX)
    })

    it("centres a globe that fills the width between the insets", () => {
        const width = 734
        const height = 600
        const globeHeight = (width - 2 * PADDING_PX) / WORLD_MAP_ASPECT_RATIO

        const box = projectedSphereBox(
            fitWorldMap(width, height, { topInsetPx: 112, bottomInsetPx: 92 })
        )

        expect(box.bottom - box.top).toBeCloseTo(globeHeight, 6)
        expect(
            Math.abs((box.top + box.bottom) / 2 - (112 + height - 92) / 2)
        ).toBeLessThanOrEqual(CENTRING_OFFSET_PX)
    })

    it("draws Antarctica", () => {
        expect(
            fitWorldMap(800, 400).features.map((feature) => feature.id)
        ).toContain("Antarctica")
    })
})

describe(zoomWorldMapLayout, () => {
    const fittedLayout = fitWorldMap(800, 400)

    it("returns the fitted transform for the identity zoom", () => {
        const layout = zoomWorldMapLayout(fittedLayout, IDENTITY_ZOOM_TRANSFORM)

        expect(layout.transform).toEqual(fittedLayout.transform)
        expect(projectNairobi(layout)).toEqual(projectNairobi(fittedLayout))
    })

    it("moves a fitted point by the zoom transform", () => {
        const layout = zoomWorldMapLayout(fittedLayout, {
            scale: 2,
            x: -100,
            y: 50,
        })

        const [fittedX, fittedY] = projectNairobi(fittedLayout)
        const [zoomedX, zoomedY] = projectNairobi(layout)
        expect(zoomedX).toBeCloseTo(2 * fittedX - 100)
        expect(zoomedY).toBeCloseTo(2 * fittedY + 50)
    })

    it("projects points where its transform draws the country paths", () => {
        const layout = zoomWorldMapLayout(fittedLayout, {
            scale: 3,
            x: -700,
            y: -200,
        })
        const projectedNairobi = MAP_PROJECTIONS.World([
            NAIROBI.longitude,
            NAIROBI.latitude,
        ])!

        const [x, y] = projectNairobi(layout)
        const { scale, translateX, translateY } = layout.transform
        expect(x).toBeCloseTo(projectedNairobi[0] * scale + translateX)
        expect(y).toBeCloseTo(projectedNairobi[1] * scale + translateY)
    })
})

describe(rescaleZoomTransform, () => {
    function centerOn(
        layout: WorldMapLayout,
        point: [number, number],
        scale: number
    ): { scale: number; x: number; y: number } {
        return {
            scale,
            x: layout.width / 2 - scale * point[0],
            y: layout.height / 2 - scale * point[1],
        }
    }

    it.each([
        { resize: "at the same aspect ratio", width: 400, height: 220 },
        { resize: "to a different aspect ratio", width: 600, height: 300 },
    ])(
        "keeps the point at the center in the center when resized $resize",
        ({ width, height }) => {
            const previousLayout = fitWorldMap(800, 440)
            const nextLayout = fitWorldMap(width, height)
            const zoomTransform = centerOn(
                previousLayout,
                projectNairobi(previousLayout),
                4
            )

            const rescaled = rescaleZoomTransform(
                zoomTransform,
                previousLayout,
                nextLayout
            )

            expect(rescaled.scale).toBe(4)
            const [x, y] = projectNairobi(
                zoomWorldMapLayout(nextLayout, rescaled)
            )
            expect(x).toBeCloseTo(width / 2, 6)
            expect(y).toBeCloseTo(height / 2, 6)
        }
    )
})

describe(zoomTransformForGeoBounds, () => {
    const WIDTH = 800
    const fittedLayout = fitWorldMap(WIDTH, WIDTH / WORLD_MAP_ASPECT_RATIO)
    const { height } = fittedLayout
    const MAX_SCALE = 8
    const PADDING_PX = 24

    function zoomedPixelBox(geoBounds: GeoBounds): {
        minX: number
        minY: number
        maxX: number
        maxY: number
    } {
        const zoomTransform = zoomTransformForGeoBounds(
            fittedLayout,
            geoBounds,
            MAX_SCALE
        )
        const zoomed = zoomWorldMapLayout(fittedLayout, zoomTransform)
        const { west, south, east, north } = geoBounds
        const points = Array.from({ length: 41 }, (_, i) => i / 40).flatMap(
            (fraction) => {
                const longitude = west + fraction * (east - west)
                const latitude = south + fraction * (north - south)
                return [
                    zoomed.projectToContainer(longitude, south),
                    zoomed.projectToContainer(longitude, north),
                    zoomed.projectToContainer(west, latitude),
                    zoomed.projectToContainer(east, latitude),
                ]
            }
        )
        const xs = points.map(([x]) => x)
        const ys = points.map(([, y]) => y)
        return {
            minX: Math.min(...xs),
            minY: Math.min(...ys),
            maxX: Math.max(...xs),
            maxY: Math.max(...ys),
        }
    }

    it("fits the box inside the container and fills it along the tighter side", () => {
        const africa = { west: -18, south: -35, east: 52, north: 38 }

        const box = zoomedPixelBox(africa)

        expect(box.minX).toBeGreaterThanOrEqual(PADDING_PX - 1)
        expect(box.minY).toBeGreaterThanOrEqual(PADDING_PX - 1)
        expect(box.maxX).toBeLessThanOrEqual(WIDTH - PADDING_PX + 1)
        expect(box.maxY).toBeLessThanOrEqual(height - PADDING_PX + 1)
        const fillsWidth = box.maxX - box.minX >= WIDTH - 2 * PADDING_PX - 1
        const fillsHeight = box.maxY - box.minY >= height - 2 * PADDING_PX - 1
        expect(fillsWidth || fillsHeight).toBe(true)
        expect((box.minX + box.maxX) / 2).toBeCloseTo(WIDTH / 2, 0)
        expect((box.minY + box.maxY) / 2).toBeCloseTo(height / 2, 0)
    })

    it("returns the identity transform for the whole world", () => {
        const transform = zoomTransformForGeoBounds(
            fittedLayout,
            { west: -180, south: -90, east: 180, north: 90 },
            MAX_SCALE
        )

        expect(transform.scale).toBeCloseTo(1)
        expect(transform.x).toBeCloseTo(0)
        expect(transform.y).toBeCloseTo(0)
    })

    it("zooms a tiny box to the maximum scale", () => {
        const transform = zoomTransformForGeoBounds(
            fittedLayout,
            {
                west: NAIROBI.longitude - 0.05,
                south: NAIROBI.latitude - 0.05,
                east: NAIROBI.longitude + 0.05,
                north: NAIROBI.latitude + 0.05,
            },
            MAX_SCALE
        )

        expect(transform.scale).toBe(MAX_SCALE)
    })

    it("stops at the container's right edge for a box on the antimeridian", () => {
        const transform = zoomTransformForGeoBounds(
            fittedLayout,
            { west: 170, south: -5, east: 180, north: 5 },
            MAX_SCALE
        )

        expect(transform.scale).toBeGreaterThan(1)
        expect(transform.x).toBeCloseTo(WIDTH * (1 - transform.scale))
    })

    it("stops at the container's bottom edge for a box at the South Pole", () => {
        const transform = zoomTransformForGeoBounds(
            fittedLayout,
            { west: -10, south: -90, east: 10, north: -80 },
            MAX_SCALE
        )

        expect(transform.scale).toBeGreaterThan(1)
        expect(transform.y).toBeCloseTo(height * (1 - transform.scale))
    })
})

describe("zoom targets", () => {
    const PADDING_PX = 24

    it("fits and centers a geo box between the top and bottom insets", () => {
        const fittedLayout = fitWorldMap(800, 491, {
            topInsetPx: 112,
            bottomInsetPx: 92,
        })

        const transform = zoomTransformForGeoBounds(
            fittedLayout,
            { west: -5, south: -30, east: 5, north: 30 },
            100
        )

        const zoomed = zoomWorldMapLayout(fittedLayout, transform)
        const [centerX, top] = zoomed.projectToContainer(0, 30)
        const [, bottom] = zoomed.projectToContainer(0, -30)
        expect(top).toBeCloseTo(112 + PADDING_PX, 0)
        expect(bottom).toBeCloseTo(491 - 92 - PADDING_PX, 0)
        expect(centerX).toBeCloseTo(400, 0)
    })

    it("zooms a tiny geo box no further than a 30 x 20 px target allows", () => {
        const fittedLayout = fitWorldMap(800, 400)

        const transform = zoomTransformForGeoBounds(
            fittedLayout,
            {
                west: NAIROBI.longitude - 0.05,
                south: NAIROBI.latitude - 0.05,
                east: NAIROBI.longitude + 0.05,
                north: NAIROBI.latitude + 0.05,
            },
            100
        )

        const expectedScale = Math.min(
            (800 - 2 * PADDING_PX) / 30,
            (400 - 2 * PADDING_PX) / 20
        )
        expect(transform.scale).toBeCloseTo(expectedScale)
    })

    describe("country targets", () => {
        const INSETS = { topInsetPx: 112, bottomInsetPx: 92 }
        const MAX_SCALE = 24

        function zoomToCountry(country: string): WorldMapLayout {
            const fittedLayout = fitWorldMap(800, 491, INSETS)
            const feature = findCountryFeature(country)
            if (!feature) throw new Error(`${country} has no map feature`)
            const transform = zoomTransformForCountry(
                fittedLayout,
                feature,
                MAX_SCALE
            )
            return zoomWorldMapLayout(fittedLayout, transform)
        }

        function expectInsideBand(
            zoomed: WorldMapLayout,
            [longitude, latitude]: [number, number]
        ): void {
            const [x, y] = zoomed.projectToContainer(longitude, latitude)
            expect(x).toBeGreaterThan(0)
            expect(x).toBeLessThan(800)
            expect(y).toBeGreaterThan(112)
            expect(y).toBeLessThan(491 - 92)
        }

        it("keeps Alaska and the contiguous United States in view together", () => {
            const zoomed = zoomToCountry("United States")
            expectInsideBand(zoomed, [-149.9, 61.2])
            expectInsideBand(zoomed, [-74.0, 40.7])
        })

        it("keeps Sicily and Sardinia in view for Italy", () => {
            const zoomed = zoomToCountry("Italy")
            expectInsideBand(zoomed, [13.36, 38.12])
            expectInsideBand(zoomed, [9.11, 39.22])
            expectInsideBand(zoomed, [9.19, 45.46])
        })

        it("keeps both main islands in view for New Zealand", () => {
            const zoomed = zoomToCountry("New Zealand")
            expectInsideBand(zoomed, [174.76, -36.85])
            expectInsideBand(zoomed, [168.35, -46.41])
        })

        it("frames the largest island with the big ones near it, leaving out specks and far-off islands", () => {
            const fittedLayout = fitWorldMap(800, 491, INSETS)
            const largestIsland: Island = [0, 0, 40, 20]
            const nearEighthSizeIsland: Island = [42, 0, 52, 10]
            const nearSpeck: Island = [-4, 0, -3, 1]
            const farHalfSizeIsland: Island = [120, 0, 140, 20]
            const feature = makeIslandFeature([
                largestIsland,
                nearEighthSizeIsland,
                nearSpeck,
                farHalfSizeIsland,
            ])

            const transform = zoomTransformForCountry(
                fittedLayout,
                feature,
                MAX_SCALE
            )

            const expected = zoomTransformForCountry(
                fittedLayout,
                makeIslandFeature([largestIsland, nearEighthSizeIsland]),
                MAX_SCALE
            )
            expect(transform.scale).toBeCloseTo(expected.scale, 2)
            expect(transform.x).toBeCloseTo(expected.x, 0)
            expect(transform.y).toBeCloseTo(expected.y, 0)
        })
    })
})

type Island = [west: number, south: number, east: number, north: number]

function makeIslandFeature(islands: Island[]): MapRenderFeature {
    const geometry: GeoJSON.MultiPolygon = {
        type: "MultiPolygon",
        coordinates: islands.map(([west, south, east, north]) => [
            [
                [west, south],
                [west, north],
                [east, north],
                [east, south],
                [west, south],
            ],
        ]),
    }
    return {
        type: RenderFeatureType.Map,
        id: "Islandia",
        geo: { type: "Feature", id: "Islandia", properties: {}, geometry },
        geoCentroid: [0, 0],
        geoBounds: new Bounds(0, 0, 0, 0),
        path: "",
        projBounds: new Bounds(0, 0, 0, 0),
    }
}

describe(findCountryFeature, () => {
    it("finds a country the map has a shape for, and nothing for one it does not", () => {
        expect(findCountryFeature("France")?.id).toBe("France")
        expect(findCountryFeature("Falkland Islands")).toBeUndefined()
    })
})

describe(areZoomTransformsEqual, () => {
    const transform = { scale: 2, x: -100, y: 50 }

    it("treats identical transforms as equal", () => {
        expect(areZoomTransformsEqual(transform, { ...transform })).toBe(true)
    })

    it("tolerates floating-point noise", () => {
        expect(
            areZoomTransformsEqual(transform, {
                scale: 2 + 1e-9,
                x: -100 - 1e-9,
                y: 50 + 1e-9,
            })
        ).toBe(true)
    })

    it.each([{ scale: 2.01 }, { x: -99 }, { y: 51 }])(
        "tells apart transforms that differ by %o",
        (difference) => {
            expect(
                areZoomTransformsEqual(transform, {
                    ...transform,
                    ...difference,
                })
            ).toBe(false)
        }
    )
})

describe(shouldStartWorldMapGesture, () => {
    const AT_MIN_ZOOM = { isAtMinZoom: true, isWheelZoomEnabled: true }
    const ZOOMED_IN = { isAtMinZoom: false, isWheelZoomEnabled: true }

    function gestureStart(
        overrides: Partial<WorldMapGestureStart> = {}
    ): WorldMapGestureStart {
        return {
            type: "mousedown",
            touchCount: 0,
            ctrlKey: false,
            button: 0,
            isOnButton: false,
            ...overrides,
        }
    }

    it("lets a one-finger touch scroll the page at minimum zoom", () => {
        const touch = gestureStart({ type: "touchstart", touchCount: 1 })
        expect(shouldStartWorldMapGesture(touch, AT_MIN_ZOOM)).toBe(false)
    })

    it("starts a pinch when a second finger lands at minimum zoom", () => {
        const touch = gestureStart({ type: "touchstart", touchCount: 2 })
        expect(shouldStartWorldMapGesture(touch, AT_MIN_ZOOM)).toBe(true)
    })

    it("leaves mouse and wheel alone at minimum zoom", () => {
        expect(shouldStartWorldMapGesture(gestureStart(), AT_MIN_ZOOM)).toBe(
            true
        )
        expect(
            shouldStartWorldMapGesture(
                gestureStart({ type: "wheel" }),
                AT_MIN_ZOOM
            )
        ).toBe(true)
    })

    it("pans with one finger once zoomed in", () => {
        const touch = gestureStart({ type: "touchstart", touchCount: 1 })
        expect(shouldStartWorldMapGesture(touch, ZOOMED_IN)).toBe(true)
    })

    it("ignores the wheel when wheel zoom is disabled", () => {
        const wheel = gestureStart({ type: "wheel" })
        expect(
            shouldStartWorldMapGesture(wheel, {
                ...AT_MIN_ZOOM,
                isWheelZoomEnabled: false,
            })
        ).toBe(false)
    })

    it("accepts a ctrl+wheel trackpad pinch", () => {
        const pinch = gestureStart({ type: "wheel", ctrlKey: true })
        expect(shouldStartWorldMapGesture(pinch, AT_MIN_ZOOM)).toBe(true)
    })

    it("rejects ctrl+mousedown and a right-button mousedown", () => {
        expect(
            shouldStartWorldMapGesture(
                gestureStart({ ctrlKey: true }),
                AT_MIN_ZOOM
            )
        ).toBe(false)
        expect(
            shouldStartWorldMapGesture(gestureStart({ button: 2 }), AT_MIN_ZOOM)
        ).toBe(false)
    })

    it.each([
        { type: "mousedown", touchCount: 0 },
        { type: "wheel", touchCount: 0 },
        { type: "touchstart", touchCount: 2 },
    ])("rejects a $type that starts on a button", (event) => {
        expect(
            shouldStartWorldMapGesture(
                gestureStart({ ...event, isOnButton: true }),
                ZOOMED_IN
            )
        ).toBe(false)
    })
})

describe(findWorldMapKeyAction, () => {
    const NO_MODIFIERS = { ctrlKey: false, metaKey: false, altKey: false }

    it.each<[string, WorldMapZoomAction]>([
        ["+", { kind: "zoom", direction: "in" }],
        ["=", { kind: "zoom", direction: "in" }],
        ["-", { kind: "zoom", direction: "out" }],
        ["ArrowLeft", { kind: "pan", dx: -1, dy: 0 }],
        ["ArrowRight", { kind: "pan", dx: 1, dy: 0 }],
        ["ArrowUp", { kind: "pan", dx: 0, dy: -1 }],
        ["ArrowDown", { kind: "pan", dx: 0, dy: 1 }],
        ["Escape", { kind: "reset" }],
    ])("maps %s to its action", (key, expected) => {
        expect(findWorldMapKeyAction({ key, ...NO_MODIFIERS })).toEqual(
            expected
        )
    })

    it.each(["a", "Enter", "toString"])("ignores unbound key %s", (key) => {
        expect(findWorldMapKeyAction({ key, ...NO_MODIFIERS })).toBeUndefined()
    })

    it("still zooms in on + when Shift is held", () => {
        const event = { key: "+", shiftKey: true, ...NO_MODIFIERS }
        expect(findWorldMapKeyAction(event)).toEqual({
            kind: "zoom",
            direction: "in",
        })
    })

    it.each(["ctrlKey", "metaKey", "altKey"] as const)(
        "leaves keys to the browser when %s is held",
        (modifier) => {
            expect(
                findWorldMapKeyAction({
                    key: "+",
                    ...NO_MODIFIERS,
                    [modifier]: true,
                })
            ).toBeUndefined()
        }
    )
})

describe(zoomFlightDurationMs, () => {
    const WIDTH = 800
    const HEIGHT = 400
    const WORLD = { scale: 1, x: 0, y: 0 }

    it("takes the minimum time when the view doesn't move", () => {
        expect(zoomFlightDurationMs(WORLD, WORLD, WIDTH, HEIGHT)).toBe(300)
    })

    it("takes longer for a farther flight", () => {
        const westOfCentre = { scale: 4, x: -1000, y: -600 }
        const nearby = { scale: 4, x: -1100, y: -600 }
        const farAway = { scale: 4, x: -2600, y: -600 }

        const nearbyMs = zoomFlightDurationMs(
            westOfCentre,
            nearby,
            WIDTH,
            HEIGHT
        )
        const farAwayMs = zoomFlightDurationMs(
            westOfCentre,
            farAway,
            WIDTH,
            HEIGHT
        )

        expect(farAwayMs).toBeGreaterThan(nearbyMs)
    })

    it("takes as long for the same on-screen pan at any zoom", () => {
        const atScale2Ms = zoomFlightDurationMs(
            { scale: 2, x: -400, y: -200 },
            { scale: 2, x: -800, y: -200 },
            WIDTH,
            HEIGHT
        )
        const atScale4Ms = zoomFlightDurationMs(
            { scale: 4, x: -1200, y: -600 },
            { scale: 4, x: -1600, y: -600 },
            WIDTH,
            HEIGHT
        )

        expect(atScale2Ms).toBeGreaterThan(300)
        expect(atScale2Ms).toBeLessThan(700)
        expect(atScale4Ms).toBeCloseTo(atScale2Ms)
    })

    it("caps a very long flight", () => {
        const farWest = { scale: 8, x: 0, y: 0 }
        const farEast = { scale: 8, x: WIDTH * (1 - 8), y: HEIGHT * (1 - 8) }

        expect(zoomFlightDurationMs(farWest, farEast, WIDTH, HEIGHT)).toBe(700)
    })
})

describe(isWheelNotch, () => {
    const NOTCH = { deltaMode: 0, deltaX: 0, deltaY: 100, ctrlKey: false }

    it.each([
        ["a mouse notch in pixels", NOTCH],
        ["a mouse notch scrolling out", { ...NOTCH, deltaY: -120 }],
        ["a notch in lines", { ...NOTCH, deltaMode: 1, deltaY: 3 }],
    ])("treats %s as a notch", (_, event) => {
        expect(isWheelNotch(event)).toBe(true)
    })

    it.each([
        ["a small trackpad delta", { ...NOTCH, deltaY: 4 }],
        ["a fractional delta", { ...NOTCH, deltaY: 100.5 }],
        ["a diagonal trackpad scroll", { ...NOTCH, deltaX: 3 }],
        ["a trackpad pinch", { ...NOTCH, ctrlKey: true }],
    ])("leaves %s to d3", (_, event) => {
        expect(isWheelNotch(event)).toBe(false)
    })
})

describe(wheelZoomFactor, () => {
    const d3WheelDelta = zoom().wheelDelta() as unknown as (
        event: Pick<WheelEvent, "deltaMode" | "deltaY" | "ctrlKey">
    ) => number

    it.each([
        ["a pixel scroll in", { deltaMode: 0, deltaY: -100, ctrlKey: false }],
        ["a pixel scroll out", { deltaMode: 0, deltaY: 100, ctrlKey: false }],
        ["a line scroll", { deltaMode: 1, deltaY: 3, ctrlKey: false }],
        ["a page scroll", { deltaMode: 2, deltaY: 1, ctrlKey: false }],
        ["a trackpad pinch", { deltaMode: 0, deltaY: 10, ctrlKey: true }],
    ])("matches d3-zoom's default for %s", (_, event) => {
        expect(wheelZoomFactor(event)).toBeCloseTo(2 ** d3WheelDelta(event))
    })
})

describe(worldMapViewToZoomTransform, () => {
    it("keeps a view centered past the map's left edge inside the map", () => {
        expect(
            worldMapViewToZoomTransform(
                fitWorldMap(766, 540),
                { longitude: -180, latitude: 0, zoom: 2 },
                24
            )
        ).toMatchObject({ scale: 2, x: 0 })
    })

    it("caps the zoom at the maximum scale", () => {
        expect(
            worldMapViewToZoomTransform(
                fitWorldMap(766, 540),
                { longitude: 0, latitude: 0, zoom: 30 },
                24
            ).scale
        ).toBe(24)
    })
})

describe(zoomTransformToWorldMapView, () => {
    const letterboxedLayout = fitWorldMap(766, 540)

    it("reads the world fit as zoom 1", () => {
        expect(
            zoomTransformToWorldMapView(
                letterboxedLayout,
                IDENTITY_ZOOM_TRANSFORM
            ).zoom
        ).toBe(1)
    })

    it.each([
        { place: "Madrid", longitude: -3.7, latitude: 40.4, zoom: 6 },
        { place: "Wellington", longitude: 174.8, latitude: -41.3, zoom: 24 },
        { place: "Svalbard", longitude: 16, latitude: 78, zoom: 4 },
    ])("restores a view centered on $place", (view) => {
        const zoomTransform = worldMapViewToZoomTransform(
            letterboxedLayout,
            view,
            24
        )
        const restored = zoomTransformToWorldMapView(
            letterboxedLayout,
            zoomTransform
        )
        expect(restored.longitude).toBeCloseTo(view.longitude, 6)
        expect(restored.latitude).toBeCloseTo(view.latitude, 6)
        expect(restored.zoom).toBe(view.zoom)
    })

    it("clamps a center past the world's top-left edge instead of wrapping", () => {
        expect(
            zoomTransformToWorldMapView(letterboxedLayout, {
                scale: 24,
                x: 0,
                y: 0,
            })
        ).toEqual({ longitude: -180, latitude: 90, zoom: 24 })
    })
})
