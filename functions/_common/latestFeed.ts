import {
    LATEST_FEED_JSON_PATH,
    LATEST_FEED_TYPES,
    LATEST_TYPE_VALUES,
    type LatestFeedPage,
    type LatestType,
    type PageChronologicalRecord,
} from "@ourworldindata/types"
import { Env } from "./env.js"

/**
 * The /latest feed and the atom feed answer from one JSON file the bake
 * writes: every published chronological record, newest first (~1,200
 * records, ~4.5 MB). Filtering and counting them takes microseconds; parsing
 * the file takes tens of milliseconds, so an isolate keeps the parsed records
 * for as long as the deployment serves the same file.
 */

let parsed: { etag: string; records: Promise<PageChronologicalRecord[]> } | null =
    null

// Development only: the admin server takes seconds to build the file, so a
// local functions server keeps its copy for a minute
const ADMIN_COPY_MS = 60_000
let adminCopy: {
    fetchedAt: number
    records: Promise<PageChronologicalRecord[]>
} | null = null

async function fetchFromAdmin(
    adminBaseUrl: string
): Promise<PageChronologicalRecord[]> {
    const response = await fetch(
        new URL(LATEST_FEED_JSON_PATH, adminBaseUrl)
    )
    if (!response.ok)
        throw new Error(
            `Failed to fetch ${LATEST_FEED_JSON_PATH} from the admin server: ${response.status}`
        )
    return response.json()
}

/** The baked records, newest first */
export async function loadLatestFeed(
    env: Env,
    requestUrl: URL
): Promise<PageChronologicalRecord[]> {
    const url = new URL(LATEST_FEED_JSON_PATH, requestUrl)
    const response = await env.ASSETS.fetch(
        new Request(url, {
            headers: parsed ? { "If-None-Match": parsed.etag } : {},
        })
    )
    if (response.status === 304 && parsed) return parsed.records

    // A local functions server has no bake; the admin server builds the
    // file from the local database instead.
    if (
        response.status === 404 &&
        env.ENV === "development" &&
        env.ADMIN_BASE_URL
    ) {
        if (!adminCopy || Date.now() - adminCopy.fetchedAt > ADMIN_COPY_MS) {
            const records = fetchFromAdmin(env.ADMIN_BASE_URL)
            adminCopy = { fetchedAt: Date.now(), records }
            records.catch(() => {
                if (adminCopy?.records === records) adminCopy = null
            })
        }
        return adminCopy.records
    }

    if (!response.ok)
        throw new Error(
            `Failed to fetch ${LATEST_FEED_JSON_PATH}: ${response.status}`
        )
    const etag = response.headers.get("ETag")
    if (etag && parsed?.etag === etag) {
        await response.body?.cancel()
        return parsed.records
    }
    const records = response.json<PageChronologicalRecord[]>()
    if (etag) {
        parsed = { etag, records }
        records.catch(() => {
            if (parsed?.records === records) parsed = null
        })
    }
    return records
}

export interface LatestFeedQuery {
    /** Records tagged with any of these topics; all records when empty */
    topics: string[]
    /** Records of any of these types; every type shown on /latest when empty */
    latestTypes: LatestType[]
    /** Also return topic pages, which have no type and aren't shown on
     *  /latest; the atom feed lists them when it isn't filtered by type */
    includeTopicPages?: boolean
    offset: number
    length: number
}

const latestTypeOf = (record: PageChronologicalRecord): LatestType | null =>
    "latestType" in record ? record.latestType : null

function countValues(
    records: PageChronologicalRecord[],
    valuesOf: (record: PageChronologicalRecord) => readonly string[]
): Record<string, number> {
    const counts: Record<string, number> = {}
    for (const record of records)
        for (const value of valuesOf(record))
            counts[value] = (counts[value] ?? 0) + 1
    return counts
}

/**
 * A page of the records matching the filters, with the counts the /latest
 * filters use to disable options. Each count drops its own filter, so it
 * answers "what would picking this instead show?" rather than narrowing to
 * the current pick.
 */
export function queryLatestFeed(
    records: PageChronologicalRecord[],
    query: LatestFeedQuery
): LatestFeedPage {
    const topics = new Set(query.topics)
    const latestTypes = new Set<string>(query.latestTypes)
    const matchesTopics = (record: PageChronologicalRecord): boolean =>
        topics.size === 0 || record.tags.some((tag) => topics.has(tag))
    const matchesType = (record: PageChronologicalRecord): boolean =>
        latestTypes.size === 0 ||
        latestTypes.has(latestTypeOf(record) ?? "")

    const shown = query.includeTopicPages
        ? records
        : records.filter((record) => LATEST_FEED_TYPES.has(record.type))
    const matching = shown.filter(
        (record) => matchesTopics(record) && matchesType(record)
    )
    return {
        hits: matching.slice(query.offset, query.offset + query.length),
        nbHits: matching.length,
        tagFacetCounts: countValues(shown.filter(matchesType), (record) =>
            record.tags
        ),
        latestTypeFacetCounts: countValues(
            shown.filter(matchesTopics),
            (record) => {
                const latestType = latestTypeOf(record)
                return latestType ? [latestType] : []
            }
        ),
    }
}

// "~" separates values, as in /search and /latest URLs (see
// serializeSet/deserializeSet in site/search/searchUtils.tsx)
const splitValues = (param: string | null): string[] =>
    (param ?? "")
        .split("~")
        .map((value) => value.trim())
        .filter(Boolean)

export const parseTopics = (param: string | null): string[] =>
    splitValues(param)

/** The types `param` names, split into the ones we know and the rest */
export function parseLatestTypes(param: string | null): {
    latestTypes: LatestType[]
    unknown: string[]
} {
    const values = splitValues(param)
    const isLatestType = (value: string): value is LatestType =>
        (LATEST_TYPE_VALUES as readonly string[]).includes(value)
    return {
        latestTypes: values.filter(isLatestType),
        unknown: values.filter((value) => !isLatestType(value)),
    }
}
