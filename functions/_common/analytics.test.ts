import { describe, expect, it } from "vitest"
import { getCommonEventParams } from "./analytics.js"

describe(getCommonEventParams, () => {
    it("returns common event params and URL query params", () => {
        const request = new Request<unknown, IncomingRequestCfProperties>(
            "https://ourworldindata.org/grapher/foo?country=DE&host=evil&bar=baz&status_code=999",
            {
                headers: {
                    referer: "https://ourworldindata.org/coronavirus",
                    "user-agent": "Mozilla/5.0 (test)",
                    accept: "text/markdown, text/html, */*",
                    "cf-ipcountry": "US",
                },
            }
        )
        // Cloudflare populates request.cf in production; simulate it here.
        Object.assign(request, {
            cf: {
                asOrganization: "Amazon.com",
                asn: 16509,
                botManagement: { verifiedBot: true, score: 30 },
                verifiedBotCategory: "Search Engine Crawler",
            },
        })

        const params = getCommonEventParams(request, {
            CLOUDFLARE_GOOGLE_ANALYTICS_SAMPLING_RATE: "0.25",
        })

        expect(params.host).toBe("ourworldindata.org")
        expect(params.pathname).toBe("/grapher/foo")
        expect(params.referrer).toBe("https://ourworldindata.org/coronavirus")
        expect(params.user_agent).toBe("Mozilla/5.0 (test)")
        expect(params.accept).toBe("text/markdown, text/html, */*")
        expect(params.method).toBe("GET")
        expect(params.country).toBe("US")
        expect(params.sampling).toBe(0.25)
        expect(params.as_org).toBe("Amazon.com")
        expect(params.asn).toBe(16509)
        expect(params.bot_score).toBe(30)
        expect(params.verified_bot).toBe(1)
        expect(params.verified_bot_category).toBe("Search Engine Crawler")

        expect(params.q_bar).toBe("baz")
        expect(params.q_country).toBe("DE")
        expect(params.q_host).toBe("evil")
        expect(params.q_status_code).toBe("999")

        expect(params.bar).toBeUndefined()
        expect(params.host).not.toBe("evil")
        expect(params.status_code).toBeUndefined()
    })
})

describe("sampling rate", () => {
    const samplingFor = (url: string, rate = "0.01"): string | number =>
        getCommonEventParams(
            new Request<unknown, IncomingRequestCfProperties>(url),
            { CLOUDFLARE_GOOGLE_ANALYTICS_SAMPLING_RATE: rate }
        ).sampling

    it("is the configured rate for most paths", () => {
        expect(samplingFor("https://ourworldindata.org/grapher/foo.csv")).toBe(
            0.01
        )
        expect(
            samplingFor(
                "https://ourworldindata.org/api/search/cached-queries?q=gdp"
            )
        ).toBe(0.01)
    })

    it("logs every request to the search API", () => {
        expect(samplingFor("https://ourworldindata.org/api/search?q=gdp")).toBe(
            1
        )
    })

    it("stays off when the configured rate is 0, as on previews", () => {
        expect(
            samplingFor("https://example.owid.pages.dev/api/search?q=gdp", "0")
        ).toBe(0)
    })
})
