import { describe, it, expect } from "vitest"
import { parseUrlState, serializeUrlState } from "./urlStateHelpers.js"

describe(parseUrlState, () => {
    it("reads a view from lon,lat,zoom", () => {
        expect(parseUrlState({ view: "-3.7,40.4,6" })).toEqual({
            view: { longitude: -3.7, latitude: 40.4, zoom: 6 },
        })
    })

    it("accepts the edges of each range", () => {
        expect(parseUrlState({ view: "-180,90,24" })).toEqual({
            view: { longitude: -180, latitude: 90, zoom: 24 },
        })
        expect(parseUrlState({ view: "180,-90,1" })).toEqual({
            view: { longitude: 180, latitude: -90, zoom: 1 },
        })
    })

    it.each([
        { reason: "no param", view: null },
        { reason: "two values", view: "10,20" },
        { reason: "four values", view: "10,20,2,1" },
        { reason: "an empty value", view: "10,,2" },
        { reason: "a non-number", view: "10,north,2" },
        { reason: "longitude past 180", view: "180.5,20,2" },
        { reason: "latitude past -90", view: "10,-90.5,2" },
        { reason: "zoom below 1", view: "10,20,0.5" },
        { reason: "zoom above 24", view: "10,20,25" },
    ])("drops a view with $reason", ({ view }) => {
        expect(parseUrlState({ view })).toEqual({})
    })
})

describe(serializeUrlState, () => {
    it("writes no view for the world fit", () => {
        expect(serializeUrlState({})).toEqual({ view: null })
        expect(
            serializeUrlState({
                view: { longitude: 12, latitude: 30, zoom: 1 },
            })
        ).toEqual({ view: null })
    })

    it("rounds the center to 3 decimals and the zoom to 2", () => {
        expect(
            serializeUrlState({
                view: { longitude: 12.34567, latitude: -3.5004, zoom: 2.256 },
            })
        ).toEqual({ view: "12.346,-3.5,2.26" })
        expect(
            serializeUrlState({
                view: { longitude: 0.5, latitude: -3.5678, zoom: 2 },
            })
        ).toEqual({ view: "0.5,-3.568,2" })
    })

    it("reads back the view it writes", () => {
        const view = { longitude: 174.886, latitude: -41.29, zoom: 12.5 }
        expect(parseUrlState(serializeUrlState({ view }))).toEqual({ view })
    })
})
