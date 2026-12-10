import * as _ from "lodash-es"
import React from "react"
import {
    ChartLabelMode,
    EntitySelectionMode,
    SeriesName,
    Color,
} from "@ourworldindata/types"
import { observable, computed, action, makeObservable } from "mobx"
import { ScaleLinear, scaleSqrt } from "d3-scale"
import { Quadtree, quadtree } from "d3-quadtree"
import { interpolateNumber } from "d3-interpolate"
import {
    Bounds,
    PointVector,
    exposeInstanceOnWindow,
    getRelativeMouse,
    guid,
    intersection,
    isTouchDevice,
    makeFigmaId,
    roundForSvg,
} from "@ourworldindata/utils"
import { observer } from "mobx-react"
import { NoDataMessage } from "../noDataMessage/NoDataMessage"
import {
    BASE_FONT_SIZE,
    DEFAULT_GRAPHER_BOUNDS,
} from "../core/GrapherConstants"
import {
    OwidTable,
    isNotErrorValue,
    CoreColumn,
} from "@ourworldindata/core-table"
import {
    ConnectedScatterLegend,
    ConnectedScatterLegendManager,
} from "./ConnectedScatterLegend"
import { VerticalColorLegend } from "../legend/VerticalColorLegend"
import { VerticalColorLegendState } from "../legend/VerticalColorLegendState"
import { DualAxisComponent } from "../axis/AxisViews"
import { DualAxis, HorizontalAxis, VerticalAxis } from "../axis/Axis"

import { ColorScale, NO_DATA_LABEL } from "../color/ColorScale"
import { AxisConfig, AxisManager } from "../axis/AxisConfig"
import { ChartInterface } from "../chart/ChartInterface"
import {
    ClipPath,
    getShortNameForEntity,
    makeClipPath,
    scaleFontSize,
} from "../chart/ChartUtils"
import {
    ScatterPlotManager,
    ScatterSeries,
    SCATTER_LABEL_DEFAULT_FONT_SIZE,
    SCATTER_LABEL_MAX_FONT_SIZE,
    SCATTER_LABEL_MIN_FONT_SIZE,
    SCATTER_POINT_OPACITY,
    SeriesPoint,
    ScatterPointQuadtreeNode,
    SCATTER_QUADTREE_SAMPLING_DISTANCE,
    SCATTER_QUADTREE_SAMPLING_DISTANCE_SQ,
} from "./ScatterPlotChartConstants"
import { ScatterPointsWithLabels } from "./ScatterPointsWithLabels"
import { ColorScaleBin } from "../color/ColorScaleBin"
import {
    BinEmphasis,
    LegendStyleConfig,
    toBinEmphasis,
} from "../legend/LegendStyleConfig"
import { Emphasis } from "../interaction/Emphasis"
import {
    ScatterSizeLegend,
    ScatterSizeLegendManager,
} from "./ScatterSizeLegend"
import { TooltipState } from "../tooltip/Tooltip"
import { NoDataSection } from "./NoDataSection"
import { ScatterPlotChartState } from "./ScatterPlotChartState"
import { ChartComponentProps } from "../chart/ChartTypeMap.js"
import { toSizeRange } from "./ScatterUtils.js"
import { ScatterPlotTooltip } from "./ScatterPlotTooltip"
import { GRAY_100, GRAY_60 } from "../color/ColorConstants"
import { INACTIVE_SCATTER_POINT_COLOR } from "./ScatterPoints"

export type ScatterPlotChartProps = ChartComponentProps<ScatterPlotChartState>

@observer
export class ScatterPlotChart
    extends React.Component<ScatterPlotChartProps>
    implements
        ConnectedScatterLegendManager,
        ScatterSizeLegendManager,
        ChartInterface,
        AxisManager
{
    constructor(props: ScatterPlotChartProps) {
        super(props)

        makeObservable<ScatterPlotChart, "hoveredLegendColor">(this, {
            hoveredLegendColor: observable,
            tooltipState: observable,
        })
    }

    private readonly tooltipId = guid()
    private readonly renderUid = guid()

    // currently hovered legend color
    private hoveredLegendColor: Color | undefined = undefined
    // current hovered individual series + tooltip position
    tooltipState = new TooltipState<{
        series: ScatterSeries
    }>()

    legendStyleConfig: LegendStyleConfig = {
        marker: {
            default: { opacity: SCATTER_POINT_OPACITY },
            muted: { fill: INACTIVE_SCATTER_POINT_COLOR },
        },
        text: { muted: { color: GRAY_60 }, highlighted: { color: GRAY_100 } },
    }

    @computed get chartState(): ScatterPlotChartState {
        return this.props.chartState
    }

    @computed private get manager(): ScatterPlotManager {
        return this.chartState.manager
    }

    @computed private get colorScale(): ColorScale {
        return this.chartState.colorScale
    }

    @computed private get transformedTable(): OwidTable {
        return this.chartState.transformedTable
    }

    @computed.struct private get bounds(): Bounds {
        return this.props.bounds ?? DEFAULT_GRAPHER_BOUNDS
    }

    @computed private get innerBounds(): Bounds {
        return (
            this.bounds
                .padRight(this.sidebarWidth > 0 ? this.sidebarWidth + 20 : 0)
                // top padding leaves room for tick labels
                .padTop(this.chartState.verticalAxisLabel ? 0 : 6)
                // bottom padding makes sure the x-axis label doesn't overflow
                .padBottom(2)
        )
    }

    @computed get axisBounds(): Bounds {
        return this.innerBounds
    }

    @computed private get isStatic(): boolean {
        return !!this.manager.isStatic
    }

    @computed private get canAddCountry(): boolean {
        const { addCountryMode } = this.manager
        return (addCountryMode &&
            addCountryMode !== EntitySelectionMode.Disabled) as boolean
    }

    @action.bound private onSelectEntity(entityName: SeriesName): void {
        if (this.canAddCountry)
            this.chartState.selectionArray.toggleSelection(entityName)
    }

    // Returns the colors that are used by all points, *across the whole timeline*.
    // This is why we need the table before the timeline filter is applied.
    @computed private get colorsInUse(): Color[] {
        const allValues =
            this.manager.tableAfterAuthorTimelineAndActiveChartTransform?.get(
                this.colorColumnSlug
            )?.valuesIncludingErrorValues ?? []

        // Need to convert InvalidCell to undefined for color scale to assign correct color
        const colorValues = new Set(
            allValues.map((value: any) =>
                isNotErrorValue(value) ? value : undefined
            )
        ) as Set<string | number | undefined>

        return colorValues
            .values()
            .map((colorValue) => this.colorScale.getColor(colorValue))
            .filter((color) => color !== undefined)
            .toArray()
    }

    @computed get detailsOrderedByReference(): string[] {
        return this.manager.detailsOrderedByReference ?? []
    }

    @computed get fontSize(): number {
        return this.manager.fontSize ?? BASE_FONT_SIZE
    }

    @computed get isStaticAndSmall(): boolean {
        return !!this.manager.isStaticAndSmall
    }

    @action.bound onLegendMouseOver(bin: ColorScaleBin): void {
        if (isTouchDevice()) return
        this.hoveredLegendColor = bin.color
    }

    @action.bound onLegendMouseLeave(): void {
        if (isTouchDevice()) return
        this.hoveredLegendColor = undefined
    }

    // When the color legend is clicked, toggle selection fo all associated keys
    @action.bound onLegendClick(bin: ColorScaleBin): void {
        const { selectionArray } = this.chartState
        if (!this.canAddCountry) return

        const color = bin.color

        // Find all entities that match the clicked color
        const colorMatchingSeriesNames = this.series
            .filter((g) => g.color === color)
            .map((g) => g.seriesName)

        // Check if all these entities are already selected
        const allColorMatchingSeriesAreSelected =
            intersection(colorMatchingSeriesNames, this.selectedEntityNames)
                .length === colorMatchingSeriesNames.length

        // If all matching entities are selected, deselect them;
        // Otherwise select them
        if (allColorMatchingSeriesAreSelected)
            selectionArray.setSelectedEntities(
                _.without(this.selectedEntityNames, ...colorMatchingSeriesNames)
            )
        else
            selectionArray.setSelectedEntities(
                _.uniq(
                    this.selectedEntityNames.concat(colorMatchingSeriesNames)
                )
            )
    }

    @computed private get hoveredSeriesNames(): string[] {
        const { hoveredLegendColor, tooltipState } = this

        const hoveredSeriesNames =
            hoveredLegendColor === undefined
                ? []
                : _.uniq(
                      this.series
                          .filter((g) => g.color === hoveredLegendColor)
                          .map((g) => g.seriesName)
                  )

        if (tooltipState.target) {
            hoveredSeriesNames.push(tooltipState.target.series.seriesName)
        }

        return hoveredSeriesNames
    }

    @computed private get isHoverModeActive(): boolean {
        const { hoveredLegendColor, tooltipState } = this
        return !!(
            hoveredLegendColor !== undefined ||
            this.hoveredSeriesNames.length > 0 ||
            tooltipState.target
        )
    }

    @computed private get selectedEntityNames(): string[] {
        return this.chartState.selectionArray.selectedEntityNames
    }

    @computed get displayStartTime(): string {
        return this.transformedTable.timeColumn.formatTime(
            this.transformedTable.minTime ?? 1900
        )
    }

    @computed get displayEndTime(): string {
        return this.transformedTable.timeColumn.formatTime(
            this.transformedTable.maxTime ?? 2000
        )
    }

    @computed private get arrowLegend(): ConnectedScatterLegend | undefined {
        if (
            this.displayStartTime === this.displayEndTime ||
            this.xColumn.isTimeColumn ||
            this.yColumn.isTimeColumn ||
            this.manager.isRelativeMode ||
            !this.manager.showLegend
        )
            return undefined

        return new ConnectedScatterLegend(this)
    }

    @action.bound private onScatterMouseEnter(series: ScatterSeries): void {
        this.tooltipState.target = { series }
    }

    @action.bound private onScatterMouseLeave(): void {
        this.tooltipState.target = null
    }

    @action.bound private onScatterMouseMove(
        ev: React.MouseEvent<SVGGElement>
    ): void {
        const ref = this.manager?.base?.current
        if (ref) {
            this.tooltipState.position = getRelativeMouse(ref, ev)
        }
    }

    @action.bound private onScatterClick(): void {
        const { target } = this.tooltipState
        if (target) this.onSelectEntity(target.series.seriesName)
    }

    @computed get tooltipSeries(): ScatterSeries | undefined {
        return this.tooltipState.target?.series
    }

    @computed private get verticalColorLegendState():
        | VerticalColorLegendState
        | undefined {
        if (this.categoricalLegendData.length === 0 || !this.manager.showLegend)
            return undefined
        return new VerticalColorLegendState(this.categoricalLegendData, {
            baseFontSize: this.fontSize,
            maxWidth: this.maxLegendWidth,
            title: this.legendTitle,
        })
    }

    @computed private get maxLegendWidth(): number {
        return this.sidebarMaxWidth
    }

    @computed private get sidebarMinWidth(): number {
        return Math.max(this.bounds.width * 0.1, 60)
    }

    @computed private get sidebarMaxWidth(): number {
        return Math.max(this.bounds.width * 0.2, this.sidebarMinWidth)
    }

    @computed.struct get sidebarWidth(): number {
        const { sidebarMinWidth, sidebarMaxWidth } = this

        // No sidebar needed if there are no legends
        if (
            !this.verticalColorLegendState &&
            !this.sizeLegend &&
            !this.arrowLegend &&
            !this.hasNoDataSection
        )
            return 0

        const colorLegendWidth = this.verticalColorLegendState?.width ?? 0

        return _.clamp(colorLegendWidth, sidebarMinWidth, sidebarMaxWidth)
    }

    @computed get dualAxis(): DualAxis {
        const { horizontalAxisPart, verticalAxisPart } = this
        return new DualAxis({
            bounds: this.axisBounds,
            horizontalAxis: horizontalAxisPart,
            verticalAxis: verticalAxisPart,
            comparisonLines: this.manager.comparisonLines,
        })
    }

    @computed get yAxis(): VerticalAxis {
        return this.dualAxis.verticalAxis
    }

    @computed get xAxis(): HorizontalAxis {
        return this.dualAxis.horizontalAxis
    }

    @action.bound private onToggleEndpoints(): void {
        this.manager.compareEndPointsOnly =
            !this.compareEndPointsOnly || undefined
    }

    /** Legend colors that are currently highlighted (either hovered or have at least one selected series) */
    @computed get activeColors(): string[] {
        const { hoveredSeriesNames, selectedEntityNames, hoveredLegendColor } =
            this

        const activeColorsSet = new Set<string>()

        if (hoveredLegendColor !== undefined)
            activeColorsSet.add(hoveredLegendColor)

        // Add colors from selected/hovered series
        const activeSeriesNames = hoveredSeriesNames.concat(selectedEntityNames)
        if (activeSeriesNames.length > 0) {
            const activeSeries = this.series.filter((g) =>
                activeSeriesNames.includes(g.seriesName)
            )

            const colorValues = new Set(
                activeSeries.flatMap((s) => s.points.map((p) => p.color))
            )

            for (const color of colorValues
                .values()
                .map((color) => this.colorScale.getColor(color))
                .filter((color) => color !== undefined)) {
                activeColorsSet.add(color)
            }
        }

        // If nothing is active (no hover, no selection), show all colors
        if (activeColorsSet.size === 0) return this.colorsInUse

        return Array.from(activeColorsSet)
    }

    private readonly resolveLegendBinEmphasis = (
        bin: ColorScaleBin
    ): Emphasis => {
        const isActive = this.activeColors.includes(bin.color)
        return isActive ? Emphasis.Highlighted : Emphasis.Muted
    }

    @computed private get categoricalLegendEmphasis(): BinEmphasis {
        return toBinEmphasis(
            this.categoricalLegendData,
            this.resolveLegendBinEmphasis
        )
    }

    @computed private get hideConnectedScatterLines(): boolean {
        return !!this.manager.hideConnectedScatterLines
    }

    @computed private get hideScatterLabels(): boolean {
        return !!this.manager.hideScatterLabels
    }

    private quadtreeCache?: {
        series: ScatterSeries[]
        dualAxis: DualAxis
        quadtree: Quadtree<ScatterPointQuadtreeNode>
    }

    /**
     * The quadtree is only needed to find the series closest to the cursor,
     * so it's built lazily on the first mouse move rather than on every
     * render. Static charts never build it.
     *
     * Mouse handlers run outside of MobX reactions, where a computed would be
     * recomputed on every access. So we cache by hand instead, keyed on
     * `series` and `dualAxis`: both are observed by render, so they keep
     * their identity until the chart actually changes.
     */
    private readonly getQuadtree = (): Quadtree<ScatterPointQuadtreeNode> => {
        const { series, dualAxis } = this
        const cache = this.quadtreeCache
        if (cache?.series === series && cache.dualAxis === dualAxis)
            return cache.quadtree

        const quadtree = this.buildQuadtree(series, dualAxis)
        this.quadtreeCache = { series, dualAxis, quadtree }
        return quadtree
    }

    private buildQuadtree(
        seriesArray: ScatterSeries[],
        { horizontalAxis, verticalAxis, innerBounds }: DualAxis
    ): Quadtree<ScatterPointQuadtreeNode> {
        const xAxis = horizontalAxis.clone()
        xAxis.range = innerBounds.xRange()
        const yAxis = verticalAxis.clone()
        yAxis.range = innerBounds.yRange()
        const placeX = xAxis.placer,
            placeY = yAxis.placer

        const nodes: ScatterPointQuadtreeNode[] = seriesArray.flatMap(
            (series) => {
                const points = series.points.map((point) => {
                    return new PointVector(placeX(point.x), placeY(point.y))
                })

                // add single points as is
                if (points.length < 2)
                    return points.map(
                        (point) => [point.x, point.y, series] as const
                    )

                // sample points from line segments with a fixed step size.
                // each segment contributes its start point and the samples in
                // between; the series' last point is added once at the end, so
                // endpoints shared by consecutive segments aren't added twice
                const sampled: ScatterPointQuadtreeNode[] = []
                for (let i = 0; i < points.length - 1; i++) {
                    const a = points[i],
                        b = points[i + 1]
                    sampled.push([a.x, a.y, series] as const)

                    // most segments are shorter than the sampling distance
                    // and only contribute their start point
                    // We compare to the squared distance, and only run Math.sqrt when it turns out we need it.
                    const distanceSq = PointVector.distanceSq(a, b)
                    if (distanceSq < SCATTER_QUADTREE_SAMPLING_DISTANCE_SQ)
                        continue

                    const numSteps =
                        1 +
                        Math.trunc(
                            Math.sqrt(distanceSq) /
                                SCATTER_QUADTREE_SAMPLING_DISTANCE
                        )
                    const xRange = interpolateNumber(a.x, b.x),
                        yRange = interpolateNumber(a.y, b.y)
                    for (let step = 1; step < numSteps; step++) {
                        sampled.push([
                            xRange(step / numSteps),
                            yRange(step / numSteps),
                            series,
                        ] as const)
                    }
                }
                const lastPoint = points[points.length - 1]
                sampled.push([lastPoint.x, lastPoint.y, series] as const)
                return sampled
            }
        )

        // d3-quadtree reads x and y from d[0] and d[1] by default
        return quadtree<ScatterPointQuadtreeNode>().addAll(nodes)
    }

    @computed private get points(): React.ReactElement {
        return (
            <ScatterPointsWithLabels
                noDataMessageManager={this.manager}
                isConnected={this.chartState.isConnected}
                hideConnectedScatterLines={this.hideConnectedScatterLines}
                seriesArray={this.series}
                dualAxis={this.dualAxis}
                colorScale={
                    !this.colorColumn.isMissing ? this.colorScale : undefined
                }
                sizeScale={this.sizeScale}
                fontScale={this.fontScale}
                baseFontSize={this.fontSize}
                focusedSeriesNames={this.selectedEntityNames}
                hoveredSeriesNames={this.hoveredSeriesNames}
                isHoverModeActive={this.isHoverModeActive}
                tooltipSeriesName={this.tooltipSeries?.seriesName}
                hideScatterLabels={this.hideScatterLabels}
                hideEntityLabels={!this.manager.showSeriesLabels}
                onMouseEnter={this.onScatterMouseEnter}
                onMouseLeave={this.onScatterMouseLeave}
                onClick={this.onScatterClick}
                getQuadtree={this.getQuadtree}
            />
        )
    }

    @computed private get colorColumnSlug(): string | undefined {
        return this.chartState.colorColumnSlug
    }

    @computed private get colorColumn(): CoreColumn {
        return this.chartState.colorColumn
    }

    @computed private get categoricalLegendData(): ColorScaleBin[] {
        return this.colorScale.legendBins.filter(
            (bin) =>
                this.colorsInUse.includes(bin.color) &&
                bin.label !== NO_DATA_LABEL
        )
    }

    @computed private get legendTitle(): string | undefined {
        return this.colorScale.legendDescription
    }

    @computed get sizeScale(): ScaleLinear<number, number> {
        return scaleSqrt()
            .domain(this.chartState.sizeDomain)
            .range(this.sizeRange)
    }

    @computed private get fontScale(): ScaleLinear<number, number> {
        const defaultFontSize = scaleFontSize(
            SCATTER_LABEL_DEFAULT_FONT_SIZE,
            this.fontSize
        )
        const minSize = this.manager.isNarrow
            ? SCATTER_LABEL_DEFAULT_FONT_SIZE
            : SCATTER_LABEL_MIN_FONT_SIZE
        const maxSize = this.manager.isNarrow
            ? SCATTER_LABEL_DEFAULT_FONT_SIZE
            : SCATTER_LABEL_MAX_FONT_SIZE
        const minFontSize = scaleFontSize(minSize, this.fontSize)
        const maxFontSize = scaleFontSize(maxSize, this.fontSize)
        return scaleSqrt()
            .domain(this.chartState.sizeDomain)
            .range(
                this.sizeColumn.isMissing
                    ? // if the size column is missing, we want all labels to have the same font size
                      [defaultFontSize, defaultFontSize]
                    : [minFontSize, maxFontSize]
            )
    }

    @computed private get sizeLegend(): ScatterSizeLegend | undefined {
        if (this.chartState.isConnected || this.sizeColumn.isMissing)
            return undefined
        if (
            !this.manager.showLegend &&
            this.manager.labelMode !== ChartLabelMode.Values
        )
            return undefined
        return new ScatterSizeLegend(this)
    }

    @computed
    private get selectedEntitiesWithoutData(): string[] {
        // Reversing the order so that newly added entities without data
        // show up at the top of the no data section
        const entitiesWithoutData = _.uniq(
            _.difference(
                this.selectedEntityNames,
                this.series.map((s) => s.seriesName)
            )
        ).reverse()

        return entitiesWithoutData.map((entityName) => {
            const shortName = getShortNameForEntity(entityName)
            return shortName ?? entityName
        })
    }

    @computed private get hasNoDataSection(): boolean {
        return this.selectedEntitiesWithoutData.length > 0
    }

    override componentDidMount(): void {
        exposeInstanceOnWindow(this)
    }

    @computed private get clipPath(): ClipPath {
        return makeClipPath({ renderUid: this.renderUid, box: this.bounds })
    }

    renderSidebar(): React.ReactElement | null {
        const {
            bounds,
            sizeLegend,
            arrowLegend,
            verticalColorLegendState,
            sidebarWidth,
        } = this

        const verticalLegendHeight = verticalColorLegendState?.height ?? 0
        const sizeLegendHeight = sizeLegend?.height ?? 0
        const arrowLegendHeight = arrowLegend?.height ?? 0

        const legendPadding = 16
        const ySizeLegend =
            this.legendY +
            verticalLegendHeight +
            (verticalLegendHeight > 0 ? legendPadding : 0)
        const yArrowLegend =
            ySizeLegend +
            sizeLegendHeight +
            (sizeLegendHeight > 0 ? legendPadding : 0)
        const yNoDataSection =
            yArrowLegend +
            arrowLegendHeight +
            (arrowLegendHeight > 0 ? legendPadding : 0)

        const noDataSectionBounds = new Bounds(
            this.legendX,
            yNoDataSection,
            sidebarWidth,
            bounds.height - yNoDataSection
        )

        const separatorLine = (y: number): React.ReactElement | null =>
            y > bounds.top ? (
                <line
                    id={makeFigmaId("separator")}
                    x1={roundForSvg(this.legendX)}
                    y1={roundForSvg(y - 0.5 * legendPadding)}
                    x2={roundForSvg(bounds.right)}
                    y2={roundForSvg(y - 0.5 * legendPadding)}
                    stroke="#e7e7e7"
                />
            ) : null

        return (
            <>
                {verticalColorLegendState && (
                    <VerticalColorLegend
                        state={verticalColorLegendState}
                        x={this.legendX}
                        y={this.legendY}
                        interactive={!this.isStatic}
                        styleConfig={this.legendStyleConfig}
                        binEmphasis={this.categoricalLegendEmphasis}
                        onMouseOver={this.onLegendMouseOver}
                        onMouseLeave={this.onLegendMouseLeave}
                        onClick={this.onLegendClick}
                    />
                )}
                {sizeLegend && (
                    <>
                        {verticalColorLegendState && separatorLine(ySizeLegend)}
                        {sizeLegend.render(this.legendX, ySizeLegend)}
                    </>
                )}
                {arrowLegend && (
                    <>
                        {(verticalColorLegendState || sizeLegend) &&
                            separatorLine(yArrowLegend)}
                        <g
                            className="clickable"
                            onClick={this.onToggleEndpoints}
                        >
                            {arrowLegend.render(this.legendX, yArrowLegend)}
                        </g>
                    </>
                )}
                {this.hasNoDataSection && !this.manager.isStatic && (
                    <>
                        {(verticalColorLegendState ||
                            sizeLegend ||
                            arrowLegend) &&
                            separatorLine(noDataSectionBounds.top)}
                        <NoDataSection
                            seriesNames={this.selectedEntitiesWithoutData}
                            bounds={noDataSectionBounds}
                            baseFontSize={this.fontSize}
                        />
                    </>
                )}
            </>
        )
    }

    renderStatic(): React.ReactElement {
        return (
            <>
                {this.clipPath.element}
                <DualAxisComponent
                    dualAxis={this.dualAxis}
                    showTickMarks={false}
                    detailsMarker={this.manager.detailsMarkerInSvg}
                />
                <g clipPath={this.clipPath.id}>
                    {this.points}
                    {this.renderSidebar()}
                </g>
            </>
        )
    }

    renderInteractive(): React.ReactElement {
        return (
            <g onMouseMove={this.onScatterMouseMove}>
                {this.clipPath.element}
                <DualAxisComponent
                    dualAxis={this.dualAxis}
                    showTickMarks={false}
                    detailsMarker={this.manager.detailsMarkerInSvg}
                />
                <g clipPath={this.clipPath.id}>
                    {this.points}
                    {this.renderSidebar()}
                </g>
                {this.tooltip}
            </g>
        )
    }

    override render(): React.ReactElement {
        if (this.chartState.errorInfo.reason)
            return (
                <NoDataMessage
                    manager={this.manager}
                    bounds={this.bounds}
                    message={this.chartState.errorInfo.reason}
                />
            )

        return this.manager.isStatic
            ? this.renderStatic()
            : this.renderInteractive()
    }

    @computed private get tooltip(): React.ReactElement | null {
        return (
            <ScatterPlotTooltip
                id={this.tooltipId}
                chartState={this.chartState}
                tooltipState={this.tooltipState}
            />
        )
    }

    @computed private get legendY(): number {
        return this.bounds.top + this.yAxis.labelHeight
    }

    @computed private get legendX(): number {
        return this.bounds.right - this.sidebarWidth
    }

    @computed private get yAxisConfig(): AxisConfig {
        const { yAxisConfig = {} } = this.manager
        const config = {
            ...yAxisConfig,
            labelPadding: this.manager.isNarrow ? 10 : 14,
        }
        return new AxisConfig(config, this)
    }

    @computed private get xAxisConfig(): AxisConfig {
        const { xAxisConfig = {} } = this.manager
        const config = {
            ...xAxisConfig,
            labelPadding: this.manager.isNarrow ? 6 : undefined,
        }
        return new AxisConfig(config, this)
    }

    @computed private get yColumn(): CoreColumn {
        return this.chartState.yColumn
    }

    @computed private get xColumn(): CoreColumn {
        return this.chartState.xColumn
    }

    @computed get sizeColumn(): CoreColumn {
        return this.chartState.sizeColumn
    }

    @computed get compareEndPointsOnly(): boolean {
        return this.chartState.compareEndPointsOnly
    }

    @computed get allPoints(): SeriesPoint[] {
        return this.chartState.allPoints
    }

    @computed private get sizeRange(): [number, number] {
        return toSizeRange(this.chartState, this.innerBounds)
    }

    @computed private get verticalAxisPart(): VerticalAxis {
        return this.chartState.toVerticalAxis(this.yAxisConfig)
    }

    @computed private get horizontalAxisPart(): HorizontalAxis {
        return this.chartState.toHorizontalAxis(this.xAxisConfig)
    }

    @computed private get series(): ScatterSeries[] {
        return this.chartState.series
    }
}
