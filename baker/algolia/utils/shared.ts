import * as _ from "lodash-es"
import {
    countries,
    countriesByName,
    incomeGroupsByCode,
    DbPlainFeaturedMetricWithParentTagName,
    FeaturedMetricIncomeGroup,
    removeTrailingParenthetical,
    slugify,
    Url,
    lowerCaseFirstLetterUnlessAbbreviation,
    excludeUndefined,
} from "@ourworldindata/utils"
import {
    getFeaturedMetricsByParentTagName,
    knexRaw,
    KnexReadonlyTransaction,
} from "../../../db/db.js"
import {
    ChartRecord,
    ChartRecordType,
    ExpandedFeaturedMetric,
    GrapherInterface,
    IndicatorMetadataLoader,
    OwidVariableDataMetadataDimensions,
} from "@ourworldindata/types"
import urljoin from "url-join"
import * as R from "remeda"
import { BAKED_BASE_URL } from "../../../settings/clientSettings.mjs"
import {
    incomeGroupMap,
    DatasetChartRecordDimensions,
    REAL_FM_INCOME_GROUPS,
} from "./types.js"
import { EXPLORERS_ROUTE_FOLDER } from "@ourworldindata/explorer"
import {
    GRAPHER_ROUTE_FOLDER,
    GrapherState,
    legacyToOwidTableAndDimensions,
} from "@ourworldindata/grapher"
import * as db from "../../../db/db.js"

const countriesWithVariantNames = new Set(
    countries
        .filter((country) => country.variantNames?.length || country.shortName)
        .map((country) => country.name)
)

export const processAvailableEntities = (
    availableEntities: string[] | null
) => {
    if (!availableEntities) return []

    // Algolia is a bit weird with synonyms:
    // If we have a synonym "USA" -> "United States", and we search for "USA",
    // then it seems that Algolia can only find that within `availableEntities`
    // if "USA" is within the first 100-or-so entries of the array.
    // So, the easy solution is to sort the entities to ensure that countries
    // with variant names are at the top.
    // Also, entities containing a hyphen like "low-income countries" can also
    // only be found if they're within the first 100-or-so entries.
    // - @marcelgerber, 2024-03-25
    return _.orderBy(
        availableEntities,
        [
            (entityName) =>
                countriesWithVariantNames.has(
                    removeTrailingParenthetical(entityName)
                ),
            (entityName) => entityName.includes("-"),
            (entityName) => entityName,
        ],
        ["desc", "desc", "asc"]
    )
}

// Algolia rejects records larger than 20,000 bytes. We aim for a slightly lower
// target to leave headroom for any size differences between our serialization
// and Algolia's. Records exceeding this are almost always blown up by a very
// long `availableEntities` array (e.g. the "fish-stocks" explorer), so we shrink that
// field — which is pre-sorted by priority in `processAvailableEntities` — until
// the record fits.
const ALGOLIA_TARGET_RECORD_BYTES = 19500

const checkByteLength = (value: unknown): number =>
    Buffer.byteLength(JSON.stringify(value), "utf8")

export function ensureRecordFitsAlgoliaLimit<T extends { objectID: string }>(
    record: T
): boolean {
    const size = checkByteLength(record)
    return size <= ALGOLIA_TARGET_RECORD_BYTES
}

export function shrinkRecordsToFitAlgoliaLimit<
    T extends { availableEntities: string[]; objectID: string },
>(records: T[]): T[] {
    return records.map(shrinkRecordToFitAlgoliaLimit)
}

function shrinkRecordToFitAlgoliaLimit<
    T extends { availableEntities: string[]; objectID: string },
>(record: T): T {
    const size = checkByteLength(record)
    if (size <= ALGOLIA_TARGET_RECORD_BYTES) return record

    const baseSize = checkByteLength({ ...record, availableEntities: [] })
    const entitiesBudget = ALGOLIA_TARGET_RECORD_BYTES - baseSize

    if (entitiesBudget <= 0) {
        console.warn(
            `Record ${record.objectID} exceeds Algolia size limit (${size} bytes) even with availableEntities removed (${baseSize} bytes). Algolia may reject it.`
        )
        return { ...record, availableEntities: [] }
    }

    const truncated: string[] = []
    // Account for surrounding `[]`
    let runningSize = 2
    for (const entity of record.availableEntities) {
        const entrySize =
            checkByteLength(entity) + (truncated.length > 0 ? 1 : 0) // comma
        if (runningSize + entrySize > entitiesBudget) break
        truncated.push(entity)
        runningSize += entrySize
    }

    console.warn(
        `Record ${record.objectID} exceeded Algolia size limit (${size} bytes); kept ${truncated.length}/${record.availableEntities.length} availableEntities to fit.`
    )

    return { ...record, availableEntities: truncated }
}

export const parseJsonStringArray = (
    raw: string | null | undefined
): string[] => {
    if (!raw) return []
    const parsed = JSON.parse(raw) as Array<string | null>
    return parsed.filter((item): item is string => !!item)
}

export const uniqNonEmptyStrings = (
    values: Array<string | string[] | null | undefined>
): string[] => {
    const flattened = values.flatMap((value) => value ?? [])
    return _.uniq(flattened.filter((value): value is string => !!value))
}

/**
 * Scale records' positive scores to be between two numbers.
 */
export function scaleRecordScores<T extends { score: number }>(
    records: T[],
    range: [number, number]
): T[] {
    const scores = records.map((r) => r.score)
    const [min, max] = range
    const maxScore = Math.max(...scores)
    return records.map((record): T => {
        // For ExplorerView records, we want to keep negative scores,
        // because they're intentionally downranked as near-duplicates of existing views
        if (record.score < 0) return record
        // A value between 0 and 1
        const normalized = record.score / maxScore
        const scaled = Math.round(normalized * (max - min) + min)
        return {
            ...record,
            score: scaled,
        }
    })
}

function createRecordUrl(record: ChartRecord) {
    return Url.fromURL(
        urljoin(
            BAKED_BASE_URL,
            record.type === ChartRecordType.ExplorerView
                ? EXPLORERS_ROUTE_FOLDER
                : GRAPHER_ROUTE_FOLDER,
            record.slug,
            record.queryParams ?? ""
        )
    )
}

function findMatchingRecordByPathnameAndQueryParams(
    records: ChartRecord[],
    featuredMetric: DbPlainFeaturedMetricWithParentTagName
) {
    const fmUrl = Url.fromURL(featuredMetric.url)
    return records.find((record) => {
        const recordUrl = createRecordUrl(record)
        if (fmUrl.pathname !== recordUrl.pathname) return false
        return fmUrl.areQueryParamsEqual(recordUrl)
    })
}

/** The lowest score a non-negative record is scaled to */
export const MIN_SCALED_RECORD_SCORE = 1000
export const MAX_NON_FM_RECORD_SCORE = 10000

/**
 * Unified score formula for all record types (charts, multi-dim views, explorer views).
 * Pageviews are the dominant signal — for most records they're far larger than
 * the related-articles term, so ranking is effectively pageview-driven. The
 * related-articles term adds a modest editorial bump that mainly matters at the
 * low-traffic end.
 */
export const computeRecordScore = (
    numRelatedArticles: number,
    views_7d: number
): number => numRelatedArticles * 500 + views_7d

/**
 * All featured metrics start at a score of 11000, which places them above all
 * other records in the `explorer-views-and-charts` index. The score is then
 * adjusted based on the ranking of the featured metric.
 *
 * If there are 3 FMs in the group, rank 1 gets 11000-1=10999, rank 2 gets
 * 11000-2=10998, etc. This ensures that the score of the top FMs only depends
 * on the FM's ranking, regardless of group size. We can then sort by
 * desc(score) in Algolia and FMs will show up according to their rank.
 */
function calculateFeaturedMetricScore(
    featuredMetric: DbPlainFeaturedMetricWithParentTagName
): number {
    return MAX_NON_FM_RECORD_SCORE + 1000 - featuredMetric.ranking
}

/**
 * FeaturedMetricIncomeGroup.Low -> { name: 'OWID_LIC', members: ["AFG", "BFA", "BDI", etc..] }
 */
function getCorrespondingIncomeGroup(
    incomeGroupName: Exclude<
        FeaturedMetricIncomeGroup,
        FeaturedMetricIncomeGroup.Default
    >
) {
    const owidIncomeGroupName = incomeGroupMap[incomeGroupName]
    const countriesByIncomeGroup = incomeGroupsByCode()
    return countriesByIncomeGroup[owidIncomeGroupName]
}

/**
 * If an FM is assigned to the "low" income group, we filter the record's available entities
 * to only include countries in that income group.
 */
function filterAvailableEntities(
    featuredMetric: DbPlainFeaturedMetricWithParentTagName,
    availableEntities: string[]
): string[] {
    if (featuredMetric.incomeGroup === FeaturedMetricIncomeGroup.Default)
        return availableEntities

    const owidIncomeGroup = getCorrespondingIncomeGroup(
        featuredMetric.incomeGroup
    )

    const filteredEntities = availableEntities.filter((entity) => {
        const country = countriesByName()[entity]
        if (!country) return false
        return owidIncomeGroup.members.includes(country.code)
    })

    return filteredEntities
}

function generateObjectID(
    featuredMetric: DbPlainFeaturedMetricWithParentTagName,
    correspondingRecord: ChartRecord
): string {
    return `${correspondingRecord.objectID}-fm-${featuredMetric.incomeGroup}-${slugify(featuredMetric.parentTagName)}`
}

/**
 * Expands the array with FMs copied from the `default` group
 * for every income group that currently has zero FMs.
 *
 * 1. Copies keep the same `ranking`, `url`, `parentTagName`, etc.
 * 2. The original `default` FMs are removed from the result –
 *    they are never pushed to Algolia.
 */
function expandDefaultFeaturedMetrics(
    fms: DbPlainFeaturedMetricWithParentTagName[]
): ExpandedFeaturedMetric[] {
    const byTag = R.groupBy(fms, (fm) => fm.parentTagName)
    const expanded: ExpandedFeaturedMetric[] = fms.map((fm) => ({
        ...fm,
        // Confusing, because there are `default` FMs in this array currently,
        // but we filter them out once they're expanded.
        isIncomeGroupSpecificFM: true,
    }))

    for (const [_, featuredMetricsForTag] of Object.entries(byTag)) {
        const defaults = featuredMetricsForTag.filter(
            (fm) => fm.incomeGroup === FeaturedMetricIncomeGroup.Default
        )
        // If there are no defaults for this tag, there's nothing to expand
        if (defaults.length === 0) continue

        const presentGroups = new Set(
            featuredMetricsForTag
                .filter(
                    (fm) => fm.incomeGroup !== FeaturedMetricIncomeGroup.Default
                )
                .map((fm) => fm.incomeGroup)
        )

        for (const group of REAL_FM_INCOME_GROUPS) {
            if (presentGroups.has(group)) continue

            for (const fm of defaults) {
                expanded.push({
                    ...fm,
                    incomeGroup: group,
                    isIncomeGroupSpecificFM: false,
                })
            }
        }
    }

    // Drop the defaults. We only want income-group copies
    return expanded.filter(
        (fm) => fm.incomeGroup !== FeaturedMetricIncomeGroup.Default
    )
}

export interface FeaturedMetricFailure {
    url: string
}

export interface FeaturedMetricRecordsResult {
    records: ChartRecord[]
    failures: FeaturedMetricFailure[]
    /** Each FM record's rank among its topic's featured metrics, by objectID */
    rankings: Map<string, number>
}

export async function createFeaturedMetricRecords(
    trx: KnexReadonlyTransaction,
    records: ChartRecord[]
): Promise<FeaturedMetricRecordsResult> {
    const featuredMetricsWithParentTagName =
        await getFeaturedMetricsByParentTagName(trx).then((fms) =>
            Object.values(fms).flat()
        )

    const expandedFeaturedMetrics = expandDefaultFeaturedMetrics(
        featuredMetricsWithParentTagName
    )

    const featuredMetricRecords: ChartRecord[] = []
    const failures: FeaturedMetricFailure[] = []
    const rankings = new Map<string, number>()

    for (const featuredMetric of expandedFeaturedMetrics) {
        const correspondingRecord = findMatchingRecordByPathnameAndQueryParams(
            records,
            featuredMetric
        )
        if (!correspondingRecord) {
            console.error(
                `Featured metric "${featuredMetric.url}" not found in records`
            )
            failures.push({
                url: featuredMetric.url,
            })
            continue
        }

        const score = calculateFeaturedMetricScore(featuredMetric)

        const availableEntities = filterAvailableEntities(
            featuredMetric,
            correspondingRecord.availableEntities
        )

        const objectID = generateObjectID(featuredMetric, correspondingRecord)
        rankings.set(objectID, featuredMetric.ranking)

        featuredMetricRecords.push({
            ...correspondingRecord,
            isIncomeGroupSpecificFM: featuredMetric.isIncomeGroupSpecificFM,
            isFM: true,
            tags: [featuredMetric.parentTagName],
            objectID,
            availableEntities,
            originalAvailableEntities: correspondingRecord.availableEntities,
            score,
        })
    }

    return { records: featuredMetricRecords, failures, rankings }
}

export function maybeAddChangeInPrefix(
    title?: string,
    shouldAddChangeInPrefix?: boolean
): string {
    if (!title) return ""
    return shouldAddChangeInPrefix
        ? "Change in " + lowerCaseFirstLetterUnlessAbbreviation(title)
        : title
}

export const EMPTY_DATASET_CHART_RECORD_DIMENSIONS: DatasetChartRecordDimensions =
    {
        datasetNamespaces: [],
        datasetVersions: [],
        datasetProducts: [],
        datasetProducers: [],
    }

/**
 * The route-folder a featured metric lives under, used to disambiguate keys
 * since graphers/multi-dims and explorers can share the same slug.
 * Charts and multi-dim views both live under /grapher/ and share a slug
 * namespace, so a single "grapher" source covers both.
 */
export type FeaturedMetricSource = "grapher" | "explorer"

/**
 * Builds a canonical key for FM lookup from a source, slug and optional query
 * params. Params are sorted alphabetically so that order differences don't
 * matter. The source disambiguates records that share a slug across
 * /grapher/ and /explorers/.
 */
export function makeFeaturedMetricKey(
    source: FeaturedMetricSource,
    slug: string,
    queryParams?: string | null
): string {
    const base = `${source}:${slug}`
    if (!queryParams) return base
    const params = new URLSearchParams(queryParams.replace(/^\?/, ""))
    params.sort()
    return `${base}?${params.toString()}`
}

/**
 * Returns a set of FM keys (source + slug + sorted query params) for all
 * featured metrics. This is used to give a scoring bonus to records whose
 * specific chart/explorer/multi-dim view is editorially featured.
 */
export async function getFeaturedMetricSlugs(
    trx: KnexReadonlyTransaction
): Promise<Set<string>> {
    const rows = await knexRaw<{ url: string }>(
        trx,
        `SELECT DISTINCT url FROM featured_metrics`
    )
    const keys = new Set<string>()
    for (const row of rows) {
        const url = Url.fromURL(row.url)
        if (!url.slug || (!url.isExplorer && !url.isGrapher)) continue
        const source = url.isExplorer ? "explorer" : "grapher"
        keys.add(makeFeaturedMetricKey(source, url.slug, url.queryStr))
    }
    return keys
}

const FM_SOURCE_BONUS = 500

/**
 * Adds a fixed post-scaling bonus to non-FM records whose specific view
 * is a featured metric. Applied after normalization so the bonus has a
 * consistent, predictable effect regardless of the raw score distribution.
 * Capped at MAX_NON_FM_RECORD_SCORE to stay within the normal range.
 */
export function applyFMSourceBonus(
    records: ChartRecord[],
    fmSlugs: Set<string>
): ChartRecord[] {
    if (fmSlugs.size === 0) return records

    return records.map((record) => {
        if (record.isFM) return record
        const source: FeaturedMetricSource =
            record.type === ChartRecordType.ExplorerView
                ? "explorer"
                : "grapher"
        const key = makeFeaturedMetricKey(
            source,
            record.slug,
            record.queryParams
        )
        if (fmSlugs.has(key)) {
            return {
                ...record,
                score: Math.min(
                    record.score + FM_SOURCE_BONUS,
                    MAX_NON_FM_RECORD_SCORE
                ),
            }
        }
        return record
    })
}

const BOOSTED_FM_SCORE = MAX_NON_FM_RECORD_SCORE - 500

/**
 * Returns the set of featured metric URLs that have boostInSearch enabled.
 */
export async function getBoostedFeaturedMetricUrls(
    trx: db.KnexReadonlyTransaction
): Promise<Set<string>> {
    const rows = await db.knexRaw<{ url: string }>(
        trx,
        `SELECT DISTINCT url FROM featured_metrics WHERE boostInSearch = 1`
    )
    return new Set(rows.map((r) => r.url))
}

/**
 * Whether a record is the original (non-FM) chart of a boosted featured
 * metric. Shared by the Algolia and turbopuffer indexers.
 */
export function makeIsBoostedRecord(
    boostedUrls: Set<string>
): (record: ChartRecord) => boolean {
    // Pre-parse the boosted URLs for efficient matching
    const parsedBoostedUrls = [...boostedUrls].map((u) => Url.fromURL(u))
    return (record) => {
        if (record.isFM || parsedBoostedUrls.length === 0) return false
        const recordUrl = createRecordUrl(record)
        return parsedBoostedUrls.some(
            (fmUrl) =>
                fmUrl.pathname === recordUrl.pathname &&
                fmUrl.areQueryParamsEqual(recordUrl)
        )
    }
}

/**
 * For each non-FM record whose URL matches a boosted featured metric,
 * boost its score if necessary. This should be called after scaling so
 * that it doesn't distort the score distribution for other records.
 */
export function applyFeaturedMetricBoosts(
    records: ChartRecord[],
    boostedUrls: Set<string>
): ChartRecord[] {
    if (boostedUrls.size === 0) return records
    const isBoosted = makeIsBoostedRecord(boostedUrls)
    return records.map((record) =>
        isBoosted(record)
            ? { ...record, score: Math.max(record.score, BOOSTED_FM_SCORE) }
            : record
    )
}

/** GrapherState for the config with a zero-row table built from each indicator's metadata */
export async function loadGrapherStateWithMetadata(
    config: GrapherInterface,
    loadIndicatorMetadata: IndicatorMetadataLoader
): Promise<GrapherState> {
    const grapherState = new GrapherState(config)
    const indicatorIds = _.uniq(
        excludeUndefined(
            grapherState.dimensions.map((dimension) => dimension.variableId)
        )
    )
    const metadataByIndicator = await Promise.all(
        indicatorIds.map((indicatorId) => loadIndicatorMetadata(indicatorId))
    )
    const dataByIndicatorId = new Map<
        number,
        OwidVariableDataMetadataDimensions
    >(
        metadataByIndicator.map((metadata) => [
            metadata.id,
            { data: { values: [], years: [], entities: [] }, metadata },
        ])
    )
    grapherState.inputTable = legacyToOwidTableAndDimensions(
        dataByIndicatorId,
        grapherState.dimensionConfigs,
        grapherState.selectedEntityColors
    )
    return grapherState
}
