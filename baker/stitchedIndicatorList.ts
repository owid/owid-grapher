import * as _ from "lodash-es"
import {
    IndicatorListMode,
    StitchedIndicator,
    VariableSliceMetadata,
} from "@ourworldindata/types"
import { hasDistinctValues } from "./stitchIndicatorPanes.js"

type SliceClass = "age" | "sex" | "year"

const SLICE_CLASS_BY_FILTER_NAME: Record<string, SliceClass> = {
    age: "age",
    age_group: "age",
    agegroup: "age",
    agegroup_code: "age",
    decadal_age: "age",
    sex: "sex",
    sex_code: "sex",
    gender: "sex",
    year: "year",
    year_as_dimension: "year",
}

// An age-standardized series is a different measure from the age brackets
// beside it, so a list that contains one stays.
const AGE_STANDARDIZED = /standardi[sz]ed/i

// Two or three years in titles ("2022, 2024, 2026") are as often report
// editions or price bases as a time series
const MIN_YEARS_FROM_TITLES = 4

const YEAR = /^(?:19|20)\d\d$/
const DECADE = /^(?:1[89]|20)\d0s$/
const SEX =
    /^(?:male|female|males|females|men|women|boys|girls|both sexes|both)$/
const AGE_VOCABULARY =
    /^(?:(?:ages?|aged|under|over|older|younger|years?|yrs?|olds?|plus|than|to|and|or|less|more|up|at|birth|infancy|infants?|newborns?|adults?|children|child|adolescents?|elderly|all|total|groups?|\d+s?|[-–+<>≥≤(),.]|months?|days?|weeks?)\s*)+$/
// Digits in the shape of an age: a range, "70+" or "<5"
const AGE_SHAPE = /\d+\s*[-–]\s*\d+|\d+\s*\+|[<>≥≤]\s*\d+/
const AGE_WORD =
    /\b(?:under|over|aged|ages?|years?|yrs?|olds?|birth|infancy|older|younger)\b/

/**
 * The slice the indicators differ by, going by the ETL's slice metadata: they
 * must be cut from the same column of the same table, and differ in exactly
 * one filter, which is an age, sex or year.
 */
export function classifySliceFromMetadata(
    sliceMetadata: (VariableSliceMetadata | undefined)[]
): SliceClass | undefined {
    const slices = _.compact(sliceMetadata)
    if (slices.length < 2 || slices.length < sliceMetadata.length)
        return undefined
    if (hasDistinctValues(slices.map((slice) => slice.originalShortName)))
        return undefined
    if (hasDistinctValues(slices.map((slice) => slice.tablePath)))
        return undefined

    const filterNames = _.uniq(
        slices.flatMap((slice) => slice.filters.map((filter) => filter.name))
    )
    // A filter only some indicators have differs between them too: null
    // counts as one more value
    const valuesByFilterName = filterNames.map((name) => ({
        name,
        values: slices.map((slice) => {
            const filter = slice.filters.find((filter) => filter.name === name)
            return filter ? String(filter.value) : null
        }),
    }))
    const [varyingFilter, ...otherVaryingFilters] = valuesByFilterName.filter(
        ({ values }) => hasDistinctValues(values)
    )
    if (!varyingFilter || otherVaryingFilters.length > 0) return undefined

    const sliceClass =
        SLICE_CLASS_BY_FILTER_NAME[varyingFilter.name.toLowerCase()]
    const hasAgeStandardizedSeries = varyingFilter.values.some(
        (value) => value !== null && AGE_STANDARDIZED.test(value)
    )
    if (sliceClass === "age" && hasAgeStandardizedSeries) return undefined
    return sliceClass
}

const tokenize = (text: string): string[] =>
    text.toLowerCase().match(/\w+|[^\w\s]/g) ?? []

/**
 * What is left of each title once the words they all start and end with are
 * removed, and those shared words.
 */
function getTitleResidues(titles: string[]): {
    residues: string[]
    shared: string
} {
    const tokenLists = titles.map(tokenize)
    const [first] = tokenLists
    let prefixLength = 0
    while (
        tokenLists.every(
            (tokens) =>
                tokens.length > prefixLength &&
                tokens[prefixLength] === first[prefixLength]
        )
    )
        prefixLength++
    let suffixLength = 0
    while (
        tokenLists.every(
            (tokens) =>
                tokens.length > prefixLength + suffixLength &&
                tokens[tokens.length - 1 - suffixLength] ===
                    first[first.length - 1 - suffixLength]
        )
    )
        suffixLength++
    return {
        residues: tokenLists.map((tokens) =>
            tokens.slice(prefixLength, tokens.length - suffixLength).join(" ")
        ),
        shared: [
            ...first.slice(0, prefixLength),
            ...first.slice(first.length - suffixLength),
        ].join(" "),
    }
}

/**
 * The slice the titles differ by: what remains of each, once their shared
 * words are removed, must be a year or decade, a sex, or an age. Ages need an
 * age word somewhere ("Ages 0-4 | Ages 5-9"), since bare numbers are as
 * likely to be hurricane categories, hectare brackets or dollar thresholds.
 */
export function classifySliceFromTitles(
    titles: string[]
): SliceClass | undefined {
    const distinctTitles = _.uniq(titles.map((title) => title.trim()))
    if (distinctTitles.length < 2) return undefined
    const { residues, shared } = getTitleResidues(distinctTitles)
    if (residues.some((residue) => !residue)) return undefined
    if (residues.every((residue) => YEAR.test(residue) || DECADE.test(residue)))
        return _.uniq(residues).length >= MIN_YEARS_FROM_TITLES
            ? "year"
            : undefined
    if (residues.every((residue) => SEX.test(residue))) return "sex"
    const residuesReadAsAges = residues.every(
        (residue) =>
            AGE_VOCABULARY.test(residue) &&
            (AGE_SHAPE.test(residue) || AGE_WORD.test(residue))
    )
    const hasAgeWord =
        AGE_WORD.test(shared) ||
        residues.some((residue) => AGE_WORD.test(residue))
    return residuesReadAsAges && hasAgeWord ? "age" : undefined
}

/**
 * How much of its indicator list a stitched pane shows:
 * - none, when the indicators differ in nothing but their titles, since the
 *   list would only repeat the chart's legend;
 * - the first few, until the reader asks for the rest, when they are one
 *   measure sliced by age group, sex or year, and their short descriptions
 *   differ only in the way their titles do. The rest repeat the same
 *   description, which the pane can't show once for all of them;
 * - all of it otherwise. Title variants, units or "What you should know" that
 *   differ are always worth listing.
 */
export function getIndicatorListMode(
    indicators: StitchedIndicator[],
    /** Each indicator's, in the same order */
    sliceMetadata: (VariableSliceMetadata | undefined)[]
): IndicatorListMode {
    // Fields are only set on the indicators when they differ between them
    const differsBeyondDescriptions = indicators.some(
        (indicator) =>
            indicator.titleVariant || indicator.unit || indicator.descriptionKey
    )
    if (differsBeyondDescriptions) return "all"
    const descriptionsDiffer = indicators.some(
        (indicator) => indicator.descriptionShort
    )
    if (!descriptionsDiffer) return "none"

    const sliceClass =
        classifySliceFromMetadata(sliceMetadata) ??
        classifySliceFromTitles(indicators.map((indicator) => indicator.title))
    if (!sliceClass) return "all"

    const descriptions = indicators.map(
        (indicator) => indicator.descriptionShort ?? ""
    )
    return classifySliceFromTitles(descriptions) === sliceClass
        ? "firstFew"
        : "all"
}
