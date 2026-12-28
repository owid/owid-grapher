import * as React from "react"
import { useLayoutEffect, useMemo, useRef, useState } from "react"
import * as _ from "lodash-es"
import cx from "clsx"
import { AutoComplete, Button, Input, Popover, Select } from "antd"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faCaretDown, faFilter } from "@fortawesome/free-solid-svg-icons"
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
import { SetSearch } from "./useSearchQueryParam.js"

const SUGGESTION_VALUE_PREFIX = "\u0000suggestion:"

interface ChartSearchToolbarProps {
    query: string
    /** `push` marks a filter's choice, which Back undoes, unlike typing */
    onQueryChange: SetSearch
    tags: readonly NameCount[]
    authors: readonly NameCount[]
    autoFocus?: boolean
    facets?: readonly ChartSearchFacet[]
    searchedIn?: string
    /** How many rows the search found, e.g. from `describeResults` */
    summary?: React.ReactNode
}

function optionsOfIsFacet(facet: IsFacet): { value: string; label: string }[] {
    return Object.entries(IS_VALUES)
        .filter(([, value]) => value.facet === facet)
        .map(([name, value]) => ({ value: name, label: value.label }))
}

const IS_OPTIONS: Record<IsFacet, { value: string; label: string }[]> = {
    status: optionsOfIsFacet("status"),
    source: optionsOfIsFacet("source"),
    type: optionsOfIsFacet("type"),
}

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

const DATE_HELP: SearchHelpRow[] = [
    {
        example: "updated:4m",
        meaning: "Updated in the last 4 months (d days, m months, y years)",
    },
    {
        example: "published:2026-01-01..2026-03-31",
        meaning: "Published between these days",
    },
    {
        example: "published:2026-01-01..",
        meaning: "Published on this day or later",
    },
]

const COMBINING_HELP: SearchHelpRow[] = [
    {
        example: "tag:Energy tag:Health",
        meaning: 'Tagged "Energy" or "Health"',
    },
    { example: "tag:Energy is:draft", meaning: 'Tagged "Energy" and a draft' },
    {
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

/**
 * Where a filter is: in the bar, at a set width, or in the "More" popover,
 * where its list of options has to open within the popover, as a click
 * outside the popover closes it
 */
type FilterPlacement = { width: number } | { inMore: true }

/** What every filter's select shares: quieter than the search, tinted once set */
function filterProps(
    isSet: boolean,
    placement: FilterPlacement,
    className?: string
): Pick<
    React.ComponentProps<typeof Select>,
    "className" | "variant" | "style" | "getPopupContainer"
> {
    return {
        className: cx("chart-search__filter", className, {
            "chart-search__filter--set": isSet,
        }),
        variant: "filled",
        // The width the bar counts with to fit the filters beside the search
        style: "width" in placement ? { width: placement.width } : undefined,
        getPopupContainer:
            "inMore" in placement
                ? (trigger: HTMLElement) =>
                      trigger.parentElement ?? document.body
                : undefined,
    }
}

function NameFilter({
    placeholder,
    names,
    values,
    onChange,
    placement,
}: {
    placeholder: string
    names: readonly NameCount[]
    values: string[]
    onChange: (values: string[]) => void
    placement: FilterPlacement
}): React.ReactElement {
    const options = useMemo(() => nameOptions(names), [names])
    return (
        <Select
            {...filterProps(
                values.length > 0,
                placement,
                "chart-search__filter--names"
            )}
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

/** The width of an element, kept up to date as the window resizes */
function useWidth(ref: React.RefObject<HTMLElement | null>): number {
    const [width, setWidth] = useState(Infinity)
    // Measured before the first paint, so the bar never shows filters that
    // don't fit
    useLayoutEffect(() => {
        const element = ref.current
        if (!element) return
        setWidth(element.getBoundingClientRect().width)
        const observer = new ResizeObserver(([entry]) =>
            setWidth(entry.contentRect.width)
        )
        observer.observe(element)
        return () => observer.disconnect()
    }, [ref])
    return width
}

/**
 * The filters beside the search, in order of importance: the last ones are the
 * first to go into "More" when the bar is too narrow for all of them
 */
const FILTERS: { facet: ChartSearchFacet; width: number }[] = [
    { facet: "status", width: 120 },
    { facet: "tag", width: 170 },
    { facet: "author", width: 170 },
    { facet: "source", width: 150 },
    { facet: "type", width: 130 },
]

const SEARCH_MIN_WIDTH = 280
// The help button, and the gap before it
const HELP_WIDTH = 36
const GAP = { beforeFilters: 16, betweenFilters: 8 }
const MORE_WIDTH = 92

/**
 * How many of the filters, in order, fit beside the search, with the "More"
 * button if some don't
 */
function countFittingFilters(widths: number[], available: number): number {
    for (let count = widths.length; count > 0; count--) {
        const filters =
            _.sum(widths.slice(0, count)) + GAP.betweenFilters * (count - 1)
        const more = count < widths.length ? GAP.betweenFilters + MORE_WIDTH : 0
        const needed =
            SEARCH_MIN_WIDTH + HELP_WIDTH + GAP.beforeFilters + filters + more
        if (needed <= available) return count
    }
    return 0
}

export function ChartSearchToolbar({
    query,
    onQueryChange,
    tags,
    authors,
    autoFocus,
    facets = ALL_CHART_SEARCH_FACETS,
    searchedIn = "the title, variant, notes, slug, id, chart type, tags and people",
    summary,
}: ChartSearchToolbarProps): React.ReactElement {
    const [typedQuery, setTypedQuery] = useState<string | undefined>()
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
        onQueryChange(suggestion.resultingQuery, {
            push: !suggestion.expectsValue,
        })
        if (suggestion.expectsValue) {
            setTypedQuery(suggestion.resultingQuery)
            keepOpen.current = true
            setIsOpen(true)
        } else setTypedQuery(undefined)
    }

    const setFacet = (
        facet: ChartSearchFacet,
        values: readonly string[]
    ): void =>
        onQueryChange(setFacetValues(query, facet, values), { push: true })
    const setSingleFacet = (
        facet: ChartSearchFacet,
        value: string | undefined
    ): void => setFacet(facet, value ? [value] : [])

    const renderFilter = (
        facet: ChartSearchFacet,
        placement: FilterPlacement
    ): React.ReactElement => {
        if (facet === "tag" || facet === "author")
            return (
                <NameFilter
                    key={facet}
                    placeholder={facet === "tag" ? "Tags" : "Authors"}
                    names={facet === "tag" ? tags : authors}
                    values={getFacetValues(query, facet)}
                    onChange={(values) => setFacet(facet, values)}
                    placement={placement}
                />
            )
        const value = getFacetValues(query, facet)[0]
        return (
            <Select
                key={facet}
                {...filterProps(!!value, placement)}
                placeholder={_.capitalize(facet)}
                allowClear
                value={value}
                options={IS_OPTIONS[facet]}
                onChange={(value?: string) => setSingleFacet(facet, value)}
                popupMatchSelectWidth={false}
            />
        )
    }

    const barRef = useRef<HTMLDivElement>(null)
    const barWidth = useWidth(barRef)
    const filters = FILTERS.filter(({ facet }) => facets.includes(facet))
    const fitting = countFittingFilters(
        filters.map(({ width }) => width),
        barWidth
    )
    const inBar = filters.slice(0, fitting)
    const inMore = filters.slice(fitting)
    const setInMore = inMore.filter(
        ({ facet }) => getFacetValues(query, facet).length > 0
    ).length

    return (
        <div className="chart-search">
            <div className="chart-search__bar" ref={barRef}>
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
                            placeholder={`Search, or filter: tag:Energy is:draft${facets.includes("author") ? " author:…" : ""}`}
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
                        <SearchHelpTable heading="Dates" rows={DATE_HELP} />
                        <SearchHelpTable
                            heading="Combining"
                            rows={COMBINING_HELP}
                        />
                        <p className="search-help__note">
                            Words are looked for in {searchedIn}.
                        </p>
                    </SearchHelp>
                </div>
                <div className="chart-search__filters">
                    {inBar.map(({ facet, width }) =>
                        renderFilter(facet, { width })
                    )}
                    {inMore.length > 0 && (
                        <Popover
                            trigger="click"
                            placement="bottomRight"
                            arrow={false}
                            content={
                                <div className="chart-search__more">
                                    {inMore.map(({ facet }) =>
                                        renderFilter(facet, { inMore: true })
                                    )}
                                </div>
                            }
                        >
                            <Button
                                className={cx("chart-search__more-button", {
                                    "chart-search__filter--set": setInMore > 0,
                                })}
                                color="default"
                                variant="filled"
                                // Too narrow for any filter beside the search,
                                // just an icon
                                aria-label={
                                    inBar.length === 0 ? "Filters" : undefined
                                }
                                icon={
                                    inBar.length === 0 && (
                                        <FontAwesomeIcon icon={faFilter} />
                                    )
                                }
                            >
                                {inBar.length > 0 ? (
                                    <>
                                        More
                                        {setInMore > 0 && ` (${setInMore})`}
                                        <FontAwesomeIcon icon={faCaretDown} />
                                    </>
                                ) : (
                                    setInMore > 0 && setInMore
                                )}
                            </Button>
                        </Popover>
                    )}
                </div>
            </div>
            {(summary || hasChartFilters(query)) && (
                <div className="chart-search__summary">
                    {summary}
                    {hasChartFilters(query) && (
                        <Button
                            className="chart-search__clear"
                            type="link"
                            size="small"
                            onClick={() => onQueryChange("", { push: true })}
                        >
                            Clear all
                        </Button>
                    )}
                </div>
            )}
        </div>
    )
}
