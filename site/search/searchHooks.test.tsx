/**
 * @vitest-environment happy-dom
 */

/**
 * useInfiniteSearchOffset lets the writing column request its sections at
 * once: a section whose first-page size depends on another's results asks
 * for its largest first page (`firstPageFetchSize`) and is cut down to
 * `firstPageSize` once that is known. The cut must leave the shown hits and
 * the next page contiguous: nothing fetched but hidden may be skipped, and
 * nothing may show twice.
 */
import { act, renderHook, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { ReactNode } from "react"
import { describe, expect, it } from "vitest"
import { SearchResultType, type SearchState } from "@ourworldindata/types"
import { SearchContext } from "./SearchContext.js"
import { useInfiniteSearchOffset } from "./searchHooks.js"

const STATE: SearchState = {
    query: "gdp",
    filters: [],
    requireAllCountries: false,
    resultType: SearchResultType.ALL,
}

function renderArticles(totalArticles: number): {
    requests: { offset: number; length: number }[]
    result: { current: ReturnType<typeof useInfiniteSearchOffset<Article>> }
    rerender: (props: { firstPageSize: number }) => void
} {
    const articles = Array.from({ length: totalArticles }, (_, i) => ({
        slug: `article-${i}`,
    }))
    const requests: { offset: number; length: number }[] = []
    const queryClient = new QueryClient()
    const wrapper = ({ children }: { children: ReactNode }): ReactNode => (
        <QueryClientProvider client={queryClient}>
            <SearchContext.Provider value={{ state: STATE } as never}>
                {children}
            </SearchContext.Provider>
        </QueryClientProvider>
    )
    // Articles share the first page's four slots with profiles, whose count
    // arrives at the same time: the first page is requested at 4 and, once
    // two profiles are found, shows 2
    const { result, rerender } = renderHook(
        ({ firstPageSize }: { firstPageSize: number }) =>
            useInfiniteSearchOffset<Article>({
                queryKey: () => ["articles"],
                queryFn: async (_state, offset, length) => {
                    requests.push({ offset, length })
                    return {
                        hits: articles.slice(offset, offset + length),
                        nbHits: articles.length,
                    }
                },
                firstPageSize,
                firstPageFetchSize: 4,
                laterPageSize: 6,
            }),
        { wrapper, initialProps: { firstPageSize: 4 } }
    )
    return { requests, result, rerender }
}

interface Article {
    slug: string
}

const slugs = (hits: Article[]): string[] => hits.map((hit) => hit.slug)

describe(useInfiniteSearchOffset, () => {
    it("shows the first page at the size known once it has loaded, and continues after it", async () => {
        const { requests, result, rerender } = renderArticles(20)
        await waitFor(() => expect(result.current.hits).toHaveLength(4))
        rerender({ firstPageSize: 2 })

        expect(slugs(result.current.hits)).toEqual(["article-0", "article-1"])
        expect(slugs(result.current.pages[0].hits)).toEqual([
            "article-0",
            "article-1",
        ])
        expect(result.current.hasNextPage).toBe(true)

        await act(() => result.current.fetchNextPage())

        expect(requests).toEqual([
            { offset: 0, length: 4 },
            { offset: 2, length: 6 },
        ])
        await waitFor(() => expect(result.current.hits).toHaveLength(8))
        expect(slugs(result.current.hits)).toEqual(
            Array.from({ length: 8 }, (_, i) => `article-${i}`)
        )
    })

    // Three articles, of which the first page fetched all three but shows two:
    // the third is still to come on the next page, not dropped as fetched
    it("offers a next page for a hit that was fetched but cut from the first", async () => {
        const { requests, result, rerender } = renderArticles(3)
        await waitFor(() => expect(result.current.hits).toHaveLength(3))
        rerender({ firstPageSize: 2 })

        expect(result.current.totalResults).toBe(3)
        expect(result.current.hasNextPage).toBe(true)

        await act(() => result.current.fetchNextPage())

        expect(requests.at(-1)).toEqual({ offset: 2, length: 6 })
        await waitFor(() => expect(result.current.hits).toHaveLength(3))
        expect(slugs(result.current.hits)).toEqual([
            "article-0",
            "article-1",
            "article-2",
        ])
        expect(result.current.hasNextPage).toBe(false)
    })
})
