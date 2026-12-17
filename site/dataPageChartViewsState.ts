// Prototype: state and data for the chart views on data pages, shared by
// DataPageChartViews.tsx and DataPageV2Content.tsx
import { useEffect, useSyncExternalStore } from "react"
import type { DataPageChartView } from "@ourworldindata/types"

/**
 * Prototype: three layouts for the list of chart views on data pages.
 * - "sidebar": a column of thumbnails next to the chart, captions below
 * - "integrated": a list attached to the chart card, captions to the right
 * - "perspectives": the sidebar layout, headed "Learn about this data",
 *   with wider view headers (data perspectives)
 * - "perspectivesTabs": the perspectives layout with "Chart views" and
 *   "Edit chart" tabs over the list. "Edit chart" shows the interactive
 *   chart with its entity selector as a side panel.
 * - "perspectivesToggle": like "perspectivesTabs", but a floating button
 *   switches between the interactive chart and the chart views
 */
export type ChartViewsLayout =
    | "sidebar"
    | "integrated"
    | "perspectives"
    | "perspectivesTabs"
    | "perspectivesToggle"

export const LAYOUT_URL_VALUES: Record<ChartViewsLayout, string> = {
    sidebar: "1",
    integrated: "2",
    perspectives: "3",
    perspectivesTabs: "4",
    perspectivesToggle: "5",
}

/** Layouts that share the data perspectives styles */
export function isPerspectivesLayout(layout: ChartViewsLayout): boolean {
    return (
        layout === "perspectives" ||
        layout === "perspectivesTabs" ||
        layout === "perspectivesToggle"
    )
}

/** Layouts that open on the interactive chart and switch to the views */
export function hasChartViewsModes(layout: ChartViewsLayout): boolean {
    return layout === "perspectivesTabs" || layout === "perspectivesToggle"
}

export function parseChartViewsLayout(
    queryStr: string | undefined
): ChartViewsLayout {
    const value = new URLSearchParams(queryStr ?? "").get("layout")
    const match = (Object.keys(LAYOUT_URL_VALUES) as ChartViewsLayout[]).find(
        (layout) => value === layout || value === LAYOUT_URL_VALUES[layout]
    )
    // Only version 3 is in the prototype for now; versions 1 and 2 stay
    // reachable with ?layout=1 and ?layout=2
    return match ?? "perspectives"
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
export const PAGE_PATH_BY_LAYOUT: Record<ChartViewsLayout, string> = {
    sidebar: "/grapher/population-density",
    integrated: "/grapher/population-density",
    perspectives: "/grapher/children-born-per-woman",
    perspectivesTabs: "/grapher/children-born-per-woman",
    perspectivesToggle: "/grapher/children-born-per-woman",
}

export const PROTOTYPE_PAGE_PATHS = new Set(Object.values(PAGE_PATH_BY_LAYOUT))

// The admin preview of a data page (/admin/grapher/<slug>) renders it live
// from the database, so the prototype also works there without a bake
const ADMIN_PREVIEW_PREFIX = "/admin"

export function getPagePath(): { prefix: string; path: string } {
    const { pathname } = window.location
    return pathname.startsWith(`${ADMIN_PREVIEW_PREFIX}/grapher/`)
        ? {
              prefix: ADMIN_PREVIEW_PREFIX,
              path: pathname.slice(ADMIN_PREVIEW_PREFIX.length),
          }
        : { prefix: "", path: pathname }
}

/** The layout in the URL, else version 3 */
function getInitialLayout(): ChartViewsLayout {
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

export function getLayoutSnapshot(): ChartViewsLayout {
    if (currentLayout === undefined) currentLayout = getInitialLayout()
    return currentLayout
}

const getServerLayoutSnapshot = (): ChartViewsLayout => "perspectives"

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

export function openChartViewsLayout(layout: ChartViewsLayout): void {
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

/**
 * On the two prototype pages, open the page the current version was designed
 * for: version 3 (the default) is the fertility rate content, so
 * /grapher/population-density opens /grapher/children-born-per-woman, while
 * ?layout=1 and ?layout=2 stay on population density. Other data pages keep
 * the layout in place. (Reads the store, as the layout passed to components
 * is the server value while hydrating.)
 */
export function useOpenPageForLayout(enabled: boolean): void {
    useEffect(() => {
        if (!enabled) return
        const { prefix, path: pathname } = getPagePath()
        if (!PROTOTYPE_PAGE_PATHS.has(pathname)) return
        const layout = getLayoutSnapshot()
        const path = PAGE_PATH_BY_LAYOUT[layout]
        if (pathname !== path)
            window.location.replace(
                `${prefix}${path}?layout=${LAYOUT_URL_VALUES[layout]}`
            )
    }, [enabled])
}
