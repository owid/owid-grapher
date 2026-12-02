import { describe, expect, it } from "vitest"

import type { AutoZoom } from "../core/livingPlanetChartReducer.js"
import type { HoveredRow } from "../core/hoveredRowHelpers.js"
import type { OpenSpecies } from "../core/livingPlanetReducer.js"
import {
    bucketDotsByDirection,
    placeOffscreenMarkers,
    shouldShowOffscreenMarkers,
    type OffscreenMarker,
} from "./offscreenMarkerHelpers.js"

const SIZE = { width: 600, height: 400 }
const INSET_PX = 16
const HALF_HEIGHT_PX = 8

describe(bucketDotsByDirection, () => {
    it("counts each dot beyond the map on the edge or corner it lies past", () => {
        const dots = [
            { x: 300, y: 200 },
            { x: 600, y: 400 },
            { x: 100, y: -5 },
            { x: 300, y: -50 },
            { x: 650, y: -10 },
            { x: 700, y: 100 },
            { x: 610, y: 410 },
            { x: 200, y: 450 },
            { x: -20, y: 500 },
            { x: -1, y: 0 },
            { x: -30, y: -30 },
        ]
        const buckets = bucketDotsByDirection(dots, SIZE)
        expect(
            Object.fromEntries(
                buckets.map(({ direction, count }) => [direction, count])
            )
        ).toEqual({
            top: 2,
            topRight: 1,
            right: 1,
            bottomRight: 1,
            bottom: 1,
            bottomLeft: 1,
            left: 1,
            topLeft: 1,
        })
    })
})

describe(placeOffscreenMarkers, () => {
    function placeOne(
        dots: { x: number; y: number }[],
        controlRects: {
            left: number
            top: number
            right: number
            bottom: number
        }[] = []
    ): OffscreenMarker {
        const markers = placeOffscreenMarkers({
            dots,
            size: SIZE,
            controlRects,
        })
        expect(markers).toHaveLength(1)
        return markers[0]
    }

    it.each<{
        direction: string
        dot: { x: number; y: number }
        getCenterX: (widthPx: number) => number
        centerY: number
    }>([
        {
            direction: "top",
            dot: { x: 300, y: -5 },
            getCenterX: () => SIZE.width / 2,
            centerY: INSET_PX + HALF_HEIGHT_PX,
        },
        {
            direction: "topRight",
            dot: { x: 700, y: -5 },
            getCenterX: (widthPx) => SIZE.width - INSET_PX - widthPx / 2,
            centerY: INSET_PX + HALF_HEIGHT_PX,
        },
        {
            direction: "right",
            dot: { x: 700, y: 100 },
            getCenterX: (widthPx) => SIZE.width - INSET_PX - widthPx / 2,
            centerY: SIZE.height / 2,
        },
        {
            direction: "bottomRight",
            dot: { x: 700, y: 500 },
            getCenterX: (widthPx) => SIZE.width - INSET_PX - widthPx / 2,
            centerY: SIZE.height - INSET_PX - HALF_HEIGHT_PX,
        },
        {
            direction: "bottom",
            dot: { x: 300, y: 500 },
            getCenterX: () => SIZE.width / 2,
            centerY: SIZE.height - INSET_PX - HALF_HEIGHT_PX,
        },
        {
            direction: "bottomLeft",
            dot: { x: -5, y: 500 },
            getCenterX: (widthPx) => INSET_PX + widthPx / 2,
            centerY: SIZE.height - INSET_PX - HALF_HEIGHT_PX,
        },
        {
            direction: "left",
            dot: { x: -5, y: 300 },
            getCenterX: (widthPx) => INSET_PX + widthPx / 2,
            centerY: SIZE.height / 2,
        },
        {
            direction: "topLeft",
            dot: { x: -5, y: -5 },
            getCenterX: (widthPx) => INSET_PX + widthPx / 2,
            centerY: INSET_PX + HALF_HEIGHT_PX,
        },
    ])("puts a $direction marker in its slot", (testCase) => {
        const marker = placeOne([testCase.dot])
        expect(marker.direction).toBe(testCase.direction)
        expect(marker.centerX).toBe(testCase.getCenterX(marker.widthPx))
        expect(marker.centerY).toBe(testCase.centerY)
    })

    it("keeps a top marker's slot wherever its dots sit along the edge", () => {
        const nearLeftCorner = placeOne([{ x: 2, y: -40 }])
        const nearRightCorner = placeOne([{ x: 590, y: -5 }])
        expect(nearLeftCorner.centerX).toBe(SIZE.width / 2)
        expect(nearRightCorner.centerX).toBe(SIZE.width / 2)
        expect(nearLeftCorner.centerY).toBe(nearRightCorner.centerY)
    })

    it("draws nothing when every dot is in view", () => {
        expect(
            placeOffscreenMarkers({
                dots: [{ x: 0, y: 0 }],
                size: SIZE,
                controlRects: [],
            })
        ).toEqual([])
    })

    describe("stepping around the map's controls", () => {
        it("centers a top marker below a search panel", () => {
            const searchPanel = { left: 200, top: 16, right: 400, bottom: 100 }
            const marker = placeOne([{ x: 250, y: -5 }], [searchPanel])
            expect(marker).toMatchObject({
                direction: "top",
                centerX: SIZE.width / 2,
                centerY: 100 + 8 + HALF_HEIGHT_PX,
            })
        })

        it("moves a top-right corner marker below a reset button", () => {
            const resetButton = { left: 500, top: 16, right: 584, bottom: 48 }
            const marker = placeOne([{ x: 700, y: -5 }], [resetButton])
            expect(marker).toMatchObject({
                direction: "topRight",
                centerX: SIZE.width - INSET_PX - marker.widthPx / 2,
                centerY: 48 + 8 + HALF_HEIGHT_PX,
            })
        })

        it("moves a bottom-left corner marker right of the taller-than-wide zoom buttons", () => {
            const zoomButtons = { left: 16, top: 300, right: 48, bottom: 384 }
            const marker = placeOne([{ x: -5, y: 500 }], [zoomButtons])
            expect(marker).toMatchObject({
                direction: "bottomLeft",
                centerX: 48 + 8 + marker.widthPx / 2,
                centerY: SIZE.height - INSET_PX - HALF_HEIGHT_PX,
            })
        })

        it("leaves a marker clear of every control in its slot", () => {
            const searchPanel = { left: 20, top: 16, right: 200, bottom: 100 }
            const marker = placeOne([{ x: 400, y: -5 }], [searchPanel])
            expect(marker).toMatchObject({
                centerX: SIZE.width / 2,
                centerY: INSET_PX + HALF_HEIGHT_PX,
            })
        })
    })
})

describe(shouldShowOffscreenMarkers, () => {
    const openSpecies: OpenSpecies = {
        speciesIndex: 7,
        populationIndex: null,
        openedBy: "reader",
    }
    const speciesAutoZoom: AutoZoom = {
        owner: { kind: "species", speciesIndex: 7 },
        viewBefore: { longitude: 0, latitude: 0, zoom: 1 },
    }
    const hoveredOtherSpecies: HoveredRow = {
        speciesIndex: 3,
        populationIndex: null,
    }
    const zoomedIn = {
        zoomScale: 4,
        hoveredRow: null,
        openSpecies: null,
        autoZoom: null,
        isMapMoving: false,
    }

    it.each<{
        name: string
        overrides: Partial<Parameters<typeof shouldShowOffscreenMarkers>[0]>
        expected: boolean
    }>([
        {
            name: "a species row hovered on a zoomed-in map",
            overrides: { hoveredRow: hoveredOtherSpecies },
            expected: true,
        },
        {
            name: "a species row hovered at the world view",
            overrides: { hoveredRow: hoveredOtherSpecies, zoomScale: 1.01 },
            expected: false,
        },
        {
            name: "another species' row hovered while one is open",
            overrides: { hoveredRow: hoveredOtherSpecies, openSpecies },
            expected: true,
        },
        {
            name: "the open species' own row hovered",
            overrides: {
                hoveredRow: { speciesIndex: 7, populationIndex: null },
                openSpecies,
                autoZoom: speciesAutoZoom,
            },
            expected: false,
        },
        {
            name: "a population row of the open species hovered",
            overrides: {
                hoveredRow: { speciesIndex: 7, populationIndex: 12 },
                openSpecies,
                autoZoom: speciesAutoZoom,
            },
            expected: false,
        },
        {
            name: "the map resting at the open species' automatic zoom",
            overrides: { openSpecies, autoZoom: speciesAutoZoom },
            expected: true,
        },
        {
            name: "the map flying to the open species' automatic zoom",
            overrides: {
                openSpecies,
                autoZoom: speciesAutoZoom,
                isMapMoving: true,
            },
            expected: false,
        },
        {
            name: "an open species inside a text search's automatic zoom",
            overrides: {
                openSpecies,
                autoZoom: {
                    ...speciesAutoZoom,
                    owner: { kind: "text" },
                },
            },
            expected: false,
        },
        {
            name: "an open species on a map the reader zoomed",
            overrides: { openSpecies },
            expected: false,
        },
    ])("$name: $expected", ({ overrides, expected }) => {
        expect(shouldShowOffscreenMarkers({ ...zoomedIn, ...overrides })).toBe(
            expected
        )
    })
})
