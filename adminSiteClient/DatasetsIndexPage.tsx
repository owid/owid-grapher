import {
    Fragment,
    memo,
    useContext,
    useDeferredValue,
    useMemo,
    useState,
} from "react"
import { orderBy } from "lodash-es"
import { useEventCallback } from "usehooks-ts"
import { useQuery } from "@tanstack/react-query"
import { Input, Table, TableColumnsType, Tooltip } from "antd"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faCopy } from "@fortawesome/free-solid-svg-icons"
import { excludeUndefined } from "@ourworldindata/utils"
import {
    ApiDatasetOverview,
    ApiDatasetsResponse,
} from "../adminShared/AdminTypes.js"

import { AdminLayout } from "./AdminLayout.js"
import { AdminAppContext } from "./AdminAppContext.js"
import { copyText } from "./copyText.js"
import { Link } from "./Link.js"
import { InBatches } from "./InBatches.js"
import {
    CountCell,
    HeaderWithHelp,
    Highlighter,
    TimestampCell,
} from "./ChartList.js"
import { SearchHelp, SearchHelpRow, SearchHelpTable } from "./SearchHelp.js"
import { useSearchQueryParam } from "./useSearchQueryParam.js"
import { describeResults } from "./chartSearchQuery.js"
import { plural } from "./variableSearchQuery.js"
import {
    filterFunctionForSearchWords,
    highlightFunctionForSearchWords,
} from "../adminShared/search.js"
import {
    chartCount,
    DATASET_FACETS,
    DatasetQuery,
    DateField,
    Facet,
    matchesFacets,
    parseDatasetQuery,
    withDateFilter,
    withFacet,
} from "./datasetSearchQuery.js"
import {
    DateFilter,
    formatDateFilter,
    dateFilterPredicate,
} from "./dateFilter.js"
import { DateFilterDropdown } from "./DateFilterDropdown.js"
import { ADMIN_BASE_URL } from "../settings/clientSettings.mjs"

interface Sort {
    key:
        | "lastEditedAt"
        | "createdAt"
        | "viewsPerDay"
        | "numCharts"
        | "numIndicators"
    order: "ascend" | "descend"
}

const searchedText = (dataset: ApiDatasetOverview) => [
    dataset.name,
    dataset.catalogPath ?? dataset.namespace,
    `${dataset.id}`,
    dataset.lastEditedBy,
    dataset.createdBy,
]

/** Shown on hovering the line it ends */
function CopyButton({
    what,
    text,
    href,
}: {
    what: string
    text: string
    href?: string
}) {
    return (
        <Tooltip title={`Copy ${what}`}>
            <button
                type="button"
                className="dataset-list__copy"
                aria-label={`Copy ${what}`}
                onClick={() => {
                    void copyText(text, what, href)
                }}
            >
                <FontAwesomeIcon icon={faCopy} />
            </button>
        </Tooltip>
    )
}

/** The ETL's flags, named before a dataset's name, with what they mean */
const LABELS = {
    private: {
        text: "private",
        help: "Built by a private ETL step, so its data files aren't in the public catalog. Its charts are published as usual.",
    },
    nonRedistributable: {
        text: "non-redistributable",
        help: "Marked non_redistributable in the ETL, so charts using it don't offer their data for download.",
    },
}

/**
 * The name, on as many lines as it needs, and the catalog path below. Datasets
 * made before the ETL have no catalog path, so their namespace stands in for it.
 */
function DatasetCell({
    dataset,
    highlight,
}: {
    dataset: ApiDatasetOverview
    highlight: Highlighter
}) {
    const labels = [
        ...(dataset.isPrivate ? [LABELS.private] : []),
        ...(dataset.nonRedistributable ? [LABELS.nonRedistributable] : []),
    ]
    const { catalogPath } = dataset
    return (
        <>
            <div className="chart-list__title dataset-list__title">
                <span>
                    {labels.length > 0 && (
                        <span className="chart-list__draft-label dataset-list__label">
                            {labels.map(({ text, help }, index) => (
                                <Fragment key={text}>
                                    {index > 0 && ", "}
                                    <Tooltip title={help}>
                                        <span>{text}</span>
                                    </Tooltip>
                                </Fragment>
                            ))}
                            :
                        </span>
                    )}
                    <Link to={`/datasets/${dataset.id}`}>
                        {highlight(dataset.name)}
                    </Link>
                </span>
                <CopyButton
                    what="name as a link"
                    text={dataset.name}
                    href={`${ADMIN_BASE_URL}/admin/datasets/${dataset.id}`}
                />
            </div>
            <div className="chart-list__meta dataset-list__meta">
                <span className="dataset-list__line">
                    {highlight(catalogPath ?? dataset.namespace)}
                </span>
                {catalogPath && (
                    <CopyButton what="catalog path" text={catalogPath} />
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

const WORD_HELP: SearchHelpRow[] = [
    { example: "energy climate", meaning: 'Contains "energy" and "climate"' },
    { example: '"world bank"', meaning: "Contains the exact phrase" },
    { example: "-who", meaning: 'Doesn\'t contain "who"' },
]

const FILTER_HELP: SearchHelpRow[] = [
    ...DATASET_FACETS.is.map(({ value, label }) => ({
        example: `is:${value}`,
        meaning: label,
    })),
    ...DATASET_FACETS.used.map(({ value, label }) => ({
        example: `used:${value}`,
        meaning: label,
    })),
    {
        example: "-is:private",
        meaning: "Not private. A minus excludes any is: or used: filter",
    },
]

const DATE_HELP: SearchHelpRow[] = [
    {
        example: "updated:30d",
        meaning: "Updated in the last 30 days (d, m or y)",
    },
    {
        example: "created:2026-01-01..2026-03-31",
        meaning: "Created between these dates (either end may be omitted)",
    },
]

/**
 * All the charts that use a dataset. When some of them are drafts or views of
 * multi-dims, a dotted underline marks the count, and hovering it says how
 * many, without adding a line to every such row.
 */
function ChartsCell({ dataset }: { dataset: ApiDatasetOverview }) {
    const charts = dataset.numCharts + dataset.numDraftCharts
    const inMultiDims = dataset.numMultiDimViews + dataset.numDraftMultiDimViews
    const count = <CountCell count={chartCount(dataset)} />
    if (dataset.numDraftCharts === 0 && inMultiDims === 0) return count
    const breakdown = excludeUndefined([
        charts > 0
            ? plural(charts, "chart") +
              (dataset.numDraftCharts > 0
                  ? ` (${plural(dataset.numDraftCharts, "draft")})`
                  : "")
            : undefined,
        inMultiDims > 0
            ? plural(inMultiDims, "multi-dim view") +
              (dataset.numDraftMultiDimViews > 0
                  ? ` (${dataset.numDraftMultiDimViews.toLocaleString()} unpublished)`
                  : "")
            : undefined,
    ])
    return (
        <Tooltip
            title={breakdown.map((line) => (
                <div key={line}>{line}</div>
            ))}
        >
            <span className="dataset-list__chart-count">{count}</span>
        </Tooltip>
    )
}

/** The field whose terms each column's filter sets */
const FACET_OF_COLUMN: Record<string, Facet> = {
    dataset: "is",
    numCharts: "used",
}

function createColumns(
    highlight: Highlighter,
    sort: Sort,
    query: DatasetQuery,
    setDateFilter: (field: DateField, filter: DateFilter | undefined) => void
): TableColumnsType<ApiDatasetOverview> {
    // The page sorts all rows itself before showing a batch of them, so the
    // table only shows which column is sorted
    const sortable = (key: Sort["key"]) => ({
        key,
        sorter: true,
        sortOrder: sort.key === key ? sort.order : null,
    })
    // Likewise filters: they're terms in the search, which the page applies
    const facetFilterOf = (facet: Facet) => ({
        filters: DATASET_FACETS[facet].map(({ value, label }) => ({
            text: label,
            value,
        })),
        filteredValue: query.facets[facet].included,
    })
    const dateFilterOf = (field: DateField) => {
        const filter = query.dates[field]
        return {
            filteredValue: filter ? [formatDateFilter(filter)] : null,
            // So it opens with the search's filter, not its last choice
            filterDropdownProps: { destroyOnHidden: true },
            filterDropdown: ({ close }: { close: () => void }) => (
                <DateFilterDropdown
                    value={filter}
                    onChange={(next) => setDateFilter(field, next)}
                    close={close}
                />
            ),
        }
    }
    return [
        {
            title: "Dataset",
            key: "dataset",
            // The other columns share the rest equally
            width: "45%",
            ...facetFilterOf("is"),
            render: (_, dataset) => (
                <DatasetCell dataset={dataset} highlight={highlight} />
            ),
        },
        {
            title: (
                <HeaderWithHelp
                    title="Updated"
                    help="When the data or metadata last changed, and by whom"
                />
            ),
            ...sortable("lastEditedAt"),
            ...dateFilterOf("updated"),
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
            ...sortable("createdAt"),
            ...dateFilterOf("created"),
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
                    title="Charts"
                    help="Charts that use any of its indicators, drafts included. Each combination of a multi-dim's dropdowns counts as one chart. Hover an underlined count to see how many are drafts or multi-dim views."
                />
            ),
            ...sortable("numCharts"),
            ...facetFilterOf("used"),
            align: "right",
            render: (_, dataset) => <ChartsCell dataset={dataset} />,
        },
        {
            title: "Indicators",
            ...sortable("numIndicators"),
            align: "right",
            render: (_, dataset) => <CountCell count={dataset.numIndicators} />,
        },
        {
            title: (
                <HeaderWithHelp
                    title="Views/day"
                    help="Average daily views of the published charts and multi-dims that use it, over the last 365 days"
                />
            ),
            ...sortable("viewsPerDay"),
            align: "right",
            render: (_, dataset) => <CountCell count={dataset.viewsPerDay} />,
        },
    ]
}

const DatasetsTable = memo(function DatasetsTable({
    datasets,
    loading,
    search,
    query,
    updateSearch,
}: {
    datasets: ApiDatasetOverview[]
    loading: boolean
    search: string
    /** The search, parsed */
    query: DatasetQuery
    updateSearch: (update: (search: string) => string) => void
}) {
    const [sort, setSort] = useState<Sort>({
        key: "lastEditedAt",
        order: "descend",
    })
    const sorted = useMemo(() => {
        // The API returns UTC ISO timestamps, which sort chronologically as strings.
        return orderBy(
            datasets,
            (dataset) =>
                sort.key === "numCharts"
                    ? chartCount(dataset)
                    : dataset[sort.key],
            sort.order === "ascend" ? "asc" : "desc"
        )
    }, [datasets, sort])

    const columns = createColumns(
        highlightFunctionForSearchWords(query.words),
        sort,
        query,
        (field, filter) =>
            updateSearch((search) => withDateFilter(search, field, filter))
    )

    return (
        <InBatches
            rows={sorted}
            resetKey={`${search}\n${sort.key}\n${sort.order}`}
        >
            {(visibleDatasets) => (
                <Table
                    size="small"
                    tableLayout="fixed"
                    // Narrower than this, the other columns' titles and dates
                    // don't fit, so the table scrolls sideways instead, as the
                    // charts list does
                    scroll={{ x: 1000 }}
                    columns={columns}
                    dataSource={visibleDatasets}
                    rowKey={(dataset) => dataset.id}
                    // Cycle back to descending so a column is always sorted
                    sortDirections={["descend", "ascend", "descend"]}
                    showSorterTooltip={{ target: "sorter-icon" }}
                    loading={loading}
                    pagination={false}
                    onChange={(_pagination, filters, sorter, { action }) => {
                        if (action === "filter") {
                            updateSearch((search) =>
                                Object.entries(FACET_OF_COLUMN).reduce(
                                    (next, [column, facet]) =>
                                        withFacet(
                                            next,
                                            facet,
                                            (filters[column] ?? []).map(String)
                                        ),
                                    search
                                )
                            )
                            return
                        }
                        const { columnKey, order } = Array.isArray(sorter)
                            ? sorter[0]
                            : sorter
                        if (order)
                            setSort({ key: columnKey as Sort["key"], order })
                    }}
                />
            )}
        </InBatches>
    )
})

export function DatasetsIndexPage() {
    const { admin } = useContext(AdminAppContext)
    const { data } = useQuery({
        queryKey: ["datasets"],
        // The table shows its own loading state
        meta: { blocksPage: false },
        queryFn: async () =>
            (
                await admin.getJSONInBackground<ApiDatasetsResponse>(
                    "/api/datasets.json"
                )
            ).datasets,
    })
    const [searchValue, setSearchValue] = useSearchQueryParam()
    // Long lists take a moment to filter; the box shouldn't wait for them
    const deferredSearchValue = useDeferredValue(searchValue)
    const query = useMemo(
        () => parseDatasetQuery(deferredSearchValue),
        [deferredSearchValue]
    )
    const filtered = useMemo(() => {
        const matchesWords = filterFunctionForSearchWords(
            query.words,
            searchedText
        )
        const matchesUpdated = dateFilterPredicate(query.dates.updated)
        const matchesCreated = dateFilterPredicate(query.dates.created)
        return (data ?? []).filter(
            (dataset) =>
                matchesWords(dataset) &&
                matchesFacets(query, dataset) &&
                matchesUpdated(dataset.lastEditedAt) &&
                matchesCreated(dataset.createdAt)
        )
    }, [data, query])

    // The table shows deferred results, but filters apply to the latest input.
    const updateSearch = useEventCallback(
        (update: (search: string) => string) =>
            setSearchValue(update(searchValue), { push: true })
    )

    return (
        <AdminLayout title="Datasets">
            <main className="chart-list">
                <div className="chart-search">
                    <div className="chart-search__box">
                        <Input
                            className="chart-search__input"
                            placeholder="Search by name, catalog path, id or person"
                            value={searchValue}
                            onChange={(e) => setSearchValue(e.target.value)}
                            allowClear
                            autoFocus
                        />
                        <SearchHelp>
                            <SearchHelpTable heading="Words" rows={WORD_HELP} />
                            <SearchHelpTable
                                heading="Filters"
                                rows={FILTER_HELP}
                            />
                            <SearchHelpTable heading="Dates" rows={DATE_HELP} />
                            <p className="search-help__note">
                                Words are looked for in the name, catalog path,
                                id and people.
                            </p>
                        </SearchHelp>
                    </div>
                    {data && (
                        <span className="chart-search__summary">
                            {describeResults(
                                filtered.length,
                                data.length,
                                "dataset"
                            )}
                        </span>
                    )}
                </div>
                <DatasetsTable
                    datasets={filtered}
                    loading={!data}
                    search={deferredSearchValue}
                    query={query}
                    updateSearch={updateSearch}
                />
            </main>
        </AdminLayout>
    )
}
