import { csvParse } from "d3-dsv"
import pRetry, { AbortError } from "p-retry"
import { PRODUCTION_CATALOG_URL } from "@ourworldindata/types"
import { DATASET_PAGES_URL } from "../../settings/serverSettings.js"

// The "page files" the ETL publishes for a dataset, in one folder per dataset:
// <base>/<namespace>/<short_name>/manifest.json, plus a codebook and a sources
// CSV per table. These types follow that contract; fields marked as optional
// may be missing from the files.

export interface DatasetPageManifestOwner {
    name: string
    url?: string
}

export interface DatasetPageManifestTable {
    name: string
    title: string
    /** Markdown */
    description: string | null
    rows: number
    columns: number
    /** File name of the table's codebook CSV */
    codebook: string
    /** File name of the table's sources CSV */
    sources: string
    citation?: string
    /** e.g. ["country", "year"] */
    primary_key?: string[]
    // Extra catalog paths of a column's data, e.g.
    // {"coal_energy_twh": ["grapher/energy/*/energy_mix/energy_mix#coal_twh"]}
    indicator_links?: Record<string, string[]>
}

export interface DatasetPageManifestFile {
    name: string
    format: "csv" | "parquet" | "xlsx" | "md" | "json" | "feather"
    role: "data" | "documentation" | "archive"
    size_bytes: number
    /** Absolute URL */
    url: string
    table?: string
    /** True for the dated files of one version (these have the role "archive") */
    versioned?: boolean
}

export interface DatasetPageManifestChangelogEntry {
    date: string
    changes: string[]
}

export interface DatasetPageManifest {
    manifest_version: number
    /** e.g. "garden/energy/2026-09-10/owid_energy" */
    catalog_path: string
    namespace: string
    short_name: string
    version: string
    title: string
    /** Markdown */
    description: string
    published_at: string
    /**
     * File name of the dataset's Schema.org JSON-LD. Missing when the ETL
     * judged the metadata not complete enough for it
     */
    jsonld?: string
    /** The first owner is the accountable one */
    owners?: DatasetPageManifestOwner[]
    topics: string[]
    explore_url: string
    /** Newest first */
    changelog?: DatasetPageManifestChangelogEntry[]
    /** The first table is the main one */
    tables: DatasetPageManifestTable[]
    files: DatasetPageManifestFile[]
    build_checksum: string
    update_period_days?: number
}

/** A row of a table's codebook CSV: one per column of the table, in table order */
export interface DatasetPageCodebookRow {
    column: string
    title: string
    description: string
    unit: string
    /** e.g. "1900–2025" */
    date_range: string
    /** Source labels, separated by "; " */
    source: string
    description_key: string
    description_from_producer: string
    description_processing: string
}

/** A row of a table's sources CSV. `label` is what the codebook's `source` refers to. */
export interface DatasetPageSourcesRow {
    label: string
    producer: string
    title: string
    /** Tells apart several files of one data product, which share a label. Missing in older files */
    title_snapshot?: string
    description: string
    date_published: string
    date_accessed: string
    url_main: string
    url_download: string
    citation_full: string
}

export interface DatasetPageFilesTable {
    manifestTable: DatasetPageManifestTable
    codebook: DatasetPageCodebookRow[]
    sources: DatasetPageSourcesRow[]
}

export interface DatasetPageFiles {
    /** The folder the files were read from */
    folderUrl: string
    manifest: DatasetPageManifest
    /** In the order of the manifest's tables */
    tables: DatasetPageFilesTable[]
    /** The dataset's Schema.org JSON-LD, for the page's <head> */
    jsonLd?: Record<string, unknown>
}

// A staging server only has the pages of the datasets its branch changed, so
// it falls back to production's. Production reads its own address once.
// Without a trailing slash, so paths can be appended with "/".
const DATASET_PAGES_BASE_URLS = [
    ...new Set(
        [DATASET_PAGES_URL, PRODUCTION_CATALOG_URL].map((url) =>
            url.replace(/\/+$/, "")
        )
    ),
]

/**
 * Reads a file of the catalog, or undefined if it isn't there (a 404). Each
 * try gives up after 10 seconds, so a stalled catalog can't hold up the bake,
 * and server errors get two more tries.
 */
function fetchCatalogFile(url: string): Promise<string | undefined> {
    return pRetry(
        async () => {
            const response = await fetch(url, {
                signal: AbortSignal.timeout(10_000),
            })
            if (response.status === 404) return undefined
            if (!response.ok) {
                const error = `Failed to fetch ${url}: ${response.status}`
                // Asking again won't fix a 403 or a 400
                if (response.status < 500) throw new AbortError(error)
                // A server error (5xx), often short-lived
                throw new Error(error)
            }
            // Read inside the try, so the timeout and retries cover it too
            return response.text()
        },
        { retries: 2 }
    )
}

/** Like fetchCatalogFile, for a file that must be there */
async function fetchRequiredCatalogFile(url: string): Promise<string> {
    const text = await fetchCatalogFile(url)
    if (text === undefined) throw new Error(`Failed to fetch ${url}: 404`)
    return text
}

/**
 * Reads the page files of a dataset, from this environment's address if they
 * are there, otherwise from production. Returns undefined if there are none.
 */
export async function fetchDatasetPageFiles(
    namespace: string,
    shortName: string
): Promise<DatasetPageFiles | undefined> {
    for (const baseUrl of DATASET_PAGES_BASE_URLS) {
        const folderUrl = `${baseUrl}/${namespace}/${shortName}`
        const manifestUrl = `${folderUrl}/manifest.json`
        const manifestText = await fetchCatalogFile(manifestUrl)
        if (manifestText === undefined) continue
        const manifest: DatasetPageManifest = JSON.parse(manifestText)

        // All the files of a dataset are read from the same folder
        const tables = await Promise.all(
            manifest.tables.map(async (manifestTable) => ({
                manifestTable,
                codebook: csvParse<keyof DatasetPageCodebookRow>(
                    await fetchRequiredCatalogFile(
                        `${folderUrl}/${manifestTable.codebook}`
                    )
                ),
                sources: csvParse<keyof DatasetPageSourcesRow>(
                    await fetchRequiredCatalogFile(
                        `${folderUrl}/${manifestTable.sources}`
                    )
                ),
            }))
        )
        const jsonLd = manifest.jsonld
            ? JSON.parse(
                  await fetchRequiredCatalogFile(
                      `${folderUrl}/${manifest.jsonld}`
                  )
              )
            : undefined
        return { folderUrl, manifest, tables, jsonLd }
    }
    return undefined
}

/**
 * The page's address under /datasets/, from its "<namespace>/<short_name>":
 * the ETL's names use underscores, our URLs hyphens.
 */
export function getDatasetPageSlug(key: string): string {
    return key.replaceAll("_", "-")
}

/** The reverse of getDatasetPageSlug, for a page rendered from its URL */
export function getDatasetPageKey(slug: string): string {
    return slug.replaceAll("-", "_")
}

export interface DatasetPageListEntry {
    /** "<namespace>/<short_name>" */
    key: string
    /** The dataset's version: a date like "2026-09-10", or e.g. "latest" */
    version: string
}

/** An entry of the dataset_pages.json the ETL publishes */
interface DatasetPagesJsonEntry {
    namespace: string
    short_name: string
    version: string
}

/**
 * The datasets that have a page. Which datasets have one is decided in the
 * ETL, by each dataset's metadata: this reads the list the ETL publishes for
 * this environment and the one for production, preferring this environment's.
 */
export async function fetchDatasetPageList(): Promise<DatasetPageListEntry[]> {
    const entries = new Map<string, DatasetPageListEntry>()
    for (const baseUrl of DATASET_PAGES_BASE_URLS) {
        const listUrl = `${baseUrl}/dataset_pages.json`
        // A staging server may have no list of its own, but production
        // always has one: a missing one would remove every baked page
        const listText =
            baseUrl === PRODUCTION_CATALOG_URL
                ? await fetchRequiredCatalogFile(listUrl)
                : await fetchCatalogFile(listUrl)
        if (listText === undefined) continue
        const list: DatasetPagesJsonEntry[] = JSON.parse(listText)
        for (const { namespace, short_name, version } of list) {
            const key = `${namespace}/${short_name}`
            if (!entries.has(key)) entries.set(key, { key, version })
        }
    }
    return [...entries.values()].sort((a, b) => a.key.localeCompare(b.key))
}
