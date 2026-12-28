import { useRef, useState, useEffect, useMemo } from "react"
import * as React from "react"
import { createRoot, Root } from "react-dom/client"
import urljoin from "url-join"
import { useTopicTagGraph, useTagGraphTopics } from "./searchHooks.js"
import {
    AutocompleteApi,
    AutocompleteSource,
    autocomplete,
} from "@algolia/autocomplete-js"
import { createLocalStorageRecentSearchesPlugin } from "@algolia/autocomplete-plugin-recent-searches"
import {
    ChartRecordType,
    Filter,
    FilterType,
    SearchAutocompleteChartHit,
    SearchAutocompletePageHit,
    SearchAutocompleteResponse,
    SynonymMap,
    SearchResultType,
    SearchUrlParam,
} from "@ourworldindata/types"
import { getCanonicalUrl } from "@ourworldindata/components"
import {
    BAKED_BASE_URL,
    BAKED_GRAPHER_URL,
} from "../../settings/clientSettings.mjs"
import { DEFAULT_SEARCH_PLACEHOLDER } from "./searchClient.js"
import { queryAutocomplete } from "./queries.js"
import { SearchHighlightedText } from "./SearchHighlightedText.js"
import {
    suggestFiltersFromQuerySuffix,
    getFilterIcon,
    getItemUrlForFilter,
    getPageTypeNameAndIcon,
    SEARCH_BASE_PATH,
} from "./searchUtils.js"
import {
    getUserCountryInformation,
    listedRegionsNames,
    queryParamsToStr,
    registerKeyboardShortcuts,
    getSynonymMap,
} from "@ourworldindata/utils"
import { SiteAnalytics } from "../SiteAnalytics.js"
import { match } from "ts-pattern"
import { EXPLORERS_ROUTE_FOLDER } from "@ourworldindata/explorer"
import { SearchFilterPill } from "./SearchFilterPill.js"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faLineChart, faSearch } from "@fortawesome/free-solid-svg-icons"
import { createDebouncedPromise } from "./debouncePromise.js"

export const AUTOCOMPLETE_CONTAINER_ID = "#autocomplete"
// A magic number slightly higher than our $md breakpoint to ensure there's
// enough room for everything in the site nav between 960-1045px. Related to
// vars in Autocomplete.scss.
export const DETACHED_MODE_MAX_WIDTH = 1045
const DETACHED_MEDIA_QUERY = `(width <= ${DETACHED_MODE_MAX_WIDTH}px)`
const AUTOCOMPLETE_DEBOUNCE_MS = 200
// Account for the intentional debounce before using Algolia's default 300 ms
// threshold to show the stalled loading state as recommended in the docs.
// https://www.algolia.com/doc/ui-libraries/autocomplete/guides/debouncing-sources
const STALL_THRESHOLD_MS = AUTOCOMPLETE_DEBOUNCE_MS + 300

const siteAnalytics = new SiteAnalytics()
type BaseItem = Record<string, unknown>

// Per-instance factory: the plugin holds internal subscription state, so
// sharing one plugin object across multiple Autocomplete instances causes
// state from one instance (e.g. open panel) to leak into another.
const buildRecentSearchesPlugin = () =>
    createLocalStorageRecentSearchesPlugin({
        key: "RECENT_SEARCH",
        limit: 3,
        transformSource({ source }) {
            return {
                ...source,
                onSelect({ item, navigator }) {
                    navigator.navigate({
                        itemUrl: `${SEARCH_BASE_PATH}${queryParamsToStr({ q: item.id, resultType: SearchResultType.ALL })}`,
                    } as any)
                },
            }
        },
    })

const onSelect: AutocompleteSource<BaseItem>["onSelect"] = ({
    navigator,
    item,
    state,
}) => {
    const itemUrl = item.slug as string
    navigator.navigate({ itemUrl, item, state })
}

const getItemUrl: AutocompleteSource<BaseItem>["getItemUrl"] = ({ item }) =>
    item.slug as string

/** A search result the search bar suggests: a chart or a page */
type SuggestionItem =
    | (SearchAutocompleteChartHit & { kind: "chart" })
    | (SearchAutocompletePageHit & { kind: "page" })

// autocomplete-js types items as string-keyed records, which the hit
// interfaces aren't, so suggestions pass through it as BaseItem
const fromSuggestion = (item: BaseItem): SuggestionItem =>
    item as unknown as SuggestionItem
const toSuggestions = (items: SuggestionItem[]): BaseItem[] =>
    items as unknown as BaseItem[]

/**
 * The URL of a suggested result. The search API's own `url` names the host
 * that answered it, which in development is the functions server, so the
 * link is built from the slug for the site this page is on.
 */
const suggestionUrl = (item: SuggestionItem): string => {
    if (item.kind === "page")
        return getCanonicalUrl(BAKED_BASE_URL, {
            slug: item.slug,
            content: { type: item.type },
        })
    const withQueryParams = (base: string, queryParams = ""): string => {
        const url = new URL(base)
        for (const [key, value] of new URLSearchParams(queryParams))
            url.searchParams.set(key, value)
        return url.toString()
    }
    return match(item)
        .with({ type: ChartRecordType.ExplorerView }, (hit) =>
            withQueryParams(
                urljoin(BAKED_BASE_URL, EXPLORERS_ROUTE_FOLDER, hit.slug),
                hit.queryParams
            )
        )
        .with({ type: ChartRecordType.Chart }, (hit) =>
            urljoin(BAKED_GRAPHER_URL, hit.slug)
        )
        .with({ type: ChartRecordType.MultiDimView }, (hit) =>
            withQueryParams(
                urljoin(BAKED_GRAPHER_URL, hit.slug),
                hit.queryParams
            )
        )
        .exhaustive()
}

const FeaturedSearchesSource: AutocompleteSource<BaseItem> = {
    sourceId: "suggestedSearch",
    onSelect,
    getItemUrl,
    getItems() {
        return ["CO2", "Energy", "Education", "Poverty", "Democracy"].map(
            (term) => ({
                title: term,
                slug: `${SEARCH_BASE_PATH}${queryParamsToStr({ q: term, resultType: SearchResultType.ALL })}`,
            })
        )
    },

    templates: {
        item: ({ item }) => {
            return (
                <span className="autocomplete-item-contents">
                    <span className="autocomplete-item-contents__type-icon">
                        <FontAwesomeIcon icon={faSearch} />
                    </span>
                    <span className="autocomplete-item-contents__query autocomplete-item-contents__query--only">
                        {item.title as string}
                    </span>
                </span>
            )
        },
    },
}

const suggestionItemTemplate: AutocompleteSource<BaseItem>["templates"] = {
    item: ({ item: baseItem }) => {
        const item = fromSuggestion(baseItem)
        const { name: label, icon } =
            item.kind === "chart"
                ? {
                      name:
                          item.type === ChartRecordType.ExplorerView
                              ? "Explorer"
                              : "Chart",
                      icon: faLineChart,
                  }
                : getPageTypeNameAndIcon(item.type)

        return (
            <span
                className="autocomplete-item-contents"
                key={item.title}
                translate="no"
            >
                <span>
                    <FontAwesomeIcon
                        icon={icon}
                        className="autocomplete-item-contents__type-icon"
                    />
                </span>
                <span>
                    <SearchHighlightedText
                        text={item.title}
                        ranges={item.highlights?.title}
                    />
                    <span className="autocomplete-item-contents__contentType">
                        {label}
                    </span>
                </span>
            </span>
        )
    },
}

const makeSuggestionOnSelect =
    (searchSource?: string): AutocompleteSource<BaseItem>["onSelect"] =>
    ({ navigator, item, state }) => {
        const itemUrl = suggestionUrl(fromSuggestion(item))
        siteAnalytics.logInstantSearchClick({
            query: state.query,
            url: itemUrl,
            position: String(state.activeItemId),
            source: searchSource,
        })
        navigator.navigate({ itemUrl, item, state })
    }

/**
 * The suggestions for one query, fetched once on first use and shared by
 * every source, so a keystroke sends one request after the debounce. A
 * failed request suggests nothing, so the topic and country suggestions
 * and recent searches still show.
 */
const loadSuggestions = (
    query: string,
    userCountry: string | undefined
): (() => Promise<SearchAutocompleteResponse>) => {
    let suggestions: Promise<SearchAutocompleteResponse> | undefined
    return () =>
        (suggestions ??= queryAutocomplete(query, userCountry).catch(() => ({
            query,
            profiles: [],
            pages: [],
            featuredViz: null,
            charts: [],
        })))
}

/** A source of suggested results, picked from the shared suggestions */
const createSuggestionsSource = (
    sourceId: string,
    getSuggestions: () => Promise<SearchAutocompleteResponse>,
    pick: (suggestions: SearchAutocompleteResponse) => SuggestionItem[],
    searchSource?: string
): AutocompleteSource<BaseItem> => ({
    sourceId,
    onSelect: makeSuggestionOnSelect(searchSource),
    getItemUrl: ({ item }) => suggestionUrl(fromSuggestion(item)),
    async getItems() {
        return toSuggestions(pick(await getSuggestions()))
    },
    templates: suggestionItemTemplate,
})

const pageItems = (hits: SearchAutocompletePageHit[]): SuggestionItem[] =>
    hits.map((hit) => ({ ...hit, kind: "page" }))

const createFiltersSource = (
    allTopics: string[],
    synonymMap: SynonymMap,
    searchSource?: string
): AutocompleteSource<BaseItem> => ({
    sourceId: "filters",
    onSelect({ navigator, item, state }) {
        const itemUrl = item.slug as string
        siteAnalytics.logInstantSearchClick({
            query: state.query,
            url: itemUrl,
            position: String(state.activeItemId),
            source: searchSource,
        })
        navigator.navigate({ itemUrl, item, state })
    },
    getItemUrl,
    getItems({ query }) {
        if (!query.trim()) return []

        const suggestions = suggestFiltersFromQuerySuffix(
            query,
            listedRegionsNames(),
            allTopics,
            [], // no selected filters in this context
            synonymMap
        )

        return (
            suggestions.suggestions
                // Suggestions must now be explicitly selected by the user
                // (opt-out by default). Pressing "enter" will search for the
                // current query directly, so we no longer need to include an
                // extra query suggestion here.
                .filter((filter) => filter.type !== FilterType.QUERY)
                .map((filter) => ({
                    filter,
                    unmatchedQuery: suggestions.unmatchedQuery,
                    slug: getItemUrlForFilter(
                        filter,
                        suggestions.unmatchedQuery
                    ),
                }))
        )
    },
    templates: {
        item: ({ item }) => {
            const filter = item.filter as Filter
            const unmatchedQuery = item.unmatchedQuery as string

            return (
                match(filter.type)
                    .with(FilterType.COUNTRY, () => (
                        <span className="autocomplete-item-contents">
                            <span className="autocomplete-item-contents__type-icon">
                                <FontAwesomeIcon icon={faSearch} />
                            </span>
                            <span className="autocomplete-item-contents__query autocomplete-item-contents__query--unmatched">
                                {unmatchedQuery} {filter.name.toLowerCase()}
                            </span>
                        </span>
                    ))
                    .with(FilterType.TOPIC, () => (
                        <span className="autocomplete-item-contents">
                            <span className="autocomplete-item-contents__type-icon">
                                <FontAwesomeIcon icon={faSearch} />
                            </span>
                            <SearchFilterPill
                                name={filter.name}
                                icon={getFilterIcon(filter)}
                            />
                        </span>
                    ))
                    // dataset filters are not suggested in autocomplete
                    .with(
                        FilterType.DATASET_PRODUCT,
                        FilterType.DATASET_NAMESPACE,
                        FilterType.DATASET_VERSION,
                        FilterType.DATASET_PRODUCER,
                        () => <></>
                    )
                    // query filters are filtered out in getItems
                    .with(FilterType.QUERY, () => <></>)
                    .exhaustive()
            )
        },
    },
})

export function Autocomplete({
    onActivate,
    onClose,
    className,
    placeholder = DEFAULT_SEARCH_PLACEHOLDER,
    panelClassName,
    isPreviewing,
    // Optional id override. Defaults to "autocomplete" so existing call sites
    // (topnav, homepage) keep working. Pass a unique id when more than one
    // Autocomplete renders on the same page — the underlying library uses the
    // container element to scope click-outside / blur detection, and duplicate
    // ids prevent the panel from closing on outside clicks.
    id = "autocomplete",
    // Where this autocomplete is rendered (e.g. "topnav", "homepage",
    // "datapage"). Attached to instant-search-click analytics so we can tell
    // which search bar a click came from.
    searchSource,
}: {
    onActivate?: () => void
    onClose?: () => void
    className?: string
    placeholder?: string
    panelClassName?: string
    isPreviewing?: boolean
    id?: string
    searchSource: string
}) {
    const containerRef = useRef<HTMLDivElement>(null)
    const panelRootRef = useRef<Root | null>(null)
    const rootRef = useRef<HTMLElement | null>(null)
    const { data: topicTagGraph } = useTopicTagGraph({
        isPreviewing: Boolean(isPreviewing),
    })
    const { allTopics } = useTagGraphTopics(topicTagGraph)

    const synonymMap = getSynonymMap()
    const recentSearchesPlugin = useMemo(() => buildRecentSearchesPlugin(), [])
    const debouncedResolveSources = useMemo(
        () =>
            createDebouncedPromise<AutocompleteSource<BaseItem>[]>(
                AUTOCOMPLETE_DEBOUNCE_MS,
                []
            ),
        []
    )

    const [search, setSearch] = useState<AutocompleteApi<BaseItem> | null>(null)

    const userCountryNameRef = useRef<string | undefined>(undefined)
    useEffect(() => {
        void getUserCountryInformation().then((info) => {
            userCountryNameRef.current = info?.name
        })
    }, [])

    useEffect(() => {
        if (!containerRef.current) return

        const search = autocomplete({
            placeholder,
            // Setting the `enterKeyHint` fixes a bug on Samsung phones where
            // characters may be deleted when typing.
            // https://support.algolia.com/hc/en-us/articles/35765245191057-Why-are-characters-being-deleted-from-Autocomplete-when-typing-on-a-Samsung-device
            enterKeyHint: "search",
            detachedMediaQuery: DETACHED_MEDIA_QUERY,
            container: containerRef.current,
            classNames: {
                panel: panelClassName,
            },
            openOnFocus: true,
            stallThreshold: STALL_THRESHOLD_MS,
            // Submitting is handled in onSubmit; the form's action and the
            // input's name let Firefox offer "Add Search Engine" on
            // right-click. autocomplete-js types the action as "", but
            // applies whatever we return to the form element.
            getFormProps: ({ props }) => ({
                ...props,
                action: SEARCH_BASE_PATH as "",
            }),
            getInputProps: ({ props }) => ({
                ...props,
                name: SearchUrlParam.QUERY,
            }),
            onStateChange({ state, prevState }) {
                if (onActivate && !prevState.isOpen && state.isOpen) {
                    onActivate()
                } else if (onClose && prevState.isOpen && !state.isOpen) {
                    onClose()
                }
            },
            // Keep the panel open while typing even if there are no suggestions (would otherwise close by default)
            shouldPanelOpen({ state }) {
                if (state.query) return true
                return state.collections.some(
                    (collection) => collection.items.length > 0
                )
            },
            onSubmit({ state, navigator }) {
                if (!state.query) return
                navigator.navigate({
                    itemUrl: `${SEARCH_BASE_PATH}${queryParamsToStr({ q: state.query, resultType: SearchResultType.ALL })}`,
                    // this method is incorrectly typed - `item` and `state` are optional
                } as any)
            },
            renderer: {
                createElement: React.createElement,
                Fragment: React.Fragment,
                render: () => {
                    // empty method, see https://www.algolia.com/doc/ui-libraries/autocomplete/integrations/using-react/#with-react-18
                },
            },
            render({ children }, root) {
                if (!panelRootRef.current || rootRef.current !== root) {
                    rootRef.current = root

                    panelRootRef.current?.unmount()
                    panelRootRef.current = createRoot(root)
                }

                panelRootRef.current.render(children)
            },
            getSources({ query }) {
                const sources: AutocompleteSource<BaseItem>[] = []
                if (query) {
                    const getSuggestions = loadSuggestions(
                        query,
                        userCountryNameRef.current
                    )
                    sources.push(
                        createFiltersSource(
                            allTopics,
                            synonymMap,
                            searchSource
                        ),
                        // The reader's country's profile comes first, e.g.
                        // "Energy in Canada" for "energy" from Canada
                        createSuggestionsSource(
                            "profiles",
                            getSuggestions,
                            (s) => pageItems(s.profiles),
                            searchSource
                        ),
                        createSuggestionsSource(
                            "autocomplete",
                            getSuggestions,
                            (s) => pageItems(s.pages),
                            searchSource
                        ),
                        createSuggestionsSource(
                            "autocomplete-featured-viz",
                            getSuggestions,
                            (s) =>
                                pageItems(s.featuredViz ? [s.featuredViz] : []),
                            searchSource
                        ),
                        createSuggestionsSource(
                            "autocomplete-charts",
                            getSuggestions,
                            (s) =>
                                s.charts.map((hit) => ({
                                    ...hit,
                                    kind: "chart",
                                })),
                            searchSource
                        )
                    )
                } else {
                    debouncedResolveSources.cancel()
                    return [FeaturedSearchesSource]
                }
                return debouncedResolveSources.schedule(sources)
            },
            plugins: [recentSearchesPlugin],
        })

        setSearch(search)

        const input =
            containerRef.current.querySelector<HTMLInputElement>("input")
        if (input) {
            input.dataset.testid = "autocomplete-input"
            const inputId = input.id
            const button = containerRef.current.querySelector(
                `label[for='${inputId}'] button`
            )
            // Disable the button on mount. We know there's no input because the element is created by JS
            // and thus isn't persisted between navigations
            button?.setAttribute("disabled", "true")

            input.addEventListener("input", () => {
                const isFormValid = input.checkValidity()
                if (isFormValid) {
                    button?.removeAttribute("disabled")
                } else {
                    button?.setAttribute("disabled", "true")
                }
            })
        }

        return () => {
            debouncedResolveSources.cancel()
            search.destroy()
        }
    }, [
        onActivate,
        onClose,
        placeholder,
        panelClassName,
        containerRef,
        allTopics,
        synonymMap,
        recentSearchesPlugin,
        userCountryNameRef,
        searchSource,
        debouncedResolveSources,
    ])

    // Close the panel on outside click. We can't rely on autocomplete-js's
    // built-in blur detection when multiple Autocomplete instances are on the
    // same page (e.g. topnav + datapage search): the library wires its blur
    // handler via `window._listeners.mousedown = handler` (single-slot
    // assignment in @algolia/autocomplete-js setProperties.js), so the second
    // instance to mount overwrites the first's handler — and only the
    // last-mounted instance closes properly. The autocomplete-core source
    // even carries a `@TODO: support cases where there are multiple
    // Autocomplete instances` comment for this. addEventListener stacks
    // rather than overwriting, so a per-instance listener here works for any
    // number of instances.
    //
    // This only applies to the docked panel. In detached (mobile) mode the
    // library renders a full-screen modal portaled to document.body — outside
    // both containerRef and the panel root — and handles its own dismissal
    // (backdrop tap, cancel button). Running our handler there would treat a
    // tap on the modal's own input or buttons as an outside click and close it,
    // so we bail when the detached media query matches.
    useEffect(() => {
        if (!search) return

        const onDocMouseDown = (e: MouseEvent) => {
            if (window.matchMedia(DETACHED_MEDIA_QUERY).matches) return

            const target = e.target as Node | null
            if (!target) return
            const isInsideContainer =
                containerRef.current?.contains(target) ?? false
            const isInsidePanel = rootRef.current?.contains(target) ?? false
            if (!isInsideContainer && !isInsidePanel) {
                search.setIsOpen(false)
            }
        }
        document.addEventListener("mousedown", onDocMouseDown)
        return () => {
            document.removeEventListener("mousedown", onDocMouseDown)
        }
    }, [search])

    // Preserve the page scroll position across the detached (mobile) modal.
    // autocomplete-theme-classic locks the page with `body.aa-Detached {
    // height: 100vh; overflow: hidden }` while the modal is open, which clamps
    // the window scroll to 0 and never restores it on close — so closing the
    // modal jumps the page to the top. The library does no save/restore, and we
    // can't read the position in onStateChange because the class (and the
    // reset) is applied before our callback runs. So we track the page scroll
    // while the modal is closed and restore it once it closes again.
    useEffect(() => {
        if (!search) return

        let savedScrollY = window.scrollY
        let isModalOpen = document.body.classList.contains("aa-Detached")

        const onScroll = () => {
            if (!isModalOpen) savedScrollY = window.scrollY
        }

        // Key off the exact class that triggers the reset. The observer
        // callback (a microtask) runs before the clamp's async scroll event, so
        // isModalOpen is already true by the time the scroll-to-0 fires and we
        // don't overwrite the saved position.
        const observer = new MutationObserver(() => {
            const open = document.body.classList.contains("aa-Detached")
            if (open === isModalOpen) return
            isModalOpen = open
            if (!open) window.scrollTo(0, savedScrollY)
        })

        window.addEventListener("scroll", onScroll, { passive: true })
        observer.observe(document.body, {
            attributes: true,
            attributeFilter: ["class"],
        })

        return () => {
            window.removeEventListener("scroll", onScroll)
            observer.disconnect()
        }
    }, [search])

    // Register a global shortcut to open the search box on typing "/"
    useEffect(() => {
        if (!search) return

        const openSearch = (e: KeyboardEvent): void => {
            e.preventDefault() // don't type "/" into input
            search.setIsOpen(true)

            const input =
                containerRef.current?.querySelector<HTMLInputElement>("input")
            input?.focus()
        }

        // "/" needs Shift on many non-US keyboard layouts (e.g. German, Spanish, Swedish, ...)
        return registerKeyboardShortcuts(window, { "[Shift]+/": openSearch })
    }, [search, containerRef])

    // Marks the search bar as a Labs feature (labs.owid.io); does nothing elsewhere.
    return (
        <div
            className={className}
            ref={containerRef}
            id={id}
            data-labs-feature="8137"
        />
    )
}
