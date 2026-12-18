import { describe, expect, it } from "vitest"
import { profileTopicQuery } from "./turbopufferSearch.js"

describe(profileTopicQuery, () => {
    it("replaces a topic phrase with the profiles' title word", () => {
        expect(profileTopicQuery("solar")).toBe("energy")
        expect(profileTopicQuery("solar uk")).toBe("energy uk")
        expect(profileTopicQuery("child mortality")).toBe("health")
        expect(profileTopicQuery("climate change")).toBe("co2")
    })

    it("prefers the longest phrase", () => {
        expect(profileTopicQuery("causes of death")).toBe("health")
        expect(profileTopicQuery("fertility rate")).toBe("population")
    })

    it("matches the last word as a prefix from 4 letters", () => {
        expect(profileTopicQuery("sola")).toBe("energy")
        expect(profileTopicQuery("child mort")).toBe("health")
        expect(profileTopicQuery("dea")).toBeUndefined()
    })

    it("matches a phrase word's plural", () => {
        expect(profileTopicQuery("birth rates")).toBe("population")
    })

    it("drops measure words when a title word is left", () => {
        expect(profileTopicQuery("co2 emissions per capita")).toBe(
            "co2 emissions"
        )
        expect(profileTopicQuery("co2 emissions by fuel")).toBe("co2 emissions")
        expect(profileTopicQuery("electricity mix")).toBe("energy")
        expect(profileTopicQuery("oil consumption")).toBe("energy")
        expect(profileTopicQuery("renewable energy share")).toBe("energy")
        expect(profileTopicQuery("share of electricity")).toBe("energy")
        expect(profileTopicQuery("birth rates per country")).toBe("population")
        expect(profileTopicQuery("gdp per capita")).toBeUndefined()
    })

    it("leaves other words in place, so the title match can still fail", () => {
        expect(profileTopicQuery("palm oil")).toBe("palm energy")
        expect(profileTopicQuery("gdp")).toBeUndefined()
    })
})
