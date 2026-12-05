// This should be imported as early as possible so the global error handler is
// set up before any errors are thrown.
import "../../serverUtils/instrument.js"

import fs from "fs/promises"
import * as _ from "lodash-es"
import { parseArgs } from "node:util"
import { runSentryScript } from "../../serverUtils/sentryTracing.js"
import * as db from "../../db/db.js"
import {
    TURBOPUFFER_INDEXING,
    TURBOPUFFER_NAMESPACE_PREFIX,
    TURBOPUFFER_REGIONS as CONFIGURED_TURBOPUFFER_REGIONS,
} from "../../settings/serverSettings.js"
import { getChartIndexRecords } from "../algolia/utils/chartIndexRecords.js"
import { getPagesRecords } from "../algolia/utils/pages.js"
import { getChartViewsMap } from "../algolia/utils/pageviews.js"
import {
    createFeaturedMetricRecords,
    getBoostedFeaturedMetricUrls,
    makeIsBoostedRecord,
} from "../algolia/utils/shared.js"
import {
    DEFAULT_TURBOPUFFER_REGION,
    parseTurbopufferRegions,
    prefixedIndex,
    TURBOPUFFER_INDEXES,
    TOPIC_PAGE_TYPES,
    TURBOPUFFER_REGIONS,
    type TurbopufferIndex,
    type TurbopufferIndexName,
    type TurbopufferRegion,
} from "@ourworldindata/utils"
import { NotFoundError, type AttributeSchema } from "@turbopuffer/turbopuffer"
import {
    CHARTS_SCHEMA,
    type ChartRow,
    getTurbopufferClient,
    IndexRow,
    PAGES_SCHEMA,
    type PageRow,
    toChartRow,
    toPageRow,
    topChartTitlesByTopic,
    uniqueById,
    withOwnViews,
} from "./namespaces.js"
import { type DbPlainTag, TagsTableName } from "@ourworldindata/types"

// turbopuffer embeds at most 256 rows per write when an attribute has `embed`
const BATCH_SIZE = 256
const VECTOR_BYTES = 1024 * 4 // bge-m3 vectors are billed as f32 on writes
const WRITE_DOLLARS_PER_GB = 2

interface IndexSource {
    index: TurbopufferIndex
    schema: Record<string, AttributeSchema>
    /** Reads the index's records from the database as rows */
    buildRows: (
        trx: db.KnexReadonlyTransaction,
        indexedAt: number
    ) => Promise<IndexRow[]>
}

/**
 * Charts, explorer views and multi-dim views, plus the featured-metric copies
 * the Algolia index also gets
 */
async function buildChartRows(
    trx: db.KnexReadonlyTransaction,
    indexedAt: number
): Promise<ChartRow[]> {
    const records = withOwnViews(
        await getChartIndexRecords(trx),
        (await getChartViewsMap(trx)).byConfigId
    )
    // Logs each featured metric it can't find; the Algolia indexer reports
    // them to Slack
    const { records: fmRecords, rankings } = await createFeaturedMetricRecords(
        trx,
        records
    )
    const maxViews = _.max(records.map((r) => r.views_7d)) ?? 0
    const isBoosted = makeIsBoostedRecord(
        await getBoostedFeaturedMetricUrls(trx)
    )
    return [...records, ...fmRecords].map((record) =>
        toChartRow(record, {
            indexedAt,
            maxViews,
            fmRank: rankings.get(record.objectID),
            boosted: isBoosted(record),
        })
    )
}

/**
 * The Algolia pages index's records: one per content chunk of each page. A
 * topic page's rows also carry the titles of its topic's top charts, which
 * takes building the chart rows too.
 */
async function buildPageRows(
    trx: db.KnexReadonlyTransaction,
    indexedAt: number
): Promise<PageRow[]> {
    const records = await getPagesRecords(trx)
    const maxScore = _.max(records.map((r) => r.score)) ?? 0
    const isTopicPage = (record: { type: string }): boolean =>
        (TOPIC_PAGE_TYPES as readonly string[]).includes(record.type)
    const titlesByTopic = records.some(isTopicPage)
        ? topChartTitlesByTopic(await buildChartRows(trx, indexedAt))
        : new Map<string, string[]>()
    // A topic page's slug is its tag's
    const tagNameBySlug = new Map(
        (
            await trx<DbPlainTag>(TagsTableName)
                .select("name", "slug")
                .whereNotNull("slug")
        ).map((tag) => [tag.slug, tag.name])
    )
    const missing = new Set<string>()
    const rows = records.map((record) => {
        if (!isTopicPage(record))
            return toPageRow(record, { indexedAt, maxScore })
        const tag = tagNameBySlug.get(record.slug)
        const chartTitles = tag ? titlesByTopic.get(tag) : undefined
        if (!chartTitles) missing.add(record.slug)
        return toPageRow(record, { indexedAt, maxScore, chartTitles })
    })
    if (missing.size > 0)
        console.warn(
            `Topic pages without charts to describe them: ${[...missing].join(", ")}`
        )
    return rows
}

const INDEXES: Record<TurbopufferIndexName, IndexSource> = {
    charts: {
        index: TURBOPUFFER_INDEXES.charts,
        schema: CHARTS_SCHEMA,
        buildRows: buildChartRows,
    },
    pages: {
        index: TURBOPUFFER_INDEXES.pages,
        schema: PAGES_SCHEMA,
        buildRows: buildPageRows,
    },
}

const USAGE = `Usage: yarn indexToTurbopuffer --index <charts|pages> [options]

Builds an index's records, the same ones the Algolia index gets, and writes
them to its turbopuffer namespace in every configured region. turbopuffer
doesn't replicate between regions, so each one gets the same writes.

Options:
  --index <name>     charts (charts, explorer views, multi-dim views and
                     featured-metric copies) or pages (articles, data insights,
                     topic, about and profile pages, one row per content chunk)
  --dry-run          Build the rows, print stats and write them to tmp/ without uploading
  --from-file <path> Upload rows from an earlier dry run instead of reading the database
  --batches <n>      Upload only the first n batches and skip deleting stale rows
  --regions <list>   Comma-separated regions to write, of ${TURBOPUFFER_REGIONS.join(", ")}
                     (default: TURBOPUFFER_REGIONS, else ${DEFAULT_TURBOPUFFER_REGION})
  --namespace <name> Write to another namespace (the index's own takes
                     TURBOPUFFER_INDEXING=true)
  --delete           Delete the namespace in each region instead of writing it
                     (a missing one is skipped)

With TURBOPUFFER_NAMESPACE_PREFIX set, the index's own namespace is the
prefixed one, a staging server's copy, which needs no TURBOPUFFER_INDEXING.
`

const percentile = (sorted: number[], p: number): number | undefined =>
    sorted[Math.floor(sorted.length * p)]

function describeRows(rows: IndexRow[], distinctBy: string): void {
    const popularity = rows.map((r) => r.popularity).sort((a, b) => a - b)
    const payloadBytes = rows.reduce(
        (sum, r) => sum + Buffer.byteLength(JSON.stringify(r)) + VECTOR_BYTES,
        0
    )
    const lines = {
        rows: rows.length,
        byType: _.countBy(rows, "type"),
        [`distinct ${distinctBy}`]: new Set(
            rows.map((r) => (r as Record<string, unknown>)[distinctBy])
        ).size,
        popularityP50: percentile(popularity, 0.5),
        popularityP75: percentile(popularity, 0.75),
        popularityP90: percentile(popularity, 0.9),
        popularityP99: percentile(popularity, 0.99),
        popularityMax: popularity.at(-1),
        estimatedWriteMBPerRegion: (payloadBytes / 1e6).toFixed(1),
        estimatedWriteDollarsPerRegion: (
            (payloadBytes / 1e9) *
            WRITE_DOLLARS_PER_GB
        ).toFixed(3),
    }
    console.log(JSON.stringify(lines, null, 2))
}

/** Deletes a namespace, as a staging server's copy goes with the server */
async function deleteNamespace(
    namespace: string,
    region: TurbopufferRegion
): Promise<void> {
    try {
        await getTurbopufferClient(region).namespace(namespace).deleteAll()
        console.log(`${region}: deleted ${namespace}`)
    } catch (error) {
        if (!(error instanceof NotFoundError)) throw error
        console.log(`${region}: ${namespace} doesn't exist`)
    }
}

async function uploadRows(
    schema: Record<string, AttributeSchema>,
    rows: IndexRow[],
    indexedAt: number,
    namespace: string,
    region: TurbopufferRegion,
    maxBatches: number | undefined
): Promise<void> {
    // With nothing upserted, the stale-row delete below would empty the namespace
    if (rows.length === 0) throw new Error("No rows to upload")
    const ns = getTurbopufferClient(region).namespace(namespace)
    const batches = _.chunk(rows, BATCH_SIZE).slice(0, maxBatches)
    const totals = { rows: 0, bytes: 0, embeddingTokens: 0 }
    const started = Date.now()
    for (const [i, batch] of batches.entries()) {
        const response = await ns.write({
            upsert_rows: batch,
            schema,
            distance_metric: "cosine_distance",
        })
        totals.rows += response.rows_affected
        totals.bytes += response.billing.billable_logical_bytes_written
        totals.embeddingTokens += response.performance?.embedding_tokens ?? 0
        console.log(
            `${region} batch ${i + 1}/${batches.length}: ${response.rows_affected} rows, ` +
                `${response.billing.billable_logical_bytes_written} billable bytes, ` +
                `${response.performance?.embedding_tokens ?? "?"} embedding tokens`
        )
    }

    const complete = maxBatches === undefined
    if (complete) {
        // Like Algolia's replaceAllObjects: drop rows a previous run wrote that this run didn't
        const response = await ns.write({
            delete_by_filter: ["indexed_at", "Lt", indexedAt],
        })
        console.log(`${region}: deleted ${response.rows_affected} stale rows`)
    }

    const seconds = ((Date.now() - started) / 1000).toFixed(0)
    console.log(
        `${region}: upserted ${totals.rows} rows to ${namespace} in ${seconds} s: ` +
            `${(totals.bytes / 1e6).toFixed(1)} MB billable ` +
            `(~$${((totals.bytes / 1e9) * WRITE_DOLLARS_PER_GB).toFixed(3)}), ` +
            `${totals.embeddingTokens} embedding tokens`
    )
}

const indexToTurbopuffer = async (): Promise<void> => {
    const { values } = parseArgs({
        options: {
            index: { type: "string" },
            "dry-run": { type: "boolean", default: false },
            "from-file": { type: "string" },
            batches: { type: "string" },
            regions: { type: "string" },
            namespace: { type: "string" },
            delete: { type: "boolean", default: false },
            help: { type: "boolean", default: false },
        },
    })
    if (values.help) {
        console.log(USAGE)
        return
    }
    if (!values.index || !Object.hasOwn(INDEXES, values.index))
        throw new Error(`--index must be one of: ${Object.keys(INDEXES)}`)
    const source = INDEXES[values.index as TurbopufferIndexName]
    const namespace =
        values.namespace ??
        prefixedIndex(source.index, TURBOPUFFER_NAMESPACE_PREFIX).namespace
    const regions = parseTurbopufferRegions(
        values.regions ?? CONFIGURED_TURBOPUFFER_REGIONS
    )

    // Every reader shares the one set of namespaces, so a run against a local
    // or staging database would replace what production serves
    const productionNamespaces = Object.values(TURBOPUFFER_INDEXES).map(
        (index) => index.namespace
    )
    if (
        (values.delete || !values["dry-run"]) &&
        productionNamespaces.includes(namespace) &&
        !TURBOPUFFER_INDEXING
    )
        throw new Error(
            `${namespace} is the production namespace: writing it takes TURBOPUFFER_INDEXING=true. Use --namespace to write another one, or --dry-run.`
        )

    if (values.delete) {
        for (const region of regions) await deleteNamespace(namespace, region)
        return
    }

    let rows: IndexRow[]
    const indexedAt = Date.now()
    if (values["from-file"]) {
        const stored: IndexRow[] = JSON.parse(
            await fs.readFile(values["from-file"], "utf8")
        )
        // Restamp so this run's stale-row cleanup can't delete its own rows
        rows = stored.map((row) => ({ ...row, indexed_at: indexedAt }))
    } else {
        const started = Date.now()
        rows = await db.knexReadonlyTransaction(
            (trx) => source.buildRows(trx, indexedAt),
            db.TransactionCloseMode.Close
        )
        console.log(
            `Built ${rows.length} rows in ${((Date.now() - started) / 1000).toFixed(0)} s`
        )
    }
    const unique = uniqueById(rows)
    if (unique.duplicateIds.length > 0)
        console.warn(
            `Kept the last row of each duplicated id: ${unique.duplicateIds.join(", ")}`
        )
    rows = unique.rows
    describeRows(rows, source.index.distinctBy)

    if (values["dry-run"]) {
        const output = `tmp/${namespace}.json`
        await fs.mkdir("tmp", { recursive: true })
        await fs.writeFile(output, JSON.stringify(rows))
        console.log(`Wrote ${rows.length} rows to ${output}`)
        return
    }

    const maxBatches = values.batches ? Number(values.batches) : undefined
    for (const region of regions)
        await uploadRows(
            source.schema,
            rows,
            indexedAt,
            namespace,
            region,
            maxBatches
        )
}

void runSentryScript("indexToTurbopuffer", indexToTurbopuffer)
