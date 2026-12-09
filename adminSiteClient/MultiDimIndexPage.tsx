import {
    useMutation,
    UseMutationResult,
    useQuery,
    useQueryClient,
} from "@tanstack/react-query"
import {
    useCallback,
    useContext,
    useDeferredValue,
    useMemo,
    useState,
} from "react"
import {
    Button,
    Dropdown,
    Popconfirm,
    Switch,
    Table,
    TableColumnsType,
    Tooltip,
    Typography,
    message,
    notification,
} from "antd"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faCopy, faPen, faTrashCan } from "@fortawesome/free-solid-svg-icons"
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
import {
    copyToClipboard,
    excludeNull,
    excludeUndefined,
    Json,
} from "@ourworldindata/utils"
import { Link } from "./Link.js"
import { highlightFunctionForSearchWords } from "../adminShared/search.js"
import {
    ChartSearchFacet,
    chartSearchFilter,
    chartSearchWordsToHighlight,
    countNames,
    describeResults,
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
import { plural } from "./variableSearchQuery.js"
import { useSearchQueryParam } from "./useSearchQueryParam.js"
import { LoadMoreTrigger } from "./LoadMoreTrigger.js"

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

const DESCEND_FIRST: ("descend" | "ascend")[] = ["descend", "ascend"]

// Rows are added in batches as the list is scrolled, as in the charts list
const BATCH_SIZE = 50

const COMPARE = {
    updatedAt: (a: MultiDim, b: MultiDim) =>
        a.updatedAt.getTime() - b.updatedAt.getTime(),
    // By publish date, so newest first puts the latest published on top
    published: (a: MultiDim, b: MultiDim) =>
        new Date(a.publishedAt ?? 0).getTime() -
        new Date(b.publishedAt ?? 0).getTime(),
    viewsPerDay: (a: MultiDim, b: MultiDim) => a.viewsPerDay - b.viewsPerDay,
    narrativeChartsCount: (a: MultiDim, b: MultiDim) =>
        a.narrativeChartsCount - b.narrativeChartsCount,
    referencesCount: (a: MultiDim, b: MultiDim) =>
        a.referencesCount - b.referencesCount,
}

interface Sort {
    key: keyof typeof COMPARE
    order: "ascend" | "descend" | null
}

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

function PreviewCell({ mdim }: { mdim: MultiDim }) {
    const [failedPath, setFailedPath] = useState<string>()
    const thumbnailPath = getThumbnailPath(mdim)
    const href =
        liveUrl(mdim) ??
        urljoin(
            ADMIN_BASE_URL,
            `/admin/grapher/${encodeURIComponent(mdim.catalogPath)}`
        )
    return (
        <a href={href} target="_blank" rel="noopener">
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
}: {
    mdim: MultiDim
    highlight: Highlighter
    slugMutation: SlugMutation
}) {
    const title = highlight(mdim.title)
    const href = liveUrl(mdim)
    return (
        <div
            className={cx("chart-list__chart", {
                "chart-list__chart--draft": !mdim.published,
            })}
        >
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
            {/* What kind of chart it is, as the chart list shows the chart type */}
            <div className="chart-list__meta">
                <Tooltip title={mdim.dimensionNames.join(", ")}>
                    <span className="chart-list__dimensions">
                        {mdim.dimensionNames.length}-dim
                    </span>
                </Tooltip>{" "}
                {mdim.isDataExplorer ? "explorer" : "data page"}
                <span className="chart-list__meta-separator">·</span>
                {plural(mdim.mdimViews, "view")}
            </div>
            <div className="chart-list__slug-field">
                <SlugField
                    id={mdim.id}
                    slug={mdim.slug}
                    slugMutation={slugMutation}
                />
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
    )
}

async function copyText(text: string, what: string): Promise<void> {
    if (await copyToClipboard(text)) void message.success(`Copied ${what}`)
    else void message.error("Couldn't copy to the clipboard")
}

function ActionsCell({
    mdim,
    deleteMutation,
}: {
    mdim: MultiDim
    deleteMutation: DeleteMutation
}) {
    const href = liveUrl(mdim)
    // Same Markdown links as the chart list, plus the catalog path
    const markdownLinks = excludeUndefined([
        {
            key: "admin-url",
            label: "Admin URL",
            text: `[${mdim.title}](${ADMIN_BASE_URL}/admin/multi-dims/${mdim.id})`,
        },
        href
            ? {
                  key: "grapher-url",
                  label: "Grapher URL",
                  text: `[${mdim.title}](${href})`,
              }
            : undefined,
    ])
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
                    block
                    icon={<FontAwesomeIcon icon={faPen} />}
                >
                    Edit
                </Button>
            </Link>
            <div className="chart-list__secondary-actions">
                <Dropdown
                    trigger={["click"]}
                    menu={{
                        items: [
                            {
                                type: "group",
                                label: "Copy as Markdown link",
                                children: markdownLinks.map(
                                    ({ key, label }) => ({ key, label })
                                ),
                            },
                            { type: "divider" },
                            { key: "catalog-path", label: "Catalog path" },
                        ],
                        onClick: (e) => {
                            if (e.key === "catalog-path") {
                                void copyText(mdim.catalogPath, "catalog path")
                                return
                            }
                            const link = markdownLinks.find(
                                (l) => l.key === e.key
                            )
                            if (link) void copyText(link.text, "Markdown link")
                        },
                    }}
                >
                    <Tooltip title="Copy">
                        <Button
                            size="small"
                            aria-label="Copy"
                            icon={<FontAwesomeIcon icon={faCopy} />}
                        />
                    </Tooltip>
                </Dropdown>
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
    sort: Sort
): TableColumnsType<MultiDim> {
    // The page sorts all rows itself before showing a batch of them, so the
    // table only shows which column is sorted
    const sortOrderOf = (key: Sort["key"]) =>
        sort.key === key ? sort.order : null
    return [
        {
            key: "preview",
            width: 112,
            render: (_, mdim) => <PreviewCell mdim={mdim} />,
        },
        {
            title: "Multi-dim",
            key: "multiDim",
            render: (_, mdim) => (
                <MultiDimCell
                    mdim={mdim}
                    highlight={highlight}
                    slugMutation={slugMutation}
                />
            ),
        },
        {
            key: "actions",
            width: 100,
            render: (_, mdim) => (
                <ActionsCell mdim={mdim} deleteMutation={deleteMutation} />
            ),
        },
        {
            title: "Updated",
            dataIndex: "updatedAt",
            key: "updatedAt",
            sorter: true,
            sortOrder: sortOrderOf("updatedAt"),
            sortDirections: DESCEND_FIRST,
            render: (updatedAt: Date, mdim) => (
                <AuthoredTimestampCell
                    time={updatedAt.toISOString()}
                    by={mdim.lastEditedBy ?? undefined}
                    highlight={highlightAuthor}
                    onAuthorClick={onAuthorClick}
                />
            ),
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
            sorter: true,
            sortOrder: sortOrderOf("published"),
            sortDirections: DESCEND_FIRST,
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
            sortDirections: DESCEND_FIRST,
            render: (count) => <CountCell count={count} />,
            sorter: true,
            sortOrder: sortOrderOf("viewsPerDay"),
        },
        {
            title: "Narrative charts",
            dataIndex: "narrativeChartsCount",
            key: "narrativeChartsCount",
            align: "right",
            sortDirections: DESCEND_FIRST,
            render: (count) => <CountCell count={count} />,
            sorter: true,
            sortOrder: sortOrderOf("narrativeChartsCount"),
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
            sortDirections: DESCEND_FIRST,
            render: (count) => <CountCell count={count} />,
            sorter: true,
            sortOrder: sortOrderOf("referencesCount"),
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
    }
}

export function MultiDimIndexPage() {
    const { admin } = useContext(AdminAppContext)
    const [notificationApi, notificationContextHolder] =
        notification.useNotification()
    const queryClient = useQueryClient()

    const { data } = useQuery({
        queryKey: ["multiDims"],
        queryFn: () => fetchMultiDims(admin),
    })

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

    const [searchValue, setSearchValue] = useSearchQueryParam()
    const [sort, setSort] = useState<Sort>({
        key: "updatedAt",
        order: "descend",
    })
    const [visibleCount, setVisibleCount] = useState(BATCH_SIZE)
    const showMore = useCallback(
        () => setVisibleCount((count) => count + BATCH_SIZE),
        []
    )
    const mdims = useMemo(() => data ?? [], [data])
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
    const sortedMdims = useMemo(() => {
        const { key, order } = sort
        if (!order) return filteredMdims
        const sign = order === "ascend" ? 1 : -1
        return [...filteredMdims].sort((a, b) => sign * COMPARE[key](a, b))
    }, [filteredMdims, sort])
    const wordsToHighlight = useMemo(
        () => chartSearchWordsToHighlight(deferredQuery),
        [deferredQuery]
    )

    function onQueryChange(value: string) {
        setSearchValue(value)
        setVisibleCount(BATCH_SIZE)
    }

    const columns = createColumns(
        slugMutation,
        publishMutation,
        deleteMutation,
        highlightFunctionForSearchWords(wordsToHighlight.inText),
        highlightFunctionForSearchWords(wordsToHighlight.inAuthors),
        (author) => onQueryChange(toggleAuthorFacet(searchValue, author)),
        sort
    )

    return (
        <AdminLayout title="Multidimensional Data Pages">
            {notificationContextHolder}
            <main className="chart-list">
                <ChartSearchToolbar
                    query={searchValue}
                    onQueryChange={onQueryChange}
                    tags={tagCounts}
                    authors={authorCounts}
                    facets={FACETS}
                    searchedIn="the title, slug, catalog path, id, dimensions, tags and people"
                    autoFocus
                    summary={
                        data &&
                        describeResults(
                            filteredMdims.length,
                            mdims.length,
                            "multi-dim"
                        )
                    }
                />
                <Table
                    className="chart-list__table"
                    size="small"
                    tableLayout="auto"
                    scroll={{ x: true }}
                    columns={columns}
                    dataSource={sortedMdims.slice(0, visibleCount)}
                    rowKey={(x) => x.id}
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
                {visibleCount < sortedMdims.length && (
                    // Remounted after each batch, so a fresh observer checks
                    // again whether the end of the list is still in reach
                    <LoadMoreTrigger key={visibleCount} onVisible={showMore} />
                )}
            </main>
        </AdminLayout>
    )
}
