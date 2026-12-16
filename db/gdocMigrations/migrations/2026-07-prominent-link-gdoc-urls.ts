import { extractUrl } from "@ourworldindata/gdoc-pipeline"
import {
    defineGdocMigration,
    EnrichedBlockJson,
    RawBlockJson,
    SqlQueryFn,
} from "../types.js"
import { ResolvedGdocLink, resolveOwidUrlToGdoc } from "../urlResolver.js"

/**
 * Rewrites internal {.prominent-link} URLs from https://ourworldindata.org/…
 * to the docs.google.com URL of the gdoc behind them, so the content graph
 * resolves and metadata (title, excerpt, thumbnail) comes from the linked
 * doc automatically. Explicitly-set metadata that the link now provides is
 * dropped; `description` is kept, since it may be an intentional override.
 *
 * On the gdoc side (`transform`), we write a hyperlinked title
 * (`resolved.anchorHtml` → `<a href="…">Title</a>`) rather than a raw
 * `docs.google.com` URL so authors can tell at a glance what the link points
 * to; `parseProminentLink` extracts the href via `extractUrl`. On the DB side
 * (`dbTransform`), we write the plain `resolved.url`.
 *
 * Value-only migration: no interface changes or parser alias needed. URLs
 * that don't cleanly resolve to a single published gdoc (grapher pages,
 * anchors/query strings, redirect wildcards, ambiguous slugs) are left
 * unchanged — re-run after fixing and they'll be picked up.
 */

async function resolveUrl(
    url: unknown,
    query: SqlQueryFn
): Promise<ResolvedGdocLink | null> {
    if (typeof url !== "string") return null
    // raw values may be link-styled: url: <a href="https://…">…</a>
    return resolveOwidUrlToGdoc(extractUrl(url), query)
}

export default defineGdocMigration({
    name: "2026-07-prominent-link-gdoc-urls",
    mode: "component",
    blockType: "prominent-link",
    discover: `
        SELECT DISTINCT gdocId
        FROM posts_gdocs_components
        WHERE type = 'prominent-link'
          AND (
              config->>'$.url' LIKE 'https://ourworldindata.org/%'
              OR config->>'$.url' LIKE 'https://www.ourworldindata.org/%'
              OR config->>'$.url' LIKE 'http://ourworldindata.org/%'
              OR config->>'$.url' LIKE 'http://www.ourworldindata.org/%'
          )
    `,
    transform: async (block, context): Promise<RawBlockJson> => {
        const resolved = await resolveUrl(block.value.url, context.query)
        if (!resolved) return block
        const value: Record<string, unknown> = {
            ...block.value,
            url: resolved.anchorHtml,
        }
        delete value.title
        delete value.thumbnail
        delete value.filename // not a real key, but authors have typed it
        return { ...block, value }
    },
    dbTransform: async (block, context): Promise<EnrichedBlockJson> => {
        const resolved = await resolveUrl(block.url, context.query)
        if (!resolved) return block
        const result: EnrichedBlockJson = { ...block, url: resolved.url }
        delete result.title
        delete result.thumbnail
        return result
    },
})
