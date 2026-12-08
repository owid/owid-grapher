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
import { copyToClipboard } from "@ourworldindata/utils"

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

interface ListedDataset {
    id: number
    name: string
    namespace: string
    catalogPath: string | null
    isPrivate: boolean
    nonRedistributable: boolean
    numCharts: number | null
    lastEditedAt: string
    lastEditedBy: string
}

const DESCEND_FIRST: ("descend" | "ascend")[] = ["descend", "ascend"]

// Rendering all ~1,200 datasets at once makes every keystroke in the search
// lag, so rows are added in batches as the list is scrolled
const BATCH_SIZE = 50

const COMPARE = {
    lastEditedAt: (a: ListedDataset, b: ListedDataset) =>
        new Date(a.lastEditedAt).getTime() - new Date(b.lastEditedAt).getTime(),
    numCharts: (a: ListedDataset, b: ListedDataset) =>
        (a.numCharts ?? 0) - (b.numCharts ?? 0),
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
]

async function copyCatalogPath(catalogPath: string): Promise<void> {
    if (await copyToClipboard(catalogPath))
        void message.success("Copied catalog path")
    else void message.error("Couldn't copy to the clipboard")
}

/** Keeps a drag across the name, to select it, from opening the dataset */
function cancelIfSelecting(event: React.MouseEvent): void {
    if (window.getSelection()?.toString()) event.preventDefault()
}

/**
 * Copies the selected name as a bare link, so it pastes into docs and chats as
 * a link in their own style, without the list's font and colours
 */
function copyAsLink(event: React.ClipboardEvent<HTMLAnchorElement>): void {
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
    const link = document.createElement("a")
    link.href = event.currentTarget.href
    link.textContent = text
    event.clipboardData.setData("text/plain", text)
    event.clipboardData.setData("text/html", link.outerHTML)
    event.preventDefault()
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
    // Nearly all non-redistributable datasets are private too, and that label
    // says more
    const label = dataset.nonRedistributable
        ? "non-redistributable"
        : dataset.isPrivate
          ? "unpublished"
          : undefined
    const { catalogPath } = dataset
    return (
        <div className="chart-list__chart">
            <div
                className="chart-list__title dataset-list__title dataset-list__line"
                title={dataset.name}
            >
                {label && (
                    <span className="chart-list__draft-label dataset-list__label">
                        {label}:
                    </span>
                )}
                {/* Not draggable, so that dragging across it selects it */}
                <Link
                    to={`/datasets/${dataset.id}`}
                    className="dataset-list__name"
                    draggable={false}
                    onClick={cancelIfSelecting}
                    onCopy={copyAsLink}
                >
                    {highlight(dataset.name)}
                </Link>
            </div>
            <div className="chart-list__meta dataset-list__meta">
                <span className="dataset-list__line">
                    {highlight(catalogPath ?? dataset.namespace)}
                </span>
                {catalogPath && (
                    <Tooltip title="Copy catalog path">
                        <button
                            type="button"
                            className="dataset-list__copy"
                            aria-label="Copy catalog path"
                            onClick={() => {
                                void copyCatalogPath(catalogPath)
                            }}
                        >
                            <FontAwesomeIcon icon={faCopy} />
                        </button>
                    </Tooltip>
                )}
            </div>
        </div>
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
            title: "Charts",
            key: "numCharts",
            width: 100,
            align: "right",
            sorter: true,
            sortOrder: sortOrderOf("numCharts"),
            sortDirections: DESCEND_FIRST,
            render: (_, dataset) => <CountCell count={dataset.numCharts} />,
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
