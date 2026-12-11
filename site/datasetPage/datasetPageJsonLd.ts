/** The ETL writes the JSON-LD for the dataset's page on the catalog, so it gets the address of the page it is in, and the site as the catalog listing it */
export function makeDatasetPageJsonLd(
    jsonLd: Record<string, unknown>,
    canonicalUrl: string,
    baseUrl: string
): Record<string, unknown> {
    return {
        ...jsonLd,
        "@id": `${canonicalUrl}#dataset`,
        url: canonicalUrl,
        includedInDataCatalog: {
            "@type": "DataCatalog",
            name: "Our World in Data",
            url: `${baseUrl}/`,
        },
    }
}
