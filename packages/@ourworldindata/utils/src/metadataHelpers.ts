import {
    OwidOrigin,
    OwidVariableWithSource,
    OwidProcessingLevel,
    DisplaySource,
    IndicatorTitleWithFragments,
    OwidSource,
    PrimaryTopic,
    type BespokeMetadata,
} from "@ourworldindata/types"
import * as _ from "lodash-es"
import { excludeUndefined } from "./Util"
import dayjs from "./dayjs.js"
import {
    formatDateForCitation,
    getPhraseForArchivalDate,
} from "./archival/archivalDate.js"

export interface OriginAttribution {
    label: string
    url?: string
}

const getOriginAttributionLabel = (origin: OwidOrigin): string | undefined => {
    if (origin.attribution) return origin.attribution

    const name = origin.producer ?? origin.title ?? origin.urlMain
    if (!name) return undefined

    const yearPublished = origin.datePublished
        ? dayjs(origin.datePublished, ["YYYY-MM-DD", "YYYY"]).year()
        : undefined

    return yearPublished ? `${name} (${yearPublished})` : name
}

export function getOriginAttributions(
    origins: OwidOrigin[] | undefined
): OriginAttribution[] {
    if (!origins) return []

    return excludeUndefined(
        origins.map((origin) => {
            const label = getOriginAttributionLabel(origin)
            return label ? { label, url: origin.urlMain } : undefined
        })
    )
}

export function getAttributionFragmentsFromVariable(
    variable: Pick<
        OwidVariableWithSource,
        "presentation" | "origins" | "source"
    >
): string[] {
    if (
        variable.presentation?.attribution &&
        variable.presentation?.attribution !== ""
    )
        return [variable.presentation?.attribution]

    const originAttributions = excludeUndefined(
        (variable.origins ?? []).map(getOriginAttributionLabel)
    )
    const name = variable.source?.name
    return _.uniq(_.compact([name, ...originAttributions]))
}

/**
 * The indicator's own short attribution, falling back to the one of its
 * origins when that is unambiguous, i.e. when all origins share the same one.
 */
export function getAttributionShortFromVariable(
    variable: Pick<OwidVariableWithSource, "presentation" | "origins">
): string | undefined {
    if (variable.presentation?.attributionShort)
        return variable.presentation.attributionShort

    const originAttributions = _.uniq(
        (variable.origins ?? []).map((origin) => origin.attributionShort)
    )
    if (originAttributions.length !== 1) return undefined
    return originAttributions[0] || undefined
}

export function getAttributionFragmentsFromBespokeMetadata(
    metadata: Pick<BespokeMetadata, "attribution" | "origins">
): string[] {
    return getAttributionFragmentsFromVariable({
        presentation: { attribution: metadata.attribution },
        origins: metadata.origins,
    })
}

export const formatAttributions = (attributions: string[]): string =>
    attributions.join("; ")

export const formatAttributionsShortened = (attributions: string[]): string =>
    attributions.length > 3
        ? `${attributions[0]} and other sources`
        : formatAttributions(attributions)

interface ETLPathComponents {
    channel: string
    producer: string
    version: string
    dataset: string
    table: string
    indicator: string
}

export const getETLPathComponents = (path: string): ETLPathComponents => {
    const [channel, producer, version, dataset, table, indicator] =
        path.split(/[/#]/)
    return { channel, producer, version, dataset, table, indicator }
}

const isFullDate = (date: string): boolean => {
    const fullDateRegex = /^\d{4}-\d{2}-\d{2}$/
    return !!date.match(fullDateRegex)
}

export const getLastUpdatedFromVariable = (
    variable: Pick<OwidVariableWithSource, "catalogPath" | "origins">
): string | undefined => {
    // if possible, extract date from the catalog path
    const version = getETLPathComponents(variable.catalogPath ?? "")?.version
    if (version && isFullDate(version)) return version

    const { origins = [] } = variable
    const isoDatesAccessed = excludeUndefined(
        origins.map((origin) => origin.dateAccessed)
    )

    return _.max(isoDatesAccessed)
}

export const getNextUpdateFromVariable = (
    variable: Pick<OwidVariableWithSource, "catalogPath" | "updatePeriodDays">
): string | undefined => {
    const lastUpdated = getLastUpdatedFromVariable(variable)
    let nextUpdate = undefined
    if (variable.updatePeriodDays) {
        const lastUpdatedDate = dayjs(lastUpdated)
        const scheduledUpdate = lastUpdatedDate.add(
            variable.updatePeriodDays,
            "day"
        )
        // If the next update date is in the past, we set it to the next month
        if (scheduledUpdate.isBefore(dayjs()))
            nextUpdate = dayjs().add(1, "month")
        else nextUpdate = scheduledUpdate
    }
    return nextUpdate?.format("YYYY-MM-DD")
}

const OWID_ATTRIBUTION = "Our World in Data"

const getPhraseForProcessingLevel = (
    processingLevel: OwidProcessingLevel | undefined
): string => {
    switch (processingLevel) {
        case "major":
            return "with major processing"
        case "minor":
            return "with minor processing"
        case undefined:
        default:
            return "processed"
    }
}

const isOwidTheSoleAttribution = (attribution: string | string[]): boolean => {
    const fragments = Array.isArray(attribution) ? attribution : [attribution]
    return (
        fragments.length === 1 &&
        fragments[0].toLowerCase() === OWID_ATTRIBUTION.toLowerCase()
    )
}

export const getProcessingPhraseForAttribution = (
    attribution: string | string[],
    owidProcessingLevel: OwidProcessingLevel | undefined
): string | undefined =>
    isOwidTheSoleAttribution(attribution)
        ? undefined
        : getPhraseForProcessingLevel(owidProcessingLevel)

const prepareOriginForDisplay = (origin: OwidOrigin): DisplaySource => {
    const title = origin.title !== origin.producer ? origin.title : undefined
    const label = excludeUndefined([origin.producer, title]).join(" – ")

    return {
        label,
        description: origin.description,
        retrievedOn: origin.dateAccessed,
        retrievedFrom: origin.urlMain,
        citation: origin.citationFull,
        // Read only by the data-download readme, which lists each source once and
        // has room to say more about it than the Sources UIs do.
        producer: origin.producer,
        datePublished: origin.datePublished,
        urlDownload: origin.urlDownload,
        license: origin.license,
    }
}

export const prepareSourcesForDisplay = (
    variable: Pick<OwidVariableWithSource, "origins" | "source">
): DisplaySource[] => {
    const { origins, source } = variable

    const sourcesForDisplay: DisplaySource[] = []

    if (
        source?.name &&
        (source?.dataPublishedBy || source?.retrievedDate || source?.link)
    ) {
        sourcesForDisplay.push({
            label: source?.name,
            dataPublishedBy: source?.dataPublishedBy,
            retrievedOn: source?.retrievedDate,
            retrievedFrom: source?.link,
        })
    }

    if (origins && origins.length > 0) {
        sourcesForDisplay.push(
            ...origins.map((origin) => prepareOriginForDisplay(origin))
        )
    }

    return sourcesForDisplay
}

export const getAttributionWithProcessing = (
    attribution: string,
    owidProcessingLevel: OwidProcessingLevel | undefined
): string => {
    const processingPhrase = getProcessingPhraseForAttribution(
        attribution,
        owidProcessingLevel
    )

    return processingPhrase
        ? `${attribution} – ${processingPhrase} by ${OWID_ATTRIBUTION}`
        : attribution
}

export const getCitationShort = ({
    attributions,
    owidProcessingLevel,
}: {
    attributions: string[]
    owidProcessingLevel?: OwidProcessingLevel
}): string => {
    return getAttributionWithProcessing(
        formatAttributionsShortened(attributions),
        owidProcessingLevel
    )
}

interface CitationLongArgs {
    indicatorTitle: IndicatorTitleWithFragments
    origins: OwidOrigin[]
    source?: OwidSource
    attributions: string[]
    attributionShort?: string
    titleVariant?: string
    owidProcessingLevel?: OwidProcessingLevel
    citationUrl?: string
    archivalDate?: string
}

// The producers' own dataset names, e.g. 'Global Carbon Project, “Global Carbon Budget v11”'
const getOriginalDataText = (
    origins: OwidOrigin[],
    sourceNames: string[] = []
): string | undefined => {
    const originCitations = _.uniq(
        origins.map((origin) => {
            const title = origin.title ?? origin.titleSnapshot
            const versionProducer = origin.versionProducer
                ? " " + origin.versionProducer
                : ""
            return excludeUndefined([
                origin.producer,
                title ? `“${title}${versionProducer}”` : undefined,
            ]).join(", ")
        })
    )
        .filter((text) => text)
        .join("; ")
    return originCitations || _.uniq(sourceNames).join("; ") || undefined
}

interface CitationPieces {
    attributionWithProcessing: string
    title: string
    originalData?: string
    citationUrl?: string
    archivalDate?: string
}

const formatCitationLong = ({
    attributionWithProcessing,
    title,
    originalData,
    citationUrl,
    archivalDate,
}: CitationPieces): string => {
    const today = formatDateForCitation(dayjs())
    const archivalPhrase = getPhraseForArchivalDate(archivalDate)
    return excludeUndefined([
        `${attributionWithProcessing}.`,
        `“${title}” [dataset].`,
        originalData ? `${originalData} [original data].` : undefined,
        citationUrl
            ? `Retrieved ${today} from ${citationUrl}${archivalPhrase ? ` ${archivalPhrase}` : ""}`
            : undefined,
    ]).join(" ")
}

const escapeBibtex = (text: string): string =>
    text.replace(/([&%$#_{}])/g, "\\$1")

/** The full citation as a BibTeX entry, for reference managers */
const formatCitationBibtex = ({
    attributionWithProcessing,
    title,
    originalData,
    citationUrl,
}: CitationPieces): string => {
    const today = dayjs()
    const key =
        "owid_" +
        title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "_")
            .replace(/^_+|_+$/g, "")
    const fields = excludeUndefined([
        // Double braces keep a group or organization as one author
        `author = {{${escapeBibtex(attributionWithProcessing)}}}`,
        `title = {${escapeBibtex(title)} [dataset]}`,
        `year = {${today.year()}}`,
        `publisher = {Our World in Data}`,
        originalData
            ? `note = {Original data: ${escapeBibtex(originalData)}}`
            : undefined,
        citationUrl ? `url = {${citationUrl}}` : undefined,
        citationUrl ? `urldate = {${today.format("YYYY-MM-DD")}}` : undefined,
    ])
    return `@misc{${key},\n${fields.map((field) => `  ${field}`).join(",\n")}\n}`
}

const getIndicatorCitationPieces = ({
    indicatorTitle,
    origins,
    source,
    attributions,
    attributionShort,
    titleVariant,
    owidProcessingLevel,
    citationUrl,
    archivalDate,
}: CitationLongArgs): CitationPieces => {
    const citationTitleFragments =
        attributionShort && titleVariant
            ? `${attributionShort} – ${titleVariant}`
            : attributionShort || titleVariant
    return {
        attributionWithProcessing: getAttributionWithProcessing(
            formatAttributions(attributions),
            owidProcessingLevel
        ),
        title: excludeUndefined([
            indicatorTitle.title,
            citationTitleFragments,
        ]).join(" – "),
        originalData: getOriginalDataText(
            origins,
            source?.name ? [source.name] : []
        ),
        citationUrl,
        archivalDate,
    }
}

const getCitationLong = (args: CitationLongArgs): string =>
    formatCitationLong(getIndicatorCitationPieces(args))

const getCitationBibtex = (args: CitationLongArgs): string =>
    formatCitationBibtex(getIndicatorCitationPieces(args))

/**
 * The full and BibTeX citations of a whole chart: its short citation, its
 * title, and the original data of all its indicators
 */
export const getChartCitations = ({
    citationShort,
    chartTitle,
    origins,
    sourceNames,
    citationUrl,
}: {
    citationShort: string
    chartTitle: string
    origins: OwidOrigin[]
    sourceNames: string[]
    citationUrl?: string
}): { full: string; bibtex: string } => {
    const pieces: CitationPieces = {
        attributionWithProcessing: citationShort,
        title: chartTitle,
        originalData: getOriginalDataText(origins, sourceNames),
        citationUrl,
    }
    return {
        full: formatCitationLong(pieces),
        bibtex: formatCitationBibtex(pieces),
    }
}

const getCitationDatapage = ({
    indicatorTitle,
    origins,
    source,
    primaryTopic,
    citationUrl,
    archivalDate,
}: {
    indicatorTitle: IndicatorTitleWithFragments
    origins: OwidOrigin[]
    source?: OwidSource
    primaryTopic?: PrimaryTopic
    citationUrl: string
    archivalDate?: string
}): string => {
    const currentYear = dayjs().year()
    const producers = _.uniq(origins.map((origin) => `${origin.producer}`))
    const adaptedFrom =
        producers.length > 0 ? producers.join(", ") : source?.name

    // Add a period to the primary topic citation unless it already ends with a
    // period or question mark.
    const maybeAddPeriod = (s: string): string =>
        s.endsWith("?") || s.endsWith(".") ? s : `${s}.`
    const primaryTopicCitation = maybeAddPeriod(primaryTopic?.citation ?? "")
    const archivalPhrase = getPhraseForArchivalDate(archivalDate)
    return excludeUndefined([
        primaryTopic
            ? `“Data Page: ${indicatorTitle.title}”, part of the following publication: ${primaryTopicCitation}`
            : `“Data Page: ${indicatorTitle.title}”. Our World in Data (${currentYear}).`,
        adaptedFrom ? `Data adapted from ${adaptedFrom}.` : undefined,
        `Retrieved from ${citationUrl} [online resource]${
            archivalPhrase ? ` ${archivalPhrase}` : ""
        }`,
    ]).join(" ")
}

export const getIndicatorCitations = ({
    indicatorTitle,
    origins,
    source,
    attributions,
    attributionShort,
    titleVariant,
    owidProcessingLevel,
    citationUrl,
    archivalDate,
    primaryTopic,
}: {
    indicatorTitle: IndicatorTitleWithFragments
    origins: OwidOrigin[]
    source?: OwidSource
    attributions: string[]
    attributionShort?: string
    titleVariant?: string
    owidProcessingLevel?: OwidProcessingLevel
    citationUrl?: string
    archivalDate?: string
    primaryTopic?: PrimaryTopic
}): { short: string; long: string; bibtex: string; datapage?: string } => ({
    short: getCitationShort({ attributions, owidProcessingLevel }),
    long: getCitationLong({
        indicatorTitle,
        origins,
        source,
        attributions,
        attributionShort,
        titleVariant,
        owidProcessingLevel,
        citationUrl,
        archivalDate,
    }),
    bibtex: getCitationBibtex({
        indicatorTitle,
        origins,
        source,
        attributions,
        attributionShort,
        titleVariant,
        owidProcessingLevel,
        citationUrl,
        archivalDate,
    }),
    datapage: citationUrl
        ? getCitationDatapage({
              indicatorTitle,
              origins,
              source,
              primaryTopic,
              citationUrl,
              archivalDate,
          })
        : undefined,
})

export const formatSourceDate = (
    date: string | undefined,
    format: string
): string | null => {
    const parsedDate = dayjs(date ?? "", ["YYYY-MM-DD", "DD/MM/YYYY"])
    if (!parsedDate.isValid()) return date || null
    return parsedDate.format(format)
}

/**
 * The years of a range like "1990-2020" (BCE years negative). A single year
 * like "2023" is not a range.
 */
export const parseTimespan = (
    timespan: string
): { firstYear: number; lastYear: number } | undefined => {
    // This regex matches:
    //   Beginning of string
    //   Ignore whitespace
    //   a named group called start that matches:
    //     hyphen aka minus
    //     1 or more digits
    //   Ignore whitespace
    //   hyphen aka minus OR en dash
    //   Ignore whitespace
    //   a named group called end that matches:
    //     hyphen aka minus
    //     1 or more digits
    //   Ignore whitespace
    //   End of string
    const timespanRegex = /^\s*(?<start>(-)?\d+)\s*(-|–)\s*(?<end>(-)?\d+)\s*$/
    const match = timespan.match(timespanRegex)
    const firstYearString = match?.groups?.start
    const lastYearString = match?.groups?.end
    if (!firstYearString || !lastYearString) return undefined
    return {
        firstYear: parseInt(firstYearString, 10),
        lastYear: parseInt(lastYearString, 10),
    }
}

/** The years of "1990-2020", or of a single year like "2023" */
const parseYears = (
    timespan: string
): { firstYear: number; lastYear: number } | undefined => {
    const range = parseTimespan(timespan)
    if (range) return range
    const year = timespan.match(/^\s*(?<year>-?\d+)\s*$/)?.groups?.year
    if (!year) return undefined
    return { firstYear: parseInt(year, 10), lastYear: parseInt(year, 10) }
}

const isSingleYearTimespan = (timespan: string): boolean => {
    const years = parseYears(timespan)
    return !!years && years.firstYear === years.lastYear
}

export const getDateRangeLabel = (timespan: string): string =>
    isSingleYearTimespan(timespan) ? "Year" : "Date range"

const formatYear = (year: number, withEra = false): string =>
    year < 0 ? `${Math.abs(year)} BCE` : withEra ? `${year} CE` : `${year}`

export const getDateRange = (timespan: string): string | null => {
    const years = parseYears(timespan)
    if (!years) return null
    const { firstYear, lastYear } = years

    if (firstYear === lastYear) return formatYear(firstYear)

    // "500 BCE – 2000 CE"
    const spansEras = firstYear < 0 || lastYear < 0
    const formattedRange = [
        formatYear(firstYear),
        formatYear(lastYear, firstYear < 0),
    ]
    return formattedRange.join(spansEras ? " – " : "–")
}
