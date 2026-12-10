import { type GrapherState } from "@ourworldindata/grapher"
import {
    GRAPHER_QUERY_PARAM_KEYS,
    type GrapherQueryParams,
} from "@ourworldindata/types"
import { runInAction } from "mobx"
import { GRAPHER_DYNAMIC_THUMBNAIL_URL } from "../../settings/clientSettings.mjs"
import {
    getLeadPerspective,
    getPerspectiveView,
    type PerspectivePage,
    type PerspectiveView,
} from "./perspectivePages.js"

/** The chart as authored: no query parameters. */
export const DEFAULT_VIEW: PerspectiveView = {}

/**
 * Redraws the chart with a view. Parameters Grapher doesn't own (`utm_*`,
 * the preview parameters, …) are kept.
 */
export function applyView(state: GrapherState, view: PerspectiveView): void {
    const externalParams = { ...state.externalQueryParams }
    state.clearQueryParams()
    state.populateFromQueryParams({ ...externalParams, ...view })
}

/** Identifies a chart view by the parameters that differ from the authored chart. */
export function getViewKey(state: GrapherState): string {
    const params: Partial<GrapherQueryParams> = { ...state.changedParams }
    // Opening a modal doesn't change the view
    delete params.overlay
    return JSON.stringify(
        Object.entries(params)
            .filter(([, value]) => value !== undefined)
            .sort(([a], [b]) => a.localeCompare(b))
    )
}

/**
 * A view's parameters are shorthand: Grapher normalizes them (e.g. drops
 * values equal to the authored chart) in ways that depend on the chart and
 * its data. To compare views with what the chart shows, briefly apply each
 * one and record the resulting view key, then restore the chart. It all
 * happens in one action, so nothing renders in between.
 */
export function getViewKeys(
    state: GrapherState,
    views: PerspectiveView[]
): string[] {
    return runInAction(() => {
        const current = { ...state.changedParams, ...state.externalQueryParams }
        const viewKeys = views.map((view) => {
            applyView(state, view)
            return getViewKey(state)
        })
        state.clearQueryParams()
        state.populateFromQueryParams(current)
        return viewKeys
    })
}

/** True if a query string already sets up the chart (e.g. a shared link). */
export function hasChartSettings(queryStr: string | undefined): boolean {
    const params = new URLSearchParams(queryStr ?? "")
    return GRAPHER_QUERY_PARAM_KEYS.some((key) => params.has(key))
}

/**
 * The query string that opens the chart on the page's lead perspective,
 * keeping any parameters Grapher doesn't own.
 */
export function getLeadQueryStr(
    page: PerspectivePage,
    queryStr: string | undefined
): string {
    const params = new URLSearchParams(queryStr ?? "")
    const view = getPerspectiveView(getLeadPerspective(page))
    for (const [key, value] of Object.entries(view)) {
        if (value !== undefined) params.set(key, value)
    }
    return `?${params.toString()}`
}

/** A small static image of the chart in the given view. */
export function getThumbnailUrl(slug: string, view: PerspectiveView): string {
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(view)) {
        if (value !== undefined) params.set(key, value)
    }
    params.set("imType", "thumbnail")
    params.set("imMinimal", "1")
    return `${GRAPHER_DYNAMIC_THUMBNAIL_URL}/${slug}.png?${params.toString()}`
}
