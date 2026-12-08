import { AgentDrawer } from "./AgentDrawer.js"
import {
    QueryClient,
    QueryClientProvider,
    useIsFetching,
} from "@tanstack/react-query"
import * as React from "react"
import { Admin } from "./Admin.js"
import { ChartEditorPage } from "./ChartEditorPage.js"
import { action } from "mobx"
import { observer } from "mobx-react"
import { ChartIndexPage } from "./ChartIndexPage.js"
import { GdocsReferencePage } from "./GdocsReferencePage.js"
import { UsersIndexPage } from "./UsersIndexPage.js"
import { DatasetsIndexPage } from "./DatasetsIndexPage.js"
import { UserEditPage } from "./UserEditPage.js"
import { VariableEditPage } from "./VariableEditPage.js"
import { VariablesIndexPage } from "./VariablesIndexPage.js"
import { DatasetEditPage } from "./DatasetEditPage.js"
import { SourceEditPage } from "./SourceEditPage.js"
import { RedirectsIndexPage } from "./RedirectsIndexPage.js"
import SiteRedirectsIndexPage from "./SiteRedirectsIndexPage"
import { TagEditPage } from "./TagEditPage.js"
import { TagsIndexPage } from "./TagsIndexPage.js"
import { TagGraphPage } from "./TagGraphPage.js"
import { TestIndexPage } from "./TestIndexPage.js"
import { TestRegionMapsPage } from "./TestRegionMapsPage.js"
import { NotFoundPage } from "./NotFoundPage.js"
import { DeployStatusPage } from "./DeployStatusPage.js"
import { ExplorerTagsPage } from "./ExplorerTagsPage.js"
import {
    createBrowserRouter,
    Navigate,
    Params,
    Route,
    RouterProvider,
    Routes,
    useParams,
    useSearchParams,
} from "react-router"
import { LoadingBlocker, Modal } from "./Forms.js"
import { AdminAppContext } from "./AdminAppContext.js"
import { ExplorerCreatePage } from "./ExplorerCreatePage.js"
import { ExplorersIndexPage } from "./ExplorersListPage.js"
import { EXPLORERS_ROUTE_FOLDER } from "@ourworldindata/explorer"
import { AdminLayout } from "./AdminLayout.js"
import { BulkGrapherConfigEditorPage } from "./BulkGrapherConfigEditor.js"
import { GdocsIndexPage } from "./GdocsIndexPage.js"
import { OrphanedArticlesIndexPage } from "./OrphanedArticlesIndexPage.js"
import { GdocsPreviewPage } from "./GdocsPreviewPage.js"
import { GdocsCoverageMatrixPage } from "./GdocsCoverageMatrixPage.js"
import { CalloutFunctionsPage } from "./CalloutFunctionsPage.js"
import { EmailNotificationsPreviewPage } from "./EmailNotificationsPreviewPage.js"
import { CreateNarrativeChartEditorPage } from "./CreateNarrativeChartEditorPage.js"
import { NarrativeChartEditorPage } from "./NarrativeChartEditorPage.js"
import { NarrativeChartIndexPage } from "./NarrativeChartIndexPage.js"
import { ImageIndexPage } from "./ImagesIndexPage.js"
import { FilesIndexPage } from "./FilesIndexPage.js"
import { DataInsightIndexPage } from "./DataInsightIndexPage.js"
import { MultiDimIndexPage } from "./MultiDimIndexPage.js"
import { MultiDimDetailPage } from "./MultiDimDetailPage.js"
import MultiDimRedirectsIndexPage from "./MultiDimRedirectsIndexPage.js"
import { FeaturedMetricsPage } from "./FeaturedMetricsPage.js"
import { DodsIndexPage } from "./DodsIndexPage.js"
import { StaticVizIndexPage } from "./StaticVizIndexPage.js"
import { SvgTesterIndexPage } from "./SvgTesterIndexPage.js"
import { SvgTesterSuitePage } from "./SvgTesterSuitePage.js"
import { StaticVizEditPage } from "./StaticVizEditPage.js"
import { SlideshowsIndexPage } from "./slideshows/SlideshowsIndexPage.js"
import { SlideshowEditorPage } from "./slideshows/SlideshowEditorPage.js"

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            // This is not what we've done in the past, so the behavior might
            // be confusing for users.
            refetchOnWindowFocus: false,
        },
    },
})

@observer
class AdminErrorMessage extends React.Component<{ admin: Admin }> {
    override render(): React.ReactElement | null {
        const { admin } = this.props
        const error = admin.errorMessage

        return error ? (
            <Modal
                className="errorMessage"
                onClose={action(() => {
                    if (error.isFatal) {
                        window.location.reload()
                    } else {
                        admin.errorMessage = undefined
                    }
                })}
            >
                <div className="modal-header">
                    <div>
                        <h5
                            className="modal-title"
                            style={error.isFatal ? { color: "red" } : undefined}
                        >
                            {error.title}
                        </h5>
                        {error.isFatal && (
                            <p>
                                Please screenshot this error message and report
                                it in{" "}
                                <a href="https://owid.slack.com/messages/tech-issues/">
                                    #tech-issues
                                </a>
                            </p>
                        )}
                    </div>
                </div>
                <div className="modal-body">
                    <pre dangerouslySetInnerHTML={{ __html: error.content }} />
                </div>
            </Modal>
        ) : null
    }
}

const AdminLoader = observer(function AdminLoader({
    admin,
}: {
    admin: Admin
}): React.ReactElement | null {
    const initialQueriesLoading = useIsFetching({
        // Initial queries block the whole admin UI by default. Queries that
        // handle loading locally (for example, lazy modal content) should opt
        // out with `meta: { blocksPage: false }`.
        predicate: (query) =>
            query.meta?.blocksPage !== false &&
            query.state.status === "pending",
    })
    const showInitialQueryLoader =
        admin.loadingIndicatorSetting === "default" && initialQueriesLoading > 0

    return (
        <LoadingBlocker
            isLoading={admin.showLoadingIndicator || showInitialQueryLoader}
        />
    )
})

/** Renders a route's element from the params in its path */
function WithParams({
    render,
}: {
    render: (params: Readonly<Params>) => React.ReactElement
}): React.ReactElement {
    return render(useParams())
}

const intParam = (value: string | undefined): number => parseInt(value ?? "")

function ChartCreatePage(): React.ReactElement {
    const [searchParams] = useSearchParams()
    const configParam = searchParams.get("config")
    const grapherConfig = configParam ? JSON.parse(configParam) : undefined
    return <ChartEditorPage grapherConfig={grapherConfig} />
}

function AdminRoutes({ admin }: { admin: Admin }): React.ReactElement {
    return (
        <Routes>
            <Route path="/charts/create" element={<ChartCreatePage />} />
            <Route
                path="/charts/:chartId/edit"
                element={
                    <WithParams
                        render={({ chartId }) => (
                            <ChartEditorPage
                                key={chartId}
                                grapherId={intParam(chartId)}
                            />
                        )}
                    />
                }
            />
            <Route path="/charts" element={<ChartIndexPage />} />
            <Route
                path="/gdocs-reference/:kind?/:id?/:bundle?"
                element={<GdocsReferencePage />}
            />
            <Route
                path="/narrative-charts"
                element={<NarrativeChartIndexPage />}
            />
            <Route
                path="/narrative-charts/create"
                element={<CreateNarrativeChartEditorPage />}
            />
            <Route
                path="/narrative-charts/:narrativeChartId/edit"
                element={
                    <WithParams
                        render={({ narrativeChartId }) => (
                            <NarrativeChartEditorPage
                                narrativeChartId={intParam(narrativeChartId)}
                            />
                        )}
                    />
                }
            />
            <Route path="/featured-metrics" element={<FeaturedMetricsPage />} />
            <Route path="/multi-dims" element={<MultiDimIndexPage />} />
            <Route
                path="/multi-dims/:id"
                element={
                    <WithParams
                        render={({ id }) => (
                            <MultiDimDetailPage id={intParam(id)} />
                        )}
                    />
                }
            />
            <Route
                path="/multi-dim-redirects"
                element={<MultiDimRedirectsIndexPage />}
            />
            <Route path="/dods/*" element={<DodsIndexPage />} />
            <Route path="/images/*" element={<ImageIndexPage />} />
            <Route path="/files/*" element={<FilesIndexPage />} />
            <Route path="/svgtester" element={<SvgTesterIndexPage />} />
            <Route
                path="/svgtester/:suite"
                element={
                    <WithParams
                        render={({ suite }) => (
                            <SvgTesterSuitePage key={suite} />
                        )}
                    />
                }
            />
            <Route path="/static-viz" element={<StaticVizIndexPage />} />
            <Route
                path="/static-viz/:staticVizId"
                element={<StaticVizEditPage />}
            />
            <Route path="/slideshows" element={<SlideshowsIndexPage />} />
            <Route
                path="/slideshows/create"
                element={<SlideshowEditorPage />}
            />
            <Route
                path="/slideshows/:slideshowId/edit"
                element={
                    <WithParams
                        render={({ slideshowId }) => (
                            <SlideshowEditorPage
                                slideshowId={intParam(slideshowId)}
                            />
                        )}
                    />
                }
            />
            <Route
                path={`/${EXPLORERS_ROUTE_FOLDER}/:slug`}
                element={
                    <WithParams
                        render={({ slug }) => (
                            <AdminLayout title="Create Explorer">
                                <ExplorerCreatePage
                                    slug={slug ?? ""}
                                    manager={admin}
                                />
                            </AdminLayout>
                        )}
                    />
                }
            />
            <Route
                path={`/${EXPLORERS_ROUTE_FOLDER}`}
                element={
                    <AdminLayout title="Explorers">
                        <ExplorersIndexPage />
                    </AdminLayout>
                }
            />
            <Route
                path="/bulk-grapher-config-editor"
                element={<BulkGrapherConfigEditorPage />}
            />
            <Route
                path="/users/:userId"
                element={
                    <WithParams
                        render={({ userId }) => (
                            <UserEditPage userId={intParam(userId)} />
                        )}
                    />
                }
            />
            <Route path="/users" element={<UsersIndexPage />} />
            <Route
                path="/variables/:variableId"
                element={
                    <WithParams
                        render={({ variableId }) => (
                            <VariableEditPage
                                variableId={intParam(variableId)}
                            />
                        )}
                    />
                }
            />
            <Route path="/variables" element={<VariablesIndexPage />} />
            <Route
                path="/datasets/:datasetId"
                element={
                    <WithParams
                        render={({ datasetId }) => (
                            <DatasetEditPage datasetId={intParam(datasetId)} />
                        )}
                    />
                }
            />
            <Route path="/datasets" element={<DatasetsIndexPage />} />
            <Route
                path="/sources/:sourceId"
                element={
                    <WithParams
                        render={({ sourceId }) => (
                            <SourceEditPage sourceId={intParam(sourceId)} />
                        )}
                    />
                }
            />
            <Route path="/redirects" element={<RedirectsIndexPage />} />
            <Route
                path="/site-redirects"
                element={<SiteRedirectsIndexPage />}
            />
            <Route
                path="/tags/:tagId"
                element={
                    <WithParams
                        render={({ tagId }) => (
                            <TagEditPage tagId={intParam(tagId)} />
                        )}
                    />
                }
            />
            <Route path="/tag-graph" element={<TagGraphPage />} />
            <Route path="/tags" element={<TagsIndexPage />} />
            <Route
                path="/orphaned-articles"
                element={<OrphanedArticlesIndexPage />}
            />
            <Route
                path="/gdocs/:id/preview"
                element={
                    <WithParams
                        render={({ id }) => <GdocsPreviewPage id={id ?? ""} />}
                    />
                }
            />
            <Route
                path="/gdocs/:id/coverage"
                element={
                    <WithParams
                        render={({ id }) => (
                            <GdocsCoverageMatrixPage id={id ?? ""} />
                        )}
                    />
                }
            />
            <Route
                path="/callout-functions"
                element={<CalloutFunctionsPage />}
            />
            <Route
                path="/email-notifications-preview"
                element={<EmailNotificationsPreviewPage />}
            />
            <Route path="/gdocs/*" element={<GdocsIndexPage />} />
            <Route path="/data-insights/*" element={<DataInsightIndexPage />} />
            <Route path="/test" element={<TestIndexPage />} />
            <Route path="/test-region-maps" element={<TestRegionMapsPage />} />
            <Route path="/deploys" element={<DeployStatusPage />} />
            <Route path="/explorer-tags" element={<ExplorerTagsPage />} />
            <Route path="/" element={<Navigate to="/charts" replace />} />
            <Route path="*" element={<NotFoundPage />} />
        </Routes>
    )
}

@observer
export class AdminApp extends React.Component<{
    admin: Admin
}> {
    // Data router, so pages can block navigation with unsaved changes
    private readonly router = createBrowserRouter(
        [
            {
                path: "*",
                element: (
                    <div className="AdminApp">
                        <AdminErrorMessage admin={this.props.admin} />
                        <AdminLoader admin={this.props.admin} />
                        <AdminRoutes admin={this.props.admin} />
                        {this.props.admin.settings.AGENTS_SERVER_URL && (
                            <AgentDrawer
                                serverUrl={
                                    this.props.admin.settings.AGENTS_SERVER_URL
                                }
                            />
                        )}
                    </div>
                ),
            },
        ],
        { basename: this.props.admin.basePath }
    )

    get childContext() {
        return { admin: this.props.admin }
    }

    override componentWillUnmount(): void {
        this.router.dispose()
    }

    override render(): React.ReactElement {
        return (
            <QueryClientProvider client={queryClient}>
                <AdminAppContext.Provider value={this.childContext}>
                    <RouterProvider router={this.router} />
                </AdminAppContext.Provider>
            </QueryClientProvider>
        )
    }
}
