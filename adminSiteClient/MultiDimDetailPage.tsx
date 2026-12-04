import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query"
import { useContext, useState } from "react"
import {
    Alert,
    Col,
    Row,
    Space,
    Tag,
    Typography,
    Input,
    Button,
    Select,
    Form,
    Checkbox,
    Table,
    TableColumnsType,
    Popconfirm,
    Modal,
} from "antd"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faExternalLink, faTrash } from "@fortawesome/free-solid-svg-icons"
import urljoin from "url-join"
import { Admin } from "./Admin.js"
import { AdminLayout } from "./AdminLayout.js"
import { AdminAppContext } from "./AdminAppContext.js"
import {
    ADMIN_BASE_URL,
    BAKED_GRAPHER_URL,
} from "../settings/clientSettings.mjs"
import {
    MultiDimDataPageConfig,
    MultiDimDimensionChoices,
    omitNotApplicableDimensions,
    queryParamsToStr,
} from "@ourworldindata/utils"
import {
    DimensionEnriched,
    MultiDimDataPageConfigEnriched,
} from "@ourworldindata/types"
import {
    formatRedirectTargetPath,
    formatSourceQueryParams,
    parseRedirectSource,
    parseRedirectTarget,
} from "./multiDimRedirectHelpers.js"

type ApiMultiDimDetail = {
    id: number
    catalogPath: string
    slug: string | null
    updatedAt: string
    published: boolean
    config: MultiDimDataPageConfigEnriched
}

type MultiDimDetail = Omit<ApiMultiDimDetail, "updatedAt"> & {
    updatedAt: Date
}

type MultiDimRedirect = {
    id: number
    source: string
    sourceQueryParams: Record<string, string | null> | null
    viewConfigId: string | null
}

type RedirectToPath = {
    kind: "site" | "multiDim" | "chartSlug"
    source: string
}

function deserializeMultiDim(mdim: ApiMultiDimDetail): MultiDimDetail {
    return {
        ...mdim,
        updatedAt: new Date(mdim.updatedAt),
    }
}

function DimensionSelector({
    dimension,
    value,
    onChange,
}: {
    dimension: DimensionEnriched
    value: string | null
    onChange: (value: string) => void
}) {
    const options = dimension.choices.map((choice) => ({
        value: choice.slug,
        label: choice.name,
    }))

    return (
        <div className="dimension-selector">
            <label className="dimension-selector__label">
                {dimension.name}
            </label>
            <Select
                className="w-100"
                value={value ?? undefined}
                placeholder={value === null ? "Not applicable" : undefined}
                onChange={onChange}
                options={options}
                disabled={value === null || dimension.choices.length <= 1}
            />
        </div>
    )
}

async function fetchMultiDim(
    admin: Admin,
    id: number
): Promise<MultiDimDetail> {
    const { multiDim } = await admin.getJSONInBackground<{
        multiDim: ApiMultiDimDetail
    }>(`/api/multi-dims/${id}`)
    return deserializeMultiDim(multiDim)
}

async function fetchMultiDimRedirects(
    admin: Admin,
    id: number
): Promise<MultiDimRedirect[]> {
    const { redirects } = await admin.getJSONInBackground<{
        redirects: MultiDimRedirect[]
    }>(`/api/multi-dims/${id}/redirects`)
    return redirects
}

async function fetchRedirectsToPath(
    admin: Admin,
    path: string
): Promise<RedirectToPath[]> {
    const { redirects } = await admin.getJSON<{
        redirects: RedirectToPath[]
    }>("/api/multi-dim-redirects/redirects-to", { path })
    return redirects
}

type CreateRedirectPayload = {
    source: string
    viewConfigId: string | null
    sourceQueryParams: Record<string, string>
    repointRedirectsToSource: boolean
}

async function createMultiDimRedirect(
    admin: Admin,
    multiDimId: number,
    payload: CreateRedirectPayload
): Promise<MultiDimRedirect> {
    const { redirect } = await admin.requestJSON<{
        redirect: MultiDimRedirect
    }>(`/api/multi-dims/${multiDimId}/redirects`, payload, "POST")
    return redirect
}

async function deleteMultiDimRedirect(
    admin: Admin,
    multiDimId: number,
    redirectId: number
): Promise<void> {
    await admin.requestJSON(
        `/api/multi-dims/${multiDimId}/redirects/${redirectId}`,
        {},
        "DELETE"
    )
}

type RedirectTarget = {
    dimensions: MultiDimDimensionChoices
    specific: boolean
}

function getRedirectColumns(ctx: {
    config: MultiDimDataPageConfig
    onTargetChange: (target: RedirectTarget) => void
    deleteRedirectMutation: ReturnType<
        typeof useMutation<void, Error, number, unknown>
    >
}): TableColumnsType<MultiDimRedirect> {
    const { config, onTargetChange, deleteRedirectMutation } = ctx
    return [
        {
            title: "Source",
            dataIndex: "source",
            key: "source",
            render: (_, redirect) => {
                const queryParams = formatSourceQueryParams(
                    redirect.sourceQueryParams
                )
                return (
                    <>
                        <Typography.Text>{redirect.source}</Typography.Text>
                        {queryParams && (
                            <Typography.Text type="secondary">
                                {" "}
                                (when {queryParams})
                            </Typography.Text>
                        )}
                    </>
                )
            },
        },
        {
            title: "Target",
            key: "target",
            render: (_, redirect) => {
                if (!redirect.viewConfigId) {
                    return (
                        <Button
                            className="target-view-button"
                            type="link"
                            size="small"
                            onClick={() =>
                                onTargetChange({
                                    dimensions: {},
                                    specific: false,
                                })
                            }
                        >
                            (default view)
                        </Button>
                    )
                }
                const viewDimensions = config.findViewDimensionsByConfigId(
                    redirect.viewConfigId
                )
                const queryStr = viewDimensions
                    ? queryParamsToStr(
                          omitNotApplicableDimensions(viewDimensions)
                      )
                    : null
                if (queryStr && viewDimensions) {
                    return (
                        <Button
                            className="target-view-button"
                            type="link"
                            size="small"
                            onClick={() =>
                                onTargetChange({
                                    dimensions: viewDimensions,
                                    specific: true,
                                })
                            }
                        >
                            {queryStr}
                        </Button>
                    )
                }
                return (
                    <Typography.Text type="secondary">
                        (unknown view)
                    </Typography.Text>
                )
            },
        },
        {
            title: "",
            key: "actions",
            width: 50,
            render: (_, redirect) => (
                <Popconfirm
                    title="Delete redirect"
                    description="Are you sure you want to delete this redirect?"
                    onConfirm={() => deleteRedirectMutation.mutate(redirect.id)}
                    okText="Delete"
                    okButtonProps={{ danger: true }}
                >
                    <Button
                        type="text"
                        danger
                        size="small"
                        icon={<FontAwesomeIcon icon={faTrash} />}
                        loading={deleteRedirectMutation.isPending}
                    />
                </Popconfirm>
            ),
        },
    ]
}

function confirmRepointRedirects(
    path: string,
    redirectsToSource: RedirectToPath[],
    onConfirm: () => void
): void {
    Modal.confirm({
        title: `${redirectsToSource.length === 1 ? "1 address redirects" : `${redirectsToSource.length} addresses redirect`} to ${path}`,
        content: (
            <>
                <ul>
                    {redirectsToSource.map((redirect) => (
                        <li key={`${redirect.kind}:${redirect.source}`}>
                            <Typography.Text code>
                                {redirect.source}
                            </Typography.Text>
                        </li>
                    ))}
                </ul>
                <p>
                    Redirect them straight to this multi-dim view too? Without
                    that, they'd redirect twice, which isn't allowed.
                </p>
                {redirectsToSource.some(
                    (redirect) => redirect.kind === "chartSlug"
                ) && (
                    <p>
                        Old chart slugs will no longer point to their chart,
                        even if it's republished later.
                    </p>
                )}
            </>
        ),
        okText: "Redirect them too",
        cancelText: "Cancel",
        width: 600,
        onOk: onConfirm,
    })
}

export function MultiDimDetailPage({ id }: { id: number }) {
    const { admin } = useContext(AdminAppContext)

    const {
        data: multiDim,
        isLoading,
        isError,
    } = useQuery({
        queryKey: ["multiDim", id],
        queryFn: () => fetchMultiDim(admin, id),
    })

    const { data: redirects = [], isLoading: isLoadingRedirects } = useQuery({
        queryKey: ["multiDimRedirects", id],
        queryFn: () => fetchMultiDimRedirects(admin, id),
    })

    if (isLoading) {
        return (
            <AdminLayout>
                <main className="MultiDimDetailPage" />
            </AdminLayout>
        )
    }

    if (isError) {
        return (
            <AdminLayout title="Error">
                <main className="MultiDimDetailPage">
                    <div className="error">
                        Failed to load multi-dimensional data page
                    </div>
                </main>
            </AdminLayout>
        )
    }

    if (!multiDim) {
        return (
            <AdminLayout title="Not Found">
                <main className="MultiDimDetailPage">
                    <div className="not-found">
                        Multi-dimensional data page not found
                    </div>
                </main>
            </AdminLayout>
        )
    }

    const previewUrl = urljoin(
        ADMIN_BASE_URL,
        `/admin/grapher/${encodeURIComponent(multiDim.catalogPath)}`
    )

    return (
        <AdminLayout title={multiDim.config.title.title}>
            <main className="MultiDimDetailPage">
                <MultiDimHeader multiDim={multiDim} previewUrl={previewUrl} />
                <RedirectEditor
                    key={id}
                    redirects={redirects}
                    isLoadingRedirects={isLoadingRedirects}
                    multiDim={multiDim}
                    previewUrl={previewUrl}
                />
            </main>
        </AdminLayout>
    )
}

type MultiDimProps = { multiDim: MultiDimDetail; previewUrl: string }

function MultiDimHeader({ multiDim, previewUrl }: MultiDimProps) {
    const liveUrl =
        multiDim.published && multiDim.slug
            ? urljoin(BAKED_GRAPHER_URL, multiDim.slug)
            : null

    return (
        <Row
            className={`p-3 admin-bar ${multiDim.published ? "published" : "draft"}`}
            justify="space-between"
            align="middle"
            gutter={[0, 8]}
        >
            <Col flex={1}>
                <Space>
                    <Typography.Title className="mb-0" level={4}>
                        {multiDim.config.title.title}
                    </Typography.Title>
                    <Typography.Text
                        type="secondary"
                        copyable={{ text: multiDim.catalogPath }}
                    >
                        {multiDim.catalogPath}
                    </Typography.Text>
                    {!multiDim.published && <Tag color="default">Draft</Tag>}
                </Space>
            </Col>
            <Col>
                <a
                    className="ant-btn ant-btn-default"
                    href={liveUrl ?? previewUrl}
                    target="_blank"
                    rel="noopener"
                >
                    <Space>
                        <FontAwesomeIcon icon={faExternalLink} />
                        {liveUrl ? "View live" : "View preview"}
                    </Space>
                </a>
            </Col>
        </Row>
    )
}

function RedirectEditor({
    multiDim,
    previewUrl,
    redirects,
    isLoadingRedirects,
}: MultiDimProps & {
    redirects: MultiDimRedirect[]
    isLoadingRedirects: boolean
}) {
    const { admin } = useContext(AdminAppContext)
    const queryClient = useQueryClient()

    const [source, setSource] = useState({ value: "", showError: false })
    const [selected, setSelected] = useState<RedirectTarget>({
        dimensions: {},
        specific: true,
    })
    const [draft, setDraft] = useState<{
        value: string
        showError: boolean
    } | null>(null)
    const [isCheckingRedirects, setIsCheckingRedirects] = useState(false)

    const createRedirectMutation = useMutation({
        mutationFn: (payload: CreateRedirectPayload) =>
            createMultiDimRedirect(admin, multiDim.id, payload),
        onSuccess: () => {
            void queryClient.invalidateQueries({
                queryKey: ["multiDimRedirects", multiDim.id],
            })
        },
    })

    const config = MultiDimDataPageConfig.fromObject(multiDim.config)
    const publishedSlug =
        multiDim.published && multiDim.slug ? multiDim.slug : null

    const parsedSource = parseRedirectSource(source.value)
    const sourceError =
        source.showError && !parsedSource.success
            ? parsedSource.error
            : undefined
    const formattedSourceQueryParams = parsedSource.success
        ? formatSourceQueryParams(parsedSource.params)
        : null

    const parsedDraft =
        publishedSlug && draft !== null
            ? parseRedirectTarget(draft.value, publishedSlug, config)
            : null
    const {
        selectedChoices: currentDimensions,
        dimensionsWithAvailableChoices: availableSettings,
    } = config.filterToAvailableChoices(selected.dimensions)
    const viewConfigId = selected.specific
        ? config.findViewByDimensions(currentDimensions)?.fullConfigId
        : null
    const rawTargetError =
        parsedDraft && !parsedDraft.success
            ? parsedDraft.error
            : viewConfigId === undefined
              ? "The selected view is unavailable."
              : undefined
    const targetError =
        draft === null || draft.showError ? rawTargetError : undefined

    const isSubmitting = isCheckingRedirects || createRedirectMutation.isPending

    function selectTarget(next: RedirectTarget): void {
        setSelected(next)
        setDraft(null)
    }

    function handleDraftChange(value: string): void {
        const parsed = publishedSlug
            ? parseRedirectTarget(value, publishedSlug, config)
            : null
        setDraft((prev) => ({
            value,
            showError:
                (prev?.showError ?? false) && !(parsed?.success ?? false),
        }))
        if (parsed?.success) {
            setSelected({
                dimensions: parsed.dimensions ?? {},
                specific: parsed.dimensions !== null,
            })
        }
    }

    function commitTarget(): void {
        if (draft === null) return
        if (parsedDraft?.success) {
            setDraft(null)
        } else {
            setDraft({ ...draft, showError: true })
        }
    }

    function handleDimensionChange(slug: string, value: string): void {
        selectTarget({
            dimensions: { ...selected.dimensions, [slug]: value },
            specific: true,
        })
    }

    async function handleCreateRedirect(): Promise<void> {
        if (isSubmitting) return
        if (!parsedSource.success) {
            setSource((prev) => ({ ...prev, showError: true }))
        }
        commitTarget()
        if (
            !parsedSource.success ||
            rawTargetError ||
            viewConfigId === undefined
        ) {
            return
        }
        const { path, params } = parsedSource
        const createRedirect = (repointRedirectsToSource: boolean): void =>
            createRedirectMutation.mutate(
                {
                    source: path,
                    viewConfigId,
                    sourceQueryParams: params,
                    repointRedirectsToSource,
                },
                {
                    onSuccess: () => setSource({ value: "", showError: false }),
                }
            )

        // A conditioned redirect can't take over the redirects to its source,
        // so let the API reject it as a chain if there are any
        if (Object.keys(params).length > 0) return createRedirect(false)

        let redirectsToSource: RedirectToPath[]
        setIsCheckingRedirects(true)
        try {
            redirectsToSource = await fetchRedirectsToPath(admin, path)
        } finally {
            setIsCheckingRedirects(false)
        }
        if (redirectsToSource.length === 0) return createRedirect(false)

        confirmRepointRedirects(path, redirectsToSource, () =>
            createRedirect(true)
        )
    }

    return (
        <div className="content-container">
            <div className="redirects-sidebar">
                <Typography.Title level={5}>Create a redirect</Typography.Title>

                {publishedSlug ? (
                    <>
                        <Alert
                            type="info"
                            showIcon
                            style={{ marginBottom: 16 }}
                            title="For a redirect to take effect, the source chart or explorer must be deleted afterwards, if it hasn't already."
                        />
                        <Form
                            layout="vertical"
                            disabled={isSubmitting}
                            onFinish={handleCreateRedirect}
                        >
                            <Form.Item
                                label="Source"
                                htmlFor="redirect-source"
                                required
                                validateStatus={
                                    sourceError ? "error" : undefined
                                }
                                help={sourceError}
                                extra={
                                    formattedSourceQueryParams ? (
                                        <>
                                            Will only redirect when{" "}
                                            <Typography.Text code>
                                                {formattedSourceQueryParams}
                                            </Typography.Text>{" "}
                                            matches; omit query params to
                                            redirect all views.
                                        </>
                                    ) : (
                                        "Paste a /grapher/ or /explorers/ URL or path. Add query params on /explorers/ to redirect only matching views."
                                    )
                                }
                            >
                                <Input
                                    id="redirect-source"
                                    placeholder="/grapher/example"
                                    value={source.value}
                                    onChange={(e) => {
                                        const value = e.target.value
                                        setSource((prev) => ({
                                            value,
                                            showError:
                                                prev.showError &&
                                                !parseRedirectSource(value)
                                                    .success,
                                        }))
                                    }}
                                    onBlur={() =>
                                        setSource((prev) =>
                                            prev.value
                                                ? { ...prev, showError: true }
                                                : prev
                                        )
                                    }
                                />
                            </Form.Item>
                            <Form.Item
                                label="Target"
                                htmlFor="redirect-target"
                                validateStatus={
                                    targetError ? "error" : undefined
                                }
                                help={targetError}
                                extra="Paste a URL for this multi-dim to change the target, or use the controls on the right."
                            >
                                <Input
                                    id="redirect-target"
                                    value={
                                        draft?.value ??
                                        formatRedirectTargetPath(
                                            publishedSlug,
                                            selected.specific
                                                ? currentDimensions
                                                : null
                                        )
                                    }
                                    onChange={(e) =>
                                        handleDraftChange(e.target.value)
                                    }
                                    onBlur={commitTarget}
                                />
                            </Form.Item>
                            <Form.Item extra="Uses the currently selected view as the target.">
                                <Checkbox
                                    checked={selected.specific}
                                    onChange={(e) =>
                                        selectTarget({
                                            ...selected,
                                            specific: e.target.checked,
                                        })
                                    }
                                >
                                    Redirect to specific view
                                </Checkbox>
                            </Form.Item>
                            <Form.Item>
                                <Button
                                    type="primary"
                                    htmlType="submit"
                                    disabled={!!sourceError || !!targetError}
                                    loading={isSubmitting}
                                >
                                    Create
                                </Button>
                            </Form.Item>
                        </Form>
                    </>
                ) : (
                    <Typography.Paragraph type="secondary">
                        Publish this multi-dim to create redirects to it.
                    </Typography.Paragraph>
                )}

                <ExistingRedirects
                    redirects={redirects}
                    isLoading={isLoadingRedirects}
                    id={multiDim.id}
                    config={config}
                    onTargetChange={selectTarget}
                />
            </div>
            <MultiDimPreview
                previewUrl={previewUrl}
                currentDimensions={currentDimensions}
                availableSettings={availableSettings}
                onDimensionChange={handleDimensionChange}
            />
        </div>
    )
}

function ExistingRedirects({
    redirects,
    isLoading,
    id,
    config,
    onTargetChange,
}: {
    redirects: MultiDimRedirect[]
    isLoading: boolean
    id: number
    config: MultiDimDataPageConfig
    onTargetChange: (target: RedirectTarget) => void
}) {
    const { admin } = useContext(AdminAppContext)
    const queryClient = useQueryClient()

    const deleteRedirectMutation = useMutation({
        mutationFn: (redirectId: number) =>
            deleteMultiDimRedirect(admin, id, redirectId),
        onSuccess: () => {
            void queryClient.invalidateQueries({
                queryKey: ["multiDimRedirects", id],
            })
        },
    })

    return (
        <>
            <Typography.Title level={5}>Existing redirects</Typography.Title>
            <Table<MultiDimRedirect>
                columns={getRedirectColumns({
                    config,
                    onTargetChange,
                    deleteRedirectMutation,
                })}
                dataSource={redirects}
                rowKey="id"
                size="small"
                pagination={false}
                loading={isLoading}
                locale={{
                    emptyText: (
                        <Typography.Text type="secondary">
                            No redirects configured yet.
                        </Typography.Text>
                    ),
                }}
            />
        </>
    )
}

function MultiDimPreview({
    previewUrl,
    currentDimensions,
    availableSettings,
    onDimensionChange,
}: {
    previewUrl: string
    currentDimensions: MultiDimDimensionChoices
    availableSettings: Record<string, DimensionEnriched>
    onDimensionChange: (slug: string, value: string) => void
}) {
    const iframeSrc =
        previewUrl +
        queryParamsToStr({
            hideControls: "true",
            ...omitNotApplicableDimensions(currentDimensions),
        })
    return (
        <div className="preview-container">
            <div className="preview-wrapper">
                <div className="dimension-selectors">
                    {Object.values(availableSettings).map((dimension) => (
                        <DimensionSelector
                            key={dimension.slug}
                            dimension={dimension}
                            value={currentDimensions[dimension.slug]}
                            onChange={(value) =>
                                onDimensionChange(dimension.slug, value)
                            }
                        />
                    ))}
                </div>
                <iframe
                    className="preview-iframe"
                    src={iframeSrc}
                    title="Multi-dimensional chart preview"
                />
            </div>
        </div>
    )
}
