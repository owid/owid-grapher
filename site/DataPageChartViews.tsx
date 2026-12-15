import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import cx from "clsx"
import {
    ChartLabelMode,
    DataPageChartView,
    GrapherVariant,
} from "@ourworldindata/utils"
import {
    GRAPHER_THUMBNAIL_HEIGHT,
    GRAPHER_THUMBNAIL_WIDTH,
    serializeImageRequest,
} from "@ourworldindata/grapher"
import { GRAPHER_DYNAMIC_THUMBNAIL_URL } from "../settings/clientSettings.mjs"

/**
 * Prototype: three layouts for the list of chart views on data pages.
 * - "sidebar": a column of thumbnails next to the chart, captions below
 * - "integrated": a list attached to the chart card, captions to the right
 * - "perspectives": the sidebar layout, headed "Learn about this data",
 *   with wider view headers (data perspectives)
 */
export type ChartViewsLayout = "sidebar" | "integrated" | "perspectives"

const LAYOUT_URL_VALUES: Record<ChartViewsLayout, string> = {
    sidebar: "1",
    integrated: "2",
    perspectives: "3",
}

export function parseChartViewsLayout(
    queryStr: string | undefined
): ChartViewsLayout {
    const value = new URLSearchParams(queryStr ?? "").get("layout")
    const match = (Object.keys(LAYOUT_URL_VALUES) as ChartViewsLayout[]).find(
        (layout) => value === layout || value === LAYOUT_URL_VALUES[layout]
    )
    return match ?? "sidebar"
}

/** The perspectives layout builds on the sidebar layout */
export function getChartViewsLayoutBase(
    layout: ChartViewsLayout
): "sidebar" | "integrated" {
    return layout === "integrated" ? "integrated" : "sidebar"
}

// Each design was made for a specific page: versions 1 and 2 for population
// density, version 3 (data perspectives) for the fertility rate drafts.
// Switching versions opens that page, so each one shows the content it was
// designed with.
const PAGE_PATH_BY_LAYOUT: Record<ChartViewsLayout, string> = {
    sidebar: "/grapher/population-density",
    integrated: "/grapher/population-density",
    perspectives: "/grapher/children-born-per-woman",
}

const PERSPECTIVES_PAGE_PATH = PAGE_PATH_BY_LAYOUT.perspectives
const PROTOTYPE_PAGE_PATHS = new Set(Object.values(PAGE_PATH_BY_LAYOUT))

// The admin preview of a data page (/admin/grapher/<slug>) renders it live
// from the database, so the prototype also works there without a bake
const ADMIN_PREVIEW_PREFIX = "/admin"

function getPagePath(): { prefix: string; path: string } {
    const { pathname } = window.location
    return pathname.startsWith(`${ADMIN_PREVIEW_PREFIX}/grapher/`)
        ? {
              prefix: ADMIN_PREVIEW_PREFIX,
              path: pathname.slice(ADMIN_PREVIEW_PREFIX.length),
          }
        : { prefix: "", path: pathname }
}

/** The layout in the URL, else the one designed for this page */
function getInitialLayout(): ChartViewsLayout {
    const hasLayoutParam = new URLSearchParams(window.location.search).has(
        "layout"
    )
    if (!hasLayoutParam && getPagePath().path === PERSPECTIVES_PAGE_PATH)
        return "perspectives"
    return parseChartViewsLayout(window.location.search)
}

// The layout lives in a small module-level store rather than only in the URL,
// because Grapher rewrites the query string as people interact with the chart
// and would drop the `layout` param.
const layoutListeners = new Set<() => void>()
let currentLayout: ChartViewsLayout | undefined

function subscribeToLayout(callback: () => void): () => void {
    layoutListeners.add(callback)
    return () => layoutListeners.delete(callback)
}

function getLayoutSnapshot(): ChartViewsLayout {
    if (currentLayout === undefined)
        currentLayout = getInitialLayout()
    return currentLayout
}

const getServerLayoutSnapshot = (): ChartViewsLayout => "sidebar"

function setChartViewsLayout(layout: ChartViewsLayout): void {
    currentLayout = layout
    const url = new URL(window.location.href)
    url.searchParams.set("layout", LAYOUT_URL_VALUES[layout])
    window.history.replaceState(window.history.state, "", url)
    for (const listener of layoutListeners) listener()
}

export function useChartViewsLayout(): ChartViewsLayout {
    return useSyncExternalStore(
        subscribeToLayout,
        getLayoutSnapshot,
        getServerLayoutSnapshot
    )
}

function openChartViewsLayout(layout: ChartViewsLayout): void {
    const path = PAGE_PATH_BY_LAYOUT[layout]
    const { prefix, path: pathname } = getPagePath()
    if (pathname === path || !PROTOTYPE_PAGE_PATHS.has(pathname)) {
        setChartViewsLayout(layout)
        return
    }
    window.location.assign(
        `${prefix}${path}?layout=${LAYOUT_URL_VALUES[layout]}`
    )
}

/** Prototype-only control to switch between the designs */
export function ChartViewsLayoutSwitcher({
    layout,
}: {
    layout: ChartViewsLayout
}) {
    // On the two prototype pages, a link like
    // /grapher/population-density?layout=3 opens the page that version was
    // designed for. Other data pages just switch layout in place. (Reads the
    // store rather than the prop, which is the server value while hydrating.)
    useEffect(() => {
        const { prefix, path: pathname } = getPagePath()
        if (!PROTOTYPE_PAGE_PATHS.has(pathname)) return
        const initialLayout = getLayoutSnapshot()
        const path = PAGE_PATH_BY_LAYOUT[initialLayout]
        if (pathname !== path)
            window.location.replace(
                `${prefix}${path}?layout=${LAYOUT_URL_VALUES[initialLayout]}`
            )
    }, [])

    return (
        <div className="data-page-layout-switcher">
            <label className="data-page-layout-switcher__label">
                <span className="data-page-layout-switcher__eyebrow">
                    Prototype
                </span>
                <select
                    className="data-page-layout-switcher__select"
                    value={layout}
                    onChange={(e) =>
                        openChartViewsLayout(
                            parseChartViewsLayout(`?layout=${e.target.value}`)
                        )
                    }
                >
                    <option value="sidebar">
                        Version 1 – Sidebar (population density)
                    </option>
                    <option value="integrated">
                        Version 2 – Integrated (population density)
                    </option>
                    <option value="perspectives">
                        Version 3 – Learn about this data (fertility rate)
                    </option>
                </select>
            </label>
        </div>
    )
}

function ThinXmarkIcon({ className }: { className?: string }) {
    return (
        <svg
            className={className}
            viewBox="0 0 16 16"
            width="16"
            height="16"
            aria-hidden="true"
        >
            <path
                d="M3 3l10 10M13 3L3 13"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                fill="none"
            />
        </svg>
    )
}

// Same simplified, labelled thumbnail that search results use. The small
// thumbnails in layout 2 get a larger font so labels stay legible.
function makeThumbnailParams(layout: ChartViewsLayout): URLSearchParams {
    return serializeImageRequest({
        variant: GrapherVariant.Thumbnail,
        labelMode: ChartLabelMode.All,
        size:
            layout === "integrated"
                ? { kind: "explicit", fontSize: 20 }
                : { kind: "explicit" },
        includeDetails: false,
    })
}

function ChartViewThumbnail({
    view,
    parentSlug,
    layout,
}: {
    view: DataPageChartView
    parentSlug: string
    layout: ChartViewsLayout
}) {
    // Narrative charts that exist in production have a thumbnail by uuid.
    // Ones that only exist locally fall back to rendering the parent chart
    // with the narrative chart's query params.
    const imageParams = makeThumbnailParams(layout)
    const byUuidSrc = `${GRAPHER_DYNAMIC_THUMBNAIL_URL}/by-uuid/${view.chartConfigId}.png?${imageParams}`
    const parentParams = new URLSearchParams({
        ...view.queryParamsForParentChart,
        ...Object.fromEntries(imageParams),
    })
    const parentSrc = `${GRAPHER_DYNAMIC_THUMBNAIL_URL}/${parentSlug}.png?${parentParams}`
    const [hasByUuidFailed, setHasByUuidFailed] = useState(false)
    const [isLoaded, setIsLoaded] = useState(false)
    const imgRef = useRef<HTMLImageElement>(null)
    const src = hasByUuidFailed ? parentSrc : byUuidSrc

    // The server-rendered image may have loaded or failed before hydration
    // attached the handlers
    useEffect(() => {
        const img = imgRef.current
        if (!img?.complete) return
        if (img.naturalWidth === 0) setHasByUuidFailed(true)
        else setIsLoaded(true)
    }, [])

    return (
        <img
            ref={imgRef}
            className={cx("data-page-chart-views__thumbnail", {
                "data-page-chart-views__thumbnail--loaded": isLoaded,
            })}
            src={src}
            alt=""
            width={GRAPHER_THUMBNAIL_WIDTH}
            height={GRAPHER_THUMBNAIL_HEIGHT}
            loading="lazy"
            onLoad={() => setIsLoaded(true)}
            onError={() => setHasByUuidFailed(true)}
        />
    )
}

/**
 * When the list is a row that scrolls sideways (small screens), scroll the
 * active item into view, only as far as needed and only the row, not the page
 */
function useScrollActiveItemIntoRow(
    listRef: React.RefObject<HTMLUListElement | null>,
    activeViewName: string | undefined
): void {
    useEffect(() => {
        const row = listRef.current
        if (!row || !activeViewName) return
        if (row.scrollWidth <= row.clientWidth) return
        const active = row.querySelector<HTMLElement>(
            ".data-page-chart-views__item--active"
        )
        if (!active) return
        const rowRect = row.getBoundingClientRect()
        const activeRect = active.getBoundingClientRect()
        const start = activeRect.left - rowRect.left + row.scrollLeft
        const end = start + activeRect.width
        const left =
            start < row.scrollLeft
                ? start
                : end > row.scrollLeft + row.clientWidth
                  ? end - row.clientWidth
                  : null
        if (left === null) return
        const reducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches
        row.scrollTo({ left, behavior: reducedMotion ? "auto" : "smooth" })
    }, [listRef, activeViewName])
}

export function DataPageChartViews({
    views,
    parentSlug,
    activeViewName,
    onSelect,
    layout,
}: {
    views: DataPageChartView[]
    parentSlug: string
    activeViewName?: string
    onSelect: (name: string | undefined) => void
    layout: ChartViewsLayout
}) {
    const listRef = useRef<HTMLUListElement>(null)
    useScrollActiveItemIntoRow(listRef, activeViewName)

    return (
        <aside
            className={cx(
                "data-page-chart-views",
                `data-page-chart-views--${getChartViewsLayoutBase(layout)}`,
                `data-page-chart-views--${layout}`
            )}
        >
            <h2 className="data-page-chart-views__heading">
                {layout === "perspectives"
                    ? "Learn about this data"
                    : "Try these chart views"}
            </h2>
            <ul ref={listRef} className="data-page-chart-views__list">
                {views.map((view) => {
                    const isActive = view.name === activeViewName
                    return (
                        <li key={view.name}>
                            <button
                                type="button"
                                className={cx("data-page-chart-views__item", {
                                    "data-page-chart-views__item--active":
                                        isActive,
                                })}
                                aria-pressed={isActive}
                                onClick={() =>
                                    onSelect(isActive ? undefined : view.name)
                                }
                            >
                                <span className="data-page-chart-views__thumbnail-wrapper">
                                    <ChartViewThumbnail
                                        view={view}
                                        parentSlug={parentSlug}
                                        layout={layout}
                                    />
                                    {isActive &&
                                        getChartViewsLayoutBase(layout) ===
                                            "sidebar" && (
                                        <span className="data-page-chart-views__exit">
                                            <ThinXmarkIcon className="data-page-chart-views__exit-icon" />
                                            Exit view
                                        </span>
                                    )}
                                </span>
                                <span className="data-page-chart-views__body">
                                    <span className="data-page-chart-views__title">
                                        {view.title}
                                    </span>
                                </span>
                            </button>
                        </li>
                    )
                })}
            </ul>
        </aside>
    )
}

function ChevronIcon({ direction }: { direction: "left" | "right" }) {
    return (
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path
                d={direction === "left" ? "M10 3L5 8l5 5" : "M6 3l5 5-5 5"}
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
            />
        </svg>
    )
}

/**
 * Small screens: previous/next arrows over an open view's chart, like an
 * Instagram carousel. There's no arrow before the first view or after the
 * last.
 */
export function ChartViewCarouselArrows({
    views,
    activeViewName,
    onSelect,
}: {
    views: DataPageChartView[]
    activeViewName: string
    onSelect: (name: string) => void
}) {
    const index = views.findIndex((view) => view.name === activeViewName)
    if (index === -1) return null
    const previous = views[index - 1]
    const next = views[index + 1]
    return (
        <div className="data-page-chart-view-arrows">
            {previous && (
                <button
                    type="button"
                    className="data-page-chart-view-arrows__button data-page-chart-view-arrows__button--previous"
                    aria-label={`Previous chart view: ${previous.title}`}
                    onClick={() => onSelect(previous.name)}
                >
                    <ChevronIcon direction="left" />
                </button>
            )}
            {next && (
                <button
                    type="button"
                    className="data-page-chart-view-arrows__button data-page-chart-view-arrows__button--next"
                    aria-label={`Next chart view: ${next.title}`}
                    onClick={() => onSelect(next.name)}
                >
                    <ChevronIcon direction="right" />
                </button>
            )}
        </div>
    )
}

export interface ChartViewGoDeeperLink {
    title: string
    url: string
}

// Prototype: narrative charts don't have a "go deeper" field yet, so the
// population density views get hand-picked articles. Other charts fall back
// to the data page's first related research article.
const PROTOTYPE_GO_DEEPER_LINKS: Record<string, ChartViewGoDeeperLink> = {
    "population-density-risen-since-1950": {
        title: "Two centuries of rapid global population growth will come to an end",
        url: "/world-population-growth-past-future",
    },
    "population-density-africa": {
        title: "Which countries are most densely populated?",
        url: "/most-densely-populated-countries",
    },
    "population-density-most-dense": {
        title: "Which countries are most densely populated?",
        url: "/most-densely-populated-countries",
    },
    "population-density-un-projections-2100": {
        title: "Two centuries of rapid global population growth will come to an end",
        url: "/world-population-growth-past-future",
    },
    "population-density-by-continent": {
        title: "Which countries are most densely populated?",
        url: "/most-densely-populated-countries",
    },
    "population-density-most-populous-countries": {
        title: "Which countries are most densely populated?",
        url: "/most-densely-populated-countries",
    },
    "population-density-world-long-run": {
        title: "How has world population growth changed over time?",
        url: "/population-growth-over-time",
    },
    "population-density-asia": {
        title: "Which countries are most densely populated?",
        url: "/most-densely-populated-countries",
    },
}

// Fertility rate perspectives (drafts, December 2026)
const REPLACEMENT_LEVEL_INSIGHT: ChartViewGoDeeperLink = {
    title: "Which countries have fertility rates above or below the “replacement level”?",
    url: "https://ourworldindata.org/data-insights/which-countries-have-fertility-rates-above-or-below-the-replacement-level",
}
const FERTILITY_RATE_TOPIC: ChartViewGoDeeperLink = {
    title: "Fertility Rate",
    url: "https://ourworldindata.org/fertility-rate",
}
const GLOBAL_DECLINE_ARTICLE: ChartViewGoDeeperLink = {
    title: "The global decline of the fertility rate",
    url: "https://ourworldindata.org/global-decline-fertility-rate",
}
Object.assign(PROTOTYPE_GO_DEEPER_LINKS, {
    "fertility-perspective-01": REPLACEMENT_LEVEL_INSIGHT,
    "fertility-perspective-02": FERTILITY_RATE_TOPIC,
    "fertility-perspective-03": REPLACEMENT_LEVEL_INSIGHT,
    "fertility-perspective-04": FERTILITY_RATE_TOPIC,
    "fertility-perspective-05": GLOBAL_DECLINE_ARTICLE,
    "fertility-perspective-06": GLOBAL_DECLINE_ARTICLE,
    "fertility-perspective-07": FERTILITY_RATE_TOPIC,
    "fertility-perspective-08": {
        title: "South Korea’s population is set to shrink: what would it take to stop the decline?",
        url: "https://ourworldindata.org/south-koreas-population-is-set-to-shrink-what-would-it-take-to-stop-the-decline",
    },
    "fertility-perspective-09": GLOBAL_DECLINE_ARTICLE,
    "fertility-perspective-10": {
        title: "Until the late 1960s, the total fertility rate was five — since then, it has halved",
        url: "https://ourworldindata.org/global-fertility-has-halved",
    },
} satisfies Record<string, ChartViewGoDeeperLink>)

export function getChartViewGoDeeperLink(
    view: DataPageChartView,
    fallback: ChartViewGoDeeperLink | undefined
): ChartViewGoDeeperLink | undefined {
    return PROTOTYPE_GO_DEEPER_LINKS[view.name] ?? fallback
}

export function DataPageChartViewHeader({
    view,
    eyebrow,
    goDeeper,
    onClose,
}: {
    view: DataPageChartView
    eyebrow: string
    goDeeper?: ChartViewGoDeeperLink
    onClose: () => void
}) {
    return (
        <header className="data-page-chart-view-header">
            <div className="data-page-chart-view-header__text">
                <div className="data-page-chart-view-header__eyebrow">
                    Chart views · {eyebrow}
                </div>
                <h2 className="data-page-chart-view-header__title">
                    {view.title}
                </h2>
                {view.subtitle && (
                    <p className="data-page-chart-view-header__subtitle">
                        {view.subtitle}
                    </p>
                )}
                {goDeeper && (
                    <p className="data-page-chart-view-header__go-deeper">
                        <strong className="data-page-chart-view-header__go-deeper-label">
                            Go deeper:
                        </strong>{" "}
                        <a
                            className="data-page-chart-view-header__go-deeper-link"
                            href={goDeeper.url}
                        >
                            {goDeeper.title} →
                        </a>
                    </p>
                )}
            </div>
            <button
                type="button"
                className="data-page-chart-view-header__close"
                aria-label="Exit chart view"
                onClick={onClose}
            >
                <ThinXmarkIcon />
            </button>
        </header>
    )
}
