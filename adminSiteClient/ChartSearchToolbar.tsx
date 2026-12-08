import * as React from "react"
import { useMemo, useRef, useState } from "react"
import * as _ from "lodash-es"
import { AutoComplete, Button, Input, Select } from "antd"
import {
    ALL_CHART_SEARCH_FACETS,
    ChartSearchFacet,
    getFacetValues,
    hasChartFilters,
    IS_VALUES,
    IsFacet,
    NameCount,
    setFacetValues,
    suggestChartSearchTerms,
} from "./chartSearchQuery.js"
import { SearchHelp, SearchHelpRow, SearchHelpTable } from "./SearchHelp.js"

const SUGGESTION_VALUE_PREFIX = "\u0000suggestion:"

interface ChartSearchToolbarProps {
    query: string
    onQueryChange: (query: string) => void
    tags: readonly NameCount[]
    authors: readonly NameCount[]
    autoFocus?: boolean
    facets?: readonly ChartSearchFacet[]
    searchedIn?: string
}

function optionsOfIsFacet(facet: IsFacet): { value: string; label: string }[] {
    return Object.entries(IS_VALUES)
        .filter(([, value]) => value.facet === facet)
        .map(([name, value]) => ({ value: name, label: value.label }))
}

const STATUS_OPTIONS = optionsOfIsFacet("status")
const SOURCE_OPTIONS = optionsOfIsFacet("source")
const TYPE_OPTIONS = optionsOfIsFacet("type")

const WORD_HELP: SearchHelpRow[] = [
    { example: "solar wind", meaning: 'Contains "solar" and "wind"' },
    { example: '"solar power"', meaning: "Contains the exact phrase" },
    { example: "-wind", meaning: 'Doesn\'t contain "wind"' },
]

const FILTER_HELP: (SearchHelpRow & { facet: ChartSearchFacet })[] = [
    ...Object.entries(IS_VALUES).map(([name, { facet, label }]) => ({
        facet,
        example: `is:${name}`,
        meaning: label,
    })),
    { facet: "tag", example: "tag:Energy", meaning: 'Tagged "Energy"' },
    {
        facet: "tag",
        example: "tag:ener",
        meaning: 'Any tag that starts with "ener"',
    },
    {
        facet: "tag",
        example: 'tag:"Air Pollution"',
        meaning: "Quote a name that has spaces",
    },
    {
        facet: "author",
        example: "author:ada",
        meaning:
            'Last edited or published by someone whose name starts with "ada"',
    },
]

const COMBINING_HELP: (SearchHelpRow & { facets: ChartSearchFacet[] })[] = [
    {
        facets: ["tag"],
        example: "tag:Energy tag:Health",
        meaning: 'Tagged "Energy" or "Health"',
    },
    {
        facets: ["tag", "status"],
        example: "tag:Energy is:draft",
        meaning: 'Tagged "Energy" and a draft',
    },
    {
        facets: ["status"],
        example: "-is:draft",
        meaning: "Not a draft. A minus excludes any filter",
    },
]

interface NameOption {
    value: string
    label: string
    count: number
}

function nameOptions(names: readonly NameCount[]): NameOption[] {
    return names.map(({ name, count }) => ({ value: name, label: name, count }))
}

function renderNameOption(option: { data: NameOption }): React.ReactNode {
    return <NameWithCount name={option.data.label} count={option.data.count} />
}

function NameWithCount({
    name,
    count,
}: {
    name: string
    count?: number
}): React.ReactElement {
    return (
        <span className="chart-search__option">
            <span className="chart-search__name">{name}</span>
            {count !== undefined && (
                <span className="chart-search__count">
                    {count.toLocaleString()}
                </span>
            )}
        </span>
    )
}

function canonicalValues(
    values: string[],
    names: readonly NameCount[]
): string[] {
    const byLowerName = new Map(
        names.map(({ name }) => [name.toLowerCase(), name])
    )
    return _.uniq(
        values.map((value) => byLowerName.get(value.toLowerCase()) ?? value)
    )
}

function NameFilter({
    placeholder,
    names,
    values,
    onChange,
}: {
    placeholder: string
    names: readonly NameCount[]
    values: string[]
    onChange: (values: string[]) => void
}): React.ReactElement {
    const options = useMemo(() => nameOptions(names), [names])
    return (
        <Select
            className="chart-search__filter chart-search__filter--names"
            mode="multiple"
            placeholder={placeholder}
            allowClear
            maxTagCount={1}
            showSearch={{ optionFilterProp: "value" }}
            value={canonicalValues(values, names)}
            options={options}
            optionRender={renderNameOption}
            onChange={onChange}
            popupMatchSelectWidth={280}
        />
    )
}

function filterExamples(facets: readonly ChartSearchFacet[]): string {
    return [
        facets.includes("tag") && "tag:Energy",
        facets.includes("status") && "is:draft",
        facets.includes("author") && "author:…",
    ]
        .filter(Boolean)
        .join(" ")
}

export function ChartSearchToolbar({
    query,
    onQueryChange,
    tags,
    authors,
    autoFocus,
    facets = ALL_CHART_SEARCH_FACETS,
    searchedIn = "the title, variant, notes, slug, id, chart type, tags and people",
}: ChartSearchToolbarProps): React.ReactElement {
    const [typedQuery, setTypedQuery] = useState<string | undefined>()
    const combiningHelp = COMBINING_HELP.filter((row) =>
        row.facets.every((facet) => facets.includes(facet))
    )
    const suggestions = useMemo(
        () =>
            query === typedQuery
                ? suggestChartSearchTerms(query, { tags, authors, facets })
                : [],
        [query, typedQuery, tags, authors, facets]
    )
    // An option's value is its index, not the query it leads to: the select
    // highlights an option whose value begins with what was typed, so `is:dr`
    // would preselect `is:draft` (and Enter take it) but `ener` not preselect
    // `tag:Energy`. With nothing preselected, Enter only ever takes a
    // suggestion picked with the arrow keys.
    const suggestionOptions = useMemo(
        () =>
            Object.entries(
                _.groupBy(
                    suggestions.map((suggestion, index) => ({
                        suggestion,
                        value: `${SUGGESTION_VALUE_PREFIX}${index}`,
                    })),
                    ({ suggestion }) => suggestion.group
                )
            ).map(([group, options]) => ({
                label: group,
                options: options.map(({ suggestion, value }) => ({
                    value,
                    label: (
                        <NameWithCount
                            name={suggestion.label}
                            count={suggestion.count}
                        />
                    ),
                })),
            })),
        [suggestions]
    )
    // Picking a field (`author:`) closes the list like any pick, but what
    // comes next is choosing its value, so the list opens again for that
    const [isOpen, setIsOpen] = useState(false)
    const keepOpen = useRef(false)
    const onOpenChange = (open: boolean): void => {
        if (!open && keepOpen.current) {
            keepOpen.current = false
            return
        }
        setIsOpen(open)
    }

    const onInputChange = (value: string): void => {
        if (!value.startsWith(SUGGESTION_VALUE_PREFIX)) {
            keepOpen.current = false
            setTypedQuery(value)
            return onQueryChange(value)
        }
        const index = Number(value.slice(SUGGESTION_VALUE_PREFIX.length))
        const suggestion = suggestions[index]
        if (!suggestion) return
        onQueryChange(suggestion.resultingQuery)
        if (suggestion.expectsValue) {
            setTypedQuery(suggestion.resultingQuery)
            keepOpen.current = true
            setIsOpen(true)
        } else setTypedQuery(undefined)
    }

    const setFacet = (
        facet: ChartSearchFacet,
        values: readonly string[]
    ): void => onQueryChange(setFacetValues(query, facet, values))
    const setSingleFacet = (
        facet: ChartSearchFacet,
        value: string | undefined
    ): void => setFacet(facet, value ? [value] : [])

    return (
        <div className="chart-search">
            <div className="chart-search__box">
                <AutoComplete
                    className="chart-search__input"
                    value={query}
                    options={suggestionOptions}
                    onChange={onInputChange}
                    open={isOpen && suggestions.length > 0}
                    onOpenChange={onOpenChange}
                    defaultActiveFirstOption={false}
                    popupMatchSelectWidth={500}
                >
                    <Input
                        placeholder={`Search, or filter: ${filterExamples(facets)}`}
                        allowClear
                        autoFocus={autoFocus}
                    />
                </AutoComplete>
                <SearchHelp>
                    <SearchHelpTable heading="Words" rows={WORD_HELP} />
                    <SearchHelpTable
                        heading="Filters"
                        rows={FILTER_HELP.filter((row) =>
                            facets.includes(row.facet)
                        )}
                    />
                    {combiningHelp.length > 0 && (
                        <SearchHelpTable
                            heading="Combining"
                            rows={combiningHelp}
                        />
                    )}
                    <p className="search-help__note">
                        Words are looked for in {searchedIn}.
                    </p>
                </SearchHelp>
            </div>
            <div className="chart-search__filters">
                {facets.includes("status") && (
                    <Select
                        className="chart-search__filter"
                        placeholder="Status"
                        allowClear
                        value={getFacetValues(query, "status")[0]}
                        options={STATUS_OPTIONS}
                        onChange={(value?: string) =>
                            setSingleFacet("status", value)
                        }
                    />
                )}
                {facets.includes("source") && (
                    <Select
                        className="chart-search__filter chart-search__filter--wide"
                        placeholder="Source"
                        allowClear
                        value={getFacetValues(query, "source")[0]}
                        options={SOURCE_OPTIONS}
                        onChange={(value?: string) =>
                            setSingleFacet("source", value)
                        }
                        popupMatchSelectWidth={false}
                    />
                )}
                {facets.includes("type") && (
                    <Select
                        className="chart-search__filter chart-search__filter--wide"
                        placeholder="Type"
                        allowClear
                        value={getFacetValues(query, "type")[0]}
                        options={TYPE_OPTIONS}
                        onChange={(value?: string) =>
                            setSingleFacet("type", value)
                        }
                        popupMatchSelectWidth={false}
                    />
                )}
                {facets.includes("tag") && (
                    <NameFilter
                        placeholder="Tags"
                        names={tags}
                        values={getFacetValues(query, "tag")}
                        onChange={(values) => setFacet("tag", values)}
                    />
                )}
                {facets.includes("author") && (
                    <NameFilter
                        placeholder="Authors"
                        names={authors}
                        values={getFacetValues(query, "author")}
                        onChange={(values) => setFacet("author", values)}
                    />
                )}
                {hasChartFilters(query) && (
                    <Button type="link" onClick={() => onQueryChange("")}>
                        Clear all
                    </Button>
                )}
            </div>
        </div>
    )
}
