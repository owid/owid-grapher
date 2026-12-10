import { describe, expect, it } from "vitest"
import { parseDatasetPageList } from "./datasetPageFiles.js"

describe(parseDatasetPageList, () => {
    const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://catalog.ourworldindata.org/emissions/owid_co2/</loc>
    <lastmod>2026-11-10</lastmod>
  </url>
  <url>
    <loc>https://catalog.ourworldindata.org/energy/owid_energy/</loc>
  </url>
  <url>
    <loc>https://example.org/other/page/</loc>
  </url>
  <url>
    <loc>https://catalog.ourworldindata.org/too/many/parts/</loc>
  </url>
</urlset>`

    it("lists the datasets that have a page under the base address, with their last modified date", () => {
        expect(
            parseDatasetPageList(sitemap, "https://catalog.ourworldindata.org")
        ).toEqual([
            { key: "emissions/owid_co2", lastmod: "2026-11-10" },
            { key: "energy/owid_energy", lastmod: undefined },
        ])
    })

    it("finds nothing under another address", () => {
        expect(
            parseDatasetPageList(
                sitemap,
                "https://api-staging.owid.io/my-server/v1/dataset-pages"
            )
        ).toEqual([])
    })
})
