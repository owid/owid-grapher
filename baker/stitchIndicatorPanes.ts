import * as _ from "lodash-es"
import { excludeUndefined, parseYears } from "@ourworldindata/utils"
import {
    IndicatorListEntry,
    IndicatorPaneData,
    IndicatorPaneMetadata,
    IndicatorProducerDocs,
    IndicatorSourceReference,
    OwidOrigin,
    OwidProcessingLevel,
    StitchedIndicatorMetadata,
} from "@ourworldindata/types"

// A longer "What you should know" is an indicator's own story and keeps its
// own pane
const MAX_STITCHABLE_DESCRIPTION_KEY_LENGTH = 250

/** The stitched pane, and what the box shows of each of its indicators */
type StitchedPane = Pick<
    StitchedIndicatorMetadata,
    "indicatorList" | "producerDocs" | "indicatorReferencesByOriginIndex"
> & {
    /**
     * What the indicators share, with their date ranges, update dates and
     * owners combined
     */
    metadata: IndicatorPaneMetadata
}

/** "Title – variant", unless the title already says the variant. */
export function appendTitleVariant(
    title: string,
    titleVariant: string | undefined
): string {
    const variant = titleVariant?.trim()
    return variant && !title.includes(variant) ? `${title} – ${variant}` : title
}

const hasDistinctValues = (values: unknown[]): boolean =>
    _.uniqWith(values, _.isEqual).length > 1

/**
 * A key for what identifies an origin as a data source to a reader: two
 * origins with the same key are the same source. It leaves out what each
 * indicator may link or cite differently (urlMain, citationFull) and what the
 * data page doesn't show (license, urlDownload).
 */
const getOriginIdentityKey = (origin: OwidOrigin): string =>
    JSON.stringify([
        origin.producer,
        origin.title,
        origin.versionProducer,
        origin.attribution,
        origin.description,
        origin.dateAccessed,
    ])

/** What a reader could act on: panes that differ in any of it stay apart. */
const getFieldsThatMustMatch = ({
    metadata,
    faqEntries,
}: IndicatorPaneData) => ({
    descriptionProcessing: metadata.descriptionProcessing ?? null,
    attributionShort: metadata.attributionShort ?? null,
    attributions: [...metadata.attributions].sort(),
    legacySource: metadata.source ?? null,
    // The same sources in any order, each counted once. Their links and
    // citations may differ: see getIndicatorReferencesByOriginIndex.
    sources: _.uniq(metadata.origins.map(getOriginIdentityKey)).sort(),
    faqEntries: faqEntries ?? null,
})

/**
 * The indicators' values of a text field if they differ, or undefined if
 * they agree.
 */
function getDifferingValues(
    values: (string | undefined)[]
): (string | undefined)[] | undefined {
    const trimmedValues = values.map((value) => value?.trim() || undefined)
    return hasDistinctValues(trimmedValues) ? trimmedValues : undefined
}

/** The span from the earliest year to the latest, if every range parses. */
function combineDateRanges(dateRanges: string[]): string | undefined {
    const timespans = dateRanges.map(parseYears)
    if (timespans.includes(undefined)) return undefined
    const years = excludeUndefined(timespans)
    const firstYear = Math.min(...years.map((span) => span.firstYear))
    const lastYear = Math.max(...years.map((span) => span.lastYear))
    return `${firstYear}-${lastYear}`
}

/** Understating the processing would mislead, so the highest level wins. */
function getHighestProcessingLevel(
    levels: (OwidProcessingLevel | undefined)[]
): OwidProcessingLevel | undefined {
    if (levels.includes("major")) return "major"
    if (levels.includes("minor")) return "minor"
    return undefined
}

/**
 * For the sources whose link or full citation differs between the indicators
 * (one World Bank source with a landing page for each, say), every
 * indicator's own.
 */
function getIndicatorReferencesByOriginIndex(
    indicators: IndicatorPaneMetadata[],
    labels: string[]
): Record<number, IndicatorSourceReference[]> {
    const primaryOriginKeys = indicators[0].origins.map(getOriginIdentityKey)
    const referencesByOriginIndex: Record<number, IndicatorSourceReference[]> =
        {}
    primaryOriginKeys.forEach((key, originIndex) => {
        // An indicator can list a source more than once, for two snapshots
        // of it, and so have more than one reference to it. The source's
        // first entry lists them all.
        if (primaryOriginKeys.indexOf(key) !== originIndex) return
        const referencesOfEachIndicator = indicators.map((indicator) =>
            _.uniqWith(
                indicator.origins
                    .filter((origin) => getOriginIdentityKey(origin) === key)
                    .map((origin) => ({
                        retrievedFrom: origin.urlMain,
                        citation: origin.citationFull,
                    })),
                _.isEqual
            )
        )
        const [referencesOfPrimaryIndicator] = referencesOfEachIndicator
        const allHaveTheSameReferences = referencesOfEachIndicator.every(
            (references) =>
                _.isEmpty(
                    _.xorWith(
                        references,
                        referencesOfPrimaryIndicator,
                        _.isEqual
                    )
                )
        )
        if (allHaveTheSameReferences) return

        referencesByOriginIndex[originIndex] =
            referencesOfEachIndicator.flatMap((references, i) =>
                references.map((reference) => ({
                    label: labels[i],
                    ...reference,
                }))
            )
    })
    return referencesByOriginIndex
}

/**
 * Stitches the panes of a chart with several indicators into one, when they
 * agree on everything a reader could act on. Returns undefined when they
 * don't, and the box then keeps a pane for each indicator behind a switcher.
 *
 * The panes must have the same processing description, attributions (short
 * and full), FAQs, legacy source and set of data sources. Beyond that:
 * - A source the indicators share may link or cite differently for each. The
 *   Sources section then lists each indicator's own.
 * - "What you should know" may differ if every version is short. Each then
 *   goes on its own indicator in a list of them, as do short descriptions,
 *   units and title variants that differ. The pane drops whatever has moved
 *   to the list, since the primary indicator's value would read as true of
 *   all of them.
 * - Producer documentation may differ, and the pane then shows each
 *   indicator's.
 * - Date ranges, update dates and dataset owners may differ, and the pane
 *   shows them combined. A date range that doesn't parse keeps the panes
 *   apart, so the pane never shows a wrong one.
 * - The processing level may differ when the processing description doesn't
 *   (an annual average we compute next to the monthly series it comes from).
 */
export function stitchIndicatorPanes(
    panes: IndicatorPaneData[],
    /** The chart's own name for each pane's indicator, where it has one */
    chartDimensionNames: (string | undefined)[] = []
): StitchedPane | undefined {
    if (hasDistinctValues(panes.map(getFieldsThatMustMatch))) return undefined

    const indicators = panes.map((pane) => pane.metadata)
    const [primary] = indicators

    const descriptionKeys = getDifferingValues(
        indicators.map((indicator) => indicator.descriptionKey)
    )
    const isAnyDescriptionKeyLong = descriptionKeys?.some(
        (descriptionKey) =>
            (descriptionKey ?? "").length >
            MAX_STITCHABLE_DESCRIPTION_KEY_LENGTH
    )
    if (isAnyDescriptionKeyLong) return undefined

    const dateRanges = getDifferingValues(
        indicators.map((indicator) => indicator.dateRange)
    )
    const dateRange = dateRanges
        ? combineDateRanges(indicators.map((indicator) => indicator.dateRange))
        : primary.dateRange
    if (dateRange === undefined) return undefined

    const titleVariants = getDifferingValues(
        indicators.map((indicator) => indicator.titleVariant)
    )
    const descriptionShorts = getDifferingValues(
        indicators.map((indicator) => indicator.descriptionShort)
    )
    const units = getDifferingValues(
        indicators.map((indicator) => indicator.unit)
    )
    const producerDescriptions = getDifferingValues(
        indicators.map((indicator) => indicator.descriptionFromProducer)
    )

    // A variant every indicator shares stays on the pane
    const titles = indicators.map((indicator, i) =>
        appendTitleVariant(indicator.title.title, titleVariants?.[i])
    )
    // Indicators that share a title (a rate for girls and for boys, say) go
    // by the chart's names for them, which tell them apart in its legend
    const titleCounts = _.countBy(titles)
    const labels = titles.map((title, i) =>
        titleCounts[title] > 1 ? (chartDimensionNames[i] ?? title) : title
    )
    // Titles alone would repeat the chart's legend. Nor do date ranges make
    // a list: the pane shows the span of them all.
    const hasSomethingToList = Boolean(
        titleVariants || descriptionShorts || units || descriptionKeys
    )
    const indicatorList = hasSomethingToList
        ? labels.map((label, i): IndicatorListEntry => ({
              label,
              descriptionShort: descriptionShorts?.[i],
              descriptionKey: descriptionKeys?.[i],
              unit: units?.[i],
              dateRange: dateRanges?.[i],
          }))
        : undefined
    const producerDocs = producerDescriptions?.flatMap(
        (text, i): IndicatorProducerDocs[] =>
            text ? [{ label: labels[i], text }] : []
    )

    return {
        metadata: {
            ...primary,
            title: titleVariants
                ? { ...primary.title, titleVariant: undefined }
                : primary.title,
            titleVariant: titleVariants ? undefined : primary.titleVariant,
            descriptionShort: descriptionShorts
                ? undefined
                : primary.descriptionShort,
            unit: units ? undefined : primary.unit,
            descriptionKey: descriptionKeys
                ? undefined
                : primary.descriptionKey,
            descriptionFromProducer: producerDescriptions
                ? undefined
                : primary.descriptionFromProducer,
            dateRange,
            lastUpdated:
                _.max(indicators.map((indicator) => indicator.lastUpdated)) ??
                "",
            nextUpdate: _.min(
                _.compact(indicators.map((indicator) => indicator.nextUpdate))
            ),
            owners: _.uniqBy(
                indicators.flatMap((indicator) => indicator.owners ?? []),
                (dataset) => dataset.datasetId
            ),
            owidProcessingLevel: getHighestProcessingLevel(
                indicators.map((indicator) => indicator.owidProcessingLevel)
            ),
        },
        indicatorList,
        producerDocs,
        indicatorReferencesByOriginIndex: getIndicatorReferencesByOriginIndex(
            indicators,
            labels
        ),
    }
}
