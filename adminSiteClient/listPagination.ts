import type { RefObject } from "react"
import { TablePaginationConfig } from "antd"
import { describeResults } from "./chartSearchQuery.js"

export const DEFAULT_PAGE_SIZE = 50

/**
 * The charts and multi-dims lists' pager, only under the table and on its
 * left: the count under the search already says how many rows there are, and
 * a pager above the table would push it down.
 */
export function listPagination({
    currentPage,
    pageSize,
    noun,
}: {
    currentPage: number
    pageSize: number
    noun: string
}): TablePaginationConfig {
    return {
        current: currentPage,
        pageSize,
        showSizeChanger: true,
        pageSizeOptions: [25, 50, 100, 200],
        placement: ["bottomStart"],
        hideOnSinglePage: true,
        showTotal: (total, [from, to]) =>
            `${from.toLocaleString()}–${to.toLocaleString()} of ${describeResults(total, total, noun)}`,
    }
}

/**
 * Scrolls back up to a list's top when it's out of view, as it is after
 * turning the page with the pager under the list
 */
export function scrollToTopOf(list: RefObject<HTMLElement | null>): void {
    const element = list.current
    if (element && element.getBoundingClientRect().top < 0)
        element.scrollIntoView({ block: "start" })
}
