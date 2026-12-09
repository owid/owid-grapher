import {
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react"
import { useQuery } from "@tanstack/react-query"
import { Input, message, Table, TableColumnsType, Tooltip } from "antd"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faCopy } from "@fortawesome/free-solid-svg-icons"
import { copyToClipboard, hasClipboardWriteApi } from "@ourworldindata/utils"

import { AdminLayout } from "./AdminLayout.js"
import { AdminAppContext } from "./AdminAppContext.js"
import { Link } from "./Link.js"
import {
    CountCell,
    HeaderWithHelp,
    Highlighter,
    TimestampCell,
} from "./ChartList.js"
import { useListSearch } from "./useListSearch.js"
import { ADMIN_BASE_URL } from "../settings/clientSettings.mjs"

interface ListedDataset {
    id: number
    name: string
    namespace: string
    catalogPath: string | null
    isPrivate: boolean
    nonRedistributable: boolean
    numCharts: number | null
    numIndicators: number | null
    viewsPerDay: number
    lastEditedAt: string
    lastEditedBy: string
    createdAt: string
    createdBy: string
}

const DESCEND_FIRST: ("descend" | "ascend")[] = ["descend", "ascend"]

// Rendering all ~1,200 datasets at once makes every keystroke in the search
// lag, so rows are added in batches as the list is scrolled
const BATCH_SIZE = 50

const COMPARE = {
    lastEditedAt: (a: ListedDataset, b: ListedDataset) =>
        new Date(a.lastEditedAt).getTime() - new Date(b.lastEditedAt).getTime(),
    createdAt: (a: ListedDataset, b: ListedDataset) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    viewsPerDay: (a: ListedDataset, b: ListedDataset) =>
        a.viewsPerDay - b.viewsPerDay,
    numCharts: (a: ListedDataset, b: ListedDataset) =>
        (a.numCharts ?? 0) - (b.numCharts ?? 0),
    numIndicators: (a: ListedDataset, b: ListedDataset) =>
        (a.numIndicators ?? 0) - (b.numIndicators ?? 0),
}

interface Sort {
    key: keyof typeof COMPARE
    order: "ascend" | "descend" | null
}

const searchedText = (dataset: ListedDataset) => [
    dataset.name,
    dataset.catalogPath ?? dataset.namespace,
    `${dataset.id}`,
    dataset.lastEditedBy,
    dataset.createdBy,
]

/** A bare link, so it pastes into docs and chats as a link in their own style */
function linkHtml(text: string, href: string): string {
    const link = document.createElement("a")
    link.href = href
    link.textContent = text
    return link.outerHTML
}

/**
 * Copies text that pastes as a link wherever rich text is accepted. The
 * clipboard API needs HTTPS or localhost, so on staging servers (plain HTTP)
 * this falls back to the older copy command, as `copyToClipboard` does.
 */
async function copyLink(text: string, href: string): Promise<boolean> {
    const html = linkHtml(text, href)
    if (hasClipboardWriteApi()) {
        try {
            await navigator.clipboard.write([
                new ClipboardItem({
                    "text/plain": new Blob([text], { type: "text/plain" }),
                    "text/html": new Blob([html], { type: "text/html" }),
                }),
            ])
            return true
        } catch {
            // Try the fallback
        }
    }
    const setData = (event: ClipboardEvent): void => {
        event.clipboardData?.setData("text/plain", text)
        event.clipboardData?.setData("text/html", html)
        event.preventDefault()
    }
    document.addEventListener("copy", setData)
    try {
        // oxlint-disable-next-line typescript/no-deprecated -- only where the clipboard API isn't available
        return document.execCommand("copy")
    } finally {
        document.removeEventListener("copy", setData)
    }
}

async function copyNameAsLink(dataset: ListedDataset): Promise<void> {
    const url = `${ADMIN_BASE_URL}/admin/datasets/${dataset.id}`
    if (await copyLink(dataset.name, url))
        void message.success("Copied name as a link")
    else void message.error("Couldn't copy to the clipboard")
}

async function copyCatalogPath(catalogPath: string): Promise<void> {
    if (await copyToClipboard(catalogPath))
        void message.success("Copied catalog path")
    else void message.error("Couldn't copy to the clipboard")
}

/**
 * Copies the selected name as a bare link, without the list's font and
 * colours
 */
function copySelectionAsLink(
    event: React.ClipboardEvent<HTMLAnchorElement>
): void {
    const selection = window.getSelection()
    const text = selection?.toString()
    if (
        !selection ||
        !text ||
        !event.currentTarget.contains(
            selection.getRangeAt(0).commonAncestorContainer
        )
    )
        return
    event.clipboardData.setData("text/plain", text)
    event.clipboardData.setData(
        "text/html",
        linkHtml(text, event.currentTarget.href)
    )
    event.preventDefault()
}

/**
 * The dataset's name as a link whose text can be selected by dragging across
 * it, which links in the admin otherwise don't allow, and copied as a link
 */
function NameLink({
    dataset,
    children,
}: {
    dataset: ListedDataset
    children: React.ReactNode
}) {
    // Where the pointer went down, to tell a click from a drag that selects
    const pressedAt = useRef<{ x: number; y: number } | null>(null)
    return (
        <Link
            to={`/datasets/${dataset.id}`}
            className="dataset-list__name"
            // Otherwise dragging across it would drag the link
            draggable={false}
            onMouseDown={(event) => {
                pressedAt.current = { x: event.clientX, y: event.clientY }
            }}
            onClick={(event) => {
                const from = pressedAt.current
                if (
                    from &&
                    Math.hypot(event.clientX - from.x, event.clientY - from.y) >
                        3
                )
                    event.preventDefault()
            }}
            onCopy={copySelectionAsLink}
        >
            {children}
        </Link>
    )
}

/** Shown on hovering the line it ends */
function CopyButton({
    what,
    onClick,
}: {
    what: string
    onClick: () => Promise<void>
}) {
    return (
        <Tooltip title={`Copy ${what}`}>
            <button
                type="button"
                className="dataset-list__copy"
                aria-label={`Copy ${what}`}
                onClick={() => {
                    void onClick()
                }}
            >
                <FontAwesomeIcon icon={faCopy} />
            </button>
        </Tooltip>
    )
}

/**
 * The name on one line, with the full name on hovering it, and the catalog
 * path below. Datasets made before the ETL have no catalog path, so their
 * namespace stands in for it.
 */
function DatasetCell({
    dataset,
    highlight,
}: {
    dataset: ListedDataset
    highlight: Highlighter
}) {
    const labels = [
        ...(dataset.isPrivate ? ["unpublished"] : []),
        ...(dataset.nonRedistributable ? ["non-redistributable"] : []),
    ]
    const { catalogPath } = dataset
    return (
        <>
            <div className="chart-list__title dataset-list__title">
                <span className="dataset-list__line" title={dataset.name}>
                    {labels.length > 0 && (
                        <span className="chart-list__draft-label dataset-list__label">
                            {labels.join(", ")}:
                        </span>
                    )}
                    <NameLink dataset={dataset}>
                        {highlight(dataset.name)}
                    </NameLink>
                </span>
                <CopyButton
                    what="name as a link"
                    onClick={() => copyNameAsLink(dataset)}
                />
            </div>
            <div className="chart-list__meta dataset-list__meta">
                <span className="dataset-list__line">
                    {highlight(catalogPath ?? dataset.namespace)}
                </span>
                {catalogPath && (
                    <CopyButton
                        what="catalog path"
                        onClick={() => copyCatalogPath(catalogPath)}
                    />
                )}
            </div>
        </>
    )
}

function AuthoredTimeCell({
    time,
    by,
    highlight,
}: {
    time: string
    by: string
    highlight: Highlighter
}) {
    return (
        <TimestampCell time={time}>
            <div className="chart-list__meta">{highlight(by)}</div>
        </TimestampCell>
    )
}

/** Calls `onVisible` once it scrolls within reach of the viewport */
function LoadMoreTrigger({ onVisible }: { onVisible: () => void }) {
    const ref = useRef<HTMLDivElement>(null)
    useEffect(() => {
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) onVisible()
            },
            { rootMargin: "600px" }
        )
        if (ref.current) observer.observe(ref.current)
        return () => observer.disconnect()
    }, [onVisible])
    return <div ref={ref} />
}

function createColumns(
    highlight: Highlighter,
    sort: Sort
): TableColumnsType<ListedDataset> {
    // The page sorts all rows itself before showing a batch of them, so the
    // table only shows which column is sorted
    const sortOrderOf = (key: Sort["key"]) =>
        sort.key === key ? sort.order : null
    return [
        {
            title: "Dataset",
            key: "dataset",
            render: (_, dataset) => (
                <DatasetCell dataset={dataset} highlight={highlight} />
            ),
        },
        {
            title: (
                <HeaderWithHelp
                    title="Last updated"
                    help="When the data or metadata last changed, and by whom"
                />
            ),
            key: "lastEditedAt",
            width: 170,
            sorter: true,
            sortOrder: sortOrderOf("lastEditedAt"),
            sortDirections: DESCEND_FIRST,
            render: (_, dataset) => (
                <AuthoredTimeCell
                    time={dataset.lastEditedAt}
                    by={dataset.lastEditedBy}
                    highlight={highlight}
                />
            ),
        },
        {
            title: "Created",
            key: "createdAt",
            width: 170,
            sorter: true,
            sortOrder: sortOrderOf("createdAt"),
            sortDirections: DESCEND_FIRST,
            render: (_, dataset) => (
                <AuthoredTimeCell
                    time={dataset.createdAt}
                    by={dataset.createdBy}
                    highlight={highlight}
                />
            ),
        },
        {
            title: (
                <HeaderWithHelp
                    title="Views/day"
                    help="Average daily views of its published charts over the last 365 days"
                />
            ),
            key: "viewsPerDay",
            width: 110,
            align: "right",
            sorter: true,
            sortOrder: sortOrderOf("viewsPerDay"),
            sortDirections: DESCEND_FIRST,
            render: (_, dataset) => <CountCell count={dataset.viewsPerDay} />,
        },
        {
            title: (
                <HeaderWithHelp
                    title="Charts"
                    help="Charts that use any of its indicators"
                />
            ),
            key: "numCharts",
            width: 100,
            align: "right",
            sorter: true,
            sortOrder: sortOrderOf("numCharts"),
            sortDirections: DESCEND_FIRST,
            render: (_, dataset) => <CountCell count={dataset.numCharts} />,
        },
        {
            title: "Indicators",
            key: "numIndicators",
            width: 110,
            align: "right",
            sorter: true,
            sortOrder: sortOrderOf("numIndicators"),
            sortDirections: DESCEND_FIRST,
            render: (_, dataset) => <CountCell count={dataset.numIndicators} />,
        },
    ]
}

export function DatasetsIndexPage() {
    const { admin } = useContext(AdminAppContext)
    const { data } = useQuery({
        queryKey: ["datasets"],
        queryFn: async () =>
            (
                await admin.getJSON<{ datasets: ListedDataset[] }>(
                    "/api/datasets.json"
                )
            ).datasets,
    })
    const { searchValue, setSearchValue, filtered, highlight } = useListSearch(
        data,
        searchedText
    )
    const [sort, setSort] = useState<Sort>({
        key: "lastEditedAt",
        order: "descend",
    })
    const [visibleCount, setVisibleCount] = useState(BATCH_SIZE)
    const showMore = useCallback(
        () => setVisibleCount((count) => count + BATCH_SIZE),
        []
    )

    const sorted = useMemo(() => {
        const { key, order } = sort
        if (!order) return filtered
        const sign = order === "ascend" ? 1 : -1
        return [...filtered].sort((a, b) => sign * COMPARE[key](a, b))
    }, [filtered, sort])

    return (
        <AdminLayout title="Datasets">
            <main className="chart-list">
                <div className="chart-search">
                    <Input
                        className="chart-search__input"
                        placeholder="Search by name, catalog path, id or person"
                        value={searchValue}
                        onChange={(e) => {
                            setSearchValue(e.target.value)
                            setVisibleCount(BATCH_SIZE)
                        }}
                        allowClear
                        autoFocus
                    />
                    {data && (
                        <span>
                            {filtered.length === data.length
                                ? `${data.length.toLocaleString()} datasets`
                                : `${filtered.length.toLocaleString()} of ${data.length.toLocaleString()} datasets`}
                        </span>
                    )}
                </div>
                <Table
                    size="small"
                    tableLayout="fixed"
                    columns={createColumns(highlight, sort)}
                    dataSource={sorted.slice(0, visibleCount)}
                    rowKey={(dataset) => dataset.id}
                    // Only on the sort arrows, so it never shows alongside a
                    // header's help, which is on its title
                    showSorterTooltip={{ target: "sorter-icon" }}
                    loading={!data}
                    pagination={false}
                    onChange={(_pagination, _filters, sorter) => {
                        const { columnKey, order } = Array.isArray(sorter)
                            ? sorter[0]
                            : sorter
                        setSort({
                            key: columnKey as Sort["key"],
                            order: order ?? null,
                        })
                        setVisibleCount(BATCH_SIZE)
                    }}
                />
                {visibleCount < sorted.length && (
                    // Remounted after each batch, so a fresh observer checks
                    // again whether the end of the list is still in reach
                    <LoadMoreTrigger key={visibleCount} onVisible={showMore} />
                )}
            </main>
        </AdminLayout>
    )
}
