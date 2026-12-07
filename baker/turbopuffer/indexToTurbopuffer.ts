// This should be imported as early as possible so the global error handler is
// set up before any errors are thrown.
import "../../serverUtils/instrument.js"

import fs from "fs/promises"
import * as _ from "lodash-es"
import { parseArgs } from "node:util"
import { runSentryScript } from "../../serverUtils/sentryTracing.js"
import * as db from "../../db/db.js"
import {
    TURBOPUFFER_API_KEY,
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
    countChangedAttributes,
    isMassDelete,
    planWrites,
    readExistingRows,
    withContentHash,
    type ExistingRow,
    type HashedRow,
    type WritePlan,
} from "./incremental.js"
import {
    CHARTS_SCHEMA,
    CHARTS_VOLATILE_ATTRIBUTES,
    type ChartRow,
    getTurbopufferClient,
    IndexRow,
    PAGES_SCHEMA,
    PAGES_VOLATILE_ATTRIBUTES,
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
// Patches and deletes carry no embedding, so they go in bigger batches
const PATCH_BATCH_SIZE = 2_000
const DELETE_BATCH_SIZE = 5_000
const VECTOR_BYTES = 1024 * 4 // bge-m3 vectors are billed as f32 on writes
const WRITE_DOLLARS_PER_GB = 2

interface IndexSource {
    index: TurbopufferIndex
    schema: Record<string, AttributeSchema>
    /** Attributes that are patched rather than upserted when only they changed */
    volatile: readonly string[]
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
        volatile: CHARTS_VOLATILE_ATTRIBUTES,
        buildRows: buildChartRows,
    },
    pages: {
        index: TURBOPUFFER_INDEXES.pages,
        schema: PAGES_SCHEMA,
        volatile: PAGES_VOLATILE_ATTRIBUTES,
        buildRows: buildPageRows,
    },
}

const USAGE = `Usage: yarn indexToTurbopuffer --index <charts|pages> [options]

Builds an index's records, the same ones the Algolia index gets, and writes
them to its turbopuffer namespace in every configured region. turbopuffer
doesn't replicate between regions, so each one gets the same writes.

Only what changed is written: new and changed rows are upserted (and
re-embedded), rows whose popularity or FM rank alone changed are patched, and
rows that are gone are deleted. See readme.md, "Incremental runs".

Options:
  --index <name>     charts (charts, explorer views, multi-dim views and
                     featured-metric copies) or pages (articles, data insights,
                     topic, about and profile pages, one row per content chunk)
  --dry-run          Build the rows, print stats and write them to tmp/ without
                     uploading; with TURBOPUFFER_API_KEY set, also print each
                     region's plan and which attributes changed on a sample
                     of the rows it would upsert
  --from-file <path> Upload rows from an earlier dry run instead of reading the database
  --batches <n>      Upsert only the first n batches and skip patches and deletes
  --full             Upsert every row, changed or not (after a change to how
                     turbopuffer embeds or indexes that the hash can't see)
  --allow-mass-delete
                     Delete stale rows even when they're over 10% of the
                     namespace (and over 500); without it such a run stops
                     before writing anything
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
        estimatedFullWriteMBPerRegion: (payloadBytes / 1e6).toFixed(1),
        estimatedFullWriteDollarsPerRegion: (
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

type RegionPlan = WritePlan<HashedRow<IndexRow>> & {
    existing: Map<string, ExistingRow>
}

/** Reads what the region's namespace holds and works out the writes that bring it up to date */
async function planRegion(
    source: IndexSource,
    rows: HashedRow<IndexRow>[],
    namespace: string,
    region: TurbopufferRegion,
    { full, allowMassDelete }: { full: boolean; allowMassDelete: boolean }
): Promise<RegionPlan> {
    const ns = getTurbopufferClient(region).namespace(namespace)
    const existing = await readExistingRows(ns, source.volatile)
    const plan = planWrites(rows, existing, source.volatile, { full })
    console.log(
        `${region}: ${existing.size} rows in ${namespace}; ` +
            `${plan.upserts.length} to upsert, ${plan.patches.length} to patch, ` +
            `${plan.deletes.length} to delete, ${plan.unchanged} unchanged`
    )
    if (isMassDelete(plan.deletes.length, existing.size)) {
        const message = `${region}: deleting ${plan.deletes.length} of ${existing.size} rows in ${namespace} looks like a build that came back short`
        if (!allowMassDelete)
            throw new Error(
                `${message}. Check the build, then rerun with --allow-mass-delete if it's right.`
            )
        console.warn(`${message} (allowed by --allow-mass-delete or --dry-run)`)
    }
    return { ...plan, existing }
}

async function writePlan(
    source: IndexSource,
    plan: WritePlan<HashedRow<IndexRow>>,
    namespace: string,
    region: TurbopufferRegion,
    maxBatches: number | undefined
): Promise<void> {
    const ns = getTurbopufferClient(region).namespace(namespace)
    const started = Date.now()
    const totals = { rows: 0, bytes: 0, embeddingTokens: 0 }
    const write = async (
        label: string,
        params: Parameters<typeof ns.write>[0]
    ): Promise<void> => {
        const response = await ns.write(params)
        totals.rows += response.rows_affected
        totals.bytes += response.billing.billable_logical_bytes_written
        totals.embeddingTokens += response.performance?.embedding_tokens ?? 0
        console.log(
            `${region} ${label}: ${response.rows_affected} rows, ` +
                `${response.billing.billable_logical_bytes_written} billable bytes, ` +
                `${response.performance?.embedding_tokens ?? "?"} embedding tokens`
        )
    }

    // Deletes last, so a run that fails partway leaves the next to finish it
    const upserts = _.chunk(plan.upserts, BATCH_SIZE).slice(0, maxBatches)
    for (const [i, batch] of upserts.entries())
        await write(`upsert ${i + 1}/${upserts.length}`, {
            upsert_rows: batch,
            schema: source.schema,
            distance_metric: "cosine_distance",
        })
    if (maxBatches === undefined) {
        const patches = _.chunk(plan.patches, PATCH_BATCH_SIZE)
        for (const [i, batch] of patches.entries())
            await write(`patch ${i + 1}/${patches.length}`, {
                patch_rows: batch,
            })
        const deletes = _.chunk(plan.deletes, DELETE_BATCH_SIZE)
        for (const [i, batch] of deletes.entries())
            await write(`delete ${i + 1}/${deletes.length}`, {
                deletes: batch,
            })
    } else console.log(`${region}: --batches set, skipped patches and deletes`)

    const seconds = ((Date.now() - started) / 1000).toFixed(0)
    console.log(
        `${region}: wrote ${totals.rows} rows to ${namespace} in ${seconds} s: ` +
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
            full: { type: "boolean", default: false },
            "allow-mass-delete": { type: "boolean", default: false },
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
        // Restamp, as the rows this run writes carry its start time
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
    // Rows from a file may carry an earlier run's hash: hash them again
    const hashed = withContentHash(unique.rows, source.schema, source.volatile)
    describeRows(hashed, source.index.distinctBy)

    const options = {
        full: values.full,
        allowMassDelete: values["allow-mass-delete"],
    }
    if (values["dry-run"]) {
        const output = `tmp/${namespace}.json`
        await fs.mkdir("tmp", { recursive: true })
        await fs.writeFile(output, JSON.stringify(hashed))
        console.log(`Wrote ${hashed.length} rows to ${output}`)
        if (!TURBOPUFFER_API_KEY) return
        for (const region of regions) {
            const plan = await planRegion(source, hashed, namespace, region, {
                ...options,
                allowMassDelete: true,
            })
            const { sampled, changed } = await countChangedAttributes(
                getTurbopufferClient(region).namespace(namespace),
                plan.upserts,
                plan.existing
            )
            if (sampled > 0)
                console.log(
                    `${region}: attributes changed on ${sampled} sampled upserts: ` +
                        JSON.stringify(changed)
                )
        }
        return
    }

    // With nothing built, every row in the namespace would be deleted
    if (hashed.length === 0) throw new Error("No rows to upload")
    const maxBatches = values.batches ? Number(values.batches) : undefined
    // Plan every region first, so a refused mass delete writes to none
    const plans: { region: TurbopufferRegion; plan: RegionPlan }[] = []
    for (const region of regions)
        plans.push({
            region,
            plan: await planRegion(source, hashed, namespace, region, options),
        })
    for (const { region, plan } of plans)
        await writePlan(source, plan, namespace, region, maxBatches)
}

void runSentryScript("indexToTurbopuffer", indexToTurbopuffer)
