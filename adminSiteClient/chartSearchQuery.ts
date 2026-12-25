import * as _ from "lodash-es"
import {
    formatSearchTerm,
    parseSearchQuery,
    parseSearchTerm,
    SearchFieldHelp,
    SearchTerm,
} from "../adminShared/variableSearch.js"
import {
    buildRegexFromSearchWord,
    filterFunctionForSearchWords,
    SearchWord,
    textSearchWords,
} from "../adminShared/search.js"
import type { ChartListItem } from "./ChartList.js"
import { getChartListItemEtlSource, hasEtlDrift } from "./etlChartSync.js"
import { plural } from "./variableSearchQuery.js"
import {
    DateFilter,
    dateFilterPredicate,
    formatDateFilter,
    parseDateFilter,
} from "./dateFilter.js"

export const CHART_SEARCH_FIELDS = [
    {
        name: "is",
        type: "string",
        description: "draft, published, etl, drifted or admin",
    },
    { name: "tag", type: "string", description: "Has this tag" },
    {
        name: "author",
        type: "string",
        description: "Last edited or published by this person",
    },
] as const satisfies readonly SearchFieldHelp[]

export type ChartSearchField = (typeof CHART_SEARCH_FIELDS)[number]["name"]

const FIELD_NAMES: ReadonlySet<string> = new Set(
    CHART_SEARCH_FIELDS.map((field) => field.name)
)

export type ChartSearchFacet = IsFacet | "tag" | "author"

export type IsFacet = "status" | "source" | "type"

export const ALL_CHART_SEARCH_FACETS: readonly ChartSearchFacet[] = [
    "status",
    "source",
    "tag",
    "author",
]

export interface SearchableChart {
    searchedText: (string | undefined)[]
    isPublished: boolean
    isEtl: boolean
    isDrifted: boolean
    isDataExplorer?: boolean
    tags: string[]
    authors: string[]
    updatedAt?: string
    publishedAt?: string
}

export function searchableChart(chart: ChartListItem): SearchableChart {
    const etlSource = getChartListItemEtlSource(chart)
    return {
        searchedText: chartTextFields(chart),
        isPublished: !!chart.isPublished,
        isEtl: chart.isEtlManaged,
        isDrifted: !!etlSource && hasEtlDrift(etlSource.drift),
        tags: chart.tags.map((tag) => tag.name),
        authors: [chart.lastEditedBy, chart.publishedBy],
        updatedAt: chart.lastEditedAt,
        publishedAt: chart.publishedAt,
    }
}

/**
 * The columns a list filters by date, e.g. `updated:4m` or
 * `published:2026-01-01..2026-03-31` (see `parseDateFilter`)
 */
export type ChartDateField = "updated" | "published"

const DATE_OF_FIELD = {
    updated: (chart) => chart.updatedAt,
    published: (chart) => chart.publishedAt,
} as const satisfies Record<
    ChartDateField,
    (chart: SearchableChart) => string | undefined
>

/**
 * The date filter a term sets, if it's one. Any other term, a malformed date
 * included, is searched as text, and so is a negated one, as leaving out a
 * range of days would rarely be meant.
 */
function dateFilterOfTerm(
    term: SearchTerm
): { field: ChartDateField; filter: DateFilter } | undefined {
    if (
        term.negate ||
        !(term.field === "updated" || term.field === "published")
    )
        return undefined
    const filter = parseDateFilter(term.value.toLowerCase())
    return filter && { field: term.field, filter }
}

interface IsValue {
    facet: IsFacet
    label: string
    test: (chart: SearchableChart) => boolean
}

export const IS_VALUES = {
    published: {
        facet: "status",
        label: "Published",
        test: (chart) => chart.isPublished,
    },
    draft: {
        facet: "status",
        label: "Draft",
        test: (chart) => !chart.isPublished,
    },
    etl: {
        facet: "source",
        label: "Created in ETL",
        test: (chart) => chart.isEtl,
    },
    drifted: {
        facet: "source",
        label: "Created in ETL, then changed in the admin",
        test: (chart) => chart.isDrifted,
    },
    admin: {
        facet: "source",
        label: "Created in the admin",
        test: (chart) => !chart.isEtl,
    },
    explorer: {
        facet: "type",
        label: "Explorer",
        test: (chart) => !!chart.isDataExplorer,
    },
    datapage: {
        facet: "type",
        label: "Data page",
        test: (chart) => !chart.isDataExplorer,
    },
} as const satisfies Record<string, IsValue>

function isValueOf(value: string): IsValue | undefined {
    return (IS_VALUES as Record<string, IsValue>)[value.toLowerCase()]
}

function facetOfTerm(term: SearchTerm): ChartSearchFacet | undefined {
    if (isTextTerm(term)) return undefined
    if (term.field === "is") return isValueOf(term.value)?.facet
    return term.field as ChartSearchFacet
}

function nameMatcher(
    value: string,
    knownNames: () => ReadonlySet<string>
): (name: string | undefined) => boolean {
    const wanted = value.toLowerCase()
    const isExact = knownNames().has(wanted)
    return (name) => {
        if (!name) return false
        const lower = name.toLowerCase()
        return isExact ? lower === wanted : lower.startsWith(wanted)
    }
}

interface ChartFilter {
    facet: ChartSearchFacet
    negate: boolean
    test: (chart: SearchableChart) => boolean
}

function isTextTerm(term: SearchTerm): boolean {
    return term.field === undefined || !FIELD_NAMES.has(term.field)
}

function toSearchWord(word: string, exclude: boolean): SearchWord {
    return { word, regex: buildRegexFromSearchWord(word), exclude }
}

function textWords(terms: SearchTerm[]): SearchWord[] {
    return terms
        .filter((term) => isTextTerm(term) && !dateFilterOfTerm(term))
        .flatMap(textSearchWords)
}

function chartTextFields(chart: ChartListItem): (string | undefined)[] {
    return [
        chart.title,
        chart.variantName,
        chart.internalNotes,
        chart.publishedBy,
        chart.lastEditedBy,
        `${chart.id}`,
        chart.slug,
        chart.hasChartTab !== false ? chart.type : undefined,
        chart.hasMapTab ? "Map" : undefined,
        ...chart.tags.map((tag) => tag.name),
    ]
}

export function chartSearchFilter<Row>(
    query: string,
    rows: readonly Row[],
    describe: (row: Row) => SearchableChart
): (row: Row) => boolean {
    const terms = parseSearchQuery(query)

    const described = new Map<Row, SearchableChart>()
    const describeOnce = (row: Row): SearchableChart => {
        let chart = described.get(row)
        if (!chart) {
            chart = describe(row)
            described.set(row, chart)
        }
        return chart
    }
    const charts = _.once(() => rows.map(describeOnce))
    const tagNames = _.once(
        () =>
            new Set(
                charts().flatMap((chart) =>
                    chart.tags.map((tag) => tag.toLowerCase())
                )
            )
    )
    const authorNames = _.once(
        () =>
            new Set(
                charts()
                    .flatMap((chart) => chart.authors)
                    .filter(Boolean)
                    .map((name) => name.toLowerCase())
            )
    )

    const filters: ChartFilter[] = []
    for (const term of terms) {
        const facet = facetOfTerm(term)
        if (!facet || !term.value) continue
        const add = (test: ChartFilter["test"]): void => {
            filters.push({ facet, negate: term.negate, test })
        }
        switch (facet) {
            case "status":
            case "source":
            case "type":
                add(isValueOf(term.value)!.test)
                break
            case "tag": {
                const matches = nameMatcher(term.value, tagNames)
                add((chart) => chart.tags.some(matches))
                break
            }
            case "author": {
                const matches = nameMatcher(term.value, authorNames)
                add((chart) => chart.authors.some(matches))
                break
            }
        }
    }

    const matchesText = filterFunctionForSearchWords(
        textWords(terms),
        (chart: SearchableChart) => chart.searchedText
    )
    const dateFilters = terms.flatMap((term) => {
        const dateFilter = dateFilterOfTerm(term)
        if (!dateFilter) return []
        const matches = dateFilterPredicate(dateFilter.filter)
        return [{ field: dateFilter.field, matches }]
    })
    const facets = Object.values(
        _.groupBy(filters, (filter) => filter.facet)
    ).map((group) => {
        const [excluded, included] = _.partition(group, (f) => f.negate)
        return { included, excluded }
    })

    return (row) => {
        const chart = describeOnce(row)
        return (
            matchesText(chart) &&
            dateFilters.every(({ field, matches }) => {
                const time = DATE_OF_FIELD[field](chart)
                return !!time && matches(time)
            }) &&
            facets.every(
                ({ included, excluded }) =>
                    (included.length === 0 ||
                        included.some((filter) => filter.test(chart))) &&
                    excluded.every((filter) => !filter.test(chart))
            )
        )
    }
}

export function chartSearchWordsToHighlight(query: string): {
    inText: SearchWord[]
    inAuthors: SearchWord[]
} {
    const terms = parseSearchQuery(query)
    const authors = terms
        .filter((term) => !term.negate && facetOfTerm(term) === "author")
        .map((term) => term.value)
        .filter(Boolean)
        .map((word) => toSearchWord(word, false))
    const inText = textWords(terms)
    return { inText, inAuthors: [...inText, ...authors] }
}

export function formatTerm(
    field: ChartSearchField,
    value: string,
    negate = false
): string {
    const quoted = /\s/.test(value) ? `"${value}"` : value
    return `${negate ? "-" : ""}${field}:${quoted}`
}

function reformatTerm(term: SearchTerm): string {
    if (!isTextTerm(term))
        return formatTerm(
            term.field as ChartSearchField,
            term.value,
            term.negate
        )
    return formatSearchTerm(term)
}

function fieldOfFacet(facet: ChartSearchFacet): ChartSearchField {
    return facet === "status" || facet === "source" || facet === "type"
        ? "is"
        : facet
}

export function getFacetValues(
    query: string,
    facet: ChartSearchFacet
): string[] {
    return parseSearchQuery(query)
        .filter((term) => !term.negate && term.value)
        .filter((term) => facetOfTerm(term) === facet)
        .map((term) =>
            term.field === "is" ? term.value.toLowerCase() : term.value
        )
}

export function setFacetValues(
    query: string,
    facet: ChartSearchFacet,
    values: readonly string[]
): string {
    const field = fieldOfFacet(facet)
    const picked = new Set(values.map((value) => value.toLowerCase()))
    const kept = parseSearchQuery(query)
        .filter(
            (term) =>
                facetOfTerm(term) !== facet ||
                (term.negate &&
                    term.value &&
                    !picked.has(term.value.toLowerCase()))
        )
        .map(reformatTerm)
    return [...kept, ...values.map((value) => formatTerm(field, value))].join(
        " "
    )
}

/** Filters by just this author, or clears the filter if it already does */
export function toggleAuthorFacet(query: string, author: string): string {
    const current = getFacetValues(query, "author")
    const isOnlyAuthor =
        current.length === 1 &&
        current[0].toLowerCase() === author.toLowerCase()
    return setFacetValues(query, "author", isOnlyAuthor ? [] : [author])
}

export function getDateFilter(
    query: string,
    field: ChartDateField
): DateFilter | undefined {
    return parseSearchQuery(query)
        .map(dateFilterOfTerm)
        .findLast((date) => date?.field === field)?.filter
}

/** The query filtering this column by `filter`, or not by date if undefined */
export function setDateFilter(
    query: string,
    field: ChartDateField,
    filter: DateFilter | undefined
): string {
    const current = getDateFilter(query, field)
    const formatted = filter && formatDateFilter(filter)
    if (formatted === (current && formatDateFilter(current))) return query
    const kept = parseSearchQuery(query)
        .filter((term) => dateFilterOfTerm(term)?.field !== field)
        .map(reformatTerm)
    return [...kept, ...(formatted ? [`${field}:${formatted}`] : [])].join(" ")
}

export function hasChartFilters(query: string): boolean {
    return parseSearchQuery(query).some(
        (term) =>
            (term.value !== "" && facetOfTerm(term) !== undefined) ||
            dateFilterOfTerm(term) !== undefined
    )
}

export interface NameCount {
    name: string
    count: number
}

export type SuggestionGroup =
    | "Tags"
    | "Authors"
    | "Status and source"
    | "Filters"

export interface ChartSearchSuggestion {
    resultingQuery: string
    group: SuggestionGroup
    label: string
    count?: number
    expectsValue?: boolean
}

export function splitOffCurrentTerm(query: string): {
    before: string
    current: string
} {
    const last = tokenize(query).tokens.at(-1)
    const start =
        last && last.start + last.text.length === query.length
            ? last.start
            : query.length
    return { before: query.slice(0, start), current: query.slice(start) }
}

const MAX_NAMES = { field: 8, word: 4 }

const MIN_SUGGESTION_LENGTH = 3

function matchingNames(
    names: readonly NameCount[],
    value: string,
    exclude: ReadonlySet<string>
): NameCount[] {
    const wanted = value.toLowerCase()
    return _.sortBy(
        names.filter(
            ({ name }) =>
                name.toLowerCase().includes(wanted) &&
                !exclude.has(name.toLowerCase())
        ),
        [
            ({ name }) => !name.toLowerCase().startsWith(wanted),
            ({ count }) => -count,
        ]
    )
}

interface Token {
    start: number
    text: string
}

function tokenize(query: string): { tokens: Token[]; inQuotes: boolean } {
    const tokens: Token[] = []
    let inQuotes = false
    let current: Token | undefined
    for (let i = 0; i < query.length; i++) {
        const char = query[i]
        if (char === '"') inQuotes = !inQuotes
        if (/\s/.test(char) && !inQuotes) {
            if (current) tokens.push(current)
            current = undefined
        } else if (current) current.text += char
        else current = { start: i, text: char }
    }
    if (current) tokens.push(current)
    return { tokens, inQuotes }
}

const MAX_PHRASE_WORDS = 4

interface Phrase {
    start: number
    value: string
    field?: "tag" | "author"
    negate?: boolean
}

function isPlainWord(token: Token): boolean {
    return (
        !token.text.includes('"') &&
        !token.text.startsWith("-") &&
        parseSearchTerm(token.text).field === undefined
    )
}

function trailingPlainWords(tokens: Token[]): Token[] {
    const words: Token[] = []
    for (let i = tokens.length - 1; i >= 0; i--) {
        if (!isPlainWord(tokens[i]) || words.length === MAX_PHRASE_WORDS) break
        words.unshift(tokens[i])
    }
    return words
}

function nameTermWithWords(
    headToken: Token | undefined,
    words: Token[],
    join: (parts: string[]) => string,
    hasTrailingSpace: boolean
): Phrase | undefined {
    const head = headToken && parseSearchTerm(headToken.text)
    if (
        !head ||
        !head.value ||
        headToken.text.includes('"') ||
        (head.field !== "tag" && head.field !== "author") ||
        (words.length === 0 && !hasTrailingSpace)
    )
        return undefined
    return {
        start: headToken.start,
        value: join([head.value, ...words.map((word) => word.text)]),
        field: head.field,
        negate: head.negate,
    }
}

function wordPhrases(
    words: Token[],
    join: (parts: string[]) => string,
    hasTrailingSpace: boolean
): Phrase[] {
    const minWords = hasTrailingSpace ? 1 : 2
    return _.range(words.length, minWords - 1, -1).map((k) => {
        const phraseWords = words.slice(-k)
        return {
            start: phraseWords[0].start,
            value: join(phraseWords.map((word) => word.text)),
        }
    })
}

function trailingPhrases(query: string): Phrase[] {
    const { tokens, inQuotes } = tokenize(query)
    if (inQuotes) return []
    const words = trailingPlainWords(tokens)
    const hasTrailingSpace = /\s$/.test(query)
    const join = (parts: string[]): string =>
        parts.join(" ") + (hasTrailingSpace ? " " : "")

    const headToken = tokens[tokens.length - words.length - 1]
    const nameTerm = nameTermWithWords(headToken, words, join, hasTrailingSpace)
    return [
        ...(nameTerm ? [nameTerm] : []),
        ...wordPhrases(words, join, hasTrailingSpace),
    ].filter((phrase) => phrase.value.trim().length >= MIN_SUGGESTION_LENGTH)
}

export function suggestChartSearchTerms(
    query: string,
    {
        tags,
        authors,
        facets = ALL_CHART_SEARCH_FACETS,
    }: {
        tags: readonly NameCount[]
        authors: readonly NameCount[]
        facets?: readonly ChartSearchFacet[]
    }
): ChartSearchSuggestion[] {
    const takenIn = (
        before: string,
        field: ChartSearchField
    ): ReadonlySet<string> =>
        new Set(
            parseSearchQuery(before)
                .filter((term) => term.field === field && term.value)
                .map((term) => term.value.toLowerCase())
        )
    const nameSuggestions = (
        facet: "tag" | "author",
        value: string,
        max: number,
        before: string,
        negate = false
    ): ChartSearchSuggestion[] =>
        matchingNames(
            facet === "tag" ? tags : authors,
            value,
            takenIn(before, facet)
        )
            .slice(0, max)
            .map(({ name, count }) => ({
                resultingQuery: `${before}${formatTerm(facet, name, negate)} `,
                group: facet === "tag" ? "Tags" : "Authors",
                label: name,
                count,
            }))

    let phraseSuggestions: ChartSearchSuggestion[] = []
    for (const phrase of trailingPhrases(query)) {
        const before = query.slice(0, phrase.start)
        const facets = phrase.field
            ? [phrase.field]
            : (["tag", "author"] as const)
        phraseSuggestions = facets.flatMap((facet) =>
            nameSuggestions(
                facet,
                phrase.value,
                phrase.field ? MAX_NAMES.field : MAX_NAMES.word,
                before,
                phrase.negate
            )
        )
        if (phraseSuggestions.length > 0) break
    }

    const { before, current } = splitOffCurrentTerm(query)
    if (!current) return phraseSuggestions
    const term = parseSearchTerm(current.replaceAll('"', ""))

    const isTaken = takenIn(before, "is")
    const isSuggestions = (value: string): ChartSearchSuggestion[] =>
        Object.entries(IS_VALUES)
            .filter(
                ([name, { facet, label }]) =>
                    facets.includes(facet) &&
                    !isTaken.has(name) &&
                    (name.startsWith(value.toLowerCase()) ||
                        label.toLowerCase().startsWith(value.toLowerCase()))
            )
            .map(([name, { label }]) => ({
                resultingQuery: `${before}${formatTerm("is", name, term.negate)} `,
                group: "Status and source",
                label: `${formatTerm("is", name)} — ${label}`,
            }))

    switch (term.field) {
        case "tag":
        case "author":
            return nameSuggestions(
                term.field,
                term.value,
                MAX_NAMES.field,
                before,
                term.negate
            )
        case "is":
            return isSuggestions(term.value)
        case undefined:
            break
    }

    if (term.field !== undefined || term.value.length < MIN_SUGGESTION_LENGTH)
        return phraseSuggestions

    const fieldSuggestions: ChartSearchSuggestion[] =
        CHART_SEARCH_FIELDS.filter(
            (field) =>
                facets.some((facet) => fieldOfFacet(facet) === field.name) &&
                field.name.startsWith(term.value.toLowerCase())
        ).map((field) => ({
            resultingQuery: `${before}${term.negate ? "-" : ""}${field.name}:`,
            group: "Filters",
            label: `${field.name}: — ${field.description}`,
            expectsValue: true,
        }))

    const wordNameSuggestions =
        phraseSuggestions.length > 0
            ? []
            : (["tag", "author"] as const).flatMap((facet) =>
                  nameSuggestions(
                      facet,
                      term.value,
                      MAX_NAMES.word,
                      before,
                      term.negate
                  )
              )
    return [
        ...phraseSuggestions,
        ...wordNameSuggestions,
        ...isSuggestions(term.value),
        ...fieldSuggestions,
    ]
}

export function countNames<Row>(
    rows: readonly Row[],
    namesOf: (row: Row) => (string | undefined | null)[]
): NameCount[] {
    const counts = new Map<string, number>()
    for (const row of rows)
        for (const name of new Set(namesOf(row)))
            if (name) counts.set(name, (counts.get(name) ?? 0) + 1)
    return _.sortBy(
        [...counts].map(([name, count]) => ({ name, count })),
        [({ count }) => -count, ({ name }) => name]
    )
}

/** "5,230 charts", or "12 of 5,230 charts" when a search narrows them */
export function describeResults(
    found: number,
    total: number,
    noun: string
): string {
    const all = plural(total, noun)
    return found === total ? all : `${found.toLocaleString()} of ${all}`
}
