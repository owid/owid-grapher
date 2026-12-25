import { startTransition, useOptimistic } from "react"
import { useSearchParams } from "react-router"
import { SEARCH_PARAM } from "./variableSearchQuery.js"

export type SetSearch = (next: string, options?: { push?: boolean }) => void

/**
 * Show edits immediately while the list renders. When the transition settles,
 * the router supplies the value, even if Back interrupted the edit.
 */
export function useSearchQueryParam(
    name: string = SEARCH_PARAM
): [string, SetSearch] {
    const [params, setParams] = useSearchParams()
    const [search, showSearch] = useOptimistic(params.get(name) ?? "")

    const setSearch: SetSearch = (next, { push = false } = {}) => {
        if (next === search) return

        const updated = new URLSearchParams(params)
        if (next) updated.set(name, next)
        else updated.delete(name)

        startTransition(() => {
            showSearch(next)
            // Only filter choices should add a step to the browser history.
            setParams(updated, { replace: !push })
        })
    }

    return [search, setSearch]
}
