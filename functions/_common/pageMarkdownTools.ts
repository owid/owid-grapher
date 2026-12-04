import * as _ from "lodash-es"
import {
    OwidColumnDef,
    SERVER_SIDE_DOWNLOAD_HELP_TEXT,
    checkIsVeryShortUnit,
    makeDownloadCodeExamples,
    stripDetailOnDemandLinks,
} from "@ourworldindata/utils"
import type { CoreColumn } from "@ourworldindata/core-table"
import {
    GRAPHER_QUERY_PARAM_KEYS,
    OwidVariableRoundingMode,
    type GrapherValuesJson,
    type GrapherValuesJsonDataPoint,
    type GrapherValuesJsonDataPoints,
} from "@ourworldindata/types"
import {
    GrapherState,
    getNonRedistributableInfo,
} from "@ourworldindata/grapher"
import {
    getCitationLines,
    getDataProcessingLines,
    getDescriptionLines,
    getKeyDataLines,
    getSourcesSection,
    getTitle,
} from "./readmeTools.js"
import { hasNonRedistributableData } from "./nonRedistributable.js"

/**
 * A scatter plot's x indicator is reported in `points.x`, not among `points.y`, so
 * looking only at the y series renders half of every plotted coordinate blank.
 */
function findPoint(
    points: GrapherValuesJsonDataPoints | undefined,
    columnSlug: string
): GrapherValuesJsonDataPoint | undefined {
    if (!points) return undefined
    const yPoint = points.y.find((point) => point.columnSlug === columnSlug)
    if (yPoint) return yPoint
    return points.x?.columnSlug === columnSlug ? points.x : undefined
}

/** Fewer significant figures than this and a value stops being worth quoting. */
const MIN_SIGNIFICANT_FIGURES = 3

/**
 * A value as an agent should quote it. The chart's own formatting is tuned for a
 * reader who also sees the line: an indicator configured with no decimals shows the
 * UK's 7.15 t as "7" and India's 0.68 t as "<1", in the tooltip as much as on the
 * axis, because the shape of the chart carries the rest. Quoted on its own, "7" is
 * off by 2% and "<1" is not a number at all. So every value keeps at least three
 * significant figures, never fewer decimals than the chart shows, and is written out
 * in full ("8,091,734,930", not "8.09 billion") with no "<" shorthand. A unit
 * short enough to be part of the number (%, $, £) stays on it, as on the chart;
 * longer ones are left to the label above the table.
 */
export function formatValueForQuoting(
    column: CoreColumn,
    value: unknown
): string {
    if (typeof value !== "number" || !Number.isFinite(value))
        return column.formatValue(value)

    const significantFigures = column.roundsToSignificantFigures
        ? Math.max(column.numSignificantFigures, MIN_SIGNIFICANT_FIGURES)
        : MIN_SIGNIFICANT_FIGURES
    const magnitude = value === 0 ? 0 : Math.floor(Math.log10(Math.abs(value)))
    const decimalsForSignificantFigures = Math.max(
        0,
        significantFigures - 1 - magnitude
    )
    const chartDecimals = column.roundsToFixedDecimals
        ? column.numDecimalPlaces
        : 0
    const { shortUnit } = column
    return column.formatValue(value, {
        ...(shortUnit && checkIsVeryShortUnit(shortUnit)
            ? { unit: shortUnit }
            : {}),
        // Fixed decimals with no abbreviation is the one combination for which
        // formatValue never substitutes a "<0.01"-style bound for the value.
        roundingMode: OwidVariableRoundingMode.decimalPlaces,
        numDecimalPlaces: Math.max(
            decimalsForSignificantFigures,
            chartDecimals
        ),
        numberAbbreviation: false,
        trailingZeroes: false,
    })
}

/**
 * The line above every value table, naming the indicator it holds. A chart with
 * several indicators otherwise leaves an agent to guess which table is which. The
 * name is the one the chart's legend uses, followed by the indicator's title as the
 * About section headings it, when the two differ ("Territorial emissions" is
 * "CO₂ emissions per capita").
 */
function getIndicatorLabel(
    column: CoreColumn,
    unit: string | undefined
): string {
    const name = column.nonEmptyDisplayName
    const title = getTitle(column)
    const titlePart = title && title !== name ? ` (${title})` : ""
    const unitPart = unit ? `, in ${unit}` : ""
    return `**${name}**${titlePart}${unitPart}.`
}

/**
 * The values block is the reason this endpoint exists. A chart page describes its
 * indicator well but never states a number, so a client that doesn't run JavaScript
 * — a crawler, or an LLM agent reading the page once — has nothing of ours to quote
 * and answers from its own priors instead. These are the same values the chart shows
 * for the entities it has selected.
 */
function* getValuesSection(
    grapherState: GrapherState,
    valuesByEntity: GrapherValuesJson[]
): Generator<string, void, undefined> {
    const withData = valuesByEntity.filter(
        (values) => values.startValues || values.endValues
    )
    if (withData.length === 0) return

    // Every entity is read from the same chart view, so the columns and the time
    // bounds are shared; take them from the first that has them.
    const first = withData[0]
    const columns = first.columns ?? {}
    // In the chart's own order: the values JSON keys its columns by slug, and
    // object keys that look like integers (variable ids) iterate in ascending
    // numeric order, which put a chart's second indicator first.
    const columnSlugs = _.uniq([
        ...grapherState.yColumnSlugs,
        ...(grapherState.xColumnSlug ? [grapherState.xColumnSlug] : []),
        ...Object.keys(columns),
    ]).filter((slug) => columns[slug] !== undefined)
    if (columnSlugs.length === 0) return

    yield ""
    yield "## Values shown in this view"
    yield ""
    yield "Values at the years the chart starts and ends on. A year in brackets means that entity's data begins or ends there instead, and the value is from that year."

    for (const slug of columnSlugs) {
        // The input column carries the chart's names for the indicator and the
        // display settings its values are formatted from. In relative mode the
        // values are the transformed column's percentages instead, which only
        // that column's own formatting (its "%" and "+" sign) identifies as such.
        const column = grapherState.inputTable.get(slug)
        const formatsOwnValues =
            !column.isMissing && !grapherState.isRelativeMode
        const unit = columns[slug].unit
        yield ""
        yield column.isMissing
            ? `**${columns[slug].name}**${unit ? `, in ${unit}` : ""}.`
            : getIndicatorLabel(column, unit)

        // The headings are the chart's own bounds, which every entity shares;
        // an entity whose value comes from another time says so in its cell. The
        // values JSON leaves out a start time equal to the end time, so the two
        // never repeat. Times are formatted by the column: on a daily or
        // quarterly chart the raw Time is a day offset from the epoch, which would
        // print as "18262" rather than a date.
        const headings = (
            [
                ["start", first.startTime],
                ["end", first.endTime],
            ] as const
        ).flatMap(([bound, time]) =>
            time === undefined
                ? []
                : [
                      {
                          bound,
                          time,
                          heading: column.isMissing
                              ? String(time)
                              : column.formatTime(time),
                      },
                  ]
        )
        if (headings.length === 0) continue

        yield ""
        yield `| Entity | ${headings.map((h) => h.heading).join(" | ")} |`
        yield `| --- | ${headings.map(() => "---:").join(" | ")} |`

        for (const values of withData) {
            const cells = headings.map(({ bound, time }) => {
                const points =
                    bound === "start" ? values.startValues : values.endValues
                const point = findPoint(points, slug)
                if (
                    !point ||
                    (point.value === undefined && !point.formattedValue)
                )
                    return ""
                const formattedValue =
                    point.value !== undefined && formatsOwnValues
                        ? formatValueForQuoting(column, point.value)
                        : (point.formattedValue ?? "")
                // An entity whose series starts later or ends earlier than the
                // chart reports its own first or last value. Without the year it
                // came from, the heading's year gets attributed to it (Oceania's
                // 1870 value under "1770"), and so does a value a map or bar
                // chart carries forward within its tolerance. The point's own
                // time is the one to compare: the batch values path reports the
                // chart's resolved bounds as every entity's start and end time,
                // so only the point says which year the value is really from.
                const ownTime =
                    point.time ??
                    (bound === "start" ? values.startTime : values.endTime)
                return ownTime !== undefined && ownTime !== time
                    ? `${formattedValue} (${point.formattedTime ?? ownTime})`
                    : formattedValue
            })
            yield `| ${values.entityName ?? ""} | ${cells.join(" | ")} |`
        }
    }
}

/**
 * The values block above covers the entities the chart selects, which is an editorial
 * choice about what to draw — on `life-expectancy` it is six world regions. It cannot
 * answer the two commonest things asked of a chart: the value for one particular
 * country, and which country is highest. This table can, for around 1,500 tokens on a
 * country-grained chart.
 *
 * Only the chart's first indicator is tabulated. Both questions this section exists to
 * answer presuppose a single quantity, and reporting several indicators per row means
 * either a row that mixes times under one time cell or a time cell per value; naming
 * one indicator and pointing at the CSV for the rest is the honest version.
 */
function* getAllEntityValuesSection(
    grapherState: GrapherState
): Generator<string, void, undefined> {
    const table = grapherState.tableForDownload
    const slugs = grapherState.yColumnSlugs.filter((slug) => table.has(slug))
    if (slugs.length === 0) return
    const column = table.get(slugs[0])

    const endTime = grapherState.endTime
    const rows = column.uniqEntityNames.flatMap((entityName) => {
        const entityRows = column.owidRowsByEntityName.get(entityName) ?? []
        const eligible =
            endTime === undefined
                ? entityRows
                : entityRows.filter((row) => row.time <= endTime)
        // owidRows is time-sorted, so the last eligible row is the latest.
        const row = eligible.at(-1)
        if (!row || row.value === undefined) return []
        return [
            {
                entityName,
                time: row.time,
                value: formatValueForQuoting(column, row.value),
            },
        ]
    })
    if (rows.length === 0) return

    const times = _.uniq(rows.map((row) => row.time))
    const showTimeColumn = times.length > 1

    yield ""
    yield "## Latest value for every entity"
    yield ""
    yield showTimeColumn
        ? "Each entity at its own latest time, at or before the time the chart ends on."
        : `All entities in ${column.formatTime(times[0])}.`
    if (slugs.length > 1) {
        yield ""
        yield `This chart plots ${slugs.length} indicators; only **${column.nonEmptyDisplayName}** is tabulated here. The others are in the CSV (see Download).`
    }
    yield ""
    yield getIndicatorLabel(column, column.unit)

    const headings = showTimeColumn
        ? ["Entity", column.nonEmptyDisplayName, "Time"]
        : ["Entity", column.nonEmptyDisplayName]

    yield ""
    yield `| ${headings.join(" | ")} |`
    yield `| --- | ${headings
        .slice(1)
        .map(() => "---:")
        .join(" | ")} |`

    for (const row of _.sortBy(rows, (row) => row.entityName)) {
        const cells = showTimeColumn
            ? [row.value, column.formatTime(row.time)]
            : [row.value]
        yield `| ${row.entityName} | ${cells.join(" | ")} |`
    }
}

const FULL_CSV_PARAMS = "v=1&csvType=full&useColumnShortNames=false"
const FILTERED_CSV_PARAMS = "v=1&csvType=filtered&useColumnShortNames=false"
// Without `csvType`, `country=` and `time=` restrict the full data. With
// `csvType=filtered` they would select the chart's view instead, which on a map
// is one year for every country whatever `country=` says.
const CHOSEN_CSV_PARAMS = "v=1&useColumnShortNames=false"

/**
 * The view's query params that Grapher doesn't own, ending in "&" when there are
 * any: on a multi-dimensional page, the choices (`sex=girls`) that pick which chart
 * the URL is. Links that otherwise drop the view's query still need them, or they
 * fetch the default view's data; the page's own download links keep them too.
 */
function getViewChoiceParams(search: string): string {
    const grapherKeys: readonly string[] = GRAPHER_QUERY_PARAM_KEYS
    const params = new URLSearchParams(
        Array.from(new URLSearchParams(search)).filter(
            ([key]) => !grapherKeys.includes(key)
        )
    )
    return params.size > 0 ? `${params.toString()}&` : ""
}

/**
 * The few lines an agent needs to fetch any slice of the data, placed above the
 * 200-odd-row table so a reader who stops early still has them. The Download
 * section further down keeps the full set of links and the query grammar.
 *
 * The template is built from the query-free base URL, not the view's own query:
 * appending `country=` to a view that already has one would print a URL with two.
 * Only a multi-dimensional view's choices are carried over, since they pick the data.
 */
function* getDataAccessSection(
    baseUrl: string,
    search: string
): Generator<string, void, undefined> {
    const choices = getViewChoiceParams(search)
    yield ""
    yield "Get the data as CSV (more options under Download below):"
    yield ""
    yield `- Chosen entities and years: ${baseUrl}.csv?${choices}${CHOSEN_CSV_PARAMS}&country=~USA~FRA&time=1990..2023 — \`country=\` takes tilde-separated ISO 3166-1 alpha-3 codes (OWID_WRL for World) and \`time=\` a year, a range or \`latest\`. Leave one out to keep every entity or every year; \`time=latest\` gives each entity its own most recent year.`
    yield `- Every entity and year: ${baseUrl}.csv?${choices}${FULL_CSV_PARAMS}`
}

/**
 * Takes the place of the values and the data links on a chart whose data we may not
 * redistribute. The HTML page explains the restriction in its download section; an
 * agent reading this document would otherwise find no numbers and go on to try the
 * CSV, the ZIP and the indicator API one after another. Saying up front that there
 * is no text or download version, and where the values can be seen, ends that.
 */
function* getNonRedistributableNotice(
    interactiveChartUrl: string,
    sourceLinks: string[]
): Generator<string, void, undefined> {
    yield ""
    yield `**This chart's values can't be shown as text or downloaded.** The data is published under a license that doesn't allow us to redistribute it, so this document contains no values and the chart's CSV and ZIP downloads are refused. The interactive chart is the only way to see the values: ${interactiveChartUrl}`
    if (sourceLinks.length > 0) {
        yield ""
        yield `For the data itself, see the ${sourceLinks.length > 1 ? "data publishers' websites" : "data publisher's website"}: ${sourceLinks.join(", ")}`
    }
}

/**
 * The page's Download section, kept rather than compressed: the Data API URLs and
 * the code examples exist so that machines find the data, and an agent reading
 * the page benefits from them as much as a person does. What the page lacks is
 * the query grammar: the codes, `latest`, and what `csvType` changes are the part
 * worth spelling out, or an agent guesses and falls back to downloading everything.
 */
function* getDownloadSection(
    grapherState: GrapherState,
    baseUrl: string,
    search: string
): Generator<string, void, undefined> {
    const withDefaults = (params: string): string =>
        `${search ? `${search}&` : "?"}${params}`
    const choices = getViewChoiceParams(search)
    const fullCsvUrl = `${baseUrl}.csv?${choices}${FULL_CSV_PARAMS}`
    const displayedCsvUrl = `${baseUrl}.csv${withDefaults(FILTERED_CSV_PARAMS)}`
    const metadataUrl = `${baseUrl}.metadata.json?${choices}v=1&csvType=full&useColumnShortNames=false`

    yield ""
    yield "## Download"
    yield ""
    yield SERVER_SIDE_DOWNLOAD_HELP_TEXT
    yield ""
    yield `- Full data, every entity and year: ${baseUrl}.zip?${choices}v=1&csvType=full&useColumnShortNames=false`
    yield `- Displayed data, the entities and years shown in this view: ${baseUrl}.zip${withDefaults("v=1&csvType=filtered&useColumnShortNames=false")}`
    yield ""
    yield "#### Data API"
    yield ""
    yield `- Data URL (CSV format), full data: ${fullCsvUrl}`
    yield `- Data URL (CSV format), displayed data: ${displayedCsvUrl}`
    yield `- Metadata URL (JSON format): ${metadataUrl}`
    yield `- Latest value for one entity (JSON): ${baseUrl}.values.json?${choices}country=~USA`
    yield `- Chart image: ${baseUrl}.png${search}`
    yield `- Interactive chart: ${baseUrl}${search}`

    yield ""
    yield "#### Query parameters"
    yield ""
    yield "- `country=` selects entities, tilde-separated: `country=~USA~FRA`. Codes are ISO 3166-1 alpha-3 (USA, FRA, ZWE); aggregates use OWID codes (OWID_WRL for World, OWID_EUR for Europe, OWID_AFR for Africa, OWID_ASI for Asia). Entity names as they appear in the chart work too."
    yield "- `time=` selects years: `time=2023` for one year (the closest year with data), `time=1990..2023` for a range, `time=latest` or `time=earliest`. Without `csvType`, `latest` and `earliest` apply per entity: `country=~USA~FRA&time=latest` gives each country its own most recent year, and `time=2000..latest` runs to each entity's latest year."
    yield "- Without `csvType`, `country=` and `time=` restrict the full data, and the one you leave out stays complete: `country=~FRA` gives every year for France. A country the chart has no data for, or an invalid time, gets a 400 error that names it. `csvType=filtered` instead returns what the chart shows for the view's parameters (on a map, one year for every country). `csvType=full` returns every entity and year and ignores both parameters."
    yield "- `useColumnShortNames=true` names columns by their stable machine-readable identifiers."

    const table = grapherState.tableForDownload
    const { minTime, maxTime } = table
    if (minTime !== undefined && maxTime !== undefined) {
        const timeColumn = table.timeColumn
        yield ""
        yield `This chart has ${table.availableEntityNames.length} entities and data from ${timeColumn.formatValue(minTime)} to ${timeColumn.formatValue(maxTime)}.`
    }

    yield ""
    yield "#### Code examples"
    for (const [name, snippet] of Object.entries(
        makeDownloadCodeExamples(fullCsvUrl, metadataUrl)
    )) {
        yield ""
        yield `##### ${name}`
        yield ""
        yield "```"
        yield snippet
        yield "```"
    }
}

/**
 * The page answers "how did Our World in Data process this data?" with a general
 * paragraph and the indicator's own processing notes. The notes are where an
 * agent learns that a series splices several sources, which changes how it
 * should quote a value.
 */
function* getFaqSection(
    columns: CoreColumn[]
): Generator<string, void, undefined> {
    yield ""
    yield "## Frequently asked questions"
    yield ""
    yield "#### How did Our World in Data process this data?"
    yield ""
    yield "All data and visualizations on Our World in Data rely on data sourced from one or several original data providers. Preparing this original data involves several processing steps, such as harmonising country names, converting units and combining sources. The structure of our data pipeline and the code used to prepare every dataset are documented at https://docs.owid.io/projects/etl/."
    for (const column of columns) {
        yield* getDataProcessingLines(column.def)
    }
}

function* getAboutSection(
    columns: CoreColumn[]
): Generator<string, void, undefined> {
    for (const column of columns) {
        const def = column.def as OwidColumnDef
        const description = [...getDescriptionLines(def)]
        const citation = [...getCitationLines(def, column)]
        if (description.length === 0 && citation.length === 0) continue

        yield ""
        yield `### ${getTitle(column)}`
        yield* description
        yield* citation
    }
}

/**
 * An agent-facing rendering of a chart page: what the view shows, the numbers in it,
 * how to fetch the underlying data, and who to credit. Distinct from `constructReadme`,
 * which documents a downloaded data package (CSV layout, zip contents) rather than the
 * page a reader arrived at.
 */
export function constructPageMarkdown(
    grapherState: GrapherState,
    columns: CoreColumn[],
    valuesByEntity: GrapherValuesJson[],
    search: string
): string {
    // `canonicalUrl` is `baseUrl + queryStr`, so building extensions from it yields
    // `/slug?country=~USA.csv?country=~USA` — a URL that resolves to the HTML page
    // with a mangled country value. The extension belongs on the query-free base.
    const baseUrl = grapherState.baseUrl ?? ""
    // Computed columns can have neither a source nor origins; they have nothing to
    // say in the About and Sources sections.
    const columnsWithSources = columns.filter(
        (column) =>
            !!column.source.name ||
            ((column.def as OwidColumnDef).origins ?? []).length > 0
    )

    const lines: string[] = [`# ${grapherState.effectiveTitle}`]
    if (grapherState.effectiveSubtitle) {
        lines.push("", grapherState.effectiveSubtitle)
    }

    // Decided on the input table, as `ensureDownloadOfDataAllowed` does for the
    // CSV and ZIP, so this document never shows values those endpoints refuse.
    const isRedistributable = !hasNonRedistributableData(grapherState)
    if (!isRedistributable) {
        const { sourceLinks } = getNonRedistributableInfo(
            grapherState.inputTable
        )
        lines.push(
            ...getNonRedistributableNotice(
                `${baseUrl}${search}`,
                sourceLinks ?? []
            )
        )
    }

    // Last updated, next expected update, date range and unit, as the page's
    // metadata box shows them. The update date is what lets a reader judge how
    // fresh a quoted value is.
    const primary = columnsWithSources[0]
    if (primary) {
        const keyData = [...getKeyDataLines(primary.def, primary)]
        if (keyData.length > 0) lines.push("", ...keyData)
    }

    if (isRedistributable) {
        lines.push(...getDataAccessSection(baseUrl, search))
        lines.push(...getValuesSection(grapherState, valuesByEntity))
        lines.push(...getAllEntityValuesSection(grapherState))
        lines.push(...getDownloadSection(grapherState, baseUrl, search))
    }

    const about = [...getAboutSection(columnsWithSources)]
    if (about.length > 0) {
        lines.push("", "## About this data", ...about)
    }

    lines.push(...getFaqSection(columnsWithSources))
    lines.push(...getSourcesSection(columnsWithSources))

    // Detail-on-demand links (e.g. [terawatt-hours](#dod:watt-hours)) are hover
    // tooltips on the website; here they would be dead links to a fragment that
    // doesn't exist in the document.
    return stripDetailOnDemandLinks(lines.join("\n").trim()) + "\n"
}

interface MediaRange {
    type: string
    q: number
    index: number
}

/**
 * Whether a request would rather have markdown than HTML for a page URL, so
 * `/grapher/<slug>` can serve the same document as `/grapher/<slug>.md` to
 * clients that ask for it. Browsers send `text/html` first and never mention
 * markdown; Claude Code's fetcher sends `text/markdown, text/html, *&#47;*`.
 * Markdown wins when it is present with a q-value at least as high as HTML's,
 * with list order breaking ties.
 */
export function prefersMarkdown(accept: string | null | undefined): boolean {
    if (!accept) return false
    const ranges: MediaRange[] = accept.split(",").map((part, index) => {
        const [type, ...params] = part.trim().split(";")
        const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="))
        return {
            type: type.trim().toLowerCase(),
            q: q ? Number(q.slice(2)) : 1,
            index,
        }
    })
    const markdown = ranges.find((r) => r.type === "text/markdown")
    if (!markdown || !(markdown.q > 0)) return false
    const html = ranges.find((r) => r.type === "text/html")
    if (!html || !(html.q > 0)) return true
    return (
        markdown.q > html.q ||
        (markdown.q === html.q && markdown.index < html.index)
    )
}
