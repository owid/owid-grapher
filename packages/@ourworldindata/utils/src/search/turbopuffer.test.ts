import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
    countTurbopuffer,
    parseTurbopufferRegions,
    queryTurbopuffer,
    rerankQuery,
    TURBOPUFFER_CHARTS_INDEX,
    TURBOPUFFER_HEDGE_MS,
    TURBOPUFFER_REGION_TIMEOUT_MS,
    turbopufferRegionsForReader,
} from "./turbopuffer.js"

describe(parseTurbopufferRegions, () => {
    it("is Frankfurt alone when unset or empty", () => {
        expect(parseTurbopufferRegions(undefined)).toEqual(["aws-eu-central-1"])
        expect(parseTurbopufferRegions(" ")).toEqual(["aws-eu-central-1"])
    })

    it("keeps the listed order and drops repeats", () => {
        expect(
            parseTurbopufferRegions(
                "aws-us-west-2, aws-eu-central-1,aws-us-west-2"
            )
        ).toEqual(["aws-us-west-2", "aws-eu-central-1"])
    })

    it("rejects an unknown region instead of skipping it", () => {
        expect(() =>
            parseTurbopufferRegions("aws-eu-central-1,gcp-us-central1")
        ).toThrow(/gcp-us-central1/)
    })
})

describe(turbopufferRegionsForReader, () => {
    const both = ["aws-eu-central-1", "aws-us-west-2"] as const
    const oregonFirst = ["aws-us-west-2", "aws-eu-central-1"]

    it("puts Oregon first for the Americas, Oceania and East Asia", () => {
        expect(turbopufferRegionsForReader({ continent: "NA" }, both)).toEqual(
            oregonFirst
        )
        expect(turbopufferRegionsForReader({ continent: "SA" }, both)).toEqual(
            oregonFirst
        )
        expect(turbopufferRegionsForReader({ continent: "OC" }, both)).toEqual(
            oregonFirst
        )
        expect(
            turbopufferRegionsForReader(
                { country: "JP", continent: "AS" },
                both
            )
        ).toEqual(oregonFirst)
    })

    it("puts Frankfurt first for everyone else, the rest of Asia included", () => {
        expect(
            turbopufferRegionsForReader(
                { country: "DE", continent: "EU" },
                both
            )
        ).toEqual(both)
        expect(
            turbopufferRegionsForReader(
                { country: "IN", continent: "AS" },
                both
            )
        ).toEqual(both)
        expect(turbopufferRegionsForReader(undefined, both)).toEqual(both)
    })

    // Cloudflare sends coordinates as strings
    const at = (
        latitude: number,
        longitude: number,
        country?: string
    ): { latitude: string; longitude: string; country?: string } => ({
        latitude: String(latitude),
        longitude: String(longitude),
        country,
    })

    it("goes by the data center running the request over where the reader is", () => {
        // A bot placed in the US, served from Frankfurt
        expect(
            turbopufferRegionsForReader(
                { colo: "FRA", ...at(37.75, -97.82, "US") },
                both
            )
        ).toEqual(both)
        // A reader placed in Germany, served from Hong Kong
        expect(
            turbopufferRegionsForReader(
                { colo: "HKG", ...at(52.5, 13.4, "DE") },
                both
            )
        ).toEqual(oregonFirst)
        // Singapore and São Paulo, with readers placed the other way
        expect(
            turbopufferRegionsForReader(
                { colo: "SIN", country: "JP", continent: "AS" },
                both
            )
        ).toEqual(both)
        expect(
            turbopufferRegionsForReader(
                { colo: "gru", country: "PT", continent: "EU" },
                both
            )
        ).toEqual(oregonFirst)
    })

    it("goes by where the reader is for a data center it doesn't know", () => {
        expect(
            turbopufferRegionsForReader(
                { colo: "XXX", ...at(-23.5, -46.6, "PT") },
                both
            )
        ).toEqual(oregonFirst)
        expect(
            turbopufferRegionsForReader(
                { colo: "XXX", country: "DE", continent: "EU" },
                both
            )
        ).toEqual(both)
    })

    it("goes by the reader's coordinates over their country", () => {
        // Placed in Portugal by country, but the coordinates are in Brazil
        expect(
            turbopufferRegionsForReader(at(-23.5, -46.6, "PT"), both)
        ).toEqual(oregonFirst)
        // Placed in Japan by country, but the coordinates are in Germany
        expect(turbopufferRegionsForReader(at(52.5, 13.4, "JP"), both)).toEqual(
            both
        )
    })

    it.each([
        ["New York", 40.7, -74],
        ["Halifax", 44.6, -63.6],
        ["Lima", -12, -77],
        ["Tokyo", 35.7, 139.7],
        ["Sydney", -33.9, 151.2],
        // Nearer Frankfurt by distance alone, Oregon with the Pacific head start
        ["Seoul", 37.6, 127],
        ["Hong Kong", 22.3, 114.2],
        ["Shanghai", 31.2, 121.5],
        ["Taipei", 25, 121.5],
        ["Manila", 14.6, 121],
    ])("puts Oregon first for a reader in %s", (_, lat, lon) => {
        expect(turbopufferRegionsForReader(at(lat, lon), both)).toEqual(
            oregonFirst
        )
    })

    it.each([
        ["Reykjavik", 64.1, -21.9],
        ["Lagos", 6.5, 3.4],
        ["Mumbai", 19, 72.8],
        ["Singapore", 1.35, 103.8],
        ["Bangkok", 13.7, 100.5],
        ["Jakarta", -6.2, 106.8],
    ])("puts Frankfurt first for a reader in %s", (_, lat, lon) => {
        expect(turbopufferRegionsForReader(at(lat, lon), both)).toEqual(both)
    })

    it("goes by the reader's country when the coordinates are missing or bad", () => {
        expect(
            turbopufferRegionsForReader(
                { latitude: "", longitude: "", country: "JP" },
                both
            )
        ).toEqual(oregonFirst)
        expect(
            turbopufferRegionsForReader(
                { latitude: "abc", longitude: "10", country: "JP" },
                both
            )
        ).toEqual(oregonFirst)
        expect(
            turbopufferRegionsForReader(
                { latitude: "35.7", country: "DE" },
                both
            )
        ).toEqual(both)
    })

    it("queries only the configured regions", () => {
        expect(
            turbopufferRegionsForReader({ continent: "NA" }, [
                "aws-eu-central-1",
            ])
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
            "aws-us-west-2": async () => Response.json(COUNT_RESPONSE),
        })
        await expect(
            count(["aws-us-west-2", "aws-eu-central-1"])
        ).resolves.toBe(7)
        expect(asked).toEqual(["aws-us-west-2"])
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
            "aws-us-west-2": failure,
            "aws-eu-central-1": async () => Response.json(COUNT_RESPONSE),
        })
        await expect(
            count(["aws-us-west-2", "aws-eu-central-1"])
        ).resolves.toBe(7)
        expect(asked).toEqual(["aws-us-west-2", "aws-eu-central-1"])
    })

    /** A response that never comes, until the request is aborted */
    const hang = (init?: RequestInit): Promise<Response> =>
        new Promise((_resolve, reject) =>
            init?.signal?.addEventListener("abort", () =>
                reject(init.signal?.reason)
            )
        )

    /** A response that comes after the given delay, unless aborted first */
    const answerAfter =
        (ms: number, body: unknown) =>
        (init?: RequestInit): Promise<Response> =>
            new Promise((resolve, reject) => {
                const timer = setTimeout(() => resolve(Response.json(body)), ms)
                init?.signal?.addEventListener("abort", () => {
                    clearTimeout(timer)
                    reject(init.signal?.reason)
                })
            })

    describe("with a slow region", () => {
        beforeEach(() => vi.useFakeTimers())
        afterEach(() => vi.useRealTimers())

        it("also asks the next region once the first is slow, and takes the first answer", async () => {
            const aborted: string[] = []
            const asked = stubFetch({
                "aws-us-west-2": (init) => {
                    init?.signal?.addEventListener("abort", () =>
                        aborted.push("aws-us-west-2")
                    )
                    return hang(init)
                },
                "aws-eu-central-1": answerAfter(200, COUNT_RESPONSE),
            })
            const result = count(["aws-us-west-2", "aws-eu-central-1"])
            await vi.advanceTimersByTimeAsync(TURBOPUFFER_HEDGE_MS - 1)
            expect(asked).toEqual(["aws-us-west-2"])
            await vi.advanceTimersByTimeAsync(201)
            await expect(result).resolves.toBe(7)
            expect(asked).toEqual(["aws-us-west-2", "aws-eu-central-1"])
            // The slow query is cancelled once the other region answers
            expect(aborted).toEqual(["aws-us-west-2"])
        })

        it("keeps the first region's answer if it comes before the other region's", async () => {
            stubFetch({
                "aws-us-west-2": answerAfter(TURBOPUFFER_HEDGE_MS + 100, {
                    aggregations: { count: 1 },
                }),
                "aws-eu-central-1": answerAfter(500, COUNT_RESPONSE),
            })
            const result = count(["aws-us-west-2", "aws-eu-central-1"])
            await vi.advanceTimersByTimeAsync(TURBOPUFFER_HEDGE_MS + 100)
            await expect(result).resolves.toBe(1)
        })

        it("counts both regions as asked when the first was slow, even if it answers first", async () => {
            stubFetch({
                "aws-us-west-2": answerAfter(TURBOPUFFER_HEDGE_MS + 100, {
                    rows: [],
                    performance: {},
                }),
                "aws-eu-central-1": hang,
            })
            const result = queryTurbopuffer(
                "key",
                TURBOPUFFER_CHARTS_INDEX,
                { query: "" },
                ["aws-us-west-2", "aws-eu-central-1"]
            )
            await vi.advanceTimersByTimeAsync(TURBOPUFFER_HEDGE_MS + 100)
            await expect(result).resolves.toMatchObject({
                region: "aws-us-west-2",
                regionsAsked: 2,
            })
        })

        it("gives up when every region hangs, the last one included", async () => {
            stubFetch({ "aws-us-west-2": hang, "aws-eu-central-1": hang })
            const result = count(["aws-us-west-2", "aws-eu-central-1"])
            const assertion = expect(result).rejects.toThrow(
                /timed out in aws-eu-central-1/
            )
            await vi.advanceTimersByTimeAsync(
                TURBOPUFFER_HEDGE_MS + TURBOPUFFER_REGION_TIMEOUT_MS
            )
            await assertion
        })
    })

    it("reports the region that answered", async () => {
        stubFetch({
            "aws-us-west-2": async () => new Response("down", { status: 503 }),
            "aws-eu-central-1": async () =>
                Response.json({ rows: [], performance: {} }),
        })
        const result = await queryTurbopuffer(
            "key",
            TURBOPUFFER_CHARTS_INDEX,
            { query: "" },
            ["aws-us-west-2", "aws-eu-central-1"]
        )
        expect(result).toMatchObject({
            region: "aws-eu-central-1",
            regionsAsked: 2,
        })
    })

    it("reports one region asked when the first answers in time", async () => {
        stubFetch({
            "aws-us-west-2": async () =>
                Response.json({ rows: [], performance: {} }),
        })
        const result = await queryTurbopuffer(
            "key",
            TURBOPUFFER_CHARTS_INDEX,
            { query: "" },
            ["aws-us-west-2", "aws-eu-central-1"]
        )
        expect(result).toMatchObject({
            region: "aws-us-west-2",
            regionsAsked: 1,
        })
    })

    it("doesn't retry a query turbopuffer rejected, which every region would reject", async () => {
        const asked = stubFetch({
            "aws-us-west-2": async () =>
                new Response("bad filter", { status: 400 }),
            "aws-eu-central-1": async () => Response.json(COUNT_RESPONSE),
        })
        await expect(
            count(["aws-us-west-2", "aws-eu-central-1"])
        ).rejects.toThrow(/400 bad filter/)
        expect(asked).toEqual(["aws-us-west-2"])
    })

    it("fails with the last region's error when every region fails", async () => {
        stubFetch({
            "aws-us-west-2": async () => new Response("down", { status: 503 }),
            "aws-eu-central-1": async () =>
                new Response("also down", { status: 502 }),
        })
        await expect(
            count(["aws-us-west-2", "aws-eu-central-1"])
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

describe("fuzzy matching", () => {
    afterEach(() => vi.unstubAllGlobals())

    /** The body of the reranked query a charts search sends */
    async function sentBody(query: string): Promise<string> {
        const fetchMock = vi.fn(async () =>
            Response.json({ results: [{ rows: [] }], performance: {} })
        )
        vi.stubGlobal("fetch", fetchMock)
        await queryTurbopuffer(
            "key",
            TURBOPUFFER_CHARTS_INDEX,
            { query, rerank: true, fuzzy: true },
            ["aws-eu-central-1"]
        )
        const [, init] = fetchMock.mock.calls[0] as unknown as [
            string,
            RequestInit,
        ]
        return init.body as string
    }

    it("matches a one-word Latin-script query fuzzily, accents included", async () => {
        expect(await sentBody("poulation")).toContain('"Fuzzy"')
        // The whole string is matched, so padding would cost the one edit
        expect(await sentBody(" Bevölkerung ")).toContain(
            '["search_text","Fuzzy","Bevölkerung",'
        )
    })

    // A fuzzy match on a longer query cost up to seconds and rarely changed the top 10
    it("leaves the fuzzy match out for a query of several words", async () => {
        expect(await sentBody("poulation growth")).not.toContain('"Fuzzy"')
        expect(await sentBody("life-expectancy")).not.toContain('"Fuzzy"')
        expect(
            await sentBody("monthly_co2_emissions_from_flights")
        ).not.toContain('"Fuzzy"')
    })

    // turbopuffer took seconds on a fuzzy Cyrillic or Greek query
    it("leaves the fuzzy match out for another script", async () => {
        expect(await sentBody("население России")).not.toContain('"Fuzzy"')
        expect(await sentBody("πληθυσμός")).not.toContain('"Fuzzy"')
        expect(await sentBody("中国人口")).not.toContain('"Fuzzy"')
    })
})
