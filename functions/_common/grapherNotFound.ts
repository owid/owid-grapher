import { error } from "itty-router"

/**
 * The 404 for a /grapher/ URL that doesn't resolve to a chart.
 *
 * Most of these requests come from scripts and AI agents that guess a data
 * URL from the topic they're looking for (`/grapher/fertility-rate.csv`), so
 * besides the usual JSON error the body says how to find the real URL: the
 * agent search API, queried with the words of the guessed slug, and the data
 * formats and CSV filters a chart URL supports. The `status` and `error`
 * fields keep their old meaning for existing clients.
 */
export function grapherNotFound(url: URL, message?: string): Response {
    const slug = url.pathname.replace(/^\/grapher\//, "").split(/[./]/)[0]
    const search = new URL("/.well-known/search", url.origin)
    search.searchParams.set("q", slug.replace(/[-_]+/g, " ").trim())
    return error(404, {
        error: message || "Not found",
        hint: "Chart URLs can't be derived from a topic name. Find the chart with the search API below, then add .csv (data), .metadata.json (sources and descriptions) or .zip (both) to its URL.",
        search: search.toString(),
        csvFilters:
            "Add ?country=~USA~FRA&time=1990..2023 to a .csv URL to get only those countries (ISO 3166-1 alpha-3 codes, OWID_WRL for World) and years. Leave either out to keep every country or every year; time=latest gives each country its own most recent year. Don't add csvType=filtered, which returns what the chart shows instead (on a map, every country for one year).",
    })
}
