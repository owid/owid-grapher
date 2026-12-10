import * as React from "react"
import { useDeferredValue, useState } from "react"
import { observer } from "mobx-react"
import {
    runInAction,
    observable,
    computed,
    action,
    makeObservable,
    IComputedValue,
} from "mobx"
import * as lodash from "lodash-es"
import cx from "clsx"
import {
    bind,
    dayjs,
    DbChartTagJoin,
    TaggableType,
    copyToClipboard,
    excludeUndefined,
    getWindowUrl,
    setWindowUrl,
    slugify,
} from "@ourworldindata/utils"
import { AdminAppContext, AdminAppContextType } from "./AdminAppContext.js"
import {
    GRAPHER_CHART_TYPES,
    GRAPHER_TAB_CONFIG_OPTIONS,
    GrapherChartType,
    GrapherInterface,
} from "@ourworldindata/types"
import {
    getTagGraphRolesById,
    MinimalTagWithMetadata,
} from "./TagGraphMetadata.js"
import { highlightFunctionForSearchWords } from "../adminShared/search.js"
import {
    searchableChart,
    chartSearchFilter,
    chartSearchWordsToHighlight,
    countNames,
    NameCount,
    toggleAuthorFacet,
} from "./chartSearchQuery.js"
import { ChartSearchToolbar } from "./ChartSearchToolbar.js"
import {
    Button,
    Dropdown,
    Switch,
    Table,
    TableColumnsType,
    Tooltip,
    message,
} from "antd"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
    faCopy,
    faNoteSticky,
    faPen,
    faTrashCan,
} from "@fortawesome/free-solid-svg-icons"
import { Link } from "./Link.js"
import { EditableTags } from "./EditableTags.js"
import { ChartSourceBadge } from "./ChartSourceBadge.js"
import {
    ADMIN_BASE_URL,
    BAKED_GRAPHER_URL,
    GRAPHER_DYNAMIC_THUMBNAIL_URL,
} from "../settings/clientSettings.mjs"
import {
    deleteChart,
    makePublishConfirmMessage,
    makeUnpublishConfirmMessage,
    References,
} from "./adminChartApi.js"
import { getChartListItemEtlSource } from "./etlChartSync.js"

// These properties are coming from OldChart.ts
export interface ChartListItem {
    // the first few entries mirror GrapherInterface, so take the types from there
    id: GrapherInterface["id"]
    configId: string
    title: GrapherInterface["title"]
    slug: GrapherInterface["slug"]
    internalNotes: GrapherInterface["internalNotes"]
    variantName: GrapherInterface["variantName"]
    isPublished: GrapherInterface["isPublished"]
    tab: GrapherInterface["tab"]
    hasMapTab: GrapherInterface["hasMapTab"]

    type?: GrapherChartType
    hasChartTab: boolean

    lastEditedAt: string
    lastEditedBy: string
    publishedAt: string
    publishedBy: string

    hasParentIndicator?: boolean
    isInheritanceEnabled?: boolean

    tags: DbChartTagJoin[]
    grapherViewsPerDay: number
    narrativeChartsCount: number
    referencesCount: number

    etlConfigCatalogPath: string | null
    isEtlManaged: boolean
    // The remaining etl* fields are null unless the chart is ETL-managed.
    // JSON array of the top-level fields the admin patch overrides
    etlOverriddenFields: string | null
    etlSlug: string | null
}

const DEFAULT_PAGE_SIZE = 50

export type Highlighter = (
    text: string | null | undefined
) => string | React.ReactElement

function showChartType(chart: ChartListItem): string {
    const chartType = chart.type

    if (!chartType) return "Map"

    const displayType = GRAPHER_CHART_TYPES[chartType]
        ? lodash.startCase(GRAPHER_CHART_TYPES[chartType])
        : "Unknown"

    if (chart.tab === GRAPHER_TAB_CONFIG_OPTIONS.map) {
        if (chart.hasChartTab) return `Map + ${displayType}`
        else return "Map"
    } else {
        if (chart.hasMapTab) return `${displayType} + Map`
        else return displayType
    }
}

function compareTimes(a: string | undefined, b: string | undefined): number {
    return new Date(a ?? 0).getTime() - new Date(b ?? 0).getTime()
}

/**
 * Title with the draft flag and a note icon, then the chart type, and tags
 * with an ETL tag at the end of their row. The slug and the note aren't shown,
 * to save room, but are there on hovering the title and the icon.
 * Drafts are greyed out, so the eye goes to the published charts first.
 */
function ChartCell({
    chart,
    highlight,
    tags,
}: {
    chart: ChartListItem
    highlight: Highlighter
    tags: React.ReactNode
}): React.ReactElement {
    const etlSource = getChartListItemEtlSource(chart)
    const title = highlight(chart.title ?? "")
    return (
        <div
            className={cx("chart-list__chart", {
                "chart-list__chart--draft": !chart.isPublished,
            })}
        >
            <div className="chart-list__title">
                {!chart.isPublished && (
                    <span className="chart-list__draft-label">Draft</span>
                )}
                {chart.isPublished ? (
                    <a
                        href={`${BAKED_GRAPHER_URL}/${chart.slug}`}
                        title={chart.slug}
                    >
                        {title}
                    </a>
                ) : (
                    <span title={chart.slug}>{title}</span>
                )}
                {chart.variantName && (
                    <span className="chart-list__variant">
                        {" "}
                        ({highlight(chart.variantName)})
                    </span>
                )}
                {chart.internalNotes && (
                    <Tooltip
                        styles={{ root: { maxWidth: 360 } }}
                        title={
                            <span className="chart-list__note-text">
                                {highlight(chart.internalNotes)}
                            </span>
                        }
                    >
                        <span className="chart-list__note">
                            <FontAwesomeIcon icon={faNoteSticky} />
                        </span>
                    </Tooltip>
                )}
            </div>
            <div className="chart-list__meta">{showChartType(chart)}</div>
            <div className="chart-list__tags-row">
                <div className="chart-list__tags">{tags}</div>
                {/* Admin is the default, so only ETL charts are flagged */}
                {etlSource && (
                    <ChartSourceBadge
                        etl={etlSource}
                        className="chart-list__etl-tag"
                    />
                )}
            </div>
        </div>
    )
}

/**
 * A published chart's thumbnail comes by slug, as on the public site. A draft
 * has no public slug, but every saved config is in R2 by its uuid, so its
 * thumbnail comes from there.
 */
function PreviewCell({ chart }: { chart: ChartListItem }): React.ReactElement {
    if (chart.isPublished)
        return (
            <a href={`${BAKED_GRAPHER_URL}/${chart.slug}`}>
                <img
                    src={`${GRAPHER_DYNAMIC_THUMBNAIL_URL}/${chart.slug}.png`}
                    height={600}
                    width={850}
                    loading="lazy"
                    className="chart-list__preview"
                />
            </a>
        )
    return (
        <Link to={`/charts/${chart.id}/edit`}>
            <img
                src={`${GRAPHER_DYNAMIC_THUMBNAIL_URL}/by-uuid/${chart.configId}.png`}
                height={600}
                width={850}
                loading="lazy"
                className="chart-list__preview chart-list__preview--draft"
            />
        </Link>
    )
}

/** "1 year ago" rather than dayjs's "a year ago", so the times line up as numbers */
function timeAgo(time: string): string {
    return dayjs(time)
        .fromNow()
        .replace(/^an? (minute|hour|day|month|year) ago$/, "1 $1 ago")
}

export function TimestampCell({
    time,
    children,
}: {
    time: string | undefined
    children?: React.ReactNode
}): React.ReactElement {
    if (!time) return <span className="text-muted">—</span>
    return (
        <div className="chart-list__timestamp">
            <Tooltip title={dayjs(time).format("D MMM YYYY, HH:mm")}>
                <span className="chart-list__time">{timeAgo(time)}</span>
            </Tooltip>
            {children}
        </div>
    )
}

export function AuthoredTimestampCell({
    time,
    by,
    highlight,
    onAuthorClick,
}: {
    time: string | undefined
    by: string | undefined
    highlight: Highlighter
    onAuthorClick: (author: string) => void
}): React.ReactElement {
    return (
        <TimestampCell time={time}>
            {by && (
                <div>
                    <button
                        type="button"
                        className="chart-list__author"
                        title={`Filter by ${by}`}
                        onClick={() => onAuthorClick(by)}
                    >
                        {highlight(by)}
                    </button>
                </div>
            )}
        </TimestampCell>
    )
}

export function CountCell({
    count,
}: {
    count: number | null
}): React.ReactElement {
    if (!count) return <span className="text-muted">0</span>
    return <>{count.toLocaleString()}</>
}

/** Saving tags mutates `chart.tags`, so this cell observes it on its own */
@observer
class TagsCell extends React.Component<{
    chart: ChartListItem
    availableTags: MinimalTagWithMetadata[]
    tagGraphRolesById: ReturnType<typeof getTagGraphRolesById>
}> {
    static override contextType = AdminAppContext
    declare context: AdminAppContextType

    @bind async onSaveTags(tags: DbChartTagJoin[]): Promise<void> {
        const { chart } = this.props
        const json = await this.context.admin.requestJSON(
            `/api/charts/${chart.id}/setTags`,
            { tags },
            "POST"
        )
        if (json.success) runInAction(() => (chart.tags = tags))
    }

    override render() {
        const { chart, availableTags, tagGraphRolesById } = this.props
        return (
            <EditableTags
                tags={chart.tags}
                suggestions={availableTags}
                tagGraphRolesById={tagGraphRolesById}
                onSave={this.onSaveTags}
                hasSuggestionsSupport
                taggable={{ type: TaggableType.Charts, id: chart.id }}
                iconOnlyActions
            />
        )
    }
}

type CopyOptionKey = "admin-url" | "grapher-url"

function makeMarkdownLink(chart: ChartListItem, key: CopyOptionKey): string {
    switch (key) {
        case "admin-url":
            return `[${chart.title}](${ADMIN_BASE_URL}/admin/charts/${chart.id}/edit)`
        case "grapher-url":
            return `[${chart.title}](${BAKED_GRAPHER_URL}/${chart.slug})`
    }
}

async function copyText(text: string, what: string): Promise<void> {
    if (await copyToClipboard(text)) void message.success(`Copied ${what}`)
    else void message.error("Couldn't copy to the clipboard")
}

function ActionsCell({
    chart,
    onDelete,
}: {
    chart: ChartListItem
    onDelete: (chart: ChartListItem) => void
}): React.ReactElement {
    const copyOptions: { key: CopyOptionKey; label: string }[] =
        excludeUndefined([
            { key: "admin-url", label: "Admin URL" },
            chart.isPublished
                ? { key: "grapher-url", label: "Grapher URL" }
                : undefined,
        ])

    return (
        <div className="chart-list__actions">
            <Link to={`/charts/${chart.id}/edit`}>
                <Button
                    type="primary"
                    size="small"
                    block
                    icon={<FontAwesomeIcon icon={faPen} />}
                >
                    Edit
                </Button>
            </Link>
            {/* The rarer actions, as icons, so they don't crowd every row */}
            <div className="chart-list__secondary-actions">
                <Dropdown
                    trigger={["click"]}
                    menu={{
                        items: [
                            {
                                type: "group",
                                label: "Copy as Markdown link",
                                children: copyOptions,
                            },
                            // Charts authored in the ETL have one, like multi-dims
                            ...(chart.etlConfigCatalogPath
                                ? [
                                      { type: "divider" as const },
                                      {
                                          key: "catalog-path",
                                          label: "Catalog path",
                                      },
                                  ]
                                : []),
                        ],
                        onClick: (e) => {
                            if (e.key === "catalog-path") {
                                void copyText(
                                    chart.etlConfigCatalogPath ?? "",
                                    "catalog path"
                                )
                                return
                            }
                            void copyText(
                                makeMarkdownLink(chart, e.key as CopyOptionKey),
                                "Markdown link"
                            )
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
                <Tooltip
                    title={
                        chart.isPublished
                            ? "Unpublish it to delete it"
                            : "Delete"
                    }
                >
                    <Button
                        size="small"
                        danger
                        disabled={chart.isPublished}
                        aria-label="Delete"
                        icon={<FontAwesomeIcon icon={faTrashCan} />}
                        onClick={() => onDelete(chart)}
                    />
                </Tooltip>
            </div>
        </div>
    )
}

function PublishedSwitch({
    chart,
    onToggle,
}: {
    chart: ChartListItem
    onToggle: (chart: ChartListItem) => Promise<void>
}): React.ReactElement {
    const [isToggling, setIsToggling] = useState(false)
    const isDisabled = !chart.isPublished && !chart.slug && !chart.title

    const onChange = async (): Promise<void> => {
        setIsToggling(true)
        try {
            await onToggle(chart)
        } catch {
            // Admin's error modal has already shown the failure
        } finally {
            setIsToggling(false)
        }
    }

    return (
        <Tooltip
            title={
                isDisabled
                    ? "This draft has no title or slug, so publish it from the editor"
                    : undefined
            }
        >
            <span className="chart-list__publish-switch">
                <Switch
                    size="small"
                    checked={!!chart.isPublished}
                    disabled={isDisabled}
                    loading={isToggling}
                    onChange={onChange}
                />
            </span>
        </Tooltip>
    )
}

function inheritanceStatus(chart: ChartListItem): string {
    if (
        chart.hasParentIndicator === undefined ||
        chart.isInheritanceEnabled === undefined
    )
        return ""
    // if the chart doesn't have a parent, inheritance doesn't apply
    if (!chart.hasParentIndicator) return "n/a"
    return chart.isInheritanceEnabled ? "enabled" : "disabled"
}

/** A header whose explanation shows on hovering its dotted-underlined text */
export function HeaderWithHelp({
    title,
    help,
}: {
    title: string
    help: string
}): React.ReactElement {
    return (
        <Tooltip title={help}>
            <span className="chart-list__header-help">{title}</span>
        </Tooltip>
    )
}

function createColumns({
    highlight,
    highlightAuthor,
    availableTags,
    tagGraphRolesById,
    showInheritanceColumn,
    onDelete,
    onAuthorClick,
    onTogglePublished,
}: {
    highlight: Highlighter
    highlightAuthor: Highlighter
    availableTags: MinimalTagWithMetadata[]
    tagGraphRolesById: ReturnType<typeof getTagGraphRolesById>
    showInheritanceColumn: boolean
    onDelete: (chart: ChartListItem) => void
    onAuthorClick: (author: string) => void
    onTogglePublished: (chart: ChartListItem) => Promise<void>
}): TableColumnsType<ChartListItem> {
    // Counts are most useful largest first
    const descendFirst: ("descend" | "ascend")[] = ["descend", "ascend"]

    return excludeUndefined([
        {
            key: "preview",
            width: 112,
            render: (_, chart) => <PreviewCell chart={chart} />,
        },
        {
            title: "Chart",
            key: "chart",
            render: (_, chart) => (
                <ChartCell
                    chart={chart}
                    highlight={highlight}
                    tags={
                        <TagsCell
                            chart={chart}
                            availableTags={availableTags}
                            tagGraphRolesById={tagGraphRolesById}
                        />
                    }
                />
            ),
        },
        // Next to the chart rather than at the far right: Edit is what most
        // visits to this list end in
        {
            key: "actions",
            width: 100,
            render: (_, chart) => (
                <ActionsCell chart={chart} onDelete={onDelete} />
            ),
        },
        showInheritanceColumn
            ? {
                  title: "Inheritance",
                  key: "inheritance",
                  width: 100,
                  render: (_, chart) => inheritanceStatus(chart),
              }
            : undefined,
        {
            title: "Updated",
            key: "lastEditedAt",
            sorter: (a, b) => compareTimes(a.lastEditedAt, b.lastEditedAt),
            sortDirections: descendFirst,
            // the API lists charts most recently edited first
            defaultSortOrder: "descend",
            render: (_, chart) => (
                <AuthoredTimestampCell
                    time={chart.lastEditedAt}
                    by={chart.lastEditedBy}
                    highlight={highlightAuthor}
                    onAuthorClick={onAuthorClick}
                />
            ),
        },
        {
            title: "Published",
            key: "publishedAt",
            sorter: (a, b) => compareTimes(a.publishedAt, b.publishedAt),
            sortDirections: descendFirst,
            render: (_, chart) => (
                <div className="chart-list__published">
                    <PublishedSwitch
                        chart={chart}
                        onToggle={onTogglePublished}
                    />
                    <AuthoredTimestampCell
                        time={chart.publishedAt}
                        by={chart.publishedBy}
                        highlight={highlightAuthor}
                        onAuthorClick={onAuthorClick}
                    />
                </div>
            ),
        },
        {
            title: (
                <HeaderWithHelp
                    title="Views/day"
                    help="Average daily views of the chart's grapher page over the last 365 days"
                />
            ),
            key: "grapherViewsPerDay",
            align: "right",
            sorter: (a, b) =>
                (a.grapherViewsPerDay ?? 0) - (b.grapherViewsPerDay ?? 0),
            sortDirections: descendFirst,
            render: (_, chart) => (
                <CountCell count={chart.grapherViewsPerDay} />
            ),
        },
        {
            title: "Narrative charts",
            key: "narrativeChartsCount",
            align: "right",
            sorter: (a, b) =>
                (a.narrativeChartsCount ?? 0) - (b.narrativeChartsCount ?? 0),
            sortDirections: descendFirst,
            render: (_, chart) => (
                <CountCell count={chart.narrativeChartsCount} />
            ),
        },
        {
            title: (
                <HeaderWithHelp
                    title="References"
                    help="Only considers published content. This number might differ from the chart editor count, which includes unpublished data insights."
                />
            ),
            key: "referencesCount",
            align: "right",
            sorter: (a, b) =>
                (a.referencesCount ?? 0) - (b.referencesCount ?? 0),
            sortDirections: descendFirst,
            render: (_, chart) => <CountCell count={chart.referencesCount} />,
        },
    ])
}

interface ChartListProps {
    charts: ChartListItem[]
    autofocusSearchInput?: boolean
    loading?: boolean
    onDelete?: (chart: ChartListItem) => void
    onPublishedChange?: (chart: ChartListItem) => Promise<void>
}

@observer
export class ChartList extends React.Component<ChartListProps> {
    static override contextType = AdminAppContext
    declare context: AdminAppContextType

    searchInput: string = ""
    currentPage = 1
    pageSize = DEFAULT_PAGE_SIZE
    availableTags: MinimalTagWithMetadata[] | undefined = undefined

    constructor(props: ChartListProps) {
        super(props)

        makeObservable(this, {
            searchInput: observable,
            currentPage: observable,
            pageSize: observable,
            availableTags: observable,
        })
    }

    async fetchRefs(grapherId: number | undefined): Promise<References> {
        const { admin } = this.context
        const json =
            grapherId === undefined
                ? {}
                : await admin.getJSON(
                      `/api/charts/${grapherId}.references.json`
                  )
        return json.references
    }

    @bind async onDeleteChart(chart: ChartListItem) {
        const refs = await this.fetchRefs(chart.id)

        await deleteChart({
            admin: this.context.admin,
            chartId: chart.id,
            chartSlug: chart.slug,
            references: refs,
            onSuccess: () => {
                if (this.props.onDelete) this.props.onDelete(chart)
                else
                    runInAction(() =>
                        this.props.charts.splice(
                            this.props.charts.indexOf(chart),
                            1
                        )
                    )
            },
        })
    }

    /** Publishes or unpublishes it as the editor does, with its warnings */
    @bind async onTogglePublished(chart: ChartListItem) {
        const { admin } = this.context
        const shouldPublish = !chart.isPublished
        // A draft may have no slug yet; the editor then derives it from the title
        const slug = chart.slug || slugify(chart.title ?? "")
        const message = shouldPublish
            ? makePublishConfirmMessage(slug)
            : makeUnpublishConfirmMessage(await this.fetchRefs(chart.id))
        if (!window.confirm(message)) return

        const patch: GrapherInterface = await admin.getJSON(
            `/api/charts/${chart.id}.patchConfig.json`
        )
        await admin.requestJSON(
            `/api/charts/${chart.id}`,
            shouldPublish
                ? {
                      ...patch,
                      isPublished: true,
                      slug: patch.slug || slug,
                  }
                : lodash.omit(patch, "isPublished"),
            "PUT"
        )

        const now = new Date().toISOString()
        const updatedChart: ChartListItem = {
            ...chart,
            slug: shouldPublish ? slug : chart.slug,
            isPublished: shouldPublish,
            lastEditedAt: now,
            lastEditedBy: admin.username,
            ...(shouldPublish
                ? { publishedAt: now, publishedBy: admin.username }
                : {}),
        }
        if (this.props.onPublishedChange)
            await this.props.onPublishedChange(updatedChart)
        else
            // A new row rather than an edit to it, so the table renders it again
            runInAction(() => {
                const { charts } = this.props
                const index = charts.findIndex((c) => c.id === chart.id)
                if (index !== -1) charts[index] = updatedChart
            })
    }

    @bind async getTags() {
        const json = await this.context.admin.getJSON("/api/tags.json")
        runInAction(() => (this.availableTags = json.tags))
    }

    getSearchInputFromUrl(): string {
        const params = new URLSearchParams(window.location.search)
        return params.get("chartSearch") || ""
    }

    setSearchInputInUrl(searchInput: string) {
        setWindowUrl(
            getWindowUrl().updateQueryParams({
                chartSearch: searchInput || undefined,
            })
        )
    }

    override componentDidMount() {
        runInAction(() => (this.searchInput = this.getSearchInputFromUrl()))
        void this.getTags()
    }

    @computed get tagCounts(): NameCount[] {
        return countNames(this.props.charts, (chart) =>
            chart.tags.map((tag) => tag.name)
        )
    }

    @computed get authorCounts(): NameCount[] {
        return countNames(this.props.charts, (chart) => [
            chart.lastEditedBy,
            chart.publishedBy,
        ])
    }

    @action.bound onSearchInput(input: string) {
        this.searchInput = input
        this.currentPage = 1
        this.setSearchInputInUrl(input)
    }

    @action.bound onAuthorClick(author: string) {
        this.onSearchInput(toggleAuthorFacet(this.searchInput, author))
    }

    @action.bound onPageChange(page: number, pageSize: number) {
        this.currentPage = page
        this.pageSize = pageSize
    }

    override render() {
        const { searchInput, availableTags } = this

        return (
            <div className="chart-list">
                <ChartSearchToolbar
                    query={searchInput}
                    onQueryChange={this.onSearchInput}
                    tags={this.tagCounts}
                    authors={this.authorCounts}
                    autoFocus={this.props.autofocusSearchInput}
                />
                <DeferredChartTable
                    query={searchInput}
                    charts={this.props.charts}
                    availableTags={availableTags}
                    loading={this.props.loading}
                    currentPage={this.currentPage}
                    pageSize={this.pageSize}
                    onPageChange={this.onPageChange}
                    onDelete={this.onDeleteChart}
                    onAuthorClick={this.onAuthorClick}
                    onTogglePublished={this.onTogglePublished}
                />
            </div>
        )
    }
}

interface ChartTableProps {
    query: string
    charts: ChartListItem[]
    availableTags: MinimalTagWithMetadata[] | undefined
    loading?: boolean
    currentPage: number
    pageSize: number
    onPageChange: (page: number, pageSize: number) => void
    onDelete: (chart: ChartListItem) => void
    onAuthorClick: (author: string) => void
    onTogglePublished: (chart: ChartListItem) => Promise<void>
}

function DeferredChartTable(props: ChartTableProps): React.ReactElement {
    const query = useDeferredValue(props.query)
    return <ChartTable {...props} query={query} />
}

@observer
class ChartTable extends React.Component<ChartTableProps> {
    private filterCache?: {
        query: string
        charts: ChartListItem[]
        result: IComputedValue<ChartListItem[]>
    }

    private chartsFiltered(): ChartListItem[] {
        const { query, charts } = this.props
        if (
            this.filterCache?.query !== query ||
            this.filterCache.charts !== charts
        )
            this.filterCache = {
                query,
                charts,
                result: computed(() =>
                    query.trim()
                        ? charts.filter(
                              chartSearchFilter(query, charts, searchableChart)
                          )
                        : [...charts]
                ),
            }
        return this.filterCache.result.get()
    }

    override render() {
        const { query, charts, availableTags } = this.props
        const chartsFiltered = this.chartsFiltered()

        const showInheritanceColumn =
            charts[0]?.isInheritanceEnabled !== undefined

        const wordsToHighlight = chartSearchWordsToHighlight(query)
        const columns = createColumns({
            highlight: highlightFunctionForSearchWords(wordsToHighlight.inText),
            highlightAuthor: highlightFunctionForSearchWords(
                wordsToHighlight.inAuthors
            ),
            availableTags: availableTags ?? [],
            tagGraphRolesById: getTagGraphRolesById(availableTags ?? []),
            showInheritanceColumn,
            onDelete: this.props.onDelete,
            onAuthorClick: this.props.onAuthorClick,
            onTogglePublished: this.props.onTogglePublished,
        })

        return (
            <Table<ChartListItem>
                className="chart-list__table"
                size="small"
                tableLayout="auto"
                scroll={{ x: true }}
                rowKey="id"
                columns={columns}
                dataSource={availableTags ? chartsFiltered : []}
                loading={this.props.loading || !availableTags}
                pagination={{
                    current: this.props.currentPage,
                    pageSize: this.props.pageSize,
                    onChange: this.props.onPageChange,
                    showSizeChanger: true,
                    pageSizeOptions: [25, 50, 100, 200],
                    placement: ["topStart", "bottomEnd"],
                    showTotal: (total, [from, to]) =>
                        `${from}–${to} of ${total.toLocaleString()} ${total === 1 ? "chart" : "charts"}` +
                        (query.trim()
                            ? ` (${charts.length.toLocaleString()} total)`
                            : ""),
                }}
            />
        )
    }
}
