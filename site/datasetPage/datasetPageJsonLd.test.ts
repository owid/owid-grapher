import { describe, expect, it } from "vitest"
import { makeDatasetPageJsonLd } from "./datasetPageJsonLd.js"

describe(makeDatasetPageJsonLd, () => {
    it("gives the JSON-LD the address of the page it is in, listed by the site", () => {
        const jsonLd = {
            "@context": "https://schema.org/",
            "@type": "Dataset",
            "@id": "https://catalog.ourworldindata.org/energy/owid_energy/#dataset",
            url: "https://catalog.ourworldindata.org/energy/owid_energy/",
            includedInDataCatalog: {
                "@type": "DataCatalog",
                name: "Our World in Data catalog",
                url: "https://catalog.ourworldindata.org/",
            },
            name: "Energy dataset",
        }
        expect(
            makeDatasetPageJsonLd(
                jsonLd,
                "https://ourworldindata.org/datasets/energy/owid-energy",
                "https://ourworldindata.org"
            )
        ).toEqual({
            ...jsonLd,
            "@id": "https://ourworldindata.org/datasets/energy/owid-energy#dataset",
            url: "https://ourworldindata.org/datasets/energy/owid-energy",
            includedInDataCatalog: {
                "@type": "DataCatalog",
                name: "Our World in Data",
                url: "https://ourworldindata.org/",
            },
        })
    })
})
