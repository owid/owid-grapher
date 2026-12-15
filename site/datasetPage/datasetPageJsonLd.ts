/**
 * The dataset's JSON-LD for its page. The ETL writes everything about the
 * dataset; the site adds where it is listed: the page's own address and the
 * site as the catalog listing it.
 */
export function makeDatasetPageJsonLd(
    jsonLd: Record<string, unknown>,
    canonicalUrl: string,
    baseUrl: string
): Record<string, unknown> {
    return {
        ...jsonLd,
        url: canonicalUrl,
        includedInDataCatalog: {
            "@type": "DataCatalog",
            name: "Our World in Data",
            url: `${baseUrl}/`,
        },
    }
}
