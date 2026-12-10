import { afterEach, describe, expect, it, vi } from "vitest"
import {
    countTurbopuffer,
    parseTurbopufferRegions,
    rerankQuery,
    TURBOPUFFER_CHARTS_INDEX,
    turbopufferRegionsForContinent,
} from "./turbopuffer.js"

describe(parseTurbopufferRegions, () => {
    it("is Frankfurt alone when unset or empty", () => {
        expect(parseTurbopufferRegions(undefined)).toEqual(["aws-eu-central-1"])
        expect(parseTurbopufferRegions(" ")).toEqual(["aws-eu-central-1"])
    })

    it("keeps the listed order and drops repeats", () => {
        expect(
            parseTurbopufferRegions(
                "aws-us-east-1, aws-eu-central-1,aws-us-east-1"
            )
        ).toEqual(["aws-us-east-1", "aws-eu-central-1"])
    })

    it("rejects an unknown region instead of skipping it", () => {
        expect(() =>
            parseTurbopufferRegions("aws-eu-central-1,gcp-us-central1")
        ).toThrow(/gcp-us-central1/)
    })
})

describe(turbopufferRegionsForContinent, () => {
    const both = ["aws-eu-central-1", "aws-us-east-1"] as const

    it("puts N. Virginia first for the Americas and Frankfurt for everyone else", () => {
        expect(turbopufferRegionsForContinent("NA", both)).toEqual([
            "aws-us-east-1",
            "aws-eu-central-1",
        ])
        expect(turbopufferRegionsForContinent("SA", both)).toEqual([
            "aws-us-east-1",
            "aws-eu-central-1",
        ])
        expect(turbopufferRegionsForContinent("AS", both)).toEqual(both)
        expect(turbopufferRegionsForContinent(undefined, both)).toEqual(both)
    })

    it("queries only the configured regions", () => {
        expect(
            turbopufferRegionsForContinent("NA", ["aws-eu-central-1"])
        ).toEqual(["aws-eu-central-1"])
    })
})

describe("region failover", () => {
    const COUNT_RESPONSE = { aggregations: { count: 7 } }

    afterEach(() => {
        vi.unstubAllGlobals()
        vi.restoreAllMocks()
    })

    /** Answers each region's URL with the given response, and records the regions asked */
    function stubFetch(
        byRegion: Record<string, (init?: RequestInit) => Promise<Response>>
    ): string[] {
        const asked: string[] = []
        vi.stubGlobal(
            "fetch",
            vi.fn((url: string, init?: RequestInit) => {
                const region = new URL(url).hostname.split(".")[0]
                asked.push(region)
                return byRegion[region](init)
            })
        )
        vi.spyOn(console, "warn").mockImplementation(() => undefined)
        return asked
    }

    const count = (regions: string[]): Promise<number> =>
        countTurbopuffer(
            "key",
            TURBOPUFFER_CHARTS_INDEX,
            [],
            regions as Parameters<typeof countTurbopuffer>[3],
            { distinct: false }
        )

    it("asks only the first region when it answers", async () => {
        const asked = stubFetch({
            "aws-us-east-1": async () => Response.json(COUNT_RESPONSE),
        })
        await expect(
            count(["aws-us-east-1", "aws-eu-central-1"])
        ).resolves.toBe(7)
        expect(asked).toEqual(["aws-us-east-1"])
    })

    it.each([
        [
            "a server error",
            async (): Promise<Response> =>
                new Response("down", { status: 503 }),
        ],
        [
            "rate limiting",
            async (): Promise<Response> =>
                new Response("slow down", { status: 429 }),
        ],
        [
            "a namespace the region lacks",
            async (): Promise<Response> => new Response("", { status: 404 }),
        ],
        [
            "no response",
            async (): Promise<Response> =>
                Promise.reject(new TypeError("fetch failed")),
        ],
    ])("goes to the next region on %s", async (_, failure) => {
        const asked = stubFetch({
            "aws-us-east-1": failure,
            "aws-eu-central-1": async () => Response.json(COUNT_RESPONSE),
        })
        await expect(
            count(["aws-us-east-1", "aws-eu-central-1"])
        ).resolves.toBe(7)
        expect(asked).toEqual(["aws-us-east-1", "aws-eu-central-1"])
    })

    it("goes to the next region when the first doesn't answer in time", async () => {
        const asked = stubFetch({
            // Hangs until the timeout aborts it
            "aws-us-east-1": (init) =>
                new Promise((_resolve, reject) =>
                    init?.signal?.addEventListener("abort", () =>
                        reject(init.signal?.reason)
                    )
                ),
            "aws-eu-central-1": async () => Response.json(COUNT_RESPONSE),
        })
        await expect(
            count(["aws-us-east-1", "aws-eu-central-1"])
        ).resolves.toBe(7)
        expect(asked).toEqual(["aws-us-east-1", "aws-eu-central-1"])
    })

    it("doesn't retry a query turbopuffer rejected, which every region would reject", async () => {
        const asked = stubFetch({
            "aws-us-east-1": async () =>
                new Response("bad filter", { status: 400 }),
            "aws-eu-central-1": async () => Response.json(COUNT_RESPONSE),
        })
        await expect(
            count(["aws-us-east-1", "aws-eu-central-1"])
        ).rejects.toThrow(/400 bad filter/)
        expect(asked).toEqual(["aws-us-east-1"])
    })

    it("fails with the last region's error when every region fails", async () => {
        stubFetch({
            "aws-us-east-1": async () => new Response("down", { status: 503 }),
            "aws-eu-central-1": async () =>
                new Response("also down", { status: 502 }),
        })
        await expect(
            count(["aws-us-east-1", "aws-eu-central-1"])
        ).rejects.toThrow(/aws-eu-central-1: 502 also down/)
    })
})

describe(rerankQuery, () => {
    it("spells out the abbreviations the rerank model can't read", () => {
        expect(rerankQuery("tfr")).toBe("tfr (total fertility rate)")
        expect(rerankQuery("imr by sex")).toBe("imr by sex (infant mortality)")
    })

    it("leaves other queries as they are", () => {
        expect(rerankQuery("income")).toBe("income")
        expect(rerankQuery("death rate")).toBe("death rate")
    })
})
