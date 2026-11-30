import {
    GRAPHER_CHART_TYPES,
    GrapherChartType,
    GrapherTabName,
    GrapherInterface,
    GrapherVariant,
    GRAPHER_TAB_NAMES,
    GrapherChartOrMapType,
    type SvgTesterSuite,
    SVG_TESTER_PROGRESS_INTERVAL_MS,
    SVG_TESTER_VERIFY_RESULTS_FILENAME,
    type SvgTesterVerifyRunStatus,
    type SvgTesterVerifyErrorEntry,
    type SvgTesterVerifyRunSummary,
} from "@ourworldindata/types"
import {
    Bounds,
    MultipleOwidVariableDataDimensionsMap,
    OwidVariableMixedData,
    OwidVariableWithSourceAndDimension,
    TESTING_ONLY_disable_guid,
    excludeUndefined,
} from "@ourworldindata/utils"
import fs, { stat } from "fs-extra"
import path from "path"
import { Tinypool } from "tinypool"
import { execFileSync } from "child_process"
import { getVariableData } from "../../db/model/Variable.js"
import { assertValidGrapherConfig } from "../../db/grapherConfigValidation.js"

import * as _ from "lodash-es"
import { getHeapStatistics } from "v8"
import { queryStringsByChartType } from "./chart-configurations.js"
import * as d3 from "d3-dsv"
import {
    Grapher,
    GrapherProgrammaticInterface,
    legacyToOwidTableAndDimensions,
    migrateGrapherConfigToLatestVersion,
    GrapherState,
    GRAPHER_THUMBNAIL_WIDTH,
    GRAPHER_THUMBNAIL_HEIGHT,
    mapGrapherTabNameToQueryParam,
} from "@ourworldindata/grapher"
import { hashMd5 } from "../../serverUtils/hash.js"
import { SVG_TESTER_REPO_PATH } from "../../settings/serverSettings.js"
import { BAKED_GRAPHER_URL } from "../../settings/clientSettings.mjs"
import { runInAction } from "mobx"
import * as R from "remeda"
import ReactDOMServer from "react-dom/server"
import pMap from "p-map"

export type SvgRenderVariant = "default" | "thumbnail" | "mobile"

/** Which tabs to render per chart, where primaryChart is the tab of the first chart type */
export const SVG_TESTER_TAB_SELECTIONS = [
    "default",
    "primaryChart",
    "all",
] as const
export type SvgTesterTabSelection = (typeof SVG_TESTER_TAB_SELECTIONS)[number]

const PHONE_WIDTH_PX = 360
const ARTICLE_GUTTER_PX = 16
const ARTICLE_CHART_HEIGHT_PX = 575
/** Median height a live chart's controls row, timeline and taller footer take from the plot */
const LIVE_CHART_CONTROLS_HEIGHT_PX = 110
const PHONE_CHART_BOUNDS = new Bounds(
    0,
    0,
    PHONE_WIDTH_PX - 2 * ARTICLE_GUTTER_PX,
    ARTICLE_CHART_HEIGHT_PX - LIVE_CHART_CONTROLS_HEIGHT_PX
)

const SVG_RENDER_VARIANT_OPTIONS: Record<
    SvgRenderVariant,
    Partial<GrapherProgrammaticInterface>
> = {
    default: {},
    thumbnail: {
        staticBounds: new Bounds(
            0,
            0,
            GRAPHER_THUMBNAIL_WIDTH,
            GRAPHER_THUMBNAIL_HEIGHT
        ),
        variant: GrapherVariant.Thumbnail,
        baseFontSize: 14,
    },
    mobile: {
        bounds: PHONE_CHART_BOUNDS,
        staticBounds: PHONE_CHART_BOUNDS,
        isStaticLayoutResponsive: true,
    },
}

interface SvgTesterSuiteSettings {
    description: string
    configsSuite: SvgTesterSuite
    isManifestRequired: boolean
    shouldTestAllViews: boolean
    tabSelection: SvgTesterTabSelection
    renderVariant: SvgRenderVariant
}

export const SVG_TESTER_SUITE_SETTINGS: Record<
    SvgTesterSuite,
    SvgTesterSuiteSettings
> = {
    graphers: {
        description: "default Grapher views",
        configsSuite: "graphers",
        isManifestRequired: false,
        shouldTestAllViews: false,
        tabSelection: "default",
        renderVariant: "default",
    },
    "grapher-views": {
        description: "all views of a subset of Graphers",
        configsSuite: "graphers",
        isManifestRequired: true,
        shouldTestAllViews: true,
        tabSelection: "default",
        renderVariant: "default",
    },
    mdims: {
        description: "all multi-dim views",
        configsSuite: "mdims",
        isManifestRequired: false,
        shouldTestAllViews: false,
        tabSelection: "default",
        renderVariant: "default",
    },
    thumbnails: {
        description: "thumbnail versions (300x160) of the most-viewed Graphers",
        configsSuite: "graphers",
        isManifestRequired: true,
        shouldTestAllViews: false,
        tabSelection: "all",
        renderVariant: "thumbnail",
    },
    mobile: {
        description:
            "phone-width (328x465) renderings of the most-viewed Graphers",
        configsSuite: "graphers",
        isManifestRequired: true,
        shouldTestAllViews: false,
        tabSelection: "primaryChart",
        renderVariant: "mobile",
    },
}

export const TEST_SUITE_DESCRIPTION = `Test suite to run: ${Object.entries(
    SVG_TESTER_SUITE_SETTINGS
)
    .map(([suite, settings]) => `'${suite}' for ${settings.description}`)
    .join(", ")}.`

const CONFIG_EXTENSION = ".json"
const RESULTS_FILENAME = "results.csv"

interface SvgFilenameFragments {
    slug: string
    version: number
    width: number
    height: number
    queryStr?: string
}

// Combines a grapher slug, and potentially its query string, to _part_ of an export file
// name. It's called fileKey and not fileName because the actual export filename also includes
// other parts, like chart version and width/height.
export const grapherSlugToExportFileKey = (
    slug: string,
    queryStr: string | undefined,
    {
        shouldHashQueryStr = true,
        separator = "-",
    }: { shouldHashQueryStr?: boolean; separator?: string } = {}
): string => {
    const maybeHashedQueryStr = shouldHashQueryStr
        ? hashMd5(queryStr ?? "")
        : queryStr
    return `${slug}${queryStr ? `${separator}${maybeHashedQueryStr}` : ""}`
}

export function buildSvgOutFilename(
    fragments: SvgFilenameFragments,
    {
        shouldHashQueryStr = true,
        separator = "-",
    }: { shouldHashQueryStr?: boolean; separator?: string } = {}
): string {
    const { slug, version, width, height, queryStr = "" } = fragments
    const fileKey = grapherSlugToExportFileKey(slug, queryStr, {
        shouldHashQueryStr,
        separator,
    })
    return `${fileKey}_v${version}_${width}x${height}.svg`
}

export function initGrapherForSvgExport(
    jsonConfig: GrapherProgrammaticInterface,
    queryStr: string = ""
): Grapher {
    const grapher = new Grapher({
        grapherState: new GrapherState({
            bakedGrapherURL: BAKED_GRAPHER_URL,
            ...jsonConfig,
            queryStr,
        }),
    })
    runInAction(() => {
        grapher.grapherState.isExportingToSvgOrPng = true
        grapher.grapherState.shouldIncludeDetailsInStaticExport = false
    })
    return grapher
}

export function configPathFor(configsDir: string, viewId: string): string {
    return path.join(configsDir, `${viewId}${CONFIG_EXTENSION}`)
}

// Variable data is shared by every suite
export const VARIABLES_DIR = path.join(SVG_TESTER_REPO_PATH, "variables")

// Reading one config.json per chart is ~4,500 tiny reads for the graphers suite.
// Doing them serially costs half a second before a single svg is rendered; any
// concurrency at all removes that, so this is kept low enough not to sit on a
// few thousand open file descriptors.
const CONFIG_READ_CONCURRENCY = 32

export interface ChartWithQueryStr {
    viewId: string
    chartType: GrapherChartOrMapType
    queryStr?: string
}

interface VerifyResultOk {
    kind: "ok"
}

interface VerifyResultDifference {
    kind: "difference"
    difference: SvgDifference
}

interface VerifyResultError {
    kind: "error"
    viewId: string
    queryStr?: string
    error: Error
}

export type VerifyResult =
    | VerifyResultOk
    | VerifyResultDifference
    | VerifyResultError

const resultOk = (): VerifyResult => ({
    kind: "ok",
})

export const resultError = (
    viewId: string,
    error: Error,
    queryStr?: string
): VerifyResult => ({
    kind: "error",
    viewId,
    queryStr: queryStr || undefined,
    error,
})

// A single chart/view should render in well under a second; this is a generous
// safety margin so one stuck render can't hang the entire run indefinitely.
export const JOB_TIMEOUT_MS = 2 * 60 * 1000

// Each worker is a separate Node worker_thread with its own V8 isolate/heap -
// heap is not shared, so peak memory scales close to linearly with worker count
// regardless of how much of that concurrency is actually used. Swept 4/6/8/12 on
// a 300-chart sample under two different host-contention levels (see the
// verify-graphs PR description for both full tables) - 6 came out as the sweet
// spot both times: meaningfully less memory than 8 or 12, and equal-or-better
// wall-clock, not just a cheaper-but-slower tradeoff. Override via
// SVG_TESTER_MAX_WORKERS on memory-constrained hosts.
export const MAX_WORKERS = Number(process.env.SVG_TESTER_MAX_WORKERS) || 6

// Each worker loads this very module and runs one of its exported functions by
// name. It does so through a dynamic import(), so tsx has to hook into the
// ESM loader (`--import`) rather than just require().
export function createWorkerPool(
    options: { maxThreads?: number; isolateWorkers?: boolean } = {}
): Tinypool {
    const maxThreads = options.maxThreads ?? MAX_WORKERS
    return new Tinypool({
        filename: __filename,
        minThreads: Math.min(2, maxThreads),
        maxThreads,
        isolateWorkers: options.isolateWorkers,
        execArgv: ["--import", "tsx"],
    })
}

const resultDifference = (difference: SvgDifference): VerifyResult => ({
    kind: "difference",
    difference: difference,
})

type SvgRenderPerformance = {
    durationReceiveData: number
    durationTotal: number
    heapUsed: number
    totalDataFileSize: number
}

export type SvgRecord = {
    viewId: string
    chartType: GrapherTabName | undefined
    queryStr?: string
    resolvedQueryStr?: string // The query string after resolving placeholders like <firstSeries>
    md5: string
    svgFilename: string
    performance?: SvgRenderPerformance
}

interface SvgDifference {
    viewId: string
    queryStr?: string
    chartType: GrapherTabName | undefined
    svgFilename: string
}

interface JobDirectory {
    viewId: string
    configPath: string
    /** Standalone charts are published; the config of a multi-dim view says for itself */
    isPublished?: boolean
}

interface JobConfigAndData {
    config: GrapherInterface
    variableData: MultipleOwidVariableDataDimensionsMap
    totalDataFileSize: number
}

/** Seconds under a minute, whole minutes above it. */
function formatDuration(ms: number): string {
    const seconds = Math.round(ms / 1000)
    if (seconds < 60) return `${seconds}s`
    return `${Math.round(seconds / 60)}m`
}

async function verifySvg(
    preparedNewSvg: string,
    newSvgRecord: SvgRecord,
    referenceSvgRecord: SvgRecord,
    referenceSvgsPath: string
): Promise<VerifyResult> {
    if (newSvgRecord.md5 === referenceSvgRecord.md5) {
        // if the md5 hash is unchanged then there is no difference
        return resultOk()
    }

    // The stored reference .svg file is the output of prepareSvgForComparison,
    // same as `preparedNewSvg` - that's what wrote it in the first place
    // (renderSvgAndSave / commit_differences) - so the two compare byte for
    // byte.
    const preparedReferenceSvg = await loadReferenceSvg(
        referenceSvgsPath,
        referenceSvgRecord
    )

    if (preparedNewSvg === preparedReferenceSvg) {
        // Same bytes, different md5 - results.csv has drifted from the references
        console.warn(
            `${newSvgRecord.viewId}: md5 differs but the svg is identical, run 'make svgtest.md5s'`
        )
        return resultOk()
    }
    return resultDifference({
        viewId: newSvgRecord.viewId,
        queryStr: newSvgRecord.resolvedQueryStr ?? newSvgRecord.queryStr,
        chartType: newSvgRecord.chartType,
        svgFilename: newSvgRecord.svgFilename,
    })
}

export async function selectChartIdsToProcess(
    configsDir: string,
    options: {
        viewIds?: string[]
        chartTypes?: GrapherChartType[]
        randomCount?: number
    }
): Promise<string[]> {
    let validViewIds = await findValidViewIds(configsDir, options)

    if (options.randomCount !== undefined) {
        validViewIds = R.sample(validViewIds, options.randomCount)
    }

    return _.sortBy(validViewIds)
}

// Get available tabs from a grapher config
// Returns tabs that should be tested (excludes table tab)
function getAvailableTabsFromConfig(
    config: GrapherInterface
): GrapherChartOrMapType[] {
    const tabs: GrapherChartOrMapType[] = []

    // Add map tab if available
    if (config.hasMapTab) {
        tabs.push(GRAPHER_TAB_NAMES.WorldMap)
    }

    // Add chart types (or default to LineChart and DiscreteBar if none specified)
    const chartTypes =
        config.chartTypes && config.chartTypes.length > 0
            ? config.chartTypes
            : [GRAPHER_CHART_TYPES.LineChart, GRAPHER_CHART_TYPES.DiscreteBar]

    tabs.push(...chartTypes)

    return tabs
}

export async function findChartViewsToGenerate(
    configsDir: string,
    viewIds: string[],
    options: {
        queryStr?: string
        shouldTestAllViews?: boolean
        tabSelection?: SvgTesterTabSelection
    }
): Promise<ChartWithQueryStr[]> {
    // pMap keeps the input order, so the job list stays deterministic
    const chartsPerView = await pMap(
        viewIds,
        async (viewId): Promise<ChartWithQueryStr[]> => {
            const grapherConfig = await parseGrapherConfig(viewId, {
                configsDir,
            })

            const chartType =
                grapherConfig.chartTypes?.[0] ?? GRAPHER_CHART_TYPES.LineChart

            if (options.tabSelection === "all") {
                return getAvailableTabsFromConfig(grapherConfig).map((tab) => ({
                    viewId,
                    chartType: tab,
                    queryStr: `tab=${mapGrapherTabNameToQueryParam(tab)}`,
                }))
            }

            // An empty chartTypes means a map-only chart, which keeps its default tab
            const hasChartTab = grapherConfig.chartTypes?.length !== 0
            if (options.tabSelection === "primaryChart" && hasChartTab) {
                return [
                    {
                        viewId,
                        chartType,
                        queryStr: `tab=${mapGrapherTabNameToQueryParam(chartType)}`,
                    },
                ]
            }

            // Existing behavior for shouldTestAllViews and queryStr
            const queryStrings = options.shouldTestAllViews
                ? queryStringsByChartType[chartType]
                : options.queryStr
                  ? [options.queryStr]
                  : [undefined]

            return queryStrings.map((queryStr) => ({
                viewId,
                chartType,
                queryStr,
            }))
        },
        { concurrency: CONFIG_READ_CONCURRENCY }
    )

    return chartsPerView.flat()
}

async function findValidViewIds(
    configsDir: string,
    {
        viewIds = [],
        chartTypes = [],
    }: {
        viewIds?: string[]
        chartTypes?: GrapherChartType[]
    }
): Promise<string[]> {
    const validChartIds: string[] = []

    // If nothing is specified, take every config in the folder
    if (viewIds.length === 0 && chartTypes.length === 0)
        return listViewIds(configsDir)

    // If grapher ids were given check which ones exist and filter to those
    // -> if by doing so we drop some, warn the user
    if (viewIds.length > 0) {
        const validatedChartIds = viewIds.filter((viewId) =>
            fs.existsSync(configPathFor(configsDir, viewId))
        )
        validChartIds.push(...validatedChartIds)
        if (validChartIds.length < viewIds.length) {
            const invalidChartIds = _.difference(viewIds, validatedChartIds)
            console.warn(
                `${viewIds.length} view ids were given but only ${validChartIds.length} had a config. Missing ids: ${invalidChartIds}`
            )
        }
    }

    // If chart types are given, read every config and keep the ones that match
    if (chartTypes.length > 0) {
        for (const viewId of await listViewIds(configsDir)) {
            const grapherConfig = await parseGrapherConfig(viewId, {
                configsDir,
            })
            const chartType =
                grapherConfig.chartTypes?.[0] ?? GRAPHER_CHART_TYPES.LineChart
            if (chartTypes.includes(chartType)) validChartIds.push(viewId)
        }
    }

    return validChartIds
}

async function listViewIds(configsDir: string): Promise<string[]> {
    const filenames = await fs.readdir(configsDir)
    return filenames
        .filter((filename) => filename.endsWith(CONFIG_EXTENSION))
        .map((filename) => filename.slice(0, -CONFIG_EXTENSION.length))
}

async function parseGrapherConfig(
    viewId: string,
    { configsDir }: { configsDir: string }
): Promise<GrapherInterface> {
    return fs.readJson(configPathFor(configsDir, viewId))
}

// Not fs.writeJson: that appends a final newline, which would rewrite every
// dumped file in the svgs repo on the next refresh and shift totalDataFileSize
// for every chart.
async function writeToFile(data: unknown, filename: string) {
    const json = JSON.stringify(data, null, 2)
    await fs.writeFile(filename, json)
}

// Charts are dumped concurrently and share variables, so the same id is asked
// for many times over. Keyed by the in-flight promise rather than by "does the
// file exist yet" so two concurrent charts can't both start writing it.
const variableWrites = new Map<number, Promise<void>>()

async function writeVariableDataAndMetadataFiles(
    variableIds: number[]
): Promise<void> {
    await fs.ensureDir(VARIABLES_DIR)

    const writeVariablePromises = variableIds.map((variableId) => {
        const inFlight = variableWrites.get(variableId)
        if (inFlight) return inFlight

        const write = (async () => {
            const variableData = await getVariableData(variableId)
            await writeToFile(
                variableData.data,
                path.join(VARIABLES_DIR, `${variableId}.data.json`)
            )
            await writeToFile(
                variableData.metadata,
                path.join(VARIABLES_DIR, `${variableId}.metadata.json`)
            )
        })().catch((error) => {
            // Don't let one transient failure poison every other chart that
            // uses this variable - the next one to ask for it retries.
            variableWrites.delete(variableId)
            throw error
        })

        variableWrites.set(variableId, write)
        return write
    })

    await Promise.allSettled(writeVariablePromises)
}

export interface SaveGrapherSchemaAndDataJob {
    config: GrapherInterface
    id: string
    outDir: string
}
export async function saveGrapherSchemaAndData(
    jobDescription: SaveGrapherSchemaAndDataJob
): Promise<void> {
    const config = jobDescription.config
    const outDir = jobDescription.outDir
    await fs.ensureDir(outDir)
    const promise1 = writeToFile(
        config,
        configPathFor(outDir, jobDescription.id)
    )

    const grapher = initGrapherForSvgExport(config)
    const variableIds = excludeUndefined(
        grapher.grapherState.dimensions.map((d) => d.variableId)
    )

    await Promise.allSettled([
        promise1,
        writeVariableDataAndMetadataFiles(variableIds),
    ])
}

function resolveFocusPlaceholderInQueryString(
    queryStr: string | undefined,
    grapherState: GrapherState
): { focusedSeriesName?: string; resolvedQueryStr: string } {
    if (!queryStr) return { resolvedQueryStr: "" }

    const params = new URLSearchParams(queryStr)
    const focus = params.get("focus")

    // No focus param at all — nothing to resolve
    if (!focus) return { resolvedQueryStr: queryStr }

    // Explicit (non-placeholder) focus value — pass through as-is
    if (!focus.startsWith("<"))
        return { focusedSeriesName: focus, resolvedQueryStr: queryStr }

    // Placeholder: resolve <firstSeries> to actual series name
    const seriesName = grapherState.chartState.series[0]?.seriesName

    if (focus === "<firstSeries>" && seriesName) {
        const focusedSeriesName = seriesName
        params.set("focus", focusedSeriesName)
        return { focusedSeriesName, resolvedQueryStr: params.toString() }
    } else {
        params.delete("focus")
        return { resolvedQueryStr: params.toString() }
    }
}

// Grapher internals log warnings (e.g. about ambiguous table joins) without any
// hint of which chart triggered them, so tag every log line with the view being
// rendered. Safe because a pool worker only ever renders one view at a time.
let currentViewId: string | undefined
for (const method of ["log", "warn", "error"] as const) {
    const original = console[method].bind(console)
    console[method] = (...args: unknown[]): void =>
        currentViewId
            ? original(`${currentViewId}:`, ...args)
            : original(...args)
}

export async function renderSvg({
    dir,
    queryStr,
    variant = "default",
}: {
    dir: JobDirectory
    queryStr?: string
    variant?: SvgRenderVariant
}): Promise<[string, SvgRecord, string]> {
    currentViewId = dir.viewId
    const configAndData = await loadGrapherConfigAndData(dir.configPath)

    // Graphers sometimes need to generate ids (incrementing numbers). For this
    // they keep a stateful variable in clientutils. To minimize differences
    // between consecutive runs we reset this id here before every export
    TESTING_ONLY_disable_guid()

    const timeStart = Date.now()

    // Drop the focus param because it may contain a placeholder value
    // (the focused entity/column is manually added later)
    const queryStrWithoutFocus = new URLSearchParams(queryStr)
    queryStrWithoutFocus.delete("focus")

    const config: GrapherProgrammaticInterface = {
        ...configAndData.config,
        ...(dir.isPublished ? { isPublished: true } : {}),
        adminBaseUrl: "https://ourworldindata.org",
        bakedGrapherURL: "https://ourworldindata.org/grapher",
        ...SVG_RENDER_VARIANT_OPTIONS[variant],
    }

    const grapher = initGrapherForSvgExport(
        config,
        queryStrWithoutFocus.toString()
    )

    grapher.grapherState.inputTable = legacyToOwidTableAndDimensions(
        configAndData.variableData,
        grapher.grapherState.dimensionConfigs,
        grapher.grapherState.selectedEntityColors
    )

    // Resolve focus placeholders after the chart has data and series are available
    const { focusedSeriesName, resolvedQueryStr } =
        resolveFocusPlaceholderInQueryString(queryStr, grapher.grapherState)

    // Set the focused series if applicable
    if (focusedSeriesName !== undefined) {
        grapher.grapherState.focusArray.clearAllAndAdd(focusedSeriesName)
    }

    const { width, height } = grapher.grapherState.staticBounds
    const outFilename = buildSvgOutFilename(
        {
            slug: dir.viewId,
            version: configAndData.config.version ?? 0,
            width,
            height,
            queryStr: resolvedQueryStr,
        },
        { shouldHashQueryStr: true }
    )

    const durationReceiveData = Date.now() - timeStart

    const svg = await grapher.grapherState.generateStaticSvg(
        ReactDOMServer.renderToStaticMarkup
    )
    const durationTotal = Date.now() - timeStart

    // What gets hashed, written out and compared - callers take it from here
    // rather than re-deriving it from the raw svg.
    const preparedSvg = prepareSvgForComparison(svg)

    const svgRecord: SvgRecord = {
        viewId: dir.viewId,
        chartType: grapher.grapherState.activeTab,
        queryStr: queryStr ?? "",
        resolvedQueryStr,
        md5: hashMd5(preparedSvg),
        svgFilename: outFilename,
        performance: {
            durationReceiveData,
            durationTotal,
            // The heap size measurement is only accurate if the parent process is run with `--isolate`, otherwise the same
            // process is used for multiple graphs and the heap size accumulates
            heapUsed: getHeapStatistics().used_heap_size,
            totalDataFileSize: configAndData.totalDataFileSize,
        },
    }
    return Promise.resolve([svg, svgRecord, preparedSvg])
}

/** Guids are disabled in the SVG tester, so faceted charts render several clip
    paths named boundsClip-1, and every url(#boundsClip-1) would resolve to the
    first one. Give each clip path its own number and point every reference at
    the closest clip path defined before it. */
export function numberBoundsClipPaths(svg: string): string {
    let count = 0
    return svg.replace(/id="boundsClip-1"|url\(#boundsClip-1\)/g, (match) =>
        match.startsWith("id=")
            ? `id="boundsClip-${++count}"`
            : `url(#boundsClip-${count})`
    )
}

function prepareSvgForComparison(svg: string): string {
    return breakSvgTagsOntoLines(numberBoundsClipPaths(svg))
}

/**
 * React renders the whole svg onto a single line, and the line diff in the
 * admin needs lines to work with, so break it up one tag per line. Each `<text>`
 * element stays on one line: a line break inside it is whitespace that renders
 * as a space. `><` only ever occurs at a tag boundary because React escapes `>`
 * in text and in attributes.
 */
export function breakSvgTagsOntoLines(svg: string): string {
    return (
        svg
            .split(/(<text\b.*?<\/text>)/s)
            // split puts the captured text elements at the odd indexes
            .map((part, i) => (i % 2 ? part : part.replaceAll("><", ">\n<")))
            .filter(Boolean)
            .join("\n")
    )
}

export interface RenderSvgAndSaveJobDescription {
    dir: JobDirectory
    outDir: string
    queryStr?: string
    variant?: SvgRenderVariant
}
export async function renderSvgAndSave(
    jobDescription: RenderSvgAndSaveJobDescription
): Promise<SvgRecord> {
    const { dir, outDir, queryStr, variant = "default" } = jobDescription
    const [, svgRecord, preparedSvg] = await renderSvg({
        dir,
        queryStr,
        variant,
    })
    const outPath = path.join(outDir, svgRecord.svgFilename)
    await fs.writeFile(outPath, preparedSvg)
    return Promise.resolve(svgRecord)
}

async function loadReferenceSvg(
    referenceDir: string,
    referenceSvgRecord: SvgRecord
): Promise<string> {
    if (!referenceDir) throw "RefereneDir was empty in loadReferenceSvg"
    if (!referenceSvgRecord) throw "reference svg record was not defined"
    if (!referenceSvgRecord.svgFilename)
        throw "reference svg record.svgfilename was not defined"
    const referenceFilename = path.join(
        referenceDir,
        referenceSvgRecord.svgFilename
    )
    if (!fs.existsSync(referenceFilename))
        throw `Reference SVG does not exist ${referenceFilename}`
    const svg = await fs.readFile(referenceFilename, "utf-8")
    return svg
}

async function loadGrapherConfigAndData(
    configPath: string
): Promise<JobConfigAndData> {
    if (!fs.existsSync(configPath)) throw `Config does not exist ${configPath}`

    const rawConfig = (await fs.readJson(configPath)) as GrapherInterface
    const config = migrateGrapherConfigToLatestVersion(rawConfig)

    assertValidGrapherConfig(config)

    const variableIds = config.dimensions?.map((d) => d.variableId) ?? []
    const loadDataPromises = variableIds.map(async (variableId) => {
        const dataPath = path.join(VARIABLES_DIR, `${variableId}.data.json`)
        const metadataPath = path.join(
            VARIABLES_DIR,
            `${variableId}.metadata.json`
        )
        const dataFileSize = await stat(dataPath).then((stats) => stats.size)
        const data = (await fs.readJson(dataPath)) as OwidVariableMixedData
        const metadata = (await fs.readJson(
            metadataPath
        )) as OwidVariableWithSourceAndDimension
        return { data, metadata, dataFileSize }
    })

    const data = await Promise.all(loadDataPromises)

    const variableData = new Map(data.map((d) => [d.metadata.id, d]))
    const totalDataFileSize = _.sum(data.map((d) => d.dataFileSize))

    return { config, variableData, totalDataFileSize }
}

export async function parseReferenceCsv(
    referenceDir: string
): Promise<SvgRecord[]> {
    const pathname = path.join(referenceDir, RESULTS_FILENAME)
    const rawContent = await fs.readFile(pathname, "utf-8")
    return d3.csvParse(rawContent, (d) => ({
        viewId: d.viewId,
        chartType: d.chartType,
        queryStr: d.queryStr,
        resolvedQueryStr: d.resolvedQueryStr,
        md5: d.md5,
        svgFilename: d.svgFilename,
        performance: {
            durationReceiveData: parseInt(d.durationReceiveData ?? ""),
            durationTotal: parseInt(d.durationTotal ?? ""),
            heapUsed: parseInt(d.heapUsed ?? ""),
            totalDataFileSize: parseInt(d.totalDataFileSize ?? ""),
        },
    })) as SvgRecord[]
}

export async function writeReferenceCsv(
    outDir: string,
    svgRecords: SvgRecord[]
): Promise<void> {
    const resultsPath = path.join(outDir, RESULTS_FILENAME)
    const csvAsString = d3.csvFormat(
        svgRecords.map((record) => ({
            viewId: record.viewId,
            chartType: record.chartType,
            queryStr: record.queryStr,
            resolvedQueryStr: record.resolvedQueryStr,
            md5: record.md5,
            svgFilename: record.svgFilename,
            durationReceiveData: record.performance?.durationReceiveData,
            durationTotal: record.performance?.durationTotal,
            heapUsed: record.performance?.heapUsed,
            totalDataFileSize: record.performance?.totalDataFileSize,
        }))
    )
    fs.writeFileSync(resultsPath, csvAsString)
}

export interface RenderJobDescription {
    dir: JobDirectory
    referenceEntry: SvgRecord
    referenceDir: string
    outDir: string
    queryStr?: string
    variant?: SvgRenderVariant
    rmOnError?: boolean
}

export async function renderAndVerifySvg({
    dir,
    referenceEntry,
    referenceDir,
    outDir,
    queryStr,
    variant = "default",
    rmOnError,
}: RenderJobDescription): Promise<VerifyResult> {
    currentViewId = referenceEntry?.viewId
    try {
        if (!dir) throw "Dir was not defined"
        if (!referenceEntry) throw "ReferenceEntry was not defined"
        if (!referenceDir) throw "ReferenceDir was not defined"
        if (!outDir) throw "outdir was not defined"

        const [, svgRecord, preparedSvg] = await renderSvg({
            dir,
            queryStr,
            variant,
        })

        const validationResult = await verifySvg(
            preparedSvg,
            svgRecord,
            referenceEntry,
            referenceDir
        )
        // Differing svgs get written out so the admin report can diff them
        // against the reference
        if (validationResult.kind === "difference") {
            const pathFragments = path.parse(svgRecord.svgFilename)
            const outputPath = path.join(
                outDir,
                pathFragments.name + pathFragments.ext
            )
            await fs.writeFile(outputPath, preparedSvg)
        }
        return Promise.resolve(validationResult)
    } catch (err) {
        console.error("render failed", err)
        if (rmOnError) {
            const outPath = path.join(outDir, referenceEntry.svgFilename)
            await fs.unlink(outPath).catch(() => {
                /* ignore ENOENT */
            })
        }
        return Promise.resolve(
            resultError(
                referenceEntry.viewId,
                err as Error,
                referenceEntry.resolvedQueryStr || referenceEntry.queryStr
            )
        )
    }
}

// A timeout and a render crash both arrive through the same `.catch` in
// verify-graphs.ts, so the only thing distinguishing them is the error name
// tinypool gives an aborted task - and we only ever abort on a timeout. Errors
// crossing a worker boundary are structured clones rather than real Error
// instances, hence the defensive access.
function classifyVerifyError(error: Error): SvgTesterVerifyErrorEntry["kind"] {
    return error?.name === "AbortError" ? "timeout" : "render"
}

// Several failure paths in here `throw` a plain string rather than an Error, and
// errors crossing a worker boundary are structured clones, so `.message` is not
// something we can count on.
function verifyErrorMessage(error: Error): string {
    return String(error?.message ?? error)
}

export function summariseVerifyResults(
    validationResults: VerifyResult[],
    options: {
        suite: SvgTesterSuite
        startedAt: Date
        durationMs: number
        total?: number
        isRunning?: boolean
    }
): SvgTesterVerifyRunSummary {
    const differences = validationResults
        .filter((result) => result.kind === "difference")
        .map(({ difference }) => ({
            viewId: difference.viewId,
            // The default view has an empty query string; omit rather than
            // recording `""`.
            queryStr: difference.queryStr || undefined,
            chartType: difference.chartType,
            svgFilename: difference.svgFilename,
        }))

    const errors = validationResults
        .filter((result) => result.kind === "error")
        .map((result) => ({
            viewId: result.viewId,
            queryStr: result.queryStr,
            kind: classifyVerifyError(result.error),
            // The stack stays on stderr for the CI log; this file is a status
            // report, not a crash dump.
            message: verifyErrorMessage(result.error),
        }))

    // An errored suite is reported as errored even if it also found differences:
    // we can't claim to know what changed when part of the run didn't complete.
    const status: SvgTesterVerifyRunStatus = options.isRunning
        ? "running"
        : errors.length
          ? "error"
          : differences.length
            ? "differences"
            : "ok"

    return {
        suite: options.suite,
        status,
        startedAt: options.startedAt.toISOString(),
        updatedAt: new Date().toISOString(),
        durationMs: options.durationMs,
        grapherCommit: resolveCommit(),
        svgsCommit: resolveCommit(SVG_TESTER_REPO_PATH),
        counts: {
            total: options.total ?? validationResults.length,
            ok: validationResults.length - differences.length - errors.length,
            differences: differences.length,
            errors: errors.length,
        },
        differences,
        errors,
    }
}

// Write and rename rather than write in place: a running suite rewrites this file
// every few seconds and the admin polls it just as often, so a reader would
// otherwise catch a half-written file. Synchronously, because a run's last
// progress report and its final summary would otherwise interleave over the same
// temp file - each renaming what the other wrote, or leaving `running` on disk as
// the final word. Nothing else can run between these two calls.
export function writeVerifyResults(
    testSuiteDir: string,
    summary: SvgTesterVerifyRunSummary
): void {
    const outPath = path.join(testSuiteDir, SVG_TESTER_VERIFY_RESULTS_FILENAME)
    const tmpPath = `${outPath}.tmp`
    fs.writeFileSync(tmpPath, JSON.stringify(summary, null, 2) + "\n")
    fs.renameSync(tmpPath, outPath)
}

// Written before the first render so that the file's existence proves the suite
// started. If the process is killed before it can overwrite this - the `timeout`
// wrapper in svg-tester.sh, a cancelled Buildkite step, kill_stale_runs - the
// leftover "running" status is what tells the reader it died mid-run. Deliberately
// not a signal handler: `timeout` signals `yarn`, not the node process underneath
// it, and nothing can catch the SIGKILL that follows --kill-after anyway.
// The counts are zeroed placeholders and mean nothing until the run finishes.
export function writeVerifyRunStarted(
    testSuiteDir: string,
    suite: SvgTesterSuite,
    startedAt: Date
): void {
    writeVerifyResults(testSuiteDir, {
        suite,
        status: "running",
        startedAt: startedAt.toISOString(),
        updatedAt: startedAt.toISOString(),
        durationMs: 0,
        grapherCommit: resolveCommit(),
        svgsCommit: resolveCommit(SVG_TESTER_REPO_PATH),
        counts: { total: 0, ok: 0, differences: 0, errors: 0 },
        differences: [],
        errors: [],
    })
}

// For failures that happen before or around the run itself (missing directories,
// an unreadable reference CSV, the job-count sanity check) rather than for a
// single chart. Without this, such a run leaves no results file at all and is
// indistinguishable from a suite that was never started.
export function writeVerifyRunFailure(
    testSuiteDir: string,
    suite: SvgTesterSuite,
    error: unknown
): void {
    const startedAt = new Date()
    writeVerifyResults(testSuiteDir, {
        suite,
        status: "error",
        startedAt: startedAt.toISOString(),
        updatedAt: startedAt.toISOString(),
        durationMs: 0,
        grapherCommit: resolveCommit(),
        svgsCommit: resolveCommit(SVG_TESTER_REPO_PATH),
        counts: { total: 0, ok: 0, differences: 0, errors: 1 },
        differences: [],
        errors: [
            {
                viewId: "",
                kind: "render",
                message: String(error instanceof Error ? error.message : error),
            },
        ],
    })
}

// Cached because a running suite summarises itself every few seconds and neither
// checkout can move under us mid-run.
const commitCache = new Map<string, string | null>()

// Best-effort: in CI the commit is handed to us, locally we ask git, and if
// neither works the field is null rather than the run failing over provenance.
function resolveCommit(cwd?: string): string | null {
    const cached = commitCache.get(cwd ?? "")
    if (cached !== undefined) return cached

    const commit = readCommit(cwd)
    commitCache.set(cwd ?? "", commit)
    return commit
}

function readCommit(cwd?: string): string | null {
    if (!cwd && process.env.BUILDKITE_COMMIT)
        return process.env.BUILDKITE_COMMIT
    try {
        return execFileSync("git", ["rev-parse", "HEAD"], {
            cwd,
            encoding: "utf-8",
        }).trim()
    } catch {
        return null
    }
}

/** How often the run reports progress */
const PROGRESS_INTERVAL_MS = 30 * 1000

/**
 * Periodic progress while a suite runs, shared by verify and export. Verify
 * passes each result so the line can break the tally down by outcome; export
 * has no outcomes to report and just counts jobs off. `onTick` reports the same
 * progress somewhere other than the log - the results file, for verify - on its
 * own cadence, because a reader wants it far more often than a CI log does.
 */
export function startProgress(
    suite: SvgTesterSuite,
    total: number,
    pool: Pick<Tinypool, "queueSize">,
    options: { withOutcomes?: boolean; onTick?: () => void } = {}
): { recordResult: (result?: VerifyResult) => void; stop: () => void } {
    const startedAt = Date.now()
    const counts = { done: 0, ok: 0, differences: 0, errors: 0 }

    const timer = setInterval(() => {
        const parts = [`${counts.done}/${total}`]
        if (options.withOutcomes)
            parts.push(
                `${counts.ok} ok`,
                `${counts.differences} differ`,
                `${counts.errors} errored`
            )
        parts.push(
            // Tasks are either done, queued, or running on a worker
            `${total - counts.done - pool.queueSize} busy`,
            formatDuration(Date.now() - startedAt)
        )
        console.log(`${suite}: ${parts.join(" · ")}`)
    }, PROGRESS_INTERVAL_MS)

    const { onTick } = options
    const tickTimer = onTick
        ? setInterval(() => {
              // A failed progress report is not the run's problem, and an
              // uncaught throw in here would take the whole run down with it.
              try {
                  onTick()
              } catch (error) {
                  console.warn(`${suite}: progress report failed`, error)
              }
          }, SVG_TESTER_PROGRESS_INTERVAL_MS)
        : undefined

    // Never hold the process open on our account
    timer.unref?.()
    tickTimer?.unref?.()

    return {
        recordResult: (result?: VerifyResult) => {
            counts.done += 1
            if (!result) return
            if (result.kind === "ok") counts.ok += 1
            else if (result.kind === "difference") counts.differences += 1
            else counts.errors += 1
        },
        stop: () => {
            clearInterval(timer)
            if (tickTimer) clearInterval(tickTimer)
        },
    }
}

const EXIT_CODE_DIFFERENCES = 2
const EXIT_CODE_ERROR = 1

export function verifyExitCode(summary: SvgTesterVerifyRunSummary): number {
    if (summary.counts.errors > 0) return EXIT_CODE_ERROR
    if (summary.counts.differences > 0) return EXIT_CODE_DIFFERENCES
    return 0
}

/** Opening line for both scripts: what is about to run, and over how many views. */
export function logRunStart(
    suite: SvgTesterSuite,
    verb: string,
    count: number,
    manifestName?: string
): void {
    const parts = [`${verb} ${count} svg${count === 1 ? "" : "s"}`]
    if (manifestName) parts.push(`manifest ${manifestName}`)
    console.log(`${suite}: ${parts.join(" · ")}`)
}

export function logExportSummary(
    suite: SvgTesterSuite,
    count: number,
    durationMs: number
): void {
    console.log(`${suite}: ${count} exported in ${formatDuration(durationMs)}`)
}

/**
 * The run's closing line. Which views differed is not repeated here - the admin
 * report, verify-results.json and the differences/ directory all have it, in
 * more useful form than a list of slugs.
 */
export function logVerifySummary(summary: SvgTesterVerifyRunSummary): void {
    const { suite, counts } = summary
    const parts = [
        `${counts.total} verified in ${formatDuration(summary.durationMs)}`,
    ]
    if (counts.differences === 0 && counts.errors === 0) parts.push("all match")
    else {
        if (counts.differences) parts.push(`${counts.differences} differ`)
        if (counts.errors) parts.push(`${counts.errors} errored`)
    }
    console.log(`${suite}: ${parts.join(" · ")}`)
}

export interface GrapherViewsManifest {
    slugs: string[]
}

function configsDirForSuite(testSuite: SvgTesterSuite): string {
    const { configsSuite } = SVG_TESTER_SUITE_SETTINGS[testSuite]
    return path.join(SVG_TESTER_REPO_PATH, configsSuite, "configs")
}

// Load manifest from a specific path
async function loadManifestFromPath(
    manifestPath: string
): Promise<GrapherViewsManifest | null> {
    if (!fs.existsSync(manifestPath)) {
        return null
    }
    const manifest: GrapherViewsManifest = await fs.readJson(manifestPath)
    return manifest
}

// Load manifest with appropriate defaults for test suites that require it
// Returns the manifest view IDs and the configs directory to use
export async function loadManifestViewIds(
    testSuite: SvgTesterSuite,
    options: {
        targetViewIds?: string[]
        manifestName?: string
    }
): Promise<{
    viewIds: string[] | null
    configsDir: string
    manifestName?: string
}> {
    const testSuiteDir = path.join(SVG_TESTER_REPO_PATH, testSuite)
    const configsDir = configsDirForSuite(testSuite)

    if (SVG_TESTER_SUITE_SETTINGS[testSuite].isManifestRequired) {
        const defaultManifestName = "top.manifest.json"
        const manifestName = options.manifestName ?? defaultManifestName
        const manifestPath = path.join(testSuiteDir, manifestName)
        const manifest = await loadManifestFromPath(manifestPath)

        if (manifest) {
            // viewIds are explicitly provided
            if (options.targetViewIds) return { viewIds: null, configsDir }

            return { viewIds: manifest.slugs, configsDir, manifestName }
        } else {
            throw new Error(
                `No manifest found at ${manifestPath}. For ${testSuite}, you must either:\n` +
                    `  1. Provide a manifest file (default: top.manifest.json), or\n` +
                    `  2. Explicitly specify --viewIds to process specific charts`
            )
        }
    }

    // For other test suites, skip manifest if viewIds are explicitly provided
    if (options.targetViewIds) {
        return { viewIds: null, configsDir }
    }

    // For other test suites, only load manifest if explicitly provided
    if (options.manifestName) {
        const manifestPath = path.join(testSuiteDir, options.manifestName)
        const manifest = await loadManifestFromPath(manifestPath)

        if (manifest) {
            return {
                viewIds: manifest.slugs,
                configsDir,
                manifestName: options.manifestName,
            }
        } else {
            console.warn(`Warning: Manifest not found at ${manifestPath}`)
        }
    }

    // Default: no manifest, every chart in the suite's configs directory
    return { viewIds: null, configsDir }
}
