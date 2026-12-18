import {
    MultiDimDataPageConfigEnriched,
    ViewEnriched,
} from "@ourworldindata/types"
import {
    MultiDimViewNotFoundError,
    searchParamsToMultiDimView,
} from "@ourworldindata/utils"

export type SingleIndicatorViewResult =
    | { status: "ok"; view: ViewEnriched }
    | { status: "not-found" }
    | { status: "multiple-indicators" }

/**
 * The multi-dim view that the query params select, if a key-indicator block can
 * show it: like charts, which are only datapages if they plot one indicator,
 * views without a single y-indicator don't qualify.
 */
export function findSingleIndicatorView(
    config: MultiDimDataPageConfigEnriched,
    queryParams: URLSearchParams
): SingleIndicatorViewResult {
    try {
        const view = searchParamsToMultiDimView(config, queryParams)
        return view.indicators.y.length === 1
            ? { status: "ok", view }
            : { status: "multiple-indicators" }
    } catch (error) {
        if (error instanceof MultiDimViewNotFoundError)
            return { status: "not-found" }
        throw error
    }
}
