import * as _ from "lodash-es"
import * as React from "react"
import { getRegionByName, checkIsCountry } from "@ourworldindata/utils"
import { computed, action, observable, makeObservable } from "mobx"
import { observer } from "mobx-react"
import cx from "clsx"
import {
    EntitySelectionMode,
    MissingDataStrategy,
    PeerCountryStrategy,
    EntityName,
    SeriesName,
} from "@ourworldindata/types"
import {
    GrapherState,
    selectPeers,
    prepareEntitiesForPeerSelection,
} from "@ourworldindata/grapher"
import {
    getAvailablePresets,
    sortEntitiesByLastValue,
} from "./EntityPresets.js"
import {
    ColorBox,
    SelectField,
    Section,
    FieldsRow,
    BindString,
} from "./Forms.js"
import {
    faDice,
    faLink,
    faMinus,
    faTimes,
    faTrash,
    faUnlink,
} from "@fortawesome/free-solid-svg-icons"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { ConfigEditor } from "./ConfigEditor.js"
import { SortableList } from "./SortableList.js"

interface EntityListItemProps extends React.HTMLProps<HTMLDivElement> {
    editor: ConfigEditor
    entityName: EntityName
    isValid?: boolean
    onRemove?: () => void
    isDndEnabled: boolean
}

interface SeriesListItemProps extends React.HTMLProps<HTMLDivElement> {
    seriesName: SeriesName
    isValid?: boolean
    onRemove?: () => void
}

@observer
class EntityListItem extends React.Component<EntityListItemProps> {
    isChoosingColor: boolean = false

    constructor(props: EntityListItemProps) {
        super(props)

        makeObservable(this, {
            isChoosingColor: observable.ref,
        })
    }

    @computed get table() {
        return this.props.editor.grapherState.table
    }

    @computed get color() {
        return this.table.getColorForEntityName(this.props.entityName)
    }

    @action.bound onColor(color: string | undefined) {
        const { grapherState } = this.props.editor
        grapherState.selectedEntityColors[this.props.entityName] = color
        grapherState.legacyConfigAsAuthored.selectedEntityColors = {
            ...grapherState.legacyConfigAsAuthored.selectedEntityColors,
            [this.props.entityName]: color,
        }
        void this.props.editor.reloadGrapherData()

        this.props.editor.grapherState.seriesColorMap?.clear()
    }

    @action.bound onRemove() {
        this.props.onRemove?.()
    }

    override render() {
        const { props, color } = this
        const { entityName, editor, isValid } = props
        const rest = _.omit(props, [
            "entityName",
            "isValid",
            "onRemove",
            "editor",
        ])
        const className = cx("list-group-item", "EditableListItem", {
            invalid: isValid === false,
        })
        const annotation = isValid === false ? "(not plotted)" : ""

        return (
            <div className={className} key={entityName} {...rest}>
                <div>
                    {props.isDndEnabled && <SortableList.DragHandle />}
                    <ColorBox
                        color={color}
                        onColor={this.onColor}
                        palette={
                            editor.grapherState.isLineChart
                                ? "chartLines"
                                : "chart"
                        }
                    />
                    {entityName} {annotation}
                </div>
                <div className="clickable" onClick={this.onRemove}>
                    <FontAwesomeIcon icon={faTimes} />
                </div>
            </div>
        )
    }
}

@observer
class SeriesListItem extends React.Component<SeriesListItemProps> {
    constructor(props: SeriesListItemProps) {
        super(props)
        makeObservable(this)
    }

    @action.bound onRemove() {
        this.props.onRemove?.()
    }

    override render() {
        const { props } = this
        const { seriesName, isValid } = props
        const rest = _.omit(props, ["seriesName", "isValid", "onRemove"])

        const className = cx("ListItem", "list-group-item", {
            invalid: !isValid,
        })
        const annotation = !isValid ? "(not plotted)" : ""

        return (
            <div className={className} key={seriesName} {...rest}>
                <div>
                    {seriesName} {annotation}
                </div>
                <div className="clickable" onClick={this.onRemove}>
                    <FontAwesomeIcon icon={faTimes} />
                </div>
            </div>
        )
    }
}

@observer
class QuickAddSection extends React.Component<{
    editor: ConfigEditor
}> {
    @computed get grapherState() {
        return this.props.editor.grapherState
    }

    @computed get availablePresets() {
        return getAvailablePresets(this.grapherState.availableEntityNames)
    }

    @action.bound onSelectPreset(entities: EntityName[]) {
        const { grapherState } = this
        const dataColumn = grapherState.table.get(grapherState.yColumnSlug)
        const sortedEntities = sortEntitiesByLastValue(entities, dataColumn)
        grapherState.selection.setSelectedEntities(sortedEntities)
    }

    @action.bound async onSetDataRange() {
        const { grapherState } = this

        const additionalDataLoaderFn = grapherState.additionalDataLoaderFn
        if (!additionalDataLoaderFn) return

        const targetCount =
            grapherState.isDiscreteBar || grapherState.isStackedDiscreteBar
                ? 12
                : 6

        const availableEntities = prepareEntitiesForPeerSelection(grapherState)
        const entities = await selectPeers({
            peerCountryStrategy: PeerCountryStrategy.DataRange,
            availableEntities,
            dataColumn: grapherState.table.get(grapherState.yColumnSlug),
            endTime: grapherState.endTime,
            isSingleTimeChart: grapherState.isSingleTimeSelectionActive,
            additionalDataLoaderFn,
            targetCount,
            randomize: true,
        })
        grapherState.selection.setSelectedEntities(entities)
    }

    @computed private get shouldShow() {
        // Presets don't make sense for single entity selection
        const isSingleEntityMode =
            this.grapherState.addCountryMode ===
            EntitySelectionMode.SingleEntity

        // No need for presets if the chart type typically has an empty selection
        const isChartTypeThatShowsAllEntities =
            this.grapherState.isScatter || this.grapherState.isMarimekko

        if (isSingleEntityMode || isChartTypeThatShowsAllEntities) return false

        // Check if there's at least one preset to show
        return (
            this.availablePresets.length > 0 || this.shouldShowDataRangeButton
        )
    }

    @computed private get shouldShowDataRangeButton() {
        return shouldShowDataRangeButton(this.grapherState)
    }

    override render() {
        if (!this.shouldShow) return null

        return (
            <div className="QuickAddSection">
                <span className="quick-add-label">
                    Presets{" "}
                    <span className="quick-add-hint">(replaces selection)</span>
                    :
                </span>
                <div className="quick-add-buttons">
                    {this.availablePresets.map(({ preset, entities }) => (
                        <button
                            key={preset.id}
                            className="btn btn-outline-secondary"
                            onClick={() => this.onSelectPreset(entities)}
                            title={`Replace current selection with ${preset.description}`}
                        >
                            {preset.label}
                        </button>
                    ))}
                    {this.shouldShowDataRangeButton && (
                        <button
                            className="btn btn-outline-secondary"
                            onClick={this.onSetDataRange}
                            title="Replace current selection with countries representing the data range. Click multiple times for different results."
                        >
                            <FontAwesomeIcon icon={faDice} /> Data range
                        </button>
                    )}
                </div>
            </div>
        )
    }
}

@observer
class AddPeersSection extends React.Component<{
    editor: ConfigEditor
}> {
    chosenTargetCountry: EntityName | undefined = undefined

    constructor(props: { editor: ConfigEditor }) {
        super(props)
        makeObservable(this, { chosenTargetCountry: observable.ref })
    }

    @computed get grapherState() {
        return this.props.editor.grapherState
    }

    /** All selected entities that are countries (not aggregates) */
    @computed get selectedCountries(): EntityName[] {
        const { selection } = this.grapherState
        return selection.selectedEntityNames.filter((entityName) => {
            const region = getRegionByName(entityName)
            return region && checkIsCountry(region)
        })
    }

    /** The country to use as target for peer selection */
    @computed get effectiveTargetCountry(): EntityName | undefined {
        const { selectedCountries, chosenTargetCountry } = this
        if (selectedCountries.length === 0) return undefined

        // Use the chosen target country if it's still in the selection
        if (
            chosenTargetCountry &&
            selectedCountries.includes(chosenTargetCountry)
        ) {
            return chosenTargetCountry
        }

        // Otherwise, just use the first selected country
        return selectedCountries[0]
    }

    @computed get availableEntities(): EntityName[] {
        return this.grapherState.availableEntityNames
    }

    private async getParentRegionPeersForCountry(
        targetCountry: EntityName
    ): Promise<EntityName[]> {
        const availableEntities = prepareEntitiesForPeerSelection(
            this.grapherState
        )
        return selectPeers({
            peerCountryStrategy: PeerCountryStrategy.ParentRegions,
            targetEntity: targetCountry,
            availableEntities,
        })
    }

    @action.bound onTargetCountryChange(entityName: EntityName) {
        this.chosenTargetCountry = entityName
    }

    @action.bound async onAddParentRegionPeers() {
        if (!this.effectiveTargetCountry) return

        const peers = await this.getParentRegionPeersForCountry(
            this.effectiveTargetCountry
        )

        this.grapherState.selection.addToSelection(peers)
    }

    @action.bound async onAddGdpPerCapitaPeers() {
        if (!this.effectiveTargetCountry) return

        const availableEntities = prepareEntitiesForPeerSelection(
            this.grapherState
        )
        const peers = await selectPeers({
            peerCountryStrategy: PeerCountryStrategy.GdpPerCapita,
            targetEntity: this.effectiveTargetCountry,
            availableEntities,
            additionalDataLoaderFn: this.grapherState.additionalDataLoaderFn,
        })

        this.grapherState.selection.addToSelection(peers)
    }

    @action.bound async onAddPopulationPeers() {
        if (!this.effectiveTargetCountry) return

        const availableEntities = prepareEntitiesForPeerSelection(
            this.grapherState
        )
        const peers = await selectPeers({
            peerCountryStrategy: PeerCountryStrategy.Population,
            targetEntity: this.effectiveTargetCountry,
            availableEntities,
            additionalDataLoaderFn: this.grapherState.additionalDataLoaderFn,
        })

        this.grapherState.selection.addToSelection(peers)
    }

    @action.bound async onAddNeighborsPeers() {
        if (!this.effectiveTargetCountry) return

        const availableEntities = prepareEntitiesForPeerSelection(
            this.grapherState
        )
        const peers = await selectPeers({
            peerCountryStrategy: PeerCountryStrategy.Neighbors,
            targetEntity: this.effectiveTargetCountry,
            availableEntities,
            additionalDataLoaderFn: this.grapherState.additionalDataLoaderFn,
        })

        this.grapherState.selection.addToSelection(peers)
    }

    @action.bound async onAddDataRangePeers() {
        if (!this.effectiveTargetCountry) return

        const { grapherState } = this
        const peers = await selectPeers({
            peerCountryStrategy: PeerCountryStrategy.DataRange,
            targetEntity: this.effectiveTargetCountry,
            availableEntities: prepareEntitiesForPeerSelection(grapherState),
            dataColumn: grapherState.table.get(grapherState.yColumnSlug),
            endTime: grapherState.endTime,
            isSingleTimeChart: grapherState.isSingleTimeSelectionActive,
            additionalDataLoaderFn: grapherState.additionalDataLoaderFn,
            randomize: false,
        })

        this.grapherState.selection.addToSelection(peers)
    }

    @computed private get shouldShowDataRangeButton(): boolean {
        return shouldShowDataRangeButton(this.grapherState)
    }

    @computed private get shouldShow() {
        const isSingleEntityMode =
            this.grapherState.addCountryMode ===
            EntitySelectionMode.SingleEntity

        return this.effectiveTargetCountry && !isSingleEntityMode
    }

    override render() {
        const { effectiveTargetCountry, selectedCountries } = this

        if (!this.shouldShow) return null

        return (
            <div className="AddPeersSection">
                <div className="add-peers-header">
                    Add peers for{" "}
                    {selectedCountries.length > 1 ? (
                        <select
                            className="form-select form-select-sm add-peers-country-select"
                            value={effectiveTargetCountry}
                            onChange={(e) =>
                                this.onTargetCountryChange(e.target.value)
                            }
                        >
                            {selectedCountries.map((country) => (
                                <option key={country} value={country}>
                                    {country}
                                </option>
                            ))}
                        </select>
                    ) : (
                        <strong>{effectiveTargetCountry}</strong>
                    )}
                    :
                </div>
                <div className="add-peers-buttons">
                    <button
                        className="btn btn-outline-secondary"
                        onClick={this.onAddParentRegionPeers}
                    >
                        + Parent regions
                    </button>
                    <button
                        className="btn btn-outline-secondary"
                        onClick={this.onAddGdpPerCapitaPeers}
                    >
                        + Similar by GDP
                    </button>
                    <button
                        className="btn btn-outline-secondary"
                        onClick={this.onAddPopulationPeers}
                    >
                        + Similar by population
                    </button>
                    <button
                        className="btn btn-outline-secondary"
                        onClick={this.onAddNeighborsPeers}
                    >
                        + Neighbors
                    </button>
                    {this.shouldShowDataRangeButton && (
                        <button
                            className="btn btn-outline-secondary"
                            onClick={this.onAddDataRangePeers}
                        >
                            + Data range
                        </button>
                    )}
                </div>
            </div>
        )
    }
}

@observer
export class EntitySelectionSection extends React.Component<{
    editor: ConfigEditor
}> {
    dragKey: EntityName | undefined = undefined

    constructor(props: { editor: ConfigEditor }) {
        super(props)

        makeObservable(this, {
            dragKey: observable.ref,
        })
    }

    @computed get editor() {
        return this.props.editor
    }

    @computed get liveSelection() {
        return this.editor.originalGrapherConfig.selectedEntityNames ?? []
    }

    @computed get isSelectionDifferentFromLive() {
        const { liveSelection } = this
        const currentSelection =
            this.editor.grapherState.selection
                .selectedEntityNamesIncludingUnavailable
        return !_.isEqual(liveSelection, currentSelection)
    }

    @action.bound onAddKey(entityName: EntityName) {
        this.editor.grapherState.selection.selectEntity(entityName)
        this.editor.removeInvalidFocusedSeriesNames()
    }

    @action.bound onRemoveKey(entityName: EntityName) {
        this.editor.grapherState.selection.deselectEntity(entityName)
        this.editor.removeInvalidFocusedSeriesNames()
    }

    @action.bound onRemoveInvalidSelectedEntities() {
        this.editor.removeInvalidSelectedEntityNames()
        this.editor.removeInvalidFocusedSeriesNames()
    }

    @action.bound onClearSelection() {
        this.editor.grapherState.selection.clearSelection()
    }

    @action.bound onResetToLive() {
        this.editor.grapherState.selection.setSelectedEntities(
            this.liveSelection
        )
    }

    @action.bound onDragEnd(items: { entityName: EntityName }[]) {
        const { selection } = this.editor.grapherState

        const newSelection = items.map((item) => item.entityName)
        selection.setSelectedEntities(newSelection)
    }

    @action.bound setEntitySelectionToParentValue() {
        const { grapherState, baseConfig } = this.editor
        if (!baseConfig || !baseConfig.selectedEntityNames) return
        grapherState.selection.setSelectedEntities(
            baseConfig.selectedEntityNames
        )
        this.editor.removeInvalidFocusedSeriesNames()
    }

    override render() {
        const { editor } = this
        const { grapherState } = editor
        const { selection } = grapherState
        const selectedEntityNames =
            selection.selectedEntityNamesIncludingUnavailable

        const listItems = selectedEntityNames.map((entityName) => ({
            id: entityName,
            entityName,
        }))
        type SortableListItemType = (typeof listItems)[number]

        const isDndEnabled = listItems.length > 1

        const invalidSelectedEntityNames = new Set(
            editor.invalidSelectedEntityNames
        )

        const unselectedEntityNames = _.difference(
            grapherState.availableEntityNames,
            selectedEntityNames
        ).sort()

        const isEntitySelectionInherited = editor.isPropertyInherited(
            "selectedEntityNames"
        )

        return (
            <Section name="Data to show">
                <FieldsRow>
                    <SelectField
                        onValue={this.onAddKey}
                        value="Select data"
                        options={["Select data"]
                            .concat(unselectedEntityNames)
                            .map((key) => ({ value: key }))}
                    />
                    {editor.canPropertyBeInherited("selectedEntityNames") && (
                        <button
                            className="btn btn-outline-secondary"
                            type="button"
                            style={{ maxWidth: "min-content" }}
                            title="Reset to parent selection"
                            onClick={this.setEntitySelectionToParentValue}
                            disabled={isEntitySelectionInherited}
                        >
                            <FontAwesomeIcon
                                icon={
                                    isEntitySelectionInherited
                                        ? faLink
                                        : faUnlink
                                }
                            />
                        </button>
                    )}
                </FieldsRow>
                <QuickAddSection editor={editor} />
                <SortableList<SortableListItemType>
                    items={listItems}
                    onChange={this.onDragEnd}
                    isDndEnabled={isDndEnabled}
                    renderItem={(item) => (
                        <SortableList.Item id={item.id}>
                            <EntityListItem
                                editor={editor}
                                entityName={item.entityName}
                                onRemove={() =>
                                    this.onRemoveKey(item.entityName)
                                }
                                isDndEnabled={isDndEnabled}
                                isValid={
                                    !invalidSelectedEntityNames.has(
                                        item.entityName
                                    )
                                }
                            />
                        </SortableList.Item>
                    )}
                />
                {invalidSelectedEntityNames.size > 0 && (
                    <div className="alert alert-warning InvalidSelectionWarning">
                        These selected entities aren't in the chart's data and
                        won't be plotted:{" "}
                        {[...invalidSelectedEntityNames].join(", ")}.{" "}
                        <button
                            className="InvalidSelectionWarning__remove"
                            type="button"
                            onClick={this.onRemoveInvalidSelectedEntities}
                        >
                            Remove
                        </button>
                    </div>
                )}
                <AddPeersSection editor={editor} />
                <div className="SelectionResetButtons">
                    {this.liveSelection.length > 0 &&
                        this.isSelectionDifferentFromLive && (
                            <button
                                className="btn btn-secondary"
                                onClick={this.onResetToLive}
                                title="Reset to the published selection"
                            >
                                Reset to live
                            </button>
                        )}
                    {selection.selectedEntityNamesIncludingUnavailable.length >
                        0 && (
                        <button
                            className="btn btn-secondary"
                            onClick={this.onClearSelection}
                            title="Clear current selection"
                        >
                            Clear
                        </button>
                    )}
                </div>
                {isEntitySelectionInherited && (
                    <p style={{ marginTop: "0.5em" }}>
                        <i>
                            The entity selection is currently inherited from the
                            parent indicator.
                        </i>
                    </p>
                )}
            </Section>
        )
    }
}

@observer
export class FocusSection extends React.Component<{
    editor: ConfigEditor
}> {
    constructor(props: { editor: ConfigEditor }) {
        super(props)
        makeObservable(this)
    }

    @computed get editor() {
        return this.props.editor
    }

    @action.bound addToFocusedSeries(seriesName: SeriesName) {
        this.editor.grapherState.focusArray.add(seriesName)
    }

    @action.bound removeFromFocusedSeries(seriesName: SeriesName) {
        this.editor.grapherState.focusArray.remove(seriesName)
    }

    @action.bound setFocusedSeriesNamesToParentValue() {
        const { grapherState, baseConfig } = this.editor
        if (!baseConfig || !baseConfig.focusedSeriesNames) return
        grapherState.focusArray.clearAllAndAdd(...baseConfig.focusedSeriesNames)
        this.editor.removeInvalidFocusedSeriesNames()
    }

    override render() {
        const { editor } = this
        const { grapherState } = editor

        const isFocusInherited =
            editor.isPropertyInherited("focusedSeriesNames")

        const focusedSeriesNameSet = grapherState.focusArray.seriesNameSet
        const focusedSeriesNames = grapherState.focusArray.seriesNames

        const seriesNameSet = new Set(grapherState.focusableSeriesNames)
        const availableSeriesNameSet =
            seriesNameSet.difference(focusedSeriesNameSet)

        // Focusing only makes sense for two or more plotted series
        if (focusedSeriesNameSet.size === 0 && availableSeriesNameSet.size < 2)
            return null

        const availableSeriesNames: SeriesName[] = Array.from(
            availableSeriesNameSet
        ).sort()

        const invalidFocusedSeriesNames = new Set(
            grapherState.invalidFocusedSeriesNames
        )

        return (
            <Section name="Data to highlight">
                <FieldsRow>
                    <SelectField
                        onValue={this.addToFocusedSeries}
                        value="Select data"
                        options={["Select data"]
                            .concat(availableSeriesNames)
                            .map((key) => ({ value: key }))}
                    />
                    {editor.canPropertyBeInherited("focusedSeriesNames") && (
                        <button
                            className="btn btn-outline-secondary"
                            type="button"
                            style={{ maxWidth: "min-content" }}
                            title="Reset to parent focus"
                            onClick={this.setFocusedSeriesNamesToParentValue}
                            disabled={isFocusInherited}
                        >
                            <FontAwesomeIcon
                                icon={isFocusInherited ? faLink : faUnlink}
                            />
                        </button>
                    )}
                </FieldsRow>
                {focusedSeriesNames.map((seriesName) => (
                    <SeriesListItem
                        key={seriesName}
                        seriesName={seriesName}
                        isValid={!invalidFocusedSeriesNames.has(seriesName)}
                        onRemove={() =>
                            this.removeFromFocusedSeries(seriesName)
                        }
                    />
                ))}
            </Section>
        )
    }
}

@observer
class MissingDataSection extends React.Component<{ editor: ConfigEditor }> {
    constructor(props: { editor: ConfigEditor }) {
        super(props)
        makeObservable(this)
    }

    @computed get grapherState() {
        return this.props.editor.grapherState
    }

    get missingDataStrategyOptions(): {
        value: MissingDataStrategy
        label: string
    }[] {
        const missingDataStrategyLabels = {
            [MissingDataStrategy.auto]: "Automatic",
            [MissingDataStrategy.hide]: "Hide entities with missing data",
            [MissingDataStrategy.show]: "Show entities with missing data",
        }

        return Object.values(MissingDataStrategy).map((strategy) => {
            return {
                value: strategy,
                label: missingDataStrategyLabels[strategy],
            }
        })
    }

    @action.bound onSelectMissingDataStrategy(value: string | undefined) {
        this.grapherState.missingDataStrategy = value as MissingDataStrategy
    }

    override render() {
        const { grapherState } = this

        return (
            <Section name="Missing data">
                <SelectField
                    label="Missing data strategy (for when one or more variables are missing for an entity)"
                    value={grapherState.missingDataStrategy}
                    options={this.missingDataStrategyOptions}
                    onValue={this.onSelectMissingDataStrategy}
                />
            </Section>
        )
    }
}

@observer
class PeerCountrySection extends React.Component<{ editor: ConfigEditor }> {
    constructor(props: { editor: ConfigEditor }) {
        super(props)
        makeObservable(this)
    }

    private readonly peerCountryStrategyLabels: {
        [key in PeerCountryStrategy]: string
    } = {
        [PeerCountryStrategy.ParentRegions]: "Continent, income group & World",
        [PeerCountryStrategy.GdpPerCapita]:
            "Countries with similar GDP per capita",
        [PeerCountryStrategy.Population]: "Countries with similar population",
        [PeerCountryStrategy.DataRange]:
            "Countries that represent the data range",
        [PeerCountryStrategy.DefaultSelection]: "Default selection",
        [PeerCountryStrategy.Neighbors]: "Neighboring countries",
        [PeerCountryStrategy.None]: "No peer countries (useful in search)",
    }

    @computed get grapherState() {
        return this.props.editor.grapherState
    }

    get peerCountryStrategyOptions(): {
        value: PeerCountryStrategy | undefined
        label: string
    }[] {
        const options = Object.values(PeerCountryStrategy).map((strategy) => ({
            value: strategy,
            label: this.peerCountryStrategyLabels[strategy],
        }))

        return [{ value: undefined, label: "Unset" }, ...options]
    }

    @action.bound onSelectPeerCountryStrategy(value: string | undefined) {
        this.grapherState.peerCountryStrategy = value
            ? (value as PeerCountryStrategy)
            : undefined
    }

    override render() {
        const { grapherState } = this

        return (
            <Section name="Peer countries">
                <p className="form-section-desc">
                    Defines how comparison countries are selected when peer
                    countries are enabled in a gdoc chart component. In search,
                    peers are shown when a user focuses on a single country.
                </p>
                <SelectField
                    label="Peer country strategy"
                    value={grapherState.peerCountryStrategy ?? ""}
                    options={this.peerCountryStrategyOptions.map((opt) => ({
                        value: opt.value ?? "",
                        label: opt.label,
                    }))}
                    onValue={this.onSelectPeerCountryStrategy}
                />
            </Section>
        )
    }
}

@observer
class EntityFilterSection extends React.Component<{ editor: ConfigEditor }> {
    constructor(props: { editor: ConfigEditor }) {
        super(props)
        makeObservable(this)
    }

    @computed private get editor(): ConfigEditor {
        return this.props.editor
    }

    @computed private get grapherState(): GrapherState {
        return this.editor.grapherState
    }

    @computed private get includedEntityNames(): EntityName[] {
        return this.grapherState.includedEntityNames ?? []
    }

    @computed private get excludedEntityNames(): EntityName[] {
        return this.grapherState.excludedEntityNames ?? []
    }

    @computed private get includedEntityChoices() {
        const { inputTable, includedEntityNames = [] } = this.grapherState
        return inputTable.availableEntityNames
            .filter((entityName) => !includedEntityNames.includes(entityName))
            .sort()
    }

    @computed private get excludedEntityChoices() {
        const { excludedEntityNames = [] } = this.grapherState
        const availableEntityNames =
            this.includedEntityNames.length > 0
                ? this.includedEntityNames
                : this.grapherState.availableEntityNames
        return availableEntityNames
            .filter((entityName) => !excludedEntityNames.includes(entityName))
            .sort()
    }

    @action.bound validateSelectionAndFocus() {
        this.editor.removeInvalidSelectedEntityNames()
        this.editor.removeInvalidFocusedSeriesNames()
    }

    @action.bound onExcludeEntity(entityName: string) {
        const { grapherState } = this
        if (grapherState.excludedEntityNames === undefined) {
            grapherState.excludedEntityNames = []
        }

        if (!grapherState.excludedEntityNames.includes(entityName))
            grapherState.excludedEntityNames.push(entityName)

        this.validateSelectionAndFocus()
    }

    @action.bound onUnexcludeEntity(entityName: string) {
        const { grapherState } = this
        if (!grapherState.excludedEntityNames) return
        grapherState.excludedEntityNames =
            grapherState.excludedEntityNames.filter((e) => e !== entityName)

        this.validateSelectionAndFocus()
    }

    @action.bound onIncludeEntity(entityName: string) {
        const { grapherState } = this
        if (grapherState.includedEntityNames === undefined) {
            grapherState.includedEntityNames = []
        }

        if (!grapherState.includedEntityNames.includes(entityName))
            grapherState.includedEntityNames.push(entityName)

        this.validateSelectionAndFocus()
    }

    @action.bound onUnincludeEntity(entityName: string) {
        const { grapherState } = this
        if (!grapherState.includedEntityNames) return
        grapherState.includedEntityNames =
            grapherState.includedEntityNames.filter((e) => e !== entityName)

        this.validateSelectionAndFocus()
    }

    @action.bound onClearExcludedEntities() {
        const { grapherState } = this
        grapherState.excludedEntityNames = []
        this.validateSelectionAndFocus()
    }

    @action.bound onClearIncludedEntities() {
        const { grapherState } = this
        grapherState.includedEntityNames = []
        this.validateSelectionAndFocus()
    }

    override render() {
        const { includedEntityChoices, excludedEntityChoices } = this
        return (
            <Section name="Manual entity selection">
                <SelectField
                    label={
                        "Explicit start selection (leave empty to show all entities)"
                    }
                    placeholder={"Select an entity to include"}
                    value={undefined}
                    onValue={(v) => v && this.onIncludeEntity(v)}
                    options={includedEntityChoices.map((entry) => ({
                        value: entry,
                    }))}
                />
                {this.includedEntityNames && (
                    <ul className="includedEntities">
                        {this.includedEntityNames.map((entity) => (
                            <li key={entity}>
                                <div
                                    className="clickable"
                                    onClick={() =>
                                        this.onUnincludeEntity(entity)
                                    }
                                >
                                    <FontAwesomeIcon icon={faMinus} />
                                </div>
                                {entity}
                            </li>
                        ))}
                    </ul>
                )}
                {this.includedEntityNames && (
                    <button
                        className="btn btn-light btn-clear-selection"
                        onClick={this.onClearIncludedEntities}
                    >
                        <FontAwesomeIcon icon={faTrash} /> Clear start selection
                    </button>
                )}
                <SelectField
                    label="Exclude individual entities"
                    placeholder="Select an entity to exclude"
                    value={undefined}
                    onValue={(v) => v && this.onExcludeEntity(v)}
                    options={excludedEntityChoices.map((entry) => ({
                        value: entry,
                    }))}
                />
                {this.excludedEntityNames && (
                    <ul className="excludedEntities">
                        {this.excludedEntityNames.map((entity) => (
                            <li key={entity}>
                                <div
                                    className="clickable"
                                    onClick={() =>
                                        this.onUnexcludeEntity(entity)
                                    }
                                >
                                    <FontAwesomeIcon icon={faMinus} />
                                </div>
                                {entity}
                            </li>
                        ))}
                    </ul>
                )}
                {this.excludedEntityNames && (
                    <button
                        className="btn btn-light btn-clear-selection"
                        onClick={this.onClearExcludedEntities}
                    >
                        <FontAwesomeIcon icon={faTrash} /> Clear exclude list
                    </button>
                )}
            </Section>
        )
    }
}

@observer
export class EditorDataTab extends React.Component<{ editor: ConfigEditor }> {
    override render() {
        const { editor } = this.props
        const { grapherState, features } = editor

        return (
            <div className="EditorDataTab">
                <Section name="Can user add/change data?">
                    <div className="form-check">
                        <label className="form-check-label">
                            <input
                                className="form-check-input"
                                type="radio"
                                name="add-country-mode"
                                value={EntitySelectionMode.MultipleEntities}
                                checked={
                                    grapherState.addCountryMode ===
                                    EntitySelectionMode.MultipleEntities
                                }
                                onChange={() =>
                                    (grapherState.addCountryMode =
                                        EntitySelectionMode.MultipleEntities)
                                }
                            />
                            User can add and remove data
                        </label>
                    </div>
                    <div className="form-check">
                        <label className="form-check-label">
                            <input
                                className="form-check-input"
                                type="radio"
                                name="add-country-mode"
                                value={EntitySelectionMode.SingleEntity}
                                checked={
                                    grapherState.addCountryMode ===
                                    EntitySelectionMode.SingleEntity
                                }
                                onChange={() =>
                                    (grapherState.addCountryMode =
                                        EntitySelectionMode.SingleEntity)
                                }
                            />
                            User can change entity
                        </label>
                    </div>
                    <div className="form-check">
                        <label className="form-check-label">
                            <input
                                className="form-check-input"
                                type="radio"
                                name="add-country-mode"
                                value={EntitySelectionMode.Disabled}
                                checked={
                                    grapherState.addCountryMode ===
                                    EntitySelectionMode.Disabled
                                }
                                onChange={() =>
                                    (grapherState.addCountryMode =
                                        EntitySelectionMode.Disabled)
                                }
                            />
                            User cannot change/add data
                        </label>
                    </div>
                </Section>
                <Section name="Entity type">
                    <FieldsRow>
                        <BindString
                            label="Entity name (singular)"
                            field="entityType"
                            store={grapherState}
                        />
                        <BindString
                            label="Entity name (plural)"
                            field="entityTypePlural"
                            store={grapherState}
                        />
                    </FieldsRow>
                </Section>
                <EntitySelectionSection editor={editor} />
                {features.canHighlightSeries && (
                    <FocusSection editor={editor} />
                )}
                <EntityFilterSection editor={editor} />
                {features.canSpecifyMissingDataStrategy && (
                    <MissingDataSection editor={this.props.editor} />
                )}
                <PeerCountrySection editor={editor} />
            </div>
        )
    }
}

function shouldShowDataRangeButton(grapherState: GrapherState): boolean {
    // Data range selection doesn't make sense for stacked charts
    if (grapherState.hasStackedArea || grapherState.hasStackedBar) return false

    // Data range selection doesn't make sense for charts with multiple y-columns
    if (grapherState.yColumnSlugs.length > 1) return false

    // Data range selection is only supported for countries
    const availableCountries = grapherState.availableEntityNames.filter(
        (entityName) => {
            const region = getRegionByName(entityName)
            return region && checkIsCountry(region)
        }
    )
    if (availableCountries.length < 10) return false

    const dataColumn = grapherState.table.get(grapherState.yColumnSlug)
    return !!dataColumn && !dataColumn.isMissing && !dataColumn.isEmpty
}
