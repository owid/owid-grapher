import { describe, expect, it } from "vitest"
import { makeDatasetPageJsonLd } from "./datasetPageJsonLd.js"

describe(makeDatasetPageJsonLd, () => {
    it("lists the dataset at the page it is in, on the site", () => {
        const jsonLd = {
            "@context": "https://schema.org/",
            "@type": "Dataset",
            "@id": "https://catalog.ourworldindata.org/energy/owid_energy/",
            name: "Energy dataset",
            distribution: [
                {
                    "@type": "DataDownload",
                    contentUrl:
                        "https://catalog.ourworldindata.org/energy/owid_energy/owid_energy.csv",
                },
            ],
        }
        expect(
            makeDatasetPageJsonLd(
                jsonLd,
                "https://ourworldindata.org/datasets/energy/owid-energy",
                "https://ourworldindata.org"
            )
        ).toEqual({
            ...jsonLd,
            url: "https://ourworldindata.org/datasets/energy/owid-energy",
            includedInDataCatalog: {
                "@type": "DataCatalog",
                name: "Our World in Data",
                url: "https://ourworldindata.org/",
            },
        })
    })
})
