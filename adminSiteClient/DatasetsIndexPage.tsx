import { useContext, useDeferredValue, useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Table, TableColumnsType } from "antd"
import cx from "clsx"

import { AdminLayout } from "./AdminLayout.js"
import { AdminAppContext } from "./AdminAppContext.js"
import { Link } from "./Link.js"
import { highlightFunctionForSearchWords } from "../adminShared/search.js"
import {
    ChartSearchFacet,
    chartSearchFilter,
    chartSearchWordsToHighlight,
    countNames,
    SearchableChart,
    toggleAuthorFacet,
} from "./chartSearchQuery.js"
import { ChartSearchToolbar } from "./ChartSearchToolbar.js"
import {
    AuthoredTimestampCell,
    CountCell,
    HeaderWithHelp,
    Highlighter,
} from "./ChartList.js"
import { useSearchQueryParam } from "./useSearchQueryParam.js"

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

const FACETS: readonly ChartSearchFacet[] = ["author"]

function searchableDataset(dataset: ListedDataset): SearchableChart {
    return {
        searchedText: [
            dataset.name,
            dataset.catalogPath ?? dataset.namespace,
            `${dataset.id}`,
            dataset.lastEditedBy,
        ],
        isPublished: !dataset.isPrivate,
        isEtl: !!dataset.catalogPath,
        isDrifted: false,
        tags: [],
        authors: [dataset.lastEditedBy],
    }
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
    const label = dataset.nonRedistributable
        ? "Non-redistributable"
        : dataset.isPrivate
          ? "Unpublished"
          : undefined
    return (
        <div
            className={cx("chart-list__chart", {
                "chart-list__chart--draft": label,
            })}
        >
            <div
                className="chart-list__title dataset-list__line"
                title={dataset.name}
            >
                {label && (
                    <span className="chart-list__draft-label">{label}</span>
                )}
                <Link to={`/datasets/${dataset.id}`}>
                    {highlight(dataset.name)}
                </Link>
            </div>
            <div className="chart-list__meta dataset-list__line">
                <span>#{highlight(`${dataset.id}`)}</span>
                <span className="chart-list__meta-separator">·</span>
                <span>
                    {highlight(dataset.catalogPath ?? dataset.namespace)}
                </span>
            </div>
        </div>
    )
}

function createColumns(
    highlight: Highlighter,
    highlightAuthor: Highlighter,
    onAuthorClick: (author: string) => void
): TableColumnsType<ListedDataset> {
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
            // the API lists datasets most recently edited first
            defaultSortOrder: "descend",
            sortDirections: DESCEND_FIRST,
            sorter: (a, b) =>
                new Date(a.lastEditedAt).getTime() -
                new Date(b.lastEditedAt).getTime(),
            render: (_, dataset) => (
                <AuthoredTimestampCell
                    time={dataset.lastEditedAt}
                    by={dataset.lastEditedBy}
                    highlight={highlightAuthor}
                    onAuthorClick={onAuthorClick}
                />
            ),
        },
        {
            title: "Charts",
            key: "numCharts",
            width: 100,
            align: "right",
            sortDirections: DESCEND_FIRST,
            sorter: (a, b) => (a.numCharts ?? 0) - (b.numCharts ?? 0),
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

    const [searchValue, setSearchValue] = useSearchQueryParam()
    const [currentPage, setCurrentPage] = useState(1)
    const [pageSize, setPageSize] = useState(50)
    const datasets = useMemo(() => data ?? [], [data])
    const authorCounts = useMemo(
        () => countNames(datasets, (dataset) => [dataset.lastEditedBy]),
        [datasets]
    )
    const deferredQuery = useDeferredValue(searchValue)
    const filteredDatasets = useMemo(
        () =>
            datasets.filter(
                chartSearchFilter(deferredQuery, datasets, searchableDataset)
            ),
        [deferredQuery, datasets]
    )
    const wordsToHighlight = useMemo(
        () => chartSearchWordsToHighlight(deferredQuery),
        [deferredQuery]
    )

    function onQueryChange(value: string) {
        setSearchValue(value)
        setCurrentPage(1)
    }

    const columns = createColumns(
        highlightFunctionForSearchWords(wordsToHighlight.inText),
        highlightFunctionForSearchWords(wordsToHighlight.inAuthors),
        (author) => onQueryChange(toggleAuthorFacet(searchValue, author))
    )

    return (
        <AdminLayout title="Datasets">
            <main className="chart-list">
                <ChartSearchToolbar
                    query={searchValue}
                    onQueryChange={onQueryChange}
                    tags={[]}
                    authors={authorCounts}
                    facets={FACETS}
                    searchedIn="the name, catalog path, id and people"
                    autoFocus
                />
                <Table
                    size="small"
                    tableLayout="fixed"
                    columns={columns}
                    dataSource={filteredDatasets}
                    rowKey={(dataset) => dataset.id}
                    loading={!data}
                    pagination={{
                        current: currentPage,
                        pageSize,
                        onChange: (page, size) => {
                            setCurrentPage(page)
                            setPageSize(size)
                        },
                        showSizeChanger: true,
                        pageSizeOptions: [25, 50, 100, 200],
                        placement: ["topStart", "bottomEnd"],
                        showTotal: (total, [from, to]) =>
                            `${from}–${to} of ${total.toLocaleString()} ${total === 1 ? "dataset" : "datasets"}` +
                            (deferredQuery.trim()
                                ? ` (${datasets.length.toLocaleString()} total)`
                                : ""),
                    }}
                />
            </main>
        </AdminLayout>
    )
}
