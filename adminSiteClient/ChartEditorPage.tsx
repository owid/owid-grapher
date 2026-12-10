import React from "react"
import * as _ from "lodash-es"
import { observer } from "mobx-react"
import { observable, computed, runInAction, action, makeObservable } from "mobx"
import { Navigate } from "react-router"
import {
    getParentIndicatorIdFromChartConfig,
    Json,
} from "@ourworldindata/utils"
import {
    type AnalyticsGrapherViewWithRank,
    GrapherInterface,
    ChartRedirect,
    MinimalTagWithMetadata,
    DbChartTagJoin,
    OwidChartDimensionInterface,
} from "@ourworldindata/types"
import { ChartSourceBadge, EtlSourceSection } from "./ChartSourceBadge.js"
import { EtlSource, getOverriddenFields, makeEtlDrift } from "./etlChartSync.js"
import { Admin } from "./Admin.js"
import { AdminAppContext, AdminAppContextType } from "./AdminAppContext.js"
import { AdminLayout } from "./AdminLayout.js"
import { LoadingBlocker, Timeago } from "./Forms.js"
import { AdminGrapherEditor } from "./AdminGrapherEditor.js"
import {
    ConfigEditor,
    EditorExtraTab,
    EditorNoteSlot,
    OriginUrlSuggestion,
} from "./ConfigEditor.js"
import { ChartSaveActions, ChartSaveButtons } from "./ChartSaveButtons.js"
import { EditorHistoryTab } from "./EditorHistoryTab.js"
import { EditorReferencesTabForChart } from "./EditorReferencesTab.js"
import { EditorPublishingTab } from "./EditorPublishingTab.js"
import {
    deleteChart,
    fetchChartConfigByIndicatorId,
    findChartParentIndicatorId,
    findLastMapColorScaleEdit,
    getFullReferencesCount,
    Log,
    makeChartBaseConfig,
    makePublishConfirmMessage,
    makeUnpublishConfirmMessage,
    References,
} from "./adminChartApi.js"
import {
    adminOriginUrlSuggestions,
    adminScatterDefaults,
} from "./adminEditorProviders.js"
import { makeNarrativeChartPatchConfig } from "./narrativeChartConfig.js"
import {
    GDP_PER_CAPITA_CATALOG_PATH,
    POPULATION_CATALOG_PATH,
} from "./constants.js"

interface ChartEditorPageProps {
    grapherId?: number
    grapherConfig?: GrapherInterface
}

@observer
export class ChartEditorPage extends React.Component<ChartEditorPageProps> {
    static override contextType = AdminAppContext
    declare context: AdminAppContextType

    isLoaded = false

    indicatorId: number | undefined = undefined
    indicatorConfig: GrapherInterface | undefined = undefined
    isInheritanceEnabled = true
    etlConfig: GrapherInterface | undefined = undefined
    etlConfigCatalogPath: string | undefined = undefined
    patchConfig: GrapherInterface = {}
    // The patch as stored in the database, kept up to date on save
    savedPatchConfig: GrapherInterface = {}
    // A click on the ETL badge highlights the ETL section in the Debug tab
    // once; the count remounts the section to replay it on repeated clicks
    etlSectionHighlightCount = 0
    isEtlSectionHighlightPending = false

    logs: Log[] = []
    references: References | undefined = undefined
    redirects: ChartRedirect[] = []
    views: AnalyticsGrapherViewWithRank | undefined = undefined
    topicSlugs: string[] = []

    tags: DbChartTagJoin[] | undefined = undefined
    availableTags: MinimalTagWithMetadata[] | undefined = undefined
    forceDatapage = false
    published = false

    variableIdsByCatalogPath: Record<string, number | null> | undefined =
        undefined

    newChartId: number | undefined = undefined

    constructor(props: ChartEditorPageProps) {
        super(props)

        makeObservable(this, {
            isLoaded: observable,
            indicatorId: observable.ref,
            indicatorConfig: observable.ref,
            isInheritanceEnabled: observable.ref,
            etlConfig: observable.ref,
            etlConfigCatalogPath: observable.ref,
            patchConfig: observable.ref,
            savedPatchConfig: observable.ref,
            etlSectionHighlightCount: observable.ref,
            isEtlSectionHighlightPending: observable.ref,
            logs: observable,
            references: observable,
            redirects: observable,
            views: observable,
            topicSlugs: observable.ref,
            tags: observable,
            availableTags: observable,
            forceDatapage: observable.ref,
            published: observable.ref,
            variableIdsByCatalogPath: observable.ref,
            newChartId: observable.ref,
        })
    }

    @computed get admin(): Admin {
        return this.context.admin
    }

    @computed get isNewChart(): boolean {
        return this.props.grapherId === undefined
    }

    @computed get scatterDefaults(): OwidChartDimensionInterface[] {
        return adminScatterDefaults(this.variableIdsByCatalogPath)
    }

    @computed get originUrlSuggestions(): OriginUrlSuggestion[] {
        return adminOriginUrlSuggestions(this.references, this.topicSlugs)
    }

    @computed get previewUrl(): string | undefined {
        const { grapherId } = this.props
        if (grapherId === undefined) return undefined
        const query = this.forceDatapage ? "?forceDatapage=true" : ""
        return `/admin/charts/${grapherId}/preview${query}`
    }

    /** Undefined unless the chart has an ETL config layer */
    @computed get etlSource(): EtlSource | undefined {
        if (!this.etlConfig) return undefined
        return {
            catalogPath: this.etlConfigCatalogPath ?? null,
            drift: makeEtlDrift({
                overriddenFields: getOverriddenFields(this.savedPatchConfig),
                slug: this.savedPatchConfig.slug,
                etlSlug: this.etlConfig.slug,
            }),
        }
    }

    @computed get baseConfig(): GrapherInterface {
        return this.makeBaseConfig(this.indicatorConfig)
    }

    private makeBaseConfig(
        indicatorConfig: GrapherInterface | undefined
    ): GrapherInterface {
        return makeChartBaseConfig({
            indicatorConfig,
            etlConfig: this.etlConfig,
            isInheritanceEnabled: this.isInheritanceEnabled,
        })
    }

    async fetchConfigAndLayers(): Promise<void> {
        const { grapherId, grapherConfig } = this.props
        if (grapherId !== undefined) {
            const [patch, parent, settings] = await Promise.all([
                this.admin.getJSON(`/api/charts/${grapherId}.patchConfig.json`),
                this.admin.getJSON(`/api/charts/${grapherId}.parent.json`),
                this.admin.getJSON(`/api/charts/${grapherId}.settings.json`),
            ])
            runInAction(() => {
                this.patchConfig = patch
                this.savedPatchConfig = patch
                this.indicatorConfig = parent?.variableConfig
                this.indicatorId = parent?.variableId
                this.etlConfig = parent?.etlConfig
                this.etlConfigCatalogPath = parent?.etlConfigCatalogPath
                this.isInheritanceEnabled = parent?.isInheritanceEnabled ?? true
                this.forceDatapage = settings?.forceDatapage ?? false
                this.published = settings?.published ?? false
            })
        } else if (grapherConfig) {
            const parentIndicatorId =
                getParentIndicatorIdFromChartConfig(grapherConfig)
            const parentConfig = parentIndicatorId
                ? await fetchChartConfigByIndicatorId(
                      this.admin,
                      parentIndicatorId
                  )
                : undefined
            runInAction(() => {
                this.patchConfig = grapherConfig
                this.indicatorConfig = parentConfig
                this.indicatorId = parentIndicatorId
            })
        }
        await this.fetchVariableIdsByCatalogPath().catch(() => undefined)
        runInAction(() => (this.isLoaded = true))
    }

    @action.bound syncIndicatorConfig(
        _config: GrapherInterface,
        editor: ConfigEditor
    ): void {
        const newId = getParentIndicatorIdFromChartConfig(editor.liveConfig)
        if (newId === this.indicatorId) return
        this.indicatorId = newId
        this.indicatorConfig = undefined
        if (!newId) return
        void fetchChartConfigByIndicatorId(this.admin, newId).then((config) =>
            runInAction(() => {
                if (this.indicatorId === newId) this.indicatorConfig = config
            })
        )
    }

    @action.bound async loadPatchConfig(
        editor: ConfigEditor,
        patchConfig: GrapherInterface
    ): Promise<void> {
        const indicatorId = findChartParentIndicatorId(
            this.etlConfig,
            patchConfig
        )
        const indicatorConfig =
            indicatorId === this.indicatorId
                ? this.indicatorConfig
                : indicatorId
                  ? await fetchChartConfigByIndicatorId(this.admin, indicatorId)
                  : undefined
        const baseConfig = this.makeBaseConfig(indicatorConfig)
        runInAction(() => {
            this.indicatorId = indicatorId
            this.indicatorConfig = indicatorConfig
        })
        await editor.loadPatchConfig(patchConfig, baseConfig)
    }

    private async fetchChartJson<T>(
        suffix: string,
        pick: (json: Json) => T,
        apply: (value: T) => void
    ): Promise<void> {
        const { grapherId } = this.props
        if (grapherId === undefined) return
        const json = await this.admin.getJSON(
            `/api/charts/${grapherId}${suffix}`
        )
        runInAction(() => apply(pick(json)))
    }

    fetchLogs(): Promise<void> {
        return this.fetchChartJson(
            ".logs.json",
            (json) => json.logs as Log[],
            (logs) => (this.logs = logs)
        )
    }

    fetchRefs(): Promise<void> {
        return this.fetchChartJson(
            ".references.json",
            (json) => json.references as References,
            (references) => (this.references = references)
        )
    }

    fetchRedirects(): Promise<void> {
        return this.fetchChartJson(
            ".redirects.json",
            (json) => json.redirects as ChartRedirect[],
            (redirects) => (this.redirects = redirects)
        )
    }

    fetchViews(): Promise<void> {
        return this.fetchChartJson(
            ".views.json",
            (json) => json.views as AnalyticsGrapherViewWithRank,
            (views) => (this.views = views)
        )
    }

    fetchTags(): Promise<void> {
        return this.fetchChartJson(
            ".tags.json",
            (json) => json.tags as DbChartTagJoin[],
            (tags) => (this.tags = tags)
        )
    }

    async fetchAvailableTags(): Promise<void> {
        const json = (await this.admin.getJSON("/api/tags.json")) as any
        runInAction(() => (this.availableTags = json.tags))
    }

    async fetchTopicSlugs(): Promise<void> {
        const json = await this.admin
            .requestJSON<{ slugs: string[] }>(
                "/api/gdocs/publishedTopicSlugs",
                {},
                "GET",
                { onFailure: "continue", isBackground: true }
            )
            .catch(() => undefined)
        if (json) runInAction(() => (this.topicSlugs = json.slugs))
    }

    async fetchVariableIdsByCatalogPath(): Promise<void> {
        const json = await this.admin.getJSON<Record<string, number | null>>(
            "/api/variables.latestByCatalogPath.json",
            {
                catalogPaths: [
                    GDP_PER_CAPITA_CATALOG_PATH,
                    POPULATION_CATALOG_PATH,
                ].join(","),
            }
        )
        runInAction(() => (this.variableIdsByCatalogPath = json))
    }

    @action.bound refresh(): void {
        void this.fetchConfigAndLayers()
        void this.fetchLogs()
        void this.fetchRefs()
        void this.fetchRedirects()
        void this.fetchViews()
        void this.fetchTags()
        void this.fetchAvailableTags()
        void this.fetchTopicSlugs()
    }

    override componentDidMount(): void {
        this.refresh()
    }

    private saveQuery(): URLSearchParams {
        const shouldEnableInheritance =
            !!this.indicatorId && this.isInheritanceEnabled
        return new URLSearchParams({
            inheritance: shouldEnableInheritance ? "enable" : "disable",
        })
    }

    @action.bound async onSave(
        patch: GrapherInterface,
        editor: ConfigEditor
    ): Promise<GrapherInterface | void> {
        const { grapherState } = editor
        const isNew = grapherState.id === undefined
        const savedSlug = this.savedPatchConfig.slug

        const editedSlug =
            patch.slug ||
            (this.published ? grapherState.displaySlug : undefined)
        const body: GrapherInterface = {
            ...patch,
            title: patch.title || grapherState.effectiveTitle,
            slug: isNew ? patch.slug : savedSlug,
        }

        const query = this.saveQuery()
        const shouldEnableInheritance = query.get("inheritance") === "enable"
        const json = await this.admin.requestJSON(
            isNew
                ? `/api/charts?${query}`
                : `/api/charts/${grapherState.id}?${query}`,
            body,
            isNew ? "POST" : "PUT"
        )
        if (!json.success) throw new Error(json.errorMsg ?? "Saving failed")

        runInAction(() => {
            this.isInheritanceEnabled = shouldEnableInheritance
            if (isNew) {
                grapherState.id = json.chartId
                editor.markAsSaved(patch)
                this.newChartId = json.chartId
            } else {
                grapherState.version += 1
                this.logs.unshift(json.newLog)
                this.savedPatchConfig = json.savedPatch
            }
        })
        if (isNew || !editedSlug || editedSlug === savedSlug)
            return json.savedPatch

        const renameJson = await this.admin.requestJSON(
            `/api/charts/${grapherState.id}`,
            { slug: editedSlug },
            "PATCH"
        )
        if (!renameJson.success)
            throw new Error(renameJson.errorMsg ?? "Renaming failed")
        runInAction(() => {
            grapherState.version += 1
            this.savedPatchConfig = { ...json.savedPatch, slug: editedSlug }
        })
        return this.savedPatchConfig
    }

    private async setPublished(
        editor: ConfigEditor,
        published: boolean
    ): Promise<void> {
        const { grapherState } = editor
        const slugToSave =
            published && !this.savedPatchConfig.slug
                ? grapherState.displaySlug
                : undefined
        try {
            await this.admin.requestJSON(
                `/api/charts/${grapherState.id}`,
                slugToSave === undefined
                    ? { published }
                    : { slug: slugToSave, published },
                "PATCH"
            )
        } catch {
            return
        }
        runInAction(() => {
            this.published = published
            if (slugToSave !== undefined) {
                this.savedPatchConfig = {
                    ...this.savedPatchConfig,
                    slug: slugToSave,
                }
                grapherState.slug = slugToSave
                editor.markAsSaved()
            }
        })
    }

    @action.bound async onForceDatapageChange(
        forceDatapage: boolean
    ): Promise<void> {
        await this.admin.requestJSON(
            `/api/charts/${this.props.grapherId}`,
            { forceDatapage },
            "PATCH"
        )
        runInAction(() => (this.forceDatapage = forceDatapage))
    }

    private saveActions(editor: ConfigEditor): ChartSaveActions {
        return {
            saveAsNew: async () => {
                const chartJson = _.omit(editor.fullConfig, ["id", "slug"])

                // Need to open intermediary tab before AJAX to avoid popup blockers
                const w = window.open("/", "_blank") as Window

                const json = await this.admin.requestJSON(
                    `/api/charts?${this.saveQuery()}`,
                    chartJson,
                    "POST"
                )
                if (json.success) {
                    if (this.forceDatapage)
                        await this.admin.requestJSON(
                            `/api/charts/${json.chartId}`,
                            { forceDatapage: true },
                            "PATCH"
                        )
                    w.location.assign(
                        this.admin.url(`charts/${json.chartId}/edit`)
                    )
                }
            },

            togglePublished: async () => {
                const { grapherState } = editor
                const wasPublished = this.published
                if (wasPublished) {
                    const message = makeUnpublishConfirmMessage(this.references)
                    if (!window.confirm(message)) return
                    await this.setPublished(editor, false)
                } else {
                    const message = makePublishConfirmMessage(
                        grapherState.displaySlug
                    )
                    if (!window.confirm(message)) return
                    if (editor.isModified) {
                        const saved = await editor.saveGrapher()
                        if (!saved) return
                    }
                    await this.setPublished(editor, true)
                }
            },

            delete: () =>
                deleteChart({
                    admin: this.admin,
                    chartId: editor.grapherState.id,
                    chartSlug: editor.grapherState.slug,
                    references: this.references,
                    onSuccess: () => {
                        window.location.href = "/admin/charts"
                    },
                }),

            saveAsNarrativeChart: async (name: string) => {
                const json = await this.admin.requestJSON(
                    "/api/narrative-charts",
                    {
                        type: "chart",
                        name,
                        parentChartId: editor.grapherState.id,
                        config: makeNarrativeChartPatchConfig(
                            editor.liveConfigWithDefaults,
                            editor.baseConfigWithDefaults
                        ),
                    },
                    "POST"
                )
                if (json.success) {
                    window.open(
                        this.admin.url(
                            `narrative-charts/${json.narrativeChartId}/edit`
                        )
                    )
                    return { success: true }
                }
                return { success: false, errorMsg: json.errorMsg }
            },
        }
    }

    @action.bound async saveTags(tags: DbChartTagJoin[]): Promise<void> {
        await this.admin.requestJSON(
            `/api/charts/${this.props.grapherId}/setTags`,
            { tags },
            "POST"
        )
        runInAction(() => (this.tags = tags))
    }

    @computed get extraTabs(): EditorExtraTab[] {
        const refsCount = this.references
            ? getFullReferencesCount(this.references)
            : undefined
        return [
            {
                key: "revisions",
                label: "Revisions",
                render: (editor) => (
                    <EditorHistoryTab
                        logs={this.logs}
                        editor={editor}
                        loadPatchConfig={(patchConfig) =>
                            this.loadPatchConfig(editor, patchConfig)
                        }
                    />
                ),
            },
            {
                key: "refs",
                label: refsCount !== undefined ? `Refs (${refsCount})` : "Refs",
                render: (editor) => (
                    <EditorReferencesTabForChart
                        editor={editor}
                        references={this.references}
                        redirects={this.redirects}
                        views={this.views}
                        onRedirectAdded={action((redirect: ChartRedirect) =>
                            this.redirects.push(redirect)
                        )}
                    />
                ),
            },
            {
                key: "publishing",
                label: "Publishing",
                render: (editor) => (
                    <>
                        {this.renderEtlSourceSection()}
                        <EditorPublishingTab
                            editor={editor}
                            isPublished={this.published}
                            indicatorId={this.indicatorId}
                            indicatorConfig={this.indicatorConfig}
                            isInheritanceEnabled={this.isInheritanceEnabled}
                            onInheritanceChange={action(
                                (isEnabled: boolean) =>
                                    (this.isInheritanceEnabled = isEnabled)
                            )}
                            tags={this.tags}
                            availableTags={this.availableTags}
                            onSaveTags={this.saveTags}
                            forceDatapage={this.forceDatapage}
                            onForceDatapageChange={this.onForceDatapageChange}
                        />
                    </>
                ),
            },
        ]
    }

    private readonly renderSaveButtons = (
        editor: ConfigEditor,
        editingErrors: string[]
    ): React.ReactNode => (
        <ChartSaveButtons
            editor={editor}
            editingErrors={editingErrors}
            isNewChart={editor.grapherState.id === undefined}
            isPublished={this.published}
            actions={this.saveActions(editor)}
        />
    )

    private readonly renderNote = (slot: EditorNoteSlot): React.ReactNode => {
        switch (slot) {
            case "map.colorScale": {
                const edit = findLastMapColorScaleEdit(this.logs)
                if (!edit) return undefined
                return (
                    <>
                        Last edited{" "}
                        <Timeago time={edit.createdAt} by={edit.userName} />
                    </>
                )
            }
        }
    }

    private readonly renderPreviewHeader = (
        editor: ConfigEditor
    ): React.ReactNode => {
        if (this.isNewChart) return undefined
        return (
            <ChartSourceBadge
                etl={this.etlSource}
                // the Publishing tab explains the ETL badge in detail
                onClick={
                    this.etlSource
                        ? action(() => {
                              editor.tab = "publishing"
                              editor.showStaticPreview = false
                              this.etlSectionHighlightCount += 1
                              this.isEtlSectionHighlightPending = true
                          })
                        : undefined
                }
            />
        )
    }

    private renderEtlSourceSection(): React.ReactNode {
        if (!this.etlSource) return undefined
        return (
            <EtlSourceSection
                key={this.etlSectionHighlightCount}
                etl={this.etlSource}
                highlightOnMount={this.isEtlSectionHighlightPending}
                onHighlighted={action(
                    () => (this.isEtlSectionHighlightPending = false)
                )}
            />
        )
    }

    private renderEditor(): React.ReactElement {
        return (
            <AdminGrapherEditor
                key={this.props.grapherId ?? "new"}
                config={this.patchConfig}
                baseConfig={this.baseConfig}
                scatterDefaults={this.scatterDefaults}
                chartPageBaseUrl={this.published ? "/grapher" : undefined}
                onSave={this.onSave}
                onChange={this.syncIndicatorConfig}
                extraTabs={this.extraTabs}
                renderSaveButtons={this.renderSaveButtons}
                previewUrl={this.previewUrl}
                renderPreviewHeader={this.renderPreviewHeader}
                renderNote={this.renderNote}
                originUrlSuggestions={this.originUrlSuggestions}
            />
        )
    }

    override render(): React.ReactElement {
        return (
            <AdminLayout noSidebar>
                {this.newChartId && (
                    <Navigate to={`/charts/${this.newChartId}/edit`} replace />
                )}
                {this.isLoaded ? (
                    this.renderEditor()
                ) : (
                    <main className="ChartEditorPage">
                        <LoadingBlocker isLoading />
                    </main>
                )}
            </AdminLayout>
        )
    }
}
