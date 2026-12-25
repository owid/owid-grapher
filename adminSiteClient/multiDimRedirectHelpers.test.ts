import { describe, expect, it } from "vitest"

import { MultiDimDataPageConfig } from "@ourworldindata/utils"

import {
    formatRedirectTargetPath,
    parseRedirectSource,
    parseRedirectTarget,
} from "./multiDimRedirectHelpers.js"

// parseRedirectSource splits the single admin redirect input into the pathname
// and query-param match conditions sent to POST /api/multi-dims/:id/redirects,
// rejecting paths and combinations the server cannot honor.
describe(parseRedirectSource, () => {
    it.each([
        ["/grapher/co2", "/grapher/co2", {}],
        ["/grapher/co2/", "/grapher/co2", {}],
        ["  /explorers/energy  ", "/explorers/energy", {}],
        ["grapher/co2", "/grapher/co2", {}],
        ["https://ourworldindata.org/grapher/co2", "/grapher/co2", {}],
        ["https://ourworldindata.org/grapher/co2/", "/grapher/co2", {}],
        [
            "/explorers/co2?metric=total&country=USA",
            "/explorers/co2",
            { metric: "total", country: "USA" },
        ],
        ["/explorers/co2/?metric=total", "/explorers/co2", { metric: "total" }],
        [
            "http://localhost:8090/explorers/energy?metric=total#top",
            "/explorers/energy",
            { metric: "total" },
        ],
    ])("splits %j into path and query params", (input, path, params) => {
        expect(parseRedirectSource(input)).toEqual({
            success: true,
            path,
            params,
        })
    })

    it("treats a bare trailing question mark as empty query params", () => {
        expect(parseRedirectSource("/explorers/co2?")).toEqual({
            success: true,
            path: "/explorers/co2",
            params: {},
        })
        expect(parseRedirectSource("/grapher/co2?")).toEqual({
            success: true,
            path: "/grapher/co2",
            params: {},
        })
    })

    it("keeps percent-encoded hashes inside query values", () => {
        expect(parseRedirectSource("/explorers/co2?note=a%23b")).toEqual({
            success: true,
            path: "/explorers/co2",
            params: { note: "a#b" },
        })
    })

    it("keeps the last value for duplicate query param keys", () => {
        expect(parseRedirectSource("/explorers/co2?a=1&a=2")).toEqual({
            success: true,
            path: "/explorers/co2",
            params: { a: "2" },
        })
    })

    it("rejects query params on grapher paths", () => {
        expect(parseRedirectSource("/grapher/co2?tab=map")).toEqual({
            success: false,
            error: "Query params are only supported for /explorers/ sources, not /grapher/.",
        })
    })

    it.each(["", "   "])("requires a source path for %j", (input) => {
        expect(parseRedirectSource(input)).toEqual({
            success: false,
            error: "Please provide a source path.",
        })
    })

    it("rejects invalid paths, non-http schemes, and path traversal", () => {
        for (const input of [
            "/other/co2",
            "/grapher/",
            "/explorers/",
            "https://ourworldindata.org/other/co2",
            "ourworldindata.org/grapher/co2",
            "javascript:/grapher/co2",
            "/explorers/../grapher",
        ]) {
            expect(parseRedirectSource(input), input).toEqual({
                success: false,
                error: "Source path must start with /grapher/ or /explorers/.",
            })
        }
    })

    it("drops hash fragments", () => {
        expect(parseRedirectSource("/explorers/co2#section")).toEqual({
            success: true,
            path: "/explorers/co2",
            params: {},
        })
        expect(parseRedirectSource("/explorers/co2?a=1#section")).toEqual({
            success: true,
            path: "/explorers/co2",
            params: { a: "1" },
        })
    })
})

const TEST_CONFIG = MultiDimDataPageConfig.fromObject({
    title: { title: "CO2 emissions" },
    dimensions: [
        {
            slug: "metric",
            name: "Metric",
            choices: [
                { slug: "total", name: "Total" },
                { slug: "per-capita", name: "Per capita" },
            ],
        },
        {
            slug: "scale",
            name: "Scale",
            choices: [
                { slug: "linear", name: "Linear" },
                { slug: "log", name: "Log" },
            ],
        },
    ],
    views: [
        {
            dimensions: { metric: "total", scale: "linear" },
            indicators: { y: [{ id: 1 }] },
            fullConfigId: "view-total-linear",
        },
        {
            dimensions: { metric: "per-capita", scale: "linear" },
            indicators: { y: [{ id: 2 }] },
            fullConfigId: "view-pc-linear",
        },
        {
            dimensions: { metric: "per-capita", scale: "log" },
            indicators: { y: [{ id: 3 }] },
            fullConfigId: "view-pc-log",
        },
    ],
})

const TEST_SLUG = "co2-emissions"

describe(parseRedirectTarget, () => {
    it("treats live and relative URLs without dimension params as top-level", () => {
        for (const input of [
            "https://ourworldindata.org/grapher/co2-emissions",
            "https://staging-site-foo/grapher/co2-emissions/",
            "http://localhost:8090/grapher/co2-emissions?country=USA~GBR&tab=map",
            "/grapher/co2-emissions",
            "/grapher/co2-emissions?metric=",
        ]) {
            expect(
                parseRedirectTarget(input, TEST_SLUG, TEST_CONFIG),
                input
            ).toEqual({
                success: true,
                dimensions: null,
            })
        }
    })

    it("resolves a specific view and ignores non-dimension Grapher params", () => {
        expect(
            parseRedirectTarget(
                "https://ourworldindata.org/grapher/co2-emissions?metric=per-capita&scale=log&country=USA#map",
                TEST_SLUG,
                TEST_CONFIG
            )
        ).toEqual({
            success: true,
            dimensions: { metric: "per-capita", scale: "log" },
        })
    })

    it("fills unspecified dimensions and preserves explicit default-view selection", () => {
        expect(
            parseRedirectTarget(
                "/grapher/co2-emissions?metric=per-capita",
                TEST_SLUG,
                TEST_CONFIG
            )
        ).toEqual({
            success: true,
            dimensions: { metric: "per-capita", scale: "linear" },
        })
        expect(
            parseRedirectTarget(
                "/grapher/co2-emissions?metric=total",
                TEST_SLUG,
                TEST_CONFIG
            )
        ).toEqual({
            success: true,
            dimensions: { metric: "total", scale: "linear" },
        })
    })

    it("rejects an empty target", () => {
        for (const input of ["", "   "]) {
            expect(parseRedirectTarget(input, TEST_SLUG, TEST_CONFIG)).toEqual({
                success: false,
                error: "Please provide a target.",
            })
        }
    })

    it("rejects URLs pointing to other paths or non-http schemes", () => {
        for (const input of [
            "https://ourworldindata.org/grapher/other-mdim",
            "https://ourworldindata.org/explorers/co2-emissions",
            "http://localhost:3030/admin/grapher/grapher%2Fother",
        ]) {
            expect(
                parseRedirectTarget(input, TEST_SLUG, TEST_CONFIG),
                input
            ).toEqual({
                success: false,
                error: "URL must point to /grapher/co2-emissions.",
            })
        }
        expect(
            parseRedirectTarget("javascript:alert(1)", TEST_SLUG, TEST_CONFIG)
        ).toEqual({
            success: false,
            error: "Please provide a valid URL.",
        })
    })

    it("rejects unknown or unavailable dimension combinations", () => {
        expect(
            parseRedirectTarget(
                "/grapher/co2-emissions?metric=unknown",
                TEST_SLUG,
                TEST_CONFIG
            )
        ).toEqual({
            success: false,
            error: "No view matches the dimensions in this URL.",
        })
        expect(
            parseRedirectTarget(
                "/grapher/co2-emissions?metric=total&scale=log",
                TEST_SLUG,
                TEST_CONFIG
            )
        ).toEqual({
            success: false,
            error: "No view matches the dimensions in this URL.",
        })
    })
})

describe(formatRedirectTargetPath, () => {
    it("includes the dimensions only when targeting a specific view", () => {
        const dimensions = { metric: "per-capita", scale: "log" }
        expect(formatRedirectTargetPath("co2-emissions", dimensions)).toBe(
            "/grapher/co2-emissions?metric=per-capita&scale=log"
        )
        expect(formatRedirectTargetPath("co2-emissions", null)).toBe(
            "/grapher/co2-emissions"
        )
    })

    it("omits dimensions that do not apply", () => {
        expect(
            formatRedirectTargetPath("co2-emissions", {
                metric: "total",
                scale: null,
            })
        ).toBe("/grapher/co2-emissions?metric=total")
    })
})
