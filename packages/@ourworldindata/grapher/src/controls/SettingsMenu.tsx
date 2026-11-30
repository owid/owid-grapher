import * as React from "react"
import { computed, action, observable, makeObservable } from "mobx"
import { observer } from "mobx-react"
import classnames from "clsx"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faGear } from "@fortawesome/free-solid-svg-icons"
import {
    DialogTrigger,
    Popover,
    Dialog,
    Heading,
    Button,
} from "react-aria-components"
import {
    EntityName,
    FacetAxisDomain,
    GRAPHER_CHART_TYPES,
    FacetStrategy,
    GrapherChartType,
    ScaleType,
} from "@ourworldindata/types"
import { OverlayHeader } from "@ourworldindata/components"
import { SelectionArray } from "../selection/SelectionArray"
import { ChartDimension } from "../chart/ChartDimension"
import { makeSelectionArray } from "../chart/ChartUtils.js"
import { AxisConfig } from "../axis/AxisConfig"

import { AxisScaleToggle } from "./settings/AxisScaleToggle"
import { AbsRelToggle, AbsRelToggleManager } from "./settings/AbsRelToggle"
import { ZoomToggle, ZoomToggleManager } from "./settings/ZoomToggle"
import {
    FacetStrategySelector,
    FacetStrategySelectionManager,
} from "./settings/FacetStrategySelector"
import {
    FacetYDomainToggle,
    FacetYDomainToggleManager,
} from "./settings/FacetYDomainToggle"
import {
    NoDataAreaToggle,
    NoDataAreaToggleManager,
} from "./settings/NoDataAreaToggle"
import { GRAPHER_SETTINGS_CLASS } from "../core/GrapherConstants"
import { LONG_CHART_TYPE_LABEL } from "../chart/ChartTabs"
import {
    ControlsRowLayout,
    measureIconOnlyMenuToggleWidth,
    measureMenuToggleWidth,
} from "./controlsRow/ControlsRowHelpers"
import {
    DrawerState,
    SettingId,
    SettingsContext,
    SettingsGroupId,
    isSettingInGroup,
    listVisibleSettings,
} from "./SettingsMenuHelpers"

const SETTINGS_LABEL = "Settings"

export interface SettingsMenuManager
    extends
        AbsRelToggleManager,
        NoDataAreaToggleManager,
        FacetYDomainToggleManager,
        ZoomToggleManager,
        FacetStrategySelectionManager {
    // ArchieML directives
    hideFacetControl?: boolean

    // chart state
    activeChartType?: GrapherChartType
    isRelativeMode?: boolean
    selection?: SelectionArray | EntityName[]
    filledDimensions: ChartDimension[]
    xColumnSlug?: string
    xOverrideTime?: number
    hasTimeline?: boolean
    isRelativeModeAllowedByChart?: boolean
    isOnChartTab?: boolean

    // linear/log scales
    yAxis: AxisConfig
    xAxis: AxisConfig
}

interface SettingsMenuProps {
    manager: SettingsMenuManager
    labelMode: ControlsRowLayout["settingsLabel"]
    popoverMaxWidth?: number
    popoverMaxHeight?: number
}

@observer
export class SettingsMenu extends React.Component<SettingsMenuProps> {
    private active: boolean = false

    constructor(props: SettingsMenuProps) {
        super(props)

        makeObservable<SettingsMenu, "active">(this, { active: observable.ref })
    }

    static shouldShow(manager: SettingsMenuManager): boolean {
        return listVisibleSettingsFromManager(manager).length > 0
    }

    static measureWidth(
        manager: SettingsMenuManager,
        settingsLabel: ControlsRowLayout["settingsLabel"]
    ): number | undefined {
        if (!SettingsMenu.shouldShow(manager)) return undefined
        if (settingsLabel === "icon") return measureIconOnlyMenuToggleWidth()
        return measureMenuToggleWidth(SETTINGS_LABEL)
    }

    @computed get chartType(): GrapherChartType {
        return this.manager.activeChartType ?? GRAPHER_CHART_TYPES.LineChart
    }

    @computed private get visibleSettings(): SettingId[] {
        return listVisibleSettingsFromManager(this.manager)
    }

    @action.bound private toggleVisibility(open?: boolean): void {
        this.active = open ?? !this.active
    }

    @computed private get manager(): SettingsMenuManager {
        return this.props.manager
    }

    @computed private get menuContentsChart(): React.ReactElement {
        const { manager, visibleSettings } = this
        const isVisible = (id: SettingId): boolean =>
            visibleSettings.includes(id)
        const isGroupVisible = (group: SettingsGroupId): boolean =>
            visibleSettings.some((id) => isSettingInGroup(id, group))

        const { yAxis, xAxis, filledDimensions } = manager

        const yLabel =
                filledDimensions.find((d: ChartDimension) => d.property === "y")
                    ?.display.name ?? "Y axis",
            xLabel =
                filledDimensions.find((d: ChartDimension) => d.property === "x")
                    ?.display.name ?? "X axis",
            omitLoneAxisLabel =
                isVisible("yScale") &&
                !isVisible("xScale") &&
                yLabel === "Y axis"

        return (
            <>
                <SettingsGroup
                    title="Chart view"
                    active={isGroupVisible("chartView")}
                >
                    {isVisible("facetStrategy") && (
                        <FacetStrategySelector manager={manager} />
                    )}
                    {isVisible("facetYDomain") && (
                        <FacetYDomainToggle manager={manager} />
                    )}
                    {isVisible("relative") && (
                        <AbsRelToggle manager={manager} />
                    )}
                    {isVisible("noDataArea") && (
                        <NoDataAreaToggle manager={manager} />
                    )}
                    {isVisible("zoom") && <ZoomToggle manager={manager} />}
                </SettingsGroup>
                <SettingsGroup
                    title="Axis scale"
                    active={isGroupVisible("axisScale")}
                >
                    {isVisible("yScale") && (
                        <AxisScaleToggle
                            axis={yAxis}
                            subtitle={omitLoneAxisLabel ? "" : yLabel}
                        />
                    )}
                    {isVisible("xScale") && (
                        <AxisScaleToggle axis={xAxis} subtitle={xLabel} />
                    )}
                    <div className="config-subtitle">
                        A linear scale evenly spaces values, where each
                        increment represents a consistent change. A logarithmic
                        scale uses multiples of the starting value, with each
                        increment representing the same percentage increase.
                    </div>
                </SettingsGroup>
            </>
        )
    }

    @computed private get menuTitle(): string {
        return `${LONG_CHART_TYPE_LABEL[this.chartType]} settings`
    }

    private renderSettingsButtonAndPopup(): React.ReactElement {
        const { active } = this
        const { labelMode } = this.props

        return (
            <div className="settings-menu">
                <DialogTrigger
                    isOpen={this.active}
                    onOpenChange={this.toggleVisibility}
                >
                    <Button
                        className={classnames("menu-toggle", {
                            active,
                            "menu-toggle--icon-only": labelMode === "icon",
                        })}
                        data-track-note="chart_settings_menu_toggle"
                        aria-label="Chart settings"
                    >
                        <FontAwesomeIcon icon={faGear} />
                        {labelMode === "label" && (
                            <span className="label">{SETTINGS_LABEL}</span>
                        )}
                    </Button>
                    <Popover
                        className={GRAPHER_SETTINGS_CLASS}
                        placement="bottom end"
                        style={{
                            maxWidth: this.props.popoverMaxWidth,
                            maxHeight: this.props.popoverMaxHeight,
                        }}
                    >
                        <Dialog>
                            <Heading
                                slot="title"
                                className="GrapherSettingsPopover__Header"
                            >
                                <OverlayHeader
                                    title={this.menuTitle}
                                    onDismiss={() =>
                                        this.toggleVisibility(false)
                                    }
                                />
                            </Heading>
                            <div className="GrapherSettingsPopover__Content">
                                {this.menuContentsChart}
                            </div>
                        </Dialog>
                    </Popover>
                </DialogTrigger>
            </div>
        )
    }

    override render(): React.ReactElement | null {
        if (this.visibleSettings.length === 0) return null
        return this.renderSettingsButtonAndPopup()
    }
}

interface SettingsGroupProps {
    title: string
    subtitle?: string
    active?: boolean
    children?: React.ReactNode
}

@observer
class SettingsGroup extends React.Component<SettingsGroupProps> {
    override render(): React.ReactElement | null {
        const { active, title, subtitle, children } = this.props
        if (!active) return null

        return (
            <section>
                <div className="config-name">{title}</div>
                {subtitle && <div className="config-subtitle">{subtitle}</div>}
                {children}
            </section>
        )
    }
}

export function buildSettingsContext(
    manager: SettingsMenuManager
): SettingsContext {
    return {
        isOnChartTab: !!manager.isOnChartTab,
        chartType: manager.activeChartType ?? GRAPHER_CHART_TYPES.LineChart,
        canChangeYScaleType: !!manager.yAxis.canChangeScaleType,
        canChangeXScaleType: !!manager.xAxis.canChangeScaleType,
        isFaceted: manager.facetStrategy !== FacetStrategy.none,
        availableFacetStrategies: manager.availableFacetStrategies,
        hideFacetControl: !!manager.hideFacetControl,
        hasProjection: manager.filledDimensions.some(
            (dimension) => dimension.display.isProjection
        ),
        hasSelection: makeSelectionArray(manager.selection).hasSelection,
        hasXColumn: manager.xColumnSlug !== undefined,
        isRelativeModeAllowedByChart: !!manager.isRelativeModeAllowedByChart,
        hasTimeline: !!manager.hasTimeline,
        hasXOverrideTime: manager.xOverrideTime !== undefined,
    }
}

function listVisibleSettingsFromManager(
    manager: SettingsMenuManager
): SettingId[] {
    return listVisibleSettings(
        buildSettingsContext(manager),
        readDrawerState(manager)
    )
}

export function readDrawerState(manager: SettingsMenuManager): DrawerState {
    return {
        isRelativeMode: !!manager.isRelativeMode,
        yScaleType: manager.yAxis.scaleType ?? ScaleType.linear,
        xScaleType: manager.xAxis.scaleType ?? ScaleType.linear,
        zoomToSelection: !!manager.zoomToSelection,
        showNoDataArea: !!manager.showNoDataArea,
        yAxisFacetDomain: manager.yAxis.facetDomain ?? FacetAxisDomain.shared,
    }
}
