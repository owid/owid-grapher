import { startTransition, useOptimistic } from "react"
import { useSearchParams } from "react-router"
import { SEARCH_PARAM } from "./variableSearchQuery.js"

type SetSearch = (next: string, options?: { push?: boolean }) => void

/**
 * Show edits immediately while the list renders. When the transition settles,
 * the router supplies the value, even if Back interrupted the edit.
 */
export function useSearchQueryParam(): [string, SetSearch] {
    const [params, setParams] = useSearchParams()
    const [search, showSearch] = useOptimistic(params.get(SEARCH_PARAM) ?? "")

    const setSearch: SetSearch = (next, { push = false } = {}) => {
        if (next === search) return

        const updated = new URLSearchParams(params)
        if (next) updated.set(SEARCH_PARAM, next)
        else updated.delete(SEARCH_PARAM)

        startTransition(() => {
            showSearch(next)
            // Only filter choices should add a step to the browser history.
            setParams(updated, { replace: !push })
        })
    }

    return [search, setSearch]
}
