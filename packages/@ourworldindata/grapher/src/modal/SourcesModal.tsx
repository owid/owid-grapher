import * as _ from "lodash-es"
import * as R from "remeda"
import {
    Bounds,
    formatAttributions,
    getAttributionFragmentsFromVariable,
    getAttributionShortFromVariable,
    getLastUpdatedFromVariable,
    getNextUpdateFromVariable,
    DisplaySource,
    prepareSourcesForDisplay,
    OwidSource,
    IndicatorTitleWithFragments,
    joinTitleFragments,
    getIndicatorCitations,
    openLinkInNewTabAttrs,
    parseTimespan,
    excludeUndefined,
} from "@ourworldindata/utils"
import {
    IndicatorSources,
    IndicatorProcessing,
    SimpleMarkdownText,
    DataCitation,
    OverlayHeader,
    CLOSE_BUTTON_WIDTH,
    CloseButton,
    LoadingIndicator,
} from "@ourworldindata/components"
import * as React from "react"
import cx from "clsx"
import { action, computed, makeObservable, observable } from "mobx"
import { observer } from "mobx-react"
import { faPencilAlt } from "@fortawesome/free-solid-svg-icons"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { OwidColumnDef } from "@ourworldindata/types"
import { CoreColumn } from "@ourworldindata/core-table"
import { Modal } from "./Modal"
import { SourcesKeyDataTable } from "./SourcesKeyDataTable"
import { SourcesDescriptions } from "./SourcesDescriptions"
import { TabItem, Tabs } from "../tabs/Tabs"
import { TabsWithDropdown } from "../tabs/TabsWithDropdown"
import {
    DEFAULT_GRAPHER_BOUNDS,
    GrapherModal,
    isContinentsVariableId,
} from "../core/GrapherConstants"

// keep in sync with variables in SourcesModal.scss
const MAX_CONTENT_WIDTH = 640
const TAB_PADDING = 8
const TAB_FONT_SIZE = 13
const TAB_GAP = 8
const TAB_TITLE_SPACING = 6

export interface SourcesModalManager {
    isReady?: boolean
    adminBaseUrl?: string
    inputColumnsWithSources: CoreColumn[]
    showAdminControls?: boolean
    activeModal?: GrapherModal
    frameBounds?: Bounds
    base: React.RefObject<HTMLDivElement | null>
    isEmbeddedInADataPage?: boolean
    isInIFrame?: boolean
    isNarrow?: boolean
    fontSize?: number
}

interface SourcesModalProps {
    manager: SourcesModalManager
}

interface SourcesModalTab {
    column: CoreColumn
    title: string
    attribution?: string
    timespan?: string
    label: TabItem
}

@observer
export class SourcesModal extends React.Component<SourcesModalProps> {
    private readonly container = React.createRef<HTMLDivElement>()

    private activeTabKey = ""

    constructor(props: SourcesModalProps) {
        super(props)
        makeObservable<SourcesModal, "activeTabKey">(this, {
            activeTabKey: observable,
        })
    }

    @action override componentDidMount(): void {
        this.activeTabKey = this.tabs[0]?.label.key ?? ""
    }

    @action.bound private setActiveTabKey(key: string): void {
        this.activeTabKey = key
    }

    @computed private get manager(): SourcesModalManager {
        return this.props.manager
    }

    @computed private get frameBounds(): Bounds {
        return this.manager.frameBounds ?? DEFAULT_GRAPHER_BOUNDS
    }

    @computed private get modalBounds(): Bounds {
        const maxWidth = MAX_CONTENT_WIDTH + 220
        // using 15px instead of 16px to make sure the modal fully covers the OWID logo in the header
        const padWidth = Math.max(15, (this.frameBounds.width - maxWidth) / 2)
        return this.frameBounds.padHeight(15).padWidth(padWidth)
    }

    @computed private get showStickyHeader(): boolean {
        const modalWidth = this.modalBounds.width - 2 * this.modalPadding
        return (modalWidth - MAX_CONTENT_WIDTH) / 2 < CLOSE_BUTTON_WIDTH + 2
    }

    @computed private get modalPadding(): number {
        return 1.5 * (this.manager.fontSize ?? 16)
    }

    @computed private get editBaseUrl(): string | undefined {
        if (!this.manager.showAdminControls) return undefined
        return `${this.props.manager.adminBaseUrl}/admin`
    }

    @computed private get columns(): CoreColumn[] {
        return this.manager.inputColumnsWithSources
    }

    private makeTabLabelString(title: string, attribution?: string): string {
        return `${title} ${attribution ?? ""}`.trim()
    }

    private makeTabLabelElement(
        title: string,
        attribution?: string
    ): React.ReactElement {
        return (
            <>
                {title}
                {attribution && (
                    <span className="attribution">{attribution}</span>
                )}
            </>
        )
    }

    @computed private get tabs(): SourcesModalTab[] {
        const columnTabs = this.columns.map((column) => {
            let title = column.titlePublicOrDisplayName.title

            // Historical and projected columns may have the same name,
            // so we add "(projection)" to the title of projected columns
            // to distinguish them
            if (
                column.isProjection &&
                this.columns.some(
                    (c) => title === c.titlePublicOrDisplayName.title
                )
            )
                title += " (projection)"

            const attribution = joinTitleFragments(
                column.titlePublicOrDisplayName.attributionShort,
                column.titlePublicOrDisplayName.titleVariant
            )

            const labelString = this.makeTabLabelString(title, attribution)

            return { column, title, attribution, labelString }
        })

        // Indicators that would render the same tab, apart from their
        // date range, share one tab that spans all of their date ranges
        const tabs = Object.values(
            _.groupBy(columnTabs, ({ column, labelString }) =>
                makeTabMergeKey(labelString, column)
            )
        ).map((tabsToMerge) => {
            const [firstTab] = tabsToMerge
            return {
                ...firstTab,
                timespan: mergeTimespans(
                    tabsToMerge.map(({ column }) => column.def.timespan)
                ),
            }
        })

        const labelCounts = _.countBy(tabs, (tab) => tab.labelString)

        return tabs.map(
            ({ column, title, attribution, timespan, labelString }) => {
                if (labelCounts[labelString] > 1) {
                    const disambiguator = [
                        column.display?.name,
                        column.nonEmptyName,
                    ].find((name) => name && name !== title)
                    attribution = joinTitleFragments(disambiguator, attribution)
                }

                return {
                    column,
                    title,
                    attribution,
                    timespan,
                    label: {
                        key: column.slug,
                        element: this.makeTabLabelElement(title, attribution),
                    },
                }
            }
        )
    }

    @computed private get tabLabels(): TabItem[] {
        return this.tabs.map(({ label }) => label)
    }

    @computed private get tabLabelWidths(): number[] {
        return this.tabs.map(({ title, attribution }) =>
            measureTabWidth(title, attribution)
        )
    }

    private renderSource({
        column,
        title,
        timespan,
    }: {
        column: CoreColumn
        title?: string
        timespan?: string
    }): React.ReactElement {
        return (
            <Source
                title={title}
                column={column}
                timespan={timespan}
                editBaseUrl={this.editBaseUrl}
                isEmbeddedInADataPage={
                    this.manager.isEmbeddedInADataPage ?? false
                }
                openLinksInNewTab={this.manager.isInIFrame}
            />
        )
    }

    private renderTabs(): React.ReactElement {
        // Display horizontally scrolling tabs on mobile
        if (this.manager.isNarrow) {
            return (
                <Tabs
                    className="sources-modal-tabs"
                    items={this.tabLabels}
                    selectedKey={this.activeTabKey}
                    onChange={this.setActiveTabKey}
                    variant="scroll"
                />
            )
        }

        // Show all tabs if there are 4 or fewer
        if (this.tabs.length <= 4) {
            return (
                <Tabs
                    className="sources-modal-tabs"
                    items={this.tabLabels}
                    selectedKey={this.activeTabKey}
                    onChange={this.setActiveTabKey}
                    variant="scroll"
                />
            )
        }

        // Find the subset of tabs that fit into a single line
        const getVisibleLabels = (labels: TabItem[]): TabItem[] => {
            // Maximum width available for tabs
            const maxWidth = Math.min(
                MAX_CONTENT_WIDTH,
                this.modalBounds.width - 2 * this.modalPadding
            )

            // Hardcoded width of the "More" button
            const moreButtonWidth = 74

            const visibleLabels: TabItem[] = []
            let currentWidth = moreButtonWidth
            for (const [label, labelWidth] of R.zip(
                labels,
                this.tabLabelWidths
            )) {
                currentWidth += labelWidth + TAB_GAP
                if (currentWidth > maxWidth) break
                visibleLabels.push(label)
            }

            return visibleLabels
        }

        const visibleLabels = getVisibleLabels(this.tabLabels)

        // No need for a dropdown if all tabs are visible
        if (visibleLabels.length === this.tabLabels.length) {
            return (
                <Tabs
                    className="sources-modal-tabs"
                    items={this.tabLabels}
                    selectedKey={this.activeTabKey}
                    onChange={this.setActiveTabKey}
                    variant="scroll"
                />
            )
        }

        // Ensure at least 3 tabs are visible
        const numVisibleTabs = Math.max(3, visibleLabels.length)

        return (
            <TabsWithDropdown
                className="sources-modal-tabs"
                items={this.tabLabels}
                selectedKey={this.activeTabKey}
                onChange={this.setActiveTabKey}
                numVisibleTabs={numVisibleTabs}
                portalContainer={this.container.current ?? undefined}
            />
        )
    }

    private renderMultipleSources(): React.ReactElement {
        const activeTab = this.tabs.find(
            (tab) => tab.label.key === this.activeTabKey
        )

        return (
            <>
                <p className="note-multiple-indicators">
                    This chart is composed of multiple indicators. Select an
                    indicator for more information.
                </p>
                {this.renderTabs()}
                {activeTab && this.renderSource(activeTab)}
            </>
        )
    }

    private renderNoSources(): React.ReactElement {
        return (
            <p className="note-no-sources">
                No source information is available for the data shown in this
                chart.
            </p>
        )
    }

    private renderModalContent(): React.ReactElement | null {
        // Charts fed with external data (e.g. via GrapherLoader.fromCsv) may
        // have no columns with source information at all
        if (this.tabs.length === 0) return this.renderNoSources()
        return this.tabs.length === 1
            ? this.renderSource({
                  column: this.tabs[0].column,
                  timespan: this.tabs[0].timespan,
              })
            : this.renderMultipleSources()
    }

    @action.bound private onDismiss(): void {
        this.manager.activeModal = undefined
    }

    override render(): React.ReactElement {
        return (
            <Modal
                ariaLabel="Sources"
                grapherRef={this.manager.base}
                bounds={this.modalBounds}
                isHeightFixed={true}
                onDismiss={this.onDismiss}
            >
                <div className="sources-modal-content" ref={this.container}>
                    {this.showStickyHeader ? (
                        <OverlayHeader title="" onDismiss={this.onDismiss} />
                    ) : (
                        <CloseButton
                            className="close-button--top-right"
                            onClick={this.onDismiss}
                        />
                    )}
                    <div
                        className={cx("scrollable", {
                            "scrollable--pad-top": !this.showStickyHeader,
                        })}
                    >
                        <div className="centered">
                            {this.manager.isReady ? (
                                this.renderModalContent()
                            ) : (
                                <LoadingIndicator />
                            )}
                        </div>
                    </div>
                </div>
            </Modal>
        )
    }
}

interface SourceProps {
    column: CoreColumn
    title?: string
    timespan?: string
    editBaseUrl?: string
    isEmbeddedInADataPage?: boolean
    openLinksInNewTab?: boolean
}

@observer
export class Source extends React.Component<SourceProps> {
    constructor(props: SourceProps) {
        super(props)
        makeObservable(this)
    }

    @computed get column(): CoreColumn {
        return this.props.column
    }

    @computed get def(): OwidColumnDef & { source?: OwidSource } {
        return { ...this.column.def, source: this.column.source }
    }

    @computed private get citations(): { short: string; long: string } {
        return getIndicatorCitations({
            indicatorTitle: this.titleWithFragments,
            origins: this.def.origins ?? [],
            source: this.source,
            attributions: getAttributionFragmentsFromVariable(this.def),
            attributionShort: getAttributionShortFromVariable(this.def),
            titleVariant: this.def.presentation?.titleVariant,
            owidProcessingLevel: this.def.owidProcessingLevel,
        })
    }

    @computed private get source(): OwidSource {
        return this.def.source ?? {}
    }

    @computed private get titleWithFragments(): IndicatorTitleWithFragments {
        return this.column.titlePublicOrDisplayName
    }

    @computed private get title(): string {
        return this.props.title ?? this.titleWithFragments.title
    }

    @computed private get editUrl(): string | undefined {
        if (!this.props.editBaseUrl) return undefined

        // point user directly to the variable edit page if possible
        if (this.def.owidVariableId) {
            return `${this.props.editBaseUrl}/variables/${this.def.owidVariableId}`
        }

        // if that's not possible, point user to the dataset edit page
        if (this.def.datasetId) {
            return `${this.props.editBaseUrl}/datasets/${this.def.datasetId}`
        }

        // we can't link to an edit page for explorers that define the FASTT in TSV
        return undefined
    }

    @computed get attributions(): string | undefined {
        const attributionFragments = getAttributionFragmentsFromVariable(
            this.def
        )
        if (attributionFragments.length === 0) return undefined
        return formatAttributions(attributionFragments)
    }

    @computed get lastUpdated(): string | undefined {
        return getLastUpdatedFromVariable(this.def)
    }

    @computed get nextUpdate(): string | undefined {
        return getNextUpdateFromVariable(this.def)
    }

    @computed get unit(): string | undefined {
        return this.column.unit
    }

    @computed private get datapageHasFAQSection(): boolean {
        const faqCount = this.def.presentation?.faqs?.length ?? 0
        return !!this.props.isEmbeddedInADataPage && faqCount > 0
    }

    @computed private get showDescriptions(): boolean {
        return (
            !!this.def.descriptionKey ||
            !!this.def.descriptionFromProducer ||
            !!this.source.additionalInfo
        )
    }

    @computed private get sourcesForDisplay(): DisplaySource[] {
        return prepareSourcesForDisplay(this.def)
    }

    @computed protected get sourcesSectionHeading(): string {
        return "The data of this indicator is based on the following sources:"
    }

    @computed private get hideSourcesForDisplay(): boolean {
        // the "Continent" variable curated by OWID is used in many charts but doesn't come with useful source information.
        // that's why we hide the sources section for this indicator for now, but we might decide to show it in the future.
        return (
            !!this.def.owidVariableId &&
            isContinentsVariableId(this.def.owidVariableId)
        )
    }

    @computed private get descriptionBelowTitle(): string | undefined {
        return this.def.descriptionShort || this.def.description
    }

    protected renderTitle(): React.ReactElement {
        return (
            <h2>
                <span className="title">{this.title}</span>{" "}
                {(this.titleWithFragments.attributionShort ||
                    this.titleWithFragments.titleVariant) && (
                    <>
                        <span className="title-fragments">
                            {joinTitleFragments(
                                this.titleWithFragments.attributionShort,
                                this.titleWithFragments.titleVariant
                            )}
                        </span>{" "}
                    </>
                )}
                {this.editUrl && (
                    <a
                        href={this.editUrl}
                        {...openLinkInNewTabAttrs(this.props.openLinksInNewTab)}
                    >
                        <FontAwesomeIcon icon={faPencilAlt} />
                    </a>
                )}
            </h2>
        )
    }

    override render(): React.ReactElement {
        return (
            <div className="source">
                {this.renderTitle()}
                {this.descriptionBelowTitle && (
                    <div className="description-below-title">
                        <SimpleMarkdownText
                            text={this.descriptionBelowTitle}
                            openLinksInNewTab={this.props.openLinksInNewTab}
                        />
                    </div>
                )}
                <SourcesKeyDataTable
                    attribution={this.attributions}
                    owidProcessingLevel={this.def.owidProcessingLevel}
                    dateRange={this.props.timespan ?? this.def.timespan}
                    lastUpdated={this.lastUpdated}
                    nextUpdate={this.nextUpdate}
                    unit={this.unit}
                    link={this.source.link}
                    unitConversionFactor={this.column.unitConversionFactor}
                    isEmbeddedInADataPage={this.props.isEmbeddedInADataPage}
                    openLinksInNewTab={this.props.openLinksInNewTab}
                />
                {this.showDescriptions && (
                    <SourcesDescriptions
                        descriptionShort={this.def.descriptionShort}
                        descriptionKey={this.def.descriptionKey}
                        hasFaqEntries={this.datapageHasFAQSection}
                        descriptionFromProducer={
                            this.def.descriptionFromProducer
                        }
                        attributionShort={getAttributionShortFromVariable(
                            this.def
                        )}
                        additionalInfo={this.source.additionalInfo}
                        isEmbeddedInADataPage={this.props.isEmbeddedInADataPage}
                        openLinksInNewTab={this.props.openLinksInNewTab}
                    />
                )}
                {!this.hideSourcesForDisplay &&
                    this.sourcesForDisplay &&
                    this.sourcesForDisplay.length > 0 && (
                        <>
                            <h3 className="heading">
                                {this.sourcesSectionHeading}
                            </h3>
                            <IndicatorSources
                                sources={this.sourcesForDisplay}
                                isEmbeddedInADataPage={
                                    this.props.isEmbeddedInADataPage
                                }
                                openLinksInNewTab={this.props.openLinksInNewTab}
                            />
                        </>
                    )}
                <h3 className="heading heading--tight">
                    How we process data at Our World in Data:
                </h3>
                <IndicatorProcessing
                    descriptionProcessing={this.def.descriptionProcessing}
                    openLinksInNewTab={this.props.openLinksInNewTab}
                />
                <h3 className="heading heading--tight">
                    How to cite this data:
                </h3>
                <DataCitation
                    citationShort={this.citations.short}
                    citationLong={this.citations.long}
                />
            </div>
        )
    }
}

const measureTabWidth = (label: string, secondary?: string): number => {
    const getWidth = (text: string) =>
        Bounds.forText(text, { fontSize: TAB_FONT_SIZE }).width

    const labelWidth = getWidth(label)
    const secondaryTextWidth = secondary
        ? getWidth(secondary) + TAB_TITLE_SPACING
        : 0
    const padding = 2 * TAB_PADDING
    const borderWidth = 2

    return labelWidth + secondaryTextWidth + padding + borderWidth
}

/** Key shared by indicators whose tabs differ in nothing but a parseable date range */
const makeTabMergeKey = (labelString: string, column: CoreColumn): string => {
    const { timespan } = column.def
    return JSON.stringify([
        labelString,
        getRenderedMetadata(column),
        parseTimespan(timespan ?? "") ? undefined : timespan,
    ])
}

/** Everything a source tab shows about an indicator, apart from its title and date range */
const getRenderedMetadata = (column: CoreColumn): unknown => {
    const def: OwidColumnDef = column.def
    return {
        description: def.description,
        descriptionShort: def.descriptionShort,
        descriptionKey: def.descriptionKey,
        descriptionFromProducer: def.descriptionFromProducer,
        descriptionProcessing: def.descriptionProcessing,
        owidProcessingLevel: def.owidProcessingLevel,
        presentation: def.presentation,
        origins: def.origins,
        source: column.source,
        lastUpdated: getLastUpdatedFromVariable(def),
        updatePeriodDays: def.updatePeriodDays,
        unit: column.unit,
        unitConversionFactor: column.unitConversionFactor,
    }
}

const mergeTimespans = (
    timespans: (string | undefined)[]
): string | undefined => {
    const years = excludeUndefined(
        timespans.map((timespan) => parseTimespan(timespan ?? ""))
    )
    if (timespans.length === 1 || years.length < timespans.length)
        return timespans[0]
    const firstYear = _.min(years.map((y) => y.firstYear))
    const lastYear = _.max(years.map((y) => y.lastYear))
    return `${firstYear}-${lastYear}`
}
