import { Component } from "react"
import { observer } from "mobx-react"
import { observable, computed, runInAction, action, makeObservable } from "mobx"
import * as lodash from "lodash-es"
import { UnsavedChangesPrompt } from "./UnsavedChangesPrompt.js"

import {
    OwidSource,
    DbChartTagJoin,
    OwidOrigin,
    dayjs,
    getOriginAttributions,
} from "@ourworldindata/utils"

import { AdminLayout } from "./AdminLayout.js"
import { BindString, Toggle, FieldsRow } from "./Forms.js"
import { EditableTags } from "./EditableTags.js"
import { MinimalTagWithMetadata } from "./TagGraphMetadata.js"
import { ChartList, ChartListItem } from "./ChartList.js"
import { MultiDimList } from "./MultiDimIndexPage.js"
import { OriginList } from "./OriginList.js"
import { SourceList } from "./SourceList.js"
import {
    VariableList,
    VariableListField,
    VariableListItem,
} from "./VariableList.js"
import { VariableSearchToolbar } from "./VariableSearchToolbar.js"
import {
    catalogTableOf,
    countIndicatorsByTable,
    plural,
    TableCount,
} from "./variableSearchQuery.js"
import { BAKED_BASE_URL } from "../settings/clientSettings.mjs"
import {
    SearchWord,
    buildSearchWordsFromSearchString,
    filterFunctionForSearchWords,
} from "../adminShared/search.js"
import { AdminAppContext, AdminAppContextType } from "./AdminAppContext.js"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faDownload, faEllipsis } from "@fortawesome/free-solid-svg-icons"
import {
    Button,
    Drawer,
    Dropdown,
    Flex,
    MenuProps,
    Modal,
    Select,
    Space,
    Tag,
    Tooltip,
    Typography,
} from "antd"

// The table column only earns its place when the indicators span several
// tables; with one, it would say the same thing on every row.
const INDICATOR_FIELDS: VariableListField[] = ["usage"]
const INDICATOR_FIELDS_WITH_TABLE: VariableListField[] = ["table", "usage"]

interface TableFilterOption {
    value: string
    label: string
    count: number
}

interface DatasetPageData {
    id: number
    name: string
    description: string
    namespace: string
    shortName: string
    version: string
    isPrivate: boolean
    isArchived: boolean
    nonRedistributable: boolean
    updatePeriodDays: number | null

    dataEditedAt: Date
    dataEditedByUserId: number
    dataEditedByUserName: string

    metadataEditedAt: Date
    metadataEditedByUserId: number
    metadataEditedByUserName: string

    availableTags: MinimalTagWithMetadata[]
    tags: { id: number; name: string }[]
    variables: VariableListItem[]
    charts: ChartListItem[]
    variableSources: OwidSource[]

    origins: OwidOrigin[]
    multiDims: { id: number }[]
}

type DatasetTab = "charts" | "multiDims" | "indicators"

/** How many sources the header names before saying how many more there are */
const MAX_SOURCES_IN_HEADER = 3

/** "Updated every year", "every 6 months", "every 45 days" */
function describeUpdatePeriod(days: number): string {
    if (days === 0) return "No updates planned"
    const years = Math.round(days / 365)
    if (years >= 1 && Math.abs(days - years * 365) <= years)
        return years === 1
            ? "Updated every year"
            : `Updated every ${years} years`
    const months = Math.round(days / 30.4)
    if (months >= 1 && Math.abs(days - months * 30.4) <= 3)
        return months === 1
            ? "Updated every month"
            : `Updated every ${months} months`
    return days === 1 ? "Updated every day" : `Updated every ${days} days`
}

class DatasetEditable {
    name: string = ""
    description: string = ""
    isPrivate: boolean = false
    nonRedistributable: boolean = false
    updatePeriodDays: number | undefined = undefined

    source: OwidSource = {
        id: -1,
        name: "",
        dataPublishedBy: "",
        dataPublisherSource: "",
        link: "",
        retrievedDate: "",
        additionalInfo: "",
    }

    tags: DbChartTagJoin[] = []

    constructor(json: DatasetPageData) {
        makeObservable(this, {
            name: observable,
            description: observable,
            isPrivate: observable,
            nonRedistributable: observable,
            updatePeriodDays: observable,
            source: observable,
            tags: observable,
        })
        for (const key in this) {
            if (key in json) {
                if (key === "tags") this.tags = lodash.clone(json.tags)
                else this[key] = (json as any)[key]
            }
        }
    }
}

interface DatasetEditorProps {
    dataset: DatasetPageData
}

@observer
class DatasetEditor extends Component<DatasetEditorProps> {
    static override contextType = AdminAppContext
    declare context: AdminAppContextType
    newDataset!: DatasetEditable

    // HACK (Mispy): Force variable refresh when dataset metadata is updated
    timesUpdated: number = 0

    /** The tab picked, or none yet, to open the first that isn't empty */
    activeTab: DatasetTab | undefined = undefined
    isMetadataOpen: boolean = false
    searchInput: string = ""
    usedOnly: boolean = false
    /** An ETL table's name, narrowing the list to its indicators. */
    tableFilter: string | undefined = undefined

    constructor(props: DatasetEditorProps) {
        super(props)

        makeObservable(this, {
            newDataset: observable,
            timesUpdated: observable,
            activeTab: observable,
            isMetadataOpen: observable,
            searchInput: observable,
            usedOnly: observable,
            tableFilter: observable,
        })
    }

    // Store the original dataset to determine when it is modified
    override UNSAFE_componentWillMount() {
        this.UNSAFE_componentWillReceiveProps()
    }
    override UNSAFE_componentWillReceiveProps() {
        this.newDataset = new DatasetEditable(this.props.dataset)
    }

    @computed get isModified(): boolean {
        return (
            JSON.stringify(this.newDataset) !==
            JSON.stringify(new DatasetEditable(this.props.dataset))
        )
    }

    @computed get searchWords(): SearchWord[] {
        return buildSearchWordsFromSearchString(this.searchInput)
    }

    /**
     * The ETL tables the dataset's indicators are spread over. A dataset is one
     * grapher step, but that step can hold several tables — `oda_by_donor` and
     * `oda_by_recipient` — and the table is often what tells its indicators
     * apart. Legacy datasets have no catalog paths, and so no tables.
     */
    @computed get tables(): TableCount[] {
        return countIndicatorsByTable(this.props.dataset.variables)
    }

    @computed get hasSeveralTables(): boolean {
        return this.tables.length > 1
    }

    @computed get filteredVariables(): VariableListItem[] {
        const { dataset } = this.props
        const { searchWords, usedOnly, tableFilter } = this

        let variables = dataset.variables
        if (tableFilter) {
            variables = variables.filter(
                (v) => catalogTableOf(v.catalogPath) === tableFilter
            )
        }
        if (searchWords.length > 0) {
            const filterFn = filterFunctionForSearchWords(
                searchWords,
                (variable: VariableListItem) => [
                    variable.name,
                    variable.catalogPath ?? undefined,
                    `${variable.id}`,
                ]
            )
            variables = variables.filter(filterFn)
        }
        if (usedOnly) {
            variables = variables.filter((v) => Number(v.usageCount ?? 0) > 0)
        }

        // When filtering to used indicators, default to highest-usage first so
        // the most relevant rows surface at the top. Sorting a column in the
        // table takes over from here.
        if (usedOnly) {
            variables = variables
                .slice()
                .sort(
                    (a, b) =>
                        Number(b.usageCount ?? 0) - Number(a.usageCount ?? 0)
                )
        }
        return variables
    }

    @computed get multiDimIds(): number[] {
        return this.props.dataset.multiDims.map((mdim) => mdim.id)
    }

    @computed get publishedCharts(): ChartListItem[] {
        const { dataset } = this.props
        return dataset.charts.filter((chart) => chart.isPublished)
    }

    @computed get hasPublishedCharts(): boolean {
        return this.publishedCharts.length > 0
    }

    @action.bound onSearchInput(input: string) {
        this.searchInput = input
    }

    @action.bound onTableFilter(table: string | undefined) {
        this.tableFilter = table
    }

    @action.bound onTabChange(tab: DatasetTab) {
        this.activeTab = tab
    }

    @computed get openTab(): DatasetTab {
        const { charts, multiDims } = this.props.dataset
        if (this.activeTab) return this.activeTab
        if (charts.length > 0) return "charts"
        if (multiDims.length > 0) return "multiDims"
        return "indicators"
    }

    @action.bound openMetadata() {
        this.isMetadataOpen = true
    }

    @action.bound closeMetadata() {
        this.isMetadataOpen = false
    }

    /** The tags save as soon as they're edited, as in the charts list */
    @action.bound async onSaveTags(tags: DbChartTagJoin[]): Promise<void> {
        // Closing the editor without changes saves nothing
        const idsOf = (tags: DbChartTagJoin[]) =>
            tags.map((tag) => tag.id).sort()
        if (lodash.isEqual(idsOf(tags), idsOf(this.newDataset.tags))) return
        this.newDataset.tags = tags
        await this.save()
    }

    /** As the site credits them: "Producer (year)", or legacy source names */
    @computed get sourceNames(): string[] {
        const { origins, variableSources } = this.props.dataset
        return lodash.uniq(
            lodash.compact([
                ...getOriginAttributions(origins).map(({ label }) => label),
                ...variableSources.map((source) => source.name),
            ])
        )
    }

    async save() {
        const { dataset } = this.props
        const json = await this.context.admin.requestJSON(
            `/api/datasets/${dataset.id}`,
            { dataset: this.newDataset },
            "PUT"
        )

        if (json.success) {
            runInAction(() => {
                Object.assign(this.props.dataset, this.newDataset)
                this.timesUpdated += 1
            })
        }
    }

    archive() {
        const { dataset } = this.props
        Modal.confirm({
            title: `Archive ${dataset.name}?`,
            content: (
                <>
                    <p>
                        It will leave the main list of active datasets.
                        Archiving is only allowed if none of its indicators are
                        in use.
                    </p>
                    {dataset.shortName && (
                        <p>
                            First make sure its ETL grapher step is archived:{" "}
                            <code>
                                grapher/{dataset.namespace}/{dataset.version}/
                                {dataset.shortName}
                            </code>
                        </p>
                    )}
                </>
            ),
            okText: "Archive",
            okType: "danger",
            onOk: async () => {
                await this.context.admin.requestJSON(
                    `/api/datasets/${dataset.id}/setArchived`,
                    {},
                    "POST"
                )
                runInAction(() => (dataset.isArchived = true))
            },
        })
    }

    async republishCharts() {
        const { dataset } = this.props
        if (
            !window.confirm(
                `Are you sure you want to republish all charts in ${dataset.name}?`
            )
        ) {
            return
        }

        await this.context.admin.requestJSON(
            `/api/datasets/${dataset.id}/charts`,
            { republish: true },
            "POST"
        )
    }

    renderTabContent() {
        const { dataset } = this.props
        const { searchInput, filteredVariables } = this

        switch (this.openTab) {
            case "indicators":
                return (
                    <section>
                        <Flex vertical gap="middle">
                            <VariableSearchToolbar
                                search={{
                                    value: searchInput,
                                    onChange: this.onSearchInput,
                                    placeholder: "Search indicators...",
                                }}
                                filters={
                                    <>
                                        {this.hasSeveralTables && (
                                            <Select<string, TableFilterOption>
                                                value={this.tableFilter}
                                                onChange={this.onTableFilter}
                                                placeholder={`All ${plural(this.tables.length, "table")}`}
                                                options={this.tables.map(
                                                    ({ table, count }) => ({
                                                        value: table,
                                                        label: table,
                                                        count,
                                                    })
                                                )}
                                                // each table with how many
                                                // indicators it holds, which
                                                // the box itself needn't repeat
                                                optionRender={(option) => (
                                                    <Flex
                                                        justify="space-between"
                                                        gap="middle"
                                                    >
                                                        <span>
                                                            {option.data.label}
                                                        </span>
                                                        <Typography.Text type="secondary">
                                                            {option.data.count}
                                                        </Typography.Text>
                                                    </Flex>
                                                )}
                                                showSearch={{
                                                    optionFilterProp: "value",
                                                }}
                                                allowClear
                                                popupMatchSelectWidth={400}
                                                style={{ minWidth: 240 }}
                                            />
                                        )}
                                        <Toggle
                                            label="Used in chart, multi-dim or path-based explorer"
                                            value={this.usedOnly}
                                            onValue={action(
                                                (v: boolean) =>
                                                    (this.usedOnly = v)
                                            )}
                                        />
                                    </>
                                }
                            />
                            <VariableList
                                variables={filteredVariables}
                                fields={
                                    this.hasSeveralTables
                                        ? INDICATOR_FIELDS_WITH_TABLE
                                        : INDICATOR_FIELDS
                                }
                                searchWords={this.searchWords}
                                autoColumnWidths
                            />
                        </Flex>
                    </section>
                )

            case "charts":
                return (
                    <section>
                        <ChartList charts={dataset.charts} />
                    </section>
                )

            case "multiDims":
                return (
                    <section>
                        <MultiDimList ids={this.multiDimIds} />
                    </section>
                )

            default:
                return null
        }
    }

    /** What the ETL says about the dataset, which the admin can't change */
    renderMetadata() {
        const { dataset } = this.props
        const { newDataset } = this
        return (
            <>
                <p>Metadata is non-editable and can be only changed in ETL.</p>
                <div className="row">
                    <div className="col">
                        <FieldsRow>
                            <Toggle
                                label="Is publishable (include in exported OWID collection)"
                                value={!newDataset.isPrivate}
                                onValue={(v) => (newDataset.isPrivate = !v)}
                                disabled
                            />
                        </FieldsRow>
                        <FieldsRow>
                            <Toggle
                                label="Redistribution is prohibited (disable chart data download)"
                                value={newDataset.nonRedistributable}
                                onValue={(v) => {
                                    newDataset.nonRedistributable = v
                                }}
                                disabled
                            />
                        </FieldsRow>
                    </div>
                    <div className="col">
                        <BindString
                            label="Number of days between OWID updates"
                            field="updatePeriodDays"
                            store={newDataset}
                            disabled
                            helpText="Date when this data was obtained by us. Date format should always be YYYY-MM-DD."
                        />
                        <BindString
                            field="description"
                            store={newDataset}
                            label="Internal notes"
                            secondaryLabel="DB field: datasets.description"
                            textarea
                            disabled
                        />
                    </div>
                </div>

                {/* ORIGINS */}
                <h3 className="mt-4">Origins</h3>
                <OriginList origins={dataset.origins || []} />

                {/* SOURCES */}
                {dataset.variableSources &&
                    dataset.variableSources.length > 0 && (
                        <>
                            <h3 className="mt-4">Sources</h3>
                            <SourceList sources={dataset.variableSources} />
                        </>
                    )}
            </>
        )
    }

    renderMoreMenu() {
        const { dataset } = this.props
        const chartCount = dataset.charts.length
        const searchUrl = `${BAKED_BASE_URL}/search?${new URLSearchParams({
            datasetProducts: dataset.name,
        })}`
        const items: NonNullable<MenuProps["items"]> = []
        if (this.hasPublishedCharts)
            items.push({
                key: "search",
                label: (
                    <a href={searchUrl} target="_blank" rel="noopener">
                        View published charts in search
                    </a>
                ),
            })
        if (chartCount > 0)
            items.push({
                key: "republish",
                label: "Republish all charts…",
                onClick: () => this.republishCharts(),
            })
        if (!dataset.isArchived) {
            if (items.length > 0) items.push({ type: "divider" })
            items.push({
                key: "archive",
                label: "Archive dataset…",
                danger: true,
                // Only a dataset no chart uses can be archived
                disabled: chartCount > 0,
                extra:
                    chartCount > 0
                        ? `${plural(chartCount, "chart")} ${chartCount === 1 ? "uses" : "use"} it`
                        : undefined,
                onClick: () => this.archive(),
            })
        }
        if (items.length === 0) return null
        return (
            <Dropdown
                trigger={["click"]}
                placement="bottomRight"
                menu={{ items }}
            >
                <Button
                    aria-label="More actions"
                    icon={<FontAwesomeIcon icon={faEllipsis} />}
                />
            </Dropdown>
        )
    }

    override render() {
        const { dataset } = this.props
        const { newDataset, openTab, sourceNames } = this
        const tabs: { key: DatasetTab; label: string }[] = [
            { key: "charts", label: `Charts (${dataset.charts.length})` },
        ]
        // Add multi-dims tab only if there are multi-dims
        if (dataset.multiDims.length > 0)
            tabs.push({
                key: "multiDims",
                label: `Multi-dims (${dataset.multiDims.length})`,
            })
        tabs.push({
            key: "indicators",
            label: `Indicators (${dataset.variables.length})`,
        })
        const catalogPath =
            dataset.shortName &&
            `${dataset.namespace}/${dataset.version}/${dataset.shortName}`

        return (
            <main className="DatasetEditPage">
                <UnsavedChangesPrompt when={this.isModified} />

                <header className="DatasetEditPage__header">
                    <div className="DatasetEditPage__title-row">
                        <h1 className="DatasetEditPage__title">
                            {dataset.name}
                        </h1>
                        <Space>
                            <Button
                                type="primary"
                                href={`/admin/datasets/${dataset.id}.csv`}
                                icon={<FontAwesomeIcon icon={faDownload} />}
                            >
                                Download CSV
                            </Button>
                            {this.renderMoreMenu()}
                        </Space>
                    </div>
                    <div className="DatasetEditPage__meta">
                        {catalogPath && (
                            <Typography.Text
                                className="DatasetEditPage__meta-item DatasetEditPage__path"
                                copyable={{
                                    tooltips: ["Copy catalog path", "Copied"],
                                }}
                            >
                                {catalogPath}
                            </Typography.Text>
                        )}
                        <span className="DatasetEditPage__meta-item">
                            Uploaded{" "}
                            <Tooltip
                                title={dayjs(dataset.dataEditedAt).format(
                                    "D MMM YYYY, HH:mm"
                                )}
                            >
                                <span className="DatasetEditPage__uploaded">
                                    {dayjs(dataset.dataEditedAt).fromNow()}
                                </span>
                            </Tooltip>{" "}
                            by {dataset.dataEditedByUserName}
                        </span>
                        {dataset.updatePeriodDays !== null && (
                            <span className="DatasetEditPage__meta-item">
                                {describeUpdatePeriod(dataset.updatePeriodDays)}
                            </span>
                        )}
                        {dataset.isArchived && <Tag color="red">Archived</Tag>}
                        {dataset.isPrivate && (
                            <Tooltip title="Marked private in the ETL (is_public: false)">
                                <Tag>Unpublished</Tag>
                            </Tooltip>
                        )}
                        {dataset.nonRedistributable && (
                            <Tooltip title="Its charts' data can't be downloaded">
                                <Tag color="orange">Non-redistributable</Tag>
                            </Tooltip>
                        )}
                    </div>
                    <dl className="DatasetEditPage__facts">
                        <dt>Sources</dt>
                        <dd>
                            {sourceNames.length > 0 ? (
                                sourceNames
                                    .slice(0, MAX_SOURCES_IN_HEADER)
                                    .join("; ")
                            ) : (
                                <Typography.Text type="secondary">
                                    None
                                </Typography.Text>
                            )}
                            {sourceNames.length > MAX_SOURCES_IN_HEADER &&
                                ` and ${sourceNames.length - MAX_SOURCES_IN_HEADER} more`}
                            <Button
                                type="link"
                                size="small"
                                onClick={this.openMetadata}
                            >
                                Details
                            </Button>
                        </dd>
                        <dt>Tags</dt>
                        <dd>
                            <EditableTags
                                tags={newDataset.tags}
                                suggestions={dataset.availableTags}
                                onSave={this.onSaveTags}
                            />
                        </dd>
                    </dl>
                </header>

                {/* TAB NAVIGATION */}
                <div className="mt-4">
                    <ul className="nav nav-tabs">
                        {tabs.map((tab) => (
                            <li key={tab.key} className="nav-item">
                                <a
                                    className={
                                        "nav-link" +
                                        (tab.key === openTab ? " active" : "")
                                    }
                                    data-label={tab.label}
                                    onClick={() => this.onTabChange(tab.key)}
                                >
                                    {tab.label}
                                </a>
                            </li>
                        ))}
                    </ul>
                </div>

                {/* TAB CONTENT */}
                <div className="tab-content mt-3">
                    {this.renderTabContent()}
                </div>

                <Drawer
                    title="Metadata"
                    open={this.isMetadataOpen}
                    onClose={this.closeMetadata}
                    size={960}
                    resizable
                >
                    {this.renderMetadata()}
                </Drawer>
            </main>
        )
    }
}

interface DatasetEditPageProps {
    datasetId: number
}

@observer
export class DatasetEditPage extends Component<DatasetEditPageProps> {
    static override contextType = AdminAppContext
    declare context: AdminAppContextType
    dataset: DatasetPageData | undefined = undefined

    constructor(props: DatasetEditPageProps) {
        super(props)

        makeObservable(this, {
            dataset: observable,
        })
    }

    override render() {
        return (
            <AdminLayout title={this.dataset && this.dataset.name}>
                {this.dataset && <DatasetEditor dataset={this.dataset} />}
            </AdminLayout>
        )
    }

    async getData() {
        const json = await this.context.admin.getJSON(
            `/api/datasets/${this.props.datasetId}.json`
        )
        runInAction(() => {
            this.dataset = json.dataset as DatasetPageData
        })
    }

    override componentDidMount() {
        this.UNSAFE_componentWillReceiveProps()
    }
    override UNSAFE_componentWillReceiveProps() {
        void this.getData()
    }
}
