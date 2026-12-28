import {
    useMutation,
    UseMutationResult,
    useQuery,
    useQueryClient,
} from "@tanstack/react-query"
import {
    memo,
    ReactNode,
    RefObject,
    useContext,
    useDeferredValue,
    useMemo,
    useRef,
    useState,
} from "react"
import { useEventCallback } from "usehooks-ts"
import {
    Button,
    Popconfirm,
    Switch,
    Table,
    TableColumnsType,
    Tooltip,
    Typography,
    notification,
} from "antd"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faPen, faTrashCan } from "@fortawesome/free-solid-svg-icons"
import cx from "clsx"
import { Admin } from "./Admin.js"
import { AdminLayout } from "./AdminLayout.js"
import { AdminAppContext } from "./AdminAppContext.js"
import urljoin from "url-join"
import {
    ADMIN_BASE_URL,
    BAKED_GRAPHER_URL,
    GRAPHER_DYNAMIC_THUMBNAIL_URL,
} from "../settings/clientSettings.mjs"
import { excludeNull, Json } from "@ourworldindata/utils"
import { Link } from "./Link.js"
import { highlightFunctionForSearchWords } from "../adminShared/search.js"
import {
    ChartDateField,
    ChartSearchFacet,
    chartSearchFilter,
    chartSearchWordsToHighlight,
    countNames,
    describeResults,
    getDateFilter,
    SearchableChart,
    setDateFilter,
    toggleAuthorFacet,
} from "./chartSearchQuery.js"
import { ChartSearchToolbar } from "./ChartSearchToolbar.js"
import {
    AuthoredTimestampCell,
    CountCell,
    HeaderWithHelp,
    Highlighter,
} from "./ChartList.js"
import { plural } from "./variableSearchQuery.js"
import { useSearchQueryParam } from "./useSearchQueryParam.js"
import { DateFilter } from "./dateFilter.js"
import { dateFilterColumn } from "./dateFilterColumn.js"
import {
    DEFAULT_PAGE_SIZE,
    listPagination,
    scrollToTopOf,
} from "./listPagination.js"

type ApiMultiDim = {
    id: number
    catalogPath: string
    title: string
    slug: string | null
    updatedAt: string
    lastEditedBy: string | null
    published: boolean
    publishedAt: string | null
    publishedBy: string | null
    isDataExplorer: boolean
    mdimViews: number
    dimensionNames: string[]
    tags: string[]
    viewsPerDay: number
    narrativeChartsCount: number
    referencesCount: number
    defaultViewConfigId: string | null
}

type MultiDim = Omit<ApiMultiDim, "updatedAt"> & {
    updatedAt: Date
}

type SlugMutation = UseMutationResult<
    MultiDim,
    unknown,
    { id: number; slug: string },
    unknown
>
type PublishMutation = UseMutationResult<
    MultiDim,
    unknown,
    { id: number; published: boolean },
    unknown
>
type DeleteMutation = UseMutationResult<void, unknown, number, unknown>

/**
 * A published multi-dim's thumbnail comes by slug, as on the public site. An unpublished one isn't served by slug, but its default view's
 * config is in R2 by its uuid, which renders the same image.
 */
function getThumbnailPath({
    slug,
    published,
    defaultViewConfigId,
}: Pick<MultiDim, "slug" | "published" | "defaultViewConfigId">):
    | string
    | undefined {
    if (published && slug) return `/${slug}.png`
    if (defaultViewConfigId) return `/by-uuid/${defaultViewConfigId}.png`
    return undefined
}

function liveUrl(mdim: MultiDim): string | undefined {
    return mdim.published && mdim.slug
        ? urljoin(BAKED_GRAPHER_URL, mdim.slug)
        : undefined
}

/**
 * The thumbnail opens the live page, or for an unpublished multi-dim, its
 * preview
 */
function PreviewCell({ mdim }: { mdim: MultiDim }) {
    const [failedPath, setFailedPath] = useState<string>()
    const thumbnailPath = getThumbnailPath(mdim)
    const live = liveUrl(mdim)
    const href =
        live ??
        urljoin(
            ADMIN_BASE_URL,
            `/admin/grapher/${encodeURIComponent(mdim.catalogPath)}`
        )
    return (
        <a
            href={href}
            target="_blank"
            rel="noopener"
            className="chart-list__preview-link"
            data-label={live ? "Live page ↗" : "Preview ↗"}
        >
            {mdim.isDataExplorer && (
                <span className="chart-list__preview-badge">Explorer</span>
            )}
            {thumbnailPath && thumbnailPath !== failedPath ? (
                <img
                    src={urljoin(GRAPHER_DYNAMIC_THUMBNAIL_URL, thumbnailPath)}
                    height={600}
                    width={850}
                    loading="lazy"
                    className={cx(
                        "chart-list__preview chart-list__preview--stacked",
                        { "chart-list__preview--draft": !mdim.published }
                    )}
                    onError={() => setFailedPath(thumbnailPath)}
                />
            ) : (
                <span className="chart-list__preview chart-list__preview--stacked chart-list__preview--empty">
                    Preview
                </span>
            )}
        </a>
    )
}

function MultiDimCell({
    mdim,
    highlight,
    slugMutation,
    actions,
}: {
    mdim: MultiDim
    highlight: Highlighter
    slugMutation: SlugMutation
    actions: ReactNode
}) {
    const title = highlight(mdim.title)
    const href = liveUrl(mdim)
    return (
        <div
            className={cx("chart-list__chart", {
                "chart-list__chart--draft": !mdim.published,
            })}
        >
            <div className="chart-list__head">
                <div className="chart-list__title" title={mdim.catalogPath}>
                    {!mdim.published && (
                        <span className="chart-list__draft-label">Draft</span>
                    )}
                    {href ? (
                        <a href={href} target="_blank" rel="noopener">
                            {title}
                        </a>
                    ) : (
                        title
                    )}
                </div>
                {actions}
            </div>
            {/* Its dimensions and views, where the chart list shows chart
                types, then its tags. An explorer says so on its thumbnail. */}
            <div className="chart-list__tags-row chart-list__tags-row--wrap">
                <div className="chart-list__meta chart-list__kind">
                    <Tooltip title={mdim.dimensionNames.join(", ")}>
                        <span className="chart-list__dimensions">
                            {plural(mdim.dimensionNames.length, "dim")}
                        </span>
                    </Tooltip>
                    <span className="chart-list__meta-separator">·</span>
                    {plural(mdim.mdimViews, "view")}
                </div>
                {mdim.tags.length > 0 && (
                    <div className="chart-list__tags">
                        {mdim.tags.map((tag) => (
                            <span key={tag} className="TagBadge">
                                <span className="TagBadge__name">{tag}</span>
                            </span>
                        ))}
                    </div>
                )}
            </div>
            <div className="chart-list__slug-field">
                <SlugField
                    id={mdim.id}
                    slug={mdim.slug}
                    slugMutation={slugMutation}
                />
            </div>
        </div>
    )
}

/** Delete is always there, so that a published multi-dim says how to delete it */
function ActionsCell({
    mdim,
    deleteMutation,
}: {
    mdim: MultiDim
    deleteMutation: DeleteMutation
}) {
    const deleteButton = (
        <Button
            size="small"
            danger
            disabled={mdim.published}
            aria-label="Delete"
            loading={
                deleteMutation.isPending && deleteMutation.variables === mdim.id
            }
            icon={<FontAwesomeIcon icon={faTrashCan} />}
        />
    )
    return (
        <div className="chart-list__actions">
            <Link to={`/multi-dims/${mdim.id}`}>
                <Button
                    type="primary"
                    size="small"
                    icon={<FontAwesomeIcon icon={faPen} />}
                >
                    Edit
                </Button>
            </Link>
            {mdim.published ? (
                <Tooltip title="Unpublish it to delete it">
                    {deleteButton}
                </Tooltip>
            ) : (
                <Popconfirm
                    title="Delete this multi-dim?"
                    description="This deletes it and its views from the database. Also remove its step from the ETL, or the next ETL run will recreate it."
                    onConfirm={() => deleteMutation.mutate(mdim.id)}
                    okText="Delete"
                    okButtonProps={{ danger: true }}
                    cancelText="Cancel"
                >
                    <Tooltip title="Delete">{deleteButton}</Tooltip>
                </Popconfirm>
            )}
        </div>
    )
}

function SlugField({
    id,
    slug,
    slugMutation,
}: {
    id: number
    slug: string | null
    slugMutation: SlugMutation
}) {
    const copyable = slug
        ? {
              text: urljoin(BAKED_GRAPHER_URL, slug),
              tooltips: ["Copy live URL", "Copied"],
          }
        : undefined

    // Leaving the editor empty, e.g. after clicking "Add slug" by mistake,
    // changes nothing rather than sending a slug the API rejects
    function handleOnChange(value: string) {
        if (value && value !== slug) slugMutation.mutate({ id, slug: value })
    }

    return (
        <Typography.Text
            className={slug ? "chart-list__slug" : "chart-list__add-slug"}
            copyable={copyable}
            editable={{
                onChange: handleOnChange,
                // Without a slug, the editor starts empty, not with the prompt
                text: slug ?? "",
                triggerType: slug ? ["icon"] : ["icon", "text"],
            }}
        >
            {slug ?? "Add slug"}
        </Typography.Text>
    )
}

function createColumns(
    slugMutation: SlugMutation,
    publishMutation: PublishMutation,
    deleteMutation: DeleteMutation,
    highlight: Highlighter,
    highlightAuthor: Highlighter,
    onAuthorClick: (author: string) => void,
    query: string,
    onDateFilterChange: (
        field: ChartDateField,
        filter: DateFilter | undefined
    ) => void
): TableColumnsType<MultiDim> {
    const dateFilterOf = (field: ChartDateField) =>
        dateFilterColumn(getDateFilter(query, field), (filter) =>
            onDateFilterChange(field, filter)
        )
    return [
        {
            // The thumbnail and the title read as one cell, so the header
            // starts above the thumbnail. antd centres a header over two
            // columns unless told otherwise.
            title: "Multi-dim",
            colSpan: 2,
            align: "left",
            key: "preview",
            width: 112,
            render: (_, mdim) => <PreviewCell mdim={mdim} />,
        },
        {
            colSpan: 0,
            key: "multiDim",
            render: (_, mdim) => (
                <MultiDimCell
                    mdim={mdim}
                    highlight={highlight}
                    slugMutation={slugMutation}
                    actions={
                        <ActionsCell
                            mdim={mdim}
                            deleteMutation={deleteMutation}
                        />
                    }
                />
            ),
        },
        {
            title: "Updated",
            dataIndex: "updatedAt",
            key: "updatedAt",
            defaultSortOrder: "descend",
            ...dateFilterOf("updated"),
            render: (updatedAt: Date, mdim) => (
                <AuthoredTimestampCell
                    time={updatedAt.toISOString()}
                    by={mdim.lastEditedBy ?? undefined}
                    highlight={highlightAuthor}
                    onAuthorClick={onAuthorClick}
                />
            ),
            sorter: (a, b) => a.updatedAt.getTime() - b.updatedAt.getTime(),
        },
        {
            title: "Published",
            dataIndex: "published",
            key: "published",
            render: (published, record) => (
                <div className="chart-list__published">
                    <Popconfirm
                        title={`Are you sure you want to ${published ? "unpublish" : "publish"} this page?`}
                        onConfirm={() =>
                            publishMutation.mutate({
                                id: record.id,
                                published: !published,
                            })
                        }
                        okText="Yes"
                        cancelText="No"
                    >
                        <Switch
                            size="small"
                            checked={published}
                            disabled={
                                !record.slug ||
                                (publishMutation.isPending &&
                                    publishMutation.variables?.id === record.id)
                            }
                        />
                    </Popconfirm>
                    <AuthoredTimestampCell
                        time={record.publishedAt ?? undefined}
                        by={record.publishedBy ?? undefined}
                        highlight={highlightAuthor}
                        onAuthorClick={onAuthorClick}
                    />
                </div>
            ),
            sorter: (a, b) =>
                new Date(a.publishedAt ?? 0).getTime() -
                new Date(b.publishedAt ?? 0).getTime(),
            ...dateFilterOf("published"),
        },
        {
            title: (
                <HeaderWithHelp
                    title="Views/day"
                    help="Average daily views of its page over the last 365 days"
                />
            ),
            dataIndex: "viewsPerDay",
            key: "viewsPerDay",
            align: "right",
            render: (count) => <CountCell count={count} />,
            sorter: (a, b) => a.viewsPerDay - b.viewsPerDay,
        },
        {
            title: "Narrative charts",
            dataIndex: "narrativeChartsCount",
            key: "narrativeChartsCount",
            align: "right",
            render: (count) => <CountCell count={count} />,
            sorter: (a, b) => a.narrativeChartsCount - b.narrativeChartsCount,
        },
        {
            title: (
                <HeaderWithHelp
                    title="References"
                    help="Published Google Docs and static visualizations that link to it"
                />
            ),
            dataIndex: "referencesCount",
            key: "referencesCount",
            align: "right",
            render: (count) => <CountCell count={count} />,
            sorter: (a, b) => a.referencesCount - b.referencesCount,
        },
    ]
}

function deserializeMultiDim(mdim: ApiMultiDim): MultiDim {
    return {
        ...mdim,
        updatedAt: new Date(mdim.updatedAt),
    }
}

async function fetchMultiDims(admin: Admin) {
    const { multiDims } = await admin.getJSONInBackground<{
        multiDims: ApiMultiDim[]
    }>("/api/multi-dims.json")
    return multiDims.map(deserializeMultiDim)
}

async function patchMultiDim(admin: Admin, id: number, data: Json) {
    const { multiDim } = await admin.requestJSON<{ multiDim: ApiMultiDim }>(
        `/api/multi-dims/${id}`,
        data,
        "PATCH"
    )
    return deserializeMultiDim(multiDim)
}

async function deleteMultiDim(admin: Admin, id: number): Promise<void> {
    await admin.requestJSON(`/api/multi-dims/${id}`, {}, "DELETE")
}

const FACETS: readonly ChartSearchFacet[] = ["status", "type", "tag", "author"]

function searchableMultiDim(mdim: MultiDim): SearchableChart {
    return {
        searchedText: [
            mdim.title,
            mdim.slug ?? undefined,
            mdim.catalogPath,
            `${mdim.id}`,
            ...mdim.dimensionNames,
            ...mdim.tags,
            mdim.lastEditedBy ?? undefined,
            mdim.publishedBy ?? undefined,
        ],
        isPublished: mdim.published,
        isEtl: true,
        isDrifted: false,
        isDataExplorer: mdim.isDataExplorer,
        tags: mdim.tags,
        authors: excludeNull([mdim.lastEditedBy, mdim.publishedBy]),
        updatedAt: mdim.updatedAt.toISOString(),
        publishedAt: mdim.publishedAt ?? undefined,
    }
}

/**
 * Memoised so that typing in the search doesn't redraw every row. It holds the
 * mutations, as passing them in would redraw it each time: they're new objects
 * on every render.
 */
const MultiDimsTable = memo(function MultiDimsTable({
    mdims,
    loading,
    query,
    updateQuery,
    listRef,
}: {
    mdims: MultiDim[]
    loading: boolean
    query: string
    updateQuery: (update: (query: string) => string) => void
    /** The list's top, to scroll to on a new page */
    listRef: RefObject<HTMLElement | null>
}) {
    const { admin } = useContext(AdminAppContext)
    const [notificationApi, notificationContextHolder] =
        notification.useNotification()
    const queryClient = useQueryClient()

    const publishMutation = useMutation({
        mutationFn: ({ id, published }: { id: number; published: boolean }) =>
            patchMultiDim(admin, id, { published }),
        onSuccess: async ({ published }) => {
            notificationApi.info({
                title: published ? "Published" : "Unpublished",
                description: <Link to="/deploys">Check deploy progress</Link>,
                placement: "bottomRight",
            })
            return queryClient.invalidateQueries({ queryKey: ["multiDims"] })
        },
    })

    const slugMutation = useMutation({
        mutationFn: ({ id, slug }: { id: number; slug: string }) =>
            patchMultiDim(admin, id, { slug }),
        onSuccess: async ({ published }) => {
            notificationApi.info({
                title: "Slug updated",
                description: published ? (
                    <Link to="/deploys">Check deploy progress</Link>
                ) : undefined,
                placement: "bottomRight",
            })
            return queryClient.invalidateQueries({ queryKey: ["multiDims"] })
        },
    })

    const deleteMutation = useMutation({
        mutationFn: (id: number) => deleteMultiDim(admin, id),
        onSuccess: async () => {
            notificationApi.info({
                title: "Multi-dim deleted",
                placement: "bottomRight",
            })
            return queryClient.invalidateQueries({ queryKey: ["multiDims"] })
        },
    })

    const [currentPage, setCurrentPage] = useState(1)
    // A new search starts from page 1, also when Back brings it
    const [lastQuery, setLastQuery] = useState(query)
    if (query !== lastQuery) {
        setLastQuery(query)
        setCurrentPage(1)
    }
    const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
    const wordsToHighlight = chartSearchWordsToHighlight(query)
    const columns = createColumns(
        slugMutation,
        publishMutation,
        deleteMutation,
        highlightFunctionForSearchWords(wordsToHighlight.inText),
        highlightFunctionForSearchWords(wordsToHighlight.inAuthors),
        (author) => updateQuery((query) => toggleAuthorFacet(query, author)),
        query,
        (field, filter) =>
            updateQuery((query) => setDateFilter(query, field, filter))
    )

    return (
        <>
            {notificationContextHolder}
            <Table
                className="chart-list__table"
                size="small"
                tableLayout="auto"
                scroll={{ x: true }}
                columns={columns}
                dataSource={mdims}
                rowKey={(x) => x.id}
                loading={loading}
                // Cycle back to descending so a column is always sorted
                sortDirections={["descend", "ascend", "descend"]}
                showSorterTooltip={{ target: "sorter-icon" }}
                pagination={{
                    ...listPagination({
                        currentPage,
                        pageSize,
                        noun: "multi-dim",
                    }),
                    onChange: (page, size) => {
                        // The pager is under the table, so a new page
                        // starts at its top
                        if (page !== currentPage) scrollToTopOf(listRef)
                        setCurrentPage(page)
                        setPageSize(size)
                    },
                }}
                onChange={(_pagination, _filters, _sorter, { action }) => {
                    if (action === "sort") setCurrentPage(1)
                }}
            />
        </>
    )
})

export function MultiDimIndexPage() {
    return (
        <AdminLayout title="Multidimensional Data Pages">
            <main>
                <MultiDimList autoFocus />
            </main>
        </AdminLayout>
    )
}

/** The multi-dims list, or with `ids`, only those multi-dims */
export function MultiDimList({
    ids,
    autoFocus,
}: {
    ids?: readonly number[]
    autoFocus?: boolean
}) {
    const { admin } = useContext(AdminAppContext)
    const { data } = useQuery({
        queryKey: ["multiDims"],
        // The table shows its own loading state
        meta: { blocksPage: false },
        queryFn: () => fetchMultiDims(admin),
    })

    const [searchValue, setSearchValue] = useSearchQueryParam()
    const listRef = useRef<HTMLDivElement>(null)
    const mdims = useMemo(() => {
        if (!data || !ids) return data ?? []
        const wanted = new Set(ids)
        return data.filter((mdim) => wanted.has(mdim.id))
    }, [data, ids])
    const tagCounts = useMemo(
        () => countNames(mdims, (mdim) => mdim.tags),
        [mdims]
    )
    const authorCounts = useMemo(
        () =>
            countNames(mdims, (mdim) => [mdim.lastEditedBy, mdim.publishedBy]),
        [mdims]
    )
    const deferredQuery = useDeferredValue(searchValue)
    const filteredMdims = useMemo(
        () =>
            mdims.filter(
                chartSearchFilter(deferredQuery, mdims, searchableMultiDim)
            ),
        [deferredQuery, mdims]
    )

    // The table shows deferred results, but filters apply to the latest input
    const updateQuery = useEventCallback((update: (query: string) => string) =>
        setSearchValue(update(searchValue), { push: true })
    )

    return (
        <div className="chart-list" ref={listRef}>
            <ChartSearchToolbar
                query={searchValue}
                onQueryChange={setSearchValue}
                tags={tagCounts}
                authors={authorCounts}
                facets={FACETS}
                searchedIn="the title, slug, catalog path, id, dimensions, tags and people"
                autoFocus={autoFocus}
                summary={
                    data &&
                    describeResults(
                        filteredMdims.length,
                        mdims.length,
                        "multi-dim"
                    )
                }
            />
            <MultiDimsTable
                mdims={filteredMdims}
                loading={!data}
                query={deferredQuery}
                updateQuery={updateQuery}
                listRef={listRef}
            />
        </div>
    )
}
