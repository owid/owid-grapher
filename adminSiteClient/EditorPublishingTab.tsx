import { Component, type ReactElement } from "react"
import { observer } from "mobx-react"
import { action } from "mobx"
import {
    copyToClipboard,
    hasMultipleIndicators,
    slugify,
} from "@ourworldindata/utils"
import {
    DbChartTagJoin,
    GrapherInterface,
    MinimalTagWithMetadata,
    TaggableType,
} from "@ourworldindata/types"
import { Button, Space } from "antd"
import {
    ADMIN_BASE_URL,
    BAKED_GRAPHER_URL,
} from "../settings/clientSettings.mjs"
import { ConfigEditor } from "./ConfigEditor.js"
import { AutoTextField, Section, Toggle } from "./Forms.js"
import { EditableTags } from "./EditableTags.js"

interface EditorPublishingTabProps {
    editor: ConfigEditor

    indicatorId: number | undefined
    indicatorConfig: GrapherInterface | undefined
    isInheritanceEnabled: boolean
    onInheritanceChange: (isEnabled: boolean) => void

    tags: DbChartTagJoin[] | undefined
    availableTags: MinimalTagWithMetadata[] | undefined
    onSaveTags: (tags: DbChartTagJoin[]) => Promise<void>

    forceDatapage: boolean
    onForceDatapageChange: (forceDatapage: boolean) => void
}

@observer
export class EditorPublishingTab extends Component<EditorPublishingTabProps> {
    override render(): React.ReactElement {
        const { editor, indicatorId, indicatorConfig } = this.props
        const { grapherState } = editor
        return (
            <>
                <Section name="URL">
                    <AutoTextField
                        label="/grapher/"
                        value={grapherState.slug}
                        onValue={action(
                            (slug: string) =>
                                (grapherState.slug = slugify(slug))
                        )}
                        isAuto={grapherState.slug === grapherState.defaultSlug}
                        onToggleAuto={action(
                            () => (grapherState.slug = grapherState.defaultSlug)
                        )}
                        helpText="Human-friendly URL for this chart"
                    />
                </Section>
                {(grapherState.id || grapherState.isPublished) && (
                    <Section name="Copy as Markdown">
                        <Space orientation="vertical" size="small">
                            {grapherState.id && (
                                <Button
                                    onClick={() =>
                                        copyToClipboard(
                                            `[${grapherState.title}](${ADMIN_BASE_URL}/admin/charts/${grapherState.id}/edit)`
                                        )
                                    }
                                >
                                    Copy admin URL
                                </Button>
                            )}
                            {grapherState.isPublished && (
                                <Button
                                    onClick={() =>
                                        copyToClipboard(
                                            `[${grapherState.title}](${BAKED_GRAPHER_URL}/${grapherState.slug})`
                                        )
                                    }
                                >
                                    Copy Grapher URL
                                </Button>
                            )}
                        </Space>
                    </Section>
                )}
                <Section name="Inheritance">
                    {indicatorId ? (
                        <>
                            <Toggle
                                label="Inherit settings from the indicator"
                                secondaryLabel="Only your changes are saved; the rest follows the indicator's own config."
                                value={this.props.isInheritanceEnabled}
                                onValue={this.props.onInheritanceChange}
                            />
                            <small className="form-text text-muted">
                                Indicator:{" "}
                                <a
                                    href={`/admin/variables/${indicatorId}`}
                                    target="_blank"
                                    rel="noopener"
                                >
                                    {grapherState.inputTable.get(
                                        String(indicatorId)
                                    )?.name ?? indicatorId}
                                </a>
                                {indicatorConfig
                                    ? ""
                                    : " (has no config of its own yet)"}
                            </small>
                        </>
                    ) : (
                        <p>
                            This chart has no y indicator yet, so there is
                            nothing to inherit from.
                        </p>
                    )}
                </Section>
                <TagsSection
                    chartId={grapherState.id}
                    tags={this.props.tags}
                    availableTags={this.props.availableTags}
                    onSaveTags={this.props.onSaveTags}
                />
                <Section name="Data page">
                    <Toggle
                        label="Force to be a data page"
                        secondaryLabel="Use metadata from the first Y indicator (same behavior as multi-dimensional data pages)."
                        value={this.props.forceDatapage}
                        onValue={this.props.onForceDatapageChange}
                    />
                    {hasMultipleIndicators(editor.liveConfig) && (
                        <Toggle
                            label="Show each indicator's metadata separately"
                            secondaryLabel="By default, indicators whose sources, processing and key information match are combined into one 'About this data' pane. Tick this to keep one pane per indicator."
                            value={!!grapherState.disableMetadataStitching}
                            onValue={action(
                                (disableMetadataStitching: boolean) =>
                                    (grapherState.disableMetadataStitching =
                                        disableMetadataStitching)
                            )}
                        />
                    )}
                </Section>
            </>
        )
    }
}

const TagsSection = (props: {
    chartId: number | undefined
    tags: DbChartTagJoin[] | undefined
    availableTags: MinimalTagWithMetadata[] | undefined
    onSaveTags: (tags: DbChartTagJoin[]) => Promise<void>
}): ReactElement => {
    const { chartId, tags, availableTags } = props
    const canTag = !!chartId && tags && availableTags
    return (
        <Section name="Tags">
            {canTag ? (
                <>
                    <EditableTags
                        onSave={props.onSaveTags}
                        tags={tags}
                        suggestions={availableTags}
                        hasKeyChartSupport
                        hasSuggestionsSupport
                        taggable={{
                            type: TaggableType.Charts,
                            id: props.chartId,
                        }}
                    />
                    <small className="form-text text-muted">
                        Changes to tags will be applied instantly, without the
                        need to save the chart.
                    </small>
                </>
            ) : (
                <p>
                    Can't tag this chart
                    {!chartId && <>, because it hasn't been saved yet</>}.
                </p>
            )}
        </Section>
    )
}
