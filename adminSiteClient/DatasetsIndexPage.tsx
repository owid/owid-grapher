import {
    useCallback,
    useContext,
    useDeferredValue,
    useMemo,
    useRef,
    useState,
} from "react"
import { useQuery } from "@tanstack/react-query"
import {
    Button,
    DatePicker,
    Input,
    InputNumber,
    message,
    Radio,
    Select,
    Table,
    TableColumnsType,
    Tooltip,
} from "antd"
import { Dayjs } from "dayjs"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faClone, faCopy, faPencil } from "@fortawesome/free-solid-svg-icons"
import {
    copyToClipboard,
    dayjs,
    hasClipboardWriteApi,
} from "@ourworldindata/utils"

import { AdminLayout } from "./AdminLayout.js"
import { AdminAppContext } from "./AdminAppContext.js"
import { Link } from "./Link.js"
import { LoadMoreTrigger } from "./LoadMoreTrigger.js"
import {
    CountCell,
    HeaderWithHelp,
    Highlighter,
    TimestampCell,
} from "./ChartList.js"
import { useSearchQueryParam } from "./useSearchQueryParam.js"
import {
    filterFunctionForSearchWords,
    highlightFunctionForSearchWords,
} from "../adminShared/search.js"
import {
    DATASET_FACETS,
    DatasetQuery,
    Facet,
    facetValuesOf,
    DateField,
    DateFilter,
    DateUnit,
    formatDateFilter,
    matchesDateFilter,
    matchesFacets,
    parseDatasetQuery,
    parseDateFilter,
    withDateFilter,
    withFacet,
} from "./datasetSearchQuery.js"
import { ADMIN_BASE_URL } from "../settings/clientSettings.mjs"

interface ListedDataset {
    id: number
    name: string
    namespace: string
    catalogPath: string | null
    isPrivate: boolean
    nonRedistributable: boolean
    /** Published ones; drafts are counted apart */
    numCharts: number
    numDraftCharts: number
    /** In published multi-dims; unpublished ones' are drafts */
    numMultiDimViews: number
    numDraftMultiDimViews: number
    numIndicators: number | null
    viewsPerDay: number
    lastEditedAt: string
    lastEditedBy: string
    createdAt: string
    createdBy: string
}

/** Charts, drafts included, with each view of a multi-dim counted as one */
const chartCount = (dataset: ListedDataset): number =>
    dataset.numCharts +
    dataset.numDraftCharts +
    dataset.numMultiDimViews +
    dataset.numDraftMultiDimViews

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
        chartCount(a) - chartCount(b),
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
 * The name on up to two lines, with the full name on hovering it, and the
 * catalog path below. Datasets made before the ETL have no catalog path, so their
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
                <span className="dataset-list__title-text" title={dataset.name}>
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

const DATE_PRESETS = [
    { value: "7d", label: "Last 7 days" },
    { value: "30d", label: "Last 30 days" },
    { value: "3m", label: "Last 3 months" },
    { value: "6m", label: "Last 6 months" },
    { value: "12m", label: "Last 12 months" },
]

const UNIT_OPTIONS: { value: DateUnit; label: string }[] = [
    { value: "d", label: "days" },
    { value: "m", label: "months" },
    { value: "y", label: "years" },
]

/**
 * A date column's filter: a preset applies on picking it, a number of days,
 * months or years of one's own or a range of days on pressing OK
 */
function DateFilterDropdown({
    value,
    onChange,
    close,
}: {
    value: DateFilter | undefined
    onChange: (filter: DateFilter | undefined) => void
    close: () => void
}) {
    const preset =
        value &&
        DATE_PRESETS.find((p) => p.value === formatDateFilter(value))?.value
    const [choice, setChoice] = useState(preset ?? value?.kind ?? "any")
    const [amount, setAmount] = useState<number | null>(
        value?.kind === "last" ? value.amount : 4
    )
    const [unit, setUnit] = useState<DateUnit>(
        value?.kind === "last" ? value.unit : "m"
    )
    const [range, setRange] = useState<[Dayjs | null, Dayjs | null] | null>(
        value?.kind === "between"
            ? [
                  value.from ? dayjs(value.from) : null,
                  value.to ? dayjs(value.to) : null,
              ]
            : null
    )

    const apply = (filter: DateFilter | undefined) => {
        onChange(filter)
        close()
    }
    const chosenFilter = (): DateFilter | undefined => {
        if (choice === "last")
            return amount ? { kind: "last", amount, unit } : undefined
        if (choice === "between") {
            const [from, to] = (range ?? [null, null]).map((day) =>
                day?.format("YYYY-MM-DD")
            )
            return from || to ? { kind: "between", from, to } : undefined
        }
        return parseDateFilter(choice)
    }

    return (
        <div className="dataset-list__date-filter">
            <Radio.Group
                vertical
                value={choice}
                onChange={(event) => {
                    const next: string = event.target.value
                    setChoice(next)
                    if (next !== "last" && next !== "between")
                        apply(parseDateFilter(next))
                }}
            >
                <Radio value="any">Any time</Radio>
                {DATE_PRESETS.map((p) => (
                    <Radio key={p.value} value={p.value}>
                        {p.label}
                    </Radio>
                ))}
                <div className="dataset-list__date-filter-row">
                    <Radio value="last">Last</Radio>
                    <InputNumber
                        className="dataset-list__date-amount"
                        size="small"
                        min={1}
                        value={amount}
                        onFocus={() => setChoice("last")}
                        onChange={(next) => {
                            setAmount(next)
                            setChoice("last")
                        }}
                        onPressEnter={() =>
                            apply(
                                amount
                                    ? { kind: "last", amount, unit }
                                    : undefined
                            )
                        }
                    />
                    <Select
                        className="dataset-list__date-unit"
                        size="small"
                        value={unit}
                        options={UNIT_OPTIONS}
                        onFocus={() => setChoice("last")}
                        onChange={(next) => {
                            setUnit(next)
                            setChoice("last")
                        }}
                        // Within the dropdown, so picking one doesn't close it
                        getPopupContainer={(trigger) =>
                            trigger.parentElement ?? document.body
                        }
                    />
                </div>
                <Radio value="between">Between</Radio>
            </Radio.Group>
            <DatePicker.RangePicker
                className="dataset-list__date-range"
                size="small"
                value={range}
                allowEmpty={[true, true]}
                onFocus={() => setChoice("between")}
                onChange={(next) => {
                    setRange(next)
                    setChoice("between")
                }}
                getPopupContainer={(trigger) =>
                    trigger.parentElement ?? document.body
                }
            />
            <div className="dataset-list__date-filter-buttons">
                <Button
                    type="link"
                    size="small"
                    disabled={!value}
                    onClick={() => apply(undefined)}
                >
                    Reset
                </Button>
                <Button
                    type="primary"
                    size="small"
                    onClick={() => apply(chosenFilter())}
                >
                    OK
                </Button>
            </div>
        </div>
    )
}

/**
 * All the charts that use a dataset, and below, how many of them are in
 * multi-dims and how many are drafts, which can overlap. The icons keep the
 * column narrow, and hovering them spells the counts out.
 */
function ChartsCell({ dataset }: { dataset: ListedDataset }) {
    const charts = dataset.numCharts + dataset.numDraftCharts
    const inMultiDims = dataset.numMultiDimViews + dataset.numDraftMultiDimViews
    const drafts = dataset.numDraftCharts + dataset.numDraftMultiDimViews
    const breakdown = [
        charts > 0 &&
            `${charts.toLocaleString()} ${charts === 1 ? "chart" : "charts"}` +
                (dataset.numDraftCharts > 0
                    ? ` (${dataset.numDraftCharts.toLocaleString()} ${dataset.numDraftCharts === 1 ? "draft" : "drafts"})`
                    : ""),
        inMultiDims > 0 &&
            `${inMultiDims.toLocaleString()} multi-dim ${inMultiDims === 1 ? "view" : "views"}` +
                (dataset.numDraftMultiDimViews > 0
                    ? ` (${dataset.numDraftMultiDimViews.toLocaleString()} unpublished)`
                    : ""),
    ]
    return (
        <>
            <CountCell count={chartCount(dataset)} />
            {(inMultiDims > 0 || drafts > 0) && (
                <Tooltip
                    title={breakdown.map(
                        (line) => line && <div key={line}>{line}</div>
                    )}
                >
                    <div className="chart-list__meta dataset-list__breakdown">
                        {inMultiDims > 0 && (
                            <span className="dataset-list__part">
                                <FontAwesomeIcon
                                    icon={faClone}
                                    className="dataset-list__icon"
                                />
                                {inMultiDims.toLocaleString()}
                            </span>
                        )}
                        {inMultiDims > 0 && drafts > 0 && (
                            <span className="chart-list__meta-separator">
                                ·
                            </span>
                        )}
                        {drafts > 0 && (
                            <span className="dataset-list__part">
                                <FontAwesomeIcon
                                    icon={faPencil}
                                    className="dataset-list__icon"
                                />
                                {drafts.toLocaleString()}
                            </span>
                        )}
                    </div>
                </Tooltip>
            )}
        </>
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
): TableColumnsType<ListedDataset> {
    // The page sorts all rows itself before showing a batch of them, so the
    // table only shows which column is sorted
    const sortOrderOf = (key: Sort["key"]) =>
        sort.key === key ? sort.order : null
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
            ...facetFilterOf("is"),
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
            ...dateFilterOf("updated"),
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
            ...dateFilterOf("created"),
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
                    title="Charts"
                    help="Charts that use any of its indicators, drafts included. Each combination of a multi-dim's dropdowns counts as one chart."
                />
            ),
            key: "numCharts",
            ...facetFilterOf("used"),
            width: 110,
            align: "right",
            sorter: true,
            sortOrder: sortOrderOf("numCharts"),
            sortDirections: DESCEND_FIRST,
            render: (_, dataset) => <ChartsCell dataset={dataset} />,
        },
        {
            title: "Indicators",
            key: "numIndicators",
            filteredValue: null,
            width: 110,
            align: "right",
            sorter: true,
            sortOrder: sortOrderOf("numIndicators"),
            sortDirections: DESCEND_FIRST,
            render: (_, dataset) => <CountCell count={dataset.numIndicators} />,
        },
        {
            title: (
                <HeaderWithHelp
                    title="Views/day"
                    help="Average daily views of the published charts and multi-dims that use it, over the last 365 days"
                />
            ),
            key: "viewsPerDay",
            filteredValue: null,
            width: 110,
            align: "right",
            sorter: true,
            sortOrder: sortOrderOf("viewsPerDay"),
            sortDirections: DESCEND_FIRST,
            render: (_, dataset) => <CountCell count={dataset.viewsPerDay} />,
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
        const { updated, created } = query.dates
        return (data ?? []).filter(
            (dataset) =>
                matchesWords(dataset) &&
                matchesFacets(query, facetValuesOf(dataset)) &&
                (!updated ||
                    matchesDateFilter(updated, dataset.lastEditedAt)) &&
                (!created || matchesDateFilter(created, dataset.createdAt))
        )
    }, [data, query])
    const highlight = useMemo(
        () => highlightFunctionForSearchWords(query.words),
        [query]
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

    // A filter picked in a column's header is a step that Back undoes
    const changeSearch = (value: string, push = false) => {
        setSearchValue(value, { push })
        setVisibleCount(BATCH_SIZE)
    }
    const setDateFilter = (field: DateField, filter: DateFilter | undefined) =>
        changeSearch(withDateFilter(searchValue, field, filter), true)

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
                    columns={createColumns(
                        highlight,
                        sort,
                        parseDatasetQuery(searchValue),
                        setDateFilter
                    )}
                    dataSource={sorted.slice(0, visibleCount)}
                    rowKey={(dataset) => dataset.id}
                    // Only on the sort arrows, so it never shows alongside a
                    // header's help, which is on its title
                    showSorterTooltip={{ target: "sorter-icon" }}
                    loading={!data}
                    pagination={false}
                    onChange={(_pagination, filters, sorter, { action }) => {
                        if (action === "filter") {
                            // Only the column whose filter changed is
                            // rewritten, so the rest of the search keeps its order
                            const current = parseDatasetQuery(searchValue)
                            let next = searchValue
                            for (const [column, facet] of Object.entries(
                                FACET_OF_COLUMN
                            )) {
                                const values = (filters[column] ?? []).map(
                                    String
                                )
                                const { included } = current.facets[facet]
                                if (
                                    values.length !== included.length ||
                                    values.some((v) => !included.includes(v))
                                )
                                    next = withFacet(next, facet, values)
                            }
                            changeSearch(next, true)
                            return
                        }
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
