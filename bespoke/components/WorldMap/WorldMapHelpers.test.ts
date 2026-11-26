import { describe, expect, it } from "vitest"
import {
    IDENTITY_ZOOM_TRANSFORM,
    WORLD_MAP_ASPECT_RATIO,
    findWorldMapKeyAction,
    fitWorldMap,
    rescaleZoomTransform,
    zoomWorldMapLayout,
    type WorldMapZoomAction,
    type WorldMapLayout,
} from "./WorldMapHelpers.js"

const NAIROBI = { longitude: 36.82, latitude: -1.29 }

function projectNairobi(layout: WorldMapLayout): [number, number] {
    return layout.projectToContainer(NAIROBI.longitude, NAIROBI.latitude)
}

function applyTransform(
    layout: WorldMapLayout,
    [x, y]: [number, number]
): [number, number] {
    const { scale, translateX, translateY } = layout.transform
    return [x * scale + translateX, y * scale + translateY]
}

describe(fitWorldMap, () => {
    it("fits the world into the container", () => {
        const layout = fitWorldMap(800, 400)

        expect(layout.transform).toEqual({
            scale: 0.9401114745127005,
            translateX: -100.90965755139666,
            translateY: -3.668425205141432,
        })
        expect(projectNairobi(layout)).toEqual([
            442.5457640616793, 235.0167365576315,
        ])
    })
})

describe(zoomWorldMapLayout, () => {
    const fittedLayout = fitWorldMap(800, 400)

    it("returns the fitted transform for the identity zoom", () => {
        const layout = zoomWorldMapLayout(fittedLayout, IDENTITY_ZOOM_TRANSFORM)

        expect(layout.transform).toEqual(fittedLayout.transform)
        expect(projectNairobi(layout)).toEqual(projectNairobi(fittedLayout))
    })

    it("composes the zoom onto the fit", () => {
        const layout = zoomWorldMapLayout(fittedLayout, {
            scale: 2,
            x: -100,
            y: 50,
        })

        expect(layout.transform).toEqual({
            scale: 2 * 0.9401114745127005,
            translateX: 2 * -100.90965755139666 - 100,
            translateY: 2 * -3.668425205141432 + 50,
        })
        const [fittedX, fittedY] = projectNairobi(fittedLayout)
        const [zoomedX, zoomedY] = projectNairobi(layout)
        expect(zoomedX).toBeCloseTo(2 * fittedX - 100)
        expect(zoomedY).toBeCloseTo(2 * fittedY + 50)
    })

    it("projects points the same way the transform draws them", () => {
        const layout = zoomWorldMapLayout(fittedLayout, {
            scale: 3,
            x: -700,
            y: -200,
        })
        const unprojectedNairobi = invertFittedProjection(
            fittedLayout,
            projectNairobi(fittedLayout)
        )

        const [x, y] = projectNairobi(layout)
        const [expectedX, expectedY] = applyTransform(
            layout,
            unprojectedNairobi
        )
        expect(x).toBeCloseTo(expectedX)
        expect(y).toBeCloseTo(expectedY)
    })
})

describe(rescaleZoomTransform, () => {
    it("keeps a point at the same fraction of a container resized at the same aspect ratio", () => {
        const wideLayout = fitWorldMap(800, 800 / WORLD_MAP_ASPECT_RATIO)
        const narrowLayout = fitWorldMap(400, 400 / WORLD_MAP_ASPECT_RATIO)
        const zoomTransform = { scale: 4, x: -1200, y: -500 }

        const rescaled = rescaleZoomTransform(
            zoomTransform,
            wideLayout,
            narrowLayout
        )

        expect(rescaled.scale).toBe(4)
        const [wideX, wideY] = projectNairobi(
            zoomWorldMapLayout(wideLayout, zoomTransform)
        )
        const [narrowX, narrowY] = projectNairobi(
            zoomWorldMapLayout(narrowLayout, rescaled)
        )
        expect(narrowX / 400).toBeCloseTo(wideX / 800)
        expect(narrowY / narrowLayout.height).toBeCloseTo(
            wideY / wideLayout.height
        )
    })
})

function invertFittedProjection(
    layout: WorldMapLayout,
    [x, y]: [number, number]
): [number, number] {
    const { scale, translateX, translateY } = layout.transform
    return [(x - translateX) / scale, (y - translateY) / scale]
}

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

    it.each(["+", "-", "ArrowLeft"])(
        "leaves %s to the browser when ctrl, meta or alt is held",
        (key) => {
            for (const modifier of ["ctrlKey", "metaKey", "altKey"] as const) {
                expect(
                    findWorldMapKeyAction({
                        key,
                        ...NO_MODIFIERS,
                        [modifier]: true,
                    })
                ).toBeUndefined()
            }
        }
    )
})
