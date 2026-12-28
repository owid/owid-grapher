import * as _ from "lodash-es"
import { isOfCalendarYears, parseYears } from "@ourworldindata/utils"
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

type StitchRule =
    | "must match"
    | "listed"
    | "shown for each"
    | "summarized"
    | "primary's"

/**
 * What stitching the panes of a chart's indicators into one does with each
 * field of their metadata. A field without a rule doesn't compile.
 */
const STITCH_RULE_BY_FIELD = {
    // What a reader cites or relies on: panes that differ in any of these
    // stay apart
    descriptionProcessing: "must match",
    attributionShort: "must match",
    attributions: "must match",
    source: "must match",
    origins: "must match",

    // Where the indicators differ in one of these, the pane drops it and
    // lists each indicator's own. A "What you should know" must also be
    // short: see getStitchBlocker.
    titleVariant: "listed",
    descriptionShort: "listed",
    unit: "listed",
    descriptionKey: "listed",

    // Where they differ in this, its section shows each indicator's
    descriptionFromProducer: "shown for each",

    // The pane shows one value of these for all of its indicators
    // (summarizeFields): the span of their date ranges, the latest update,
    // the soonest next one, every dataset's managers and the highest
    // processing level
    dateRange: "summarized",
    lastUpdated: "summarized",
    nextUpdate: "summarized",
    owners: "summarized",
    owidProcessingLevel: "summarized",

    // The primary indicator's are kept. A stitched pane is headed "About
    // this data", not by a title, and the page's topics are its primary
    // indicator's. The box shows none of the others.
    title: "primary's",
    topicTagsLinks: "primary's",
    description: "primary's",
    unitConversionFactor: "primary's",
    license: "primary's",
} as const satisfies Record<keyof IndicatorPaneMetadata, StitchRule>

type PaneField = keyof typeof STITCH_RULE_BY_FIELD

type FieldWithRule<Rule extends StitchRule> = {
    [Field in PaneField]: (typeof STITCH_RULE_BY_FIELD)[Field] extends Rule
        ? Field
        : never
}[PaneField]

const getFieldsWithRule = <Rule extends StitchRule>(
    rule: Rule
): FieldWithRule<Rule>[] =>
    (Object.keys(STITCH_RULE_BY_FIELD) as PaneField[]).filter(
        (field): field is FieldWithRule<Rule> =>
            STITCH_RULE_BY_FIELD[field] === rule
    )

// A short citation with more attributions than this names only the first
// (formatAttributionsShortened)
const MAX_ATTRIBUTIONS_NAMED = 3

// A longer "What you should know" is an indicator's own story and keeps its
// own pane
const MAX_STITCHABLE_DESCRIPTION_KEY_LENGTH = 250

/**
 * A pane, with what else can name its indicator when its title is another
 * indicator's too
 */
export interface IndicatorPaneToStitch extends IndicatorPaneData {
    /** The chart's own name for the indicator, where it has one */
    chartDimensionName?: string
    /** Whether the chart draws the indicator as a projection */
    isProjection?: boolean
    /** The indicator's name in the catalog */
    variableName?: string
}

/** The stitched pane, and what the box shows of each of its indicators */
type StitchedPane = Pick<
    StitchedIndicatorMetadata,
    "indicatorList" | "producerDocs" | "indicatorReferencesByOriginIndex"
> & {
    /**
     * What the indicators share, with their date ranges, update dates and
     * owners summarized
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

/** "Name (projection)", for an indicator its chart draws as a projection */
export const markProjection = (
    label: string,
    isProjection: boolean | undefined
): string => (isProjection ? `${label} (projection)` : label)

/**
 * One label for each indicator, picked from its candidates: the label it
 * should have, then the ones to fall back on, the same number for each
 * indicator. Indicators whose first candidates are the same all take their
 * earliest candidates that tell them apart, and keep the first if none do.
 * A fallback that another indicator's label already is gets passed over.
 */
export function pickDistinctLabels(
    candidatesByIndicator: string[][]
): string[] {
    const groups = Object.values(
        _.groupBy(
            _.range(candidatesByIndicator.length),
            (i) => candidatesByIndicator[i][0]
        )
    )
    const pickLabels = (
        isTakenByOthers: (label: string, group: number[]) => boolean
    ): string[] => {
        const labels: string[] = []
        for (const group of groups) {
            const candidateCount = candidatesByIndicator[group[0]].length
            const firstDistinct = _.range(candidateCount).find((candidate) => {
                const groupLabels = group.map(
                    (i) => candidatesByIndicator[i][candidate]
                )
                return (
                    !hasRepeatedValues(groupLabels) &&
                    (candidate === 0 ||
                        !groupLabels.some((label) =>
                            isTakenByOthers(label, group)
                        ))
                )
            })
            for (const i of group)
                labels[i] = candidatesByIndicator[i][firstDistinct ?? 0]
        }
        return labels
    }
    // First each group on its own, then again passing over the labels the
    // other indicators took ("Rate (projection)" as one indicator's name and
    // another's fallback)
    const ownLabels = pickLabels(() => false)
    return pickLabels((label, group) =>
        ownLabels.some((other, i) => other === label && !group.includes(i))
    )
}

const hasRepeatedValues = (values: string[]): boolean =>
    new Set(values).size < values.length

const hasDistinctValues = (values: unknown[]): boolean =>
    _.uniqWith(values, _.isEqual).length > 1

/** A blank text is no text: the data API has both for a field left empty */
const normalizeText = (text: string | undefined): string | undefined =>
    text?.trim() || undefined

/**
 * A key for what identifies an origin as a data source to a reader: two
 * origins with the same key are the same source. It leaves out what each
 * indicator may link or cite differently (urlMain, citationFull) and what the
 * data page doesn't show (license, urlDownload).
 */
const getOriginIdentityKey = (origin: OwidOrigin): string =>
    JSON.stringify([
        origin.producer,
        // The title the citation gives, which falls back on the snapshot's
        origin.title ?? origin.titleSnapshot,
        origin.versionProducer,
        origin.attribution,
        origin.description,
        origin.dateAccessed,
    ])

/** What panes are compared by, for each field that must match */
const MUST_MATCH_VALUE_GETTERS: Record<
    FieldWithRule<"must match">,
    (metadata: IndicatorPaneMetadata) => unknown
> = {
    descriptionProcessing: (metadata) =>
        normalizeText(metadata.descriptionProcessing),
    attributionShort: (metadata) => normalizeText(metadata.attributionShort),
    // The same in any order, unless there are so many that the short
    // citation names only the first ("A and other sources")
    attributions: ({ attributions }) => [
        [...attributions].sort(),
        attributions.length > MAX_ATTRIBUTIONS_NAMED ? attributions[0] : null,
    ],
    // The legacy source
    source: (metadata) => metadata.source,
    // The same sources in any order, each counted once. Their links and
    // citations may differ: see getIndicatorReferencesByOriginIndex.
    origins: (metadata) =>
        _.uniq(metadata.origins.map(getOriginIdentityKey)).sort(),
}

type TextField = FieldWithRule<"listed" | "shown for each"> | "dateRange"

/**
 * Each indicator's text for the fields they differ in. A field they agree on
 * is left out.
 */
function getDifferingTexts<Field extends TextField>(
    indicators: IndicatorPaneMetadata[],
    fields: readonly Field[]
): Partial<Record<Field, (string | undefined)[]>> {
    const differingTexts: Partial<Record<Field, (string | undefined)[]>> = {}
    for (const field of fields) {
        const texts = indicators.map((indicator) =>
            normalizeText(indicator[field])
        )
        if (hasDistinctValues(texts)) differingTexts[field] = texts
    }
    return differingTexts
}

/**
 * The date range of the indicators together: the one they share, or the span
 * from the earliest year to the latest. Undefined if they differ and one is
 * missing or can't be read, or if some are of calendar years and others of
 * months or ages ("1-12"), which can't be spanned together.
 */
function combineDateRanges(dateRanges: string[]): string | undefined {
    if (!hasDistinctValues(dateRanges.map(normalizeText))) return dateRanges[0]
    const timespans = _.compact(dateRanges.map(parseYears))
    if (timespans.length < dateRanges.length) return undefined
    if (hasDistinctValues(timespans.map(isOfCalendarYears))) return undefined
    const firstYear = Math.min(...timespans.map((span) => span.firstYear))
    const lastYear = Math.max(...timespans.map((span) => span.lastYear))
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

function summarizeFields(
    indicators: IndicatorPaneMetadata[]
): Pick<IndicatorPaneMetadata, FieldWithRule<"summarized">> {
    const [primary] = indicators
    return {
        // Readable, or getStitchBlocker would have kept the panes apart
        dateRange:
            combineDateRanges(
                indicators.map((indicator) => indicator.dateRange)
            ) ?? primary.dateRange,
        // The latest update, and the soonest next one
        lastUpdated:
            _.max(indicators.map((indicator) => indicator.lastUpdated)) ?? "",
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
    }
}

/**
 * How a stitched pane names each of its indicators: by its title, with its
 * title variant where the variants differ. The switcher's menu starts from
 * the chart's names instead (see getIndicatorSwitcherOptions).
 */
function getIndicatorLabels(
    panes: IndicatorPaneToStitch[],
    /** Each indicator's, if they differ */
    titleVariants: (string | undefined)[] | undefined
): string[] {
    return pickDistinctLabels(
        panes.map((pane, i) => {
            const title = appendTitleVariant(
                pane.metadata.title.title,
                titleVariants?.[i]
            )
            return [
                title,
                // Indicators that share a title (a rate for girls and for
                // boys, say) go by the chart's names for them, which tell
                // them apart in its legend
                pane.chartDimensionName ?? title,
                // An estimate and its projection can share both
                markProjection(title, pane.isProjection),
                pane.variableName ?? title,
            ]
        })
    )
}

const hasTheSameReferences = (
    a: Omit<IndicatorSourceReference, "label">[],
    b: Omit<IndicatorSourceReference, "label">[]
): boolean => _.isEmpty(_.xorWith(a, b, _.isEqual))

/**
 * For the sources whose link or full citation differs between the indicators
 * (one World Bank source with a landing page for each, say), every
 * indicator's own, by the source's index in the primary indicator's origins.
 */
function getIndicatorReferencesByOriginIndex(
    indicators: IndicatorPaneMetadata[],
    labels: string[]
): Record<number, IndicatorSourceReference[]> {
    // An indicator can list a source more than once, for two snapshots of
    // it, and so have more than one reference to it
    const referencesBySourceOfEachIndicator = indicators.map((indicator) =>
        _.mapValues(
            _.groupBy(indicator.origins, getOriginIdentityKey),
            (origins) =>
                _.uniqWith(
                    origins.map((origin) => ({
                        retrievedFrom: origin.urlMain,
                        citation: origin.citationFull,
                    })),
                    _.isEqual
                )
        )
    )
    const referencesByOriginIndex: Record<number, IndicatorSourceReference[]> =
        {}
    const sourceKeys = indicators[0].origins.map(getOriginIdentityKey)
    sourceKeys.forEach((sourceKey, originIndex) => {
        // The first entry of a source that is listed twice has them all
        if (sourceKeys.indexOf(sourceKey) !== originIndex) return
        const referencesOfEachIndicator = referencesBySourceOfEachIndicator.map(
            (referencesBySource) => referencesBySource[sourceKey]
        )
        const [referencesOfPrimaryIndicator] = referencesOfEachIndicator
        const allHaveTheSameReferences = referencesOfEachIndicator.every(
            (references) =>
                hasTheSameReferences(references, referencesOfPrimaryIndicator)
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
 * The stitched pane's sources: the primary indicator's, with each indicator's
 * own references for those they link or cite differently. A source listed
 * twice (two snapshots) has all of its references in its first entry, so a
 * later entry of it is left out: its link and citation are one indicator's,
 * and would read as true of all of them.
 */
function getStitchedOrigins(
    indicators: IndicatorPaneMetadata[],
    labels: string[]
): {
    origins: OwidOrigin[]
    indicatorReferencesByOriginIndex: Record<number, IndicatorSourceReference[]>
} {
    const { origins } = indicators[0]
    const referencesByOriginIndex = getIndicatorReferencesByOriginIndex(
        indicators,
        labels
    )
    const sourceKeys = origins.map(getOriginIdentityKey)
    const keptIndices = origins
        .map((_origin, i) => i)
        .filter((i) => {
            const firstIndex = sourceKeys.indexOf(sourceKeys[i])
            return firstIndex === i || !(firstIndex in referencesByOriginIndex)
        })
    return {
        origins: keptIndices.map((i) => origins[i]),
        indicatorReferencesByOriginIndex: Object.fromEntries(
            keptIndices.flatMap((i, newIndex) =>
                i in referencesByOriginIndex
                    ? [[newIndex, referencesByOriginIndex[i]]]
                    : []
            )
        ),
    }
}

/** The field that keeps panes from being stitched */
export type StitchBlocker =
    | FieldWithRule<"must match">
    | "faqEntries"
    | "descriptionKey"
    | "dateRange"

/**
 * Why the panes of a chart's indicators can't be stitched into one, if they
 * can't: the first field found that keeps them apart.
 * - A field that must match differs, or their FAQs do.
 * - "What you should know" differs and one version is long.
 * - Their date ranges differ and one is missing or can't be read, so that
 *   the pane couldn't give the span of them all.
 */
export function getStitchBlocker(
    panes: IndicatorPaneData[]
): StitchBlocker | undefined {
    const indicators = panes.map((pane) => pane.metadata)
    const differingField = getFieldsWithRule("must match").find((field) =>
        hasDistinctValues(indicators.map(MUST_MATCH_VALUE_GETTERS[field]))
    )
    if (differingField) return differingField
    if (hasDistinctValues(panes.map((pane) => pane.faqEntries)))
        return "faqEntries"

    const { descriptionKey: descriptionKeys } = getDifferingTexts(indicators, [
        "descriptionKey",
    ])
    const isAnyDescriptionKeyLong = descriptionKeys?.some(
        (descriptionKey) =>
            (descriptionKey ?? "").length >
            MAX_STITCHABLE_DESCRIPTION_KEY_LENGTH
    )
    if (isAnyDescriptionKeyLong) return "descriptionKey"

    const dateRange = combineDateRanges(
        indicators.map((indicator) => indicator.dateRange)
    )
    if (dateRange === undefined) return "dateRange"

    return undefined
}

/**
 * Stitches the panes of a chart with several indicators into one, unless
 * something keeps them apart (see getStitchBlocker). It then returns
 * undefined, and the box keeps a pane for each indicator behind a switcher.
 *
 * STITCH_RULE_BY_FIELD says what the stitched pane does with each field.
 */
export function stitchIndicatorPanes(
    panes: IndicatorPaneToStitch[]
): StitchedPane | undefined {
    if (getStitchBlocker(panes)) return undefined

    const indicators = panes.map((pane) => pane.metadata)
    const [primary] = indicators
    const listed = getDifferingTexts(indicators, getFieldsWithRule("listed"))
    const {
        dateRange: dateRanges,
        descriptionFromProducer: producerDescriptions,
    } = getDifferingTexts(indicators, ["dateRange", "descriptionFromProducer"])
    const labels = getIndicatorLabels(panes, listed.titleVariant)

    // Titles alone would repeat the chart's legend. Date ranges and producer
    // documentation make no list either: the pane shows the span of the
    // ranges, and the documentation has a section of its own.
    const hasSomethingToList = !_.isEmpty(listed)
    const indicatorList = hasSomethingToList
        ? labels.map((label, i): IndicatorListEntry => ({
              label,
              descriptionShort: listed.descriptionShort?.[i],
              descriptionKey: listed.descriptionKey?.[i],
              unit: listed.unit?.[i],
              dateRange: dateRanges?.[i],
          }))
        : undefined
    const producerDocs = producerDescriptions?.flatMap(
        (text, i): IndicatorProducerDocs[] =>
            text ? [{ label: labels[i], text }] : []
    )
    const { origins, indicatorReferencesByOriginIndex } = getStitchedOrigins(
        indicators,
        labels
    )

    return {
        metadata: {
            ...primary,
            // What differs is off the pane, where the primary indicator's
            // would read as true of all of them
            ..._.mapValues(listed, () => undefined),
            title: listed.titleVariant
                ? { ...primary.title, titleVariant: undefined }
                : primary.title,
            descriptionFromProducer: producerDescriptions
                ? undefined
                : primary.descriptionFromProducer,
            ...summarizeFields(indicators),
            origins,
        },
        indicatorList,
        producerDocs,
        indicatorReferencesByOriginIndex,
    }
}
