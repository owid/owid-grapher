import * as _ from "lodash-es"
import * as R from "remeda"

import { ScaleLinear } from "d3-scale"
import { NoDataMessage } from "../noDataMessage/NoDataMessage"
import { SortOrder } from "@ourworldindata/types"
import {
    Bounds,
    PointVector,
    getRelativeMouse,
    guid,
    intersection,
    makeFigmaId,
    makeSafeForCSS,
    roundForSvg,
    sortNumeric,
} from "@ourworldindata/utils"
import { computed, action, observable, makeObservable } from "mobx"
import { observer } from "mobx-react"
import * as React from "react"
import { Halo } from "@ourworldindata/components"
import { MultiColorPolyline } from "./MultiColorPolyline"
import {
    ScatterPointsWithLabelsProps,
    ScatterRenderSeries,
    ScatterLabel,
    ScatterSeries,
    SCATTER_LINE_MIN_WIDTH,
    SCATTER_POINT_MIN_RADIUS,
    SCATTER_POINT_HOVER_TARGET_RANGE,
    ScatterRenderPoint,
    SCATTER_LABEL_MIN_FONT_SIZE,
} from "./ScatterPlotChartConstants"
import { ScatterLine, ScatterPoint } from "./ScatterPoints"
import {
    makeStartLabel,
    makeMidLabels,
    makeEndLabel,
    labelPriority,
} from "./ScatterUtils"
import { Triangle } from "./Triangle"
import { ColorScale } from "../color/ColorScale"
import { DualAxis } from "../axis/Axis"
import { BASE_FONT_SIZE } from "../core/GrapherConstants"
import { roundFontSize, scaleFontSize } from "../chart/ChartUtils"

@observer
export class ScatterPointsWithLabels extends React.Component<ScatterPointsWithLabelsProps> {
    base = React.createRef<SVGGElement>()

    // closest point by quadtree search
    private nearSeries: ScatterSeries | undefined = undefined
    // currently hovered-over point via mouseenter/leave
    private overSeries: ScatterSeries | undefined = undefined
    private readonly renderUid = guid()

    constructor(props: ScatterPointsWithLabelsProps) {
        super(props)

        makeObservable<ScatterPointsWithLabels, "nearSeries" | "overSeries">(
            this,
            {
                nearSeries: observable,
                overSeries: observable,
            }
        )
    }

    @computed private get seriesArray(): ScatterSeries[] {
        return this.props.seriesArray
    }

    @computed private get focusedSeriesNames(): string[] {
        return (
            intersection(
                this.props.focusedSeriesNames || [],
                this.seriesArray.map((g) => g.seriesName)
            ) ?? []
        )
    }

    @computed private get hoveredSeriesNames(): string[] {
        return this.props.hoveredSeriesNames ?? []
    }

    @computed private get tooltipSeriesName(): string | undefined {
        return this.props.tooltipSeriesName
    }

    // Layered mode occurs when any entity on the chart is hovered or focused
    // Then, a special "foreground" set of entities is rendered over the background
    @computed private get isLayerMode(): boolean {
        return (
            this.focusedSeriesNames.length > 0 ||
            this.hoveredSeriesNames.length > 0 ||
            this.props.isHoverModeActive ||
            // if the user has selected entities that are not in the chart,
            // we want to move all entities into the background
            ((this.props.focusedSeriesNames ?? []).length > 0 &&
                this.focusedSeriesNames.length === 0)
        )
    }

    // Props are read through computed getters so that a re-render of the
    // parent with unchanged values doesn't invalidate initialRenderSeries
    @computed private get dualAxis(): DualAxis {
        return this.props.dualAxis
    }

    @computed private get isConnected(): boolean {
        return this.props.isConnected
    }

    @computed private get baseFontSize(): number {
        return this.props.baseFontSize
    }

    @computed private get bounds(): Bounds {
        return this.dualAxis.innerBounds
    }

    // When focusing multiple entities, we hide some information to declutter
    @computed private get isSubtleForeground(): boolean {
        return (
            this.focusedSeriesNames.length > 1 &&
            this.seriesArray.some((series) => series.points.length > 2)
        )
    }

    @computed private get colorScale(): ColorScale | undefined {
        return this.props.colorScale
    }

    @computed private get sizeScale(): ScaleLinear<number, number> {
        return this.props.sizeScale
    }

    @computed private get fontScale(): ScaleLinear<number, number> | undefined {
        return this.props.fontScale
    }

    @computed private get hideScatterLabels(): boolean {
        return !!this.props.hideScatterLabels
    }

    @computed private get hideEntityLabels(): boolean {
        return !!this.props.hideEntityLabels
    }

    private getPointRadius(value: number | undefined): number {
        const radius =
            value !== undefined
                ? this.sizeScale(value)
                : this.sizeScale.range()[0]
        // We are enforcing the minimum radius/width just before render,
        // it should not be enforced earlier than that.
        return Math.max(
            radius,
            this.isConnected ? SCATTER_LINE_MIN_WIDTH : SCATTER_POINT_MIN_RADIUS
        )
    }

    private getLabelFontSize(value: number | undefined): number {
        if (!this.fontScale) return BASE_FONT_SIZE
        const fontSize =
            value !== undefined
                ? this.fontScale(value)
                : this.fontScale.range()[0]
        return roundFontSize(
            Math.max(
                fontSize,
                scaleFontSize(SCATTER_LABEL_MIN_FONT_SIZE, this.baseFontSize)
            )
        )
    }

    @computed private get hideConnectedScatterLines(): boolean {
        return this.props.hideConnectedScatterLines
    }

    // Pre-transform data for rendering
    @computed private get initialRenderSeries(): ScatterRenderSeries[] {
        const { seriesArray, colorScale, bounds } = this
        const xAxis = this.dualAxis.horizontalAxis.clone()
        xAxis.range = bounds.xRange()
        const yAxis = this.dualAxis.verticalAxis.clone()
        yAxis.range = this.bounds.yRange()
        const placeX = xAxis.placer,
            placeY = yAxis.placer

        return sortNumeric(
            seriesArray.map((series): ScatterRenderSeries => {
                const points = series.points.map(
                    (point): ScatterRenderPoint => {
                        const scaleColor =
                            colorScale !== undefined
                                ? colorScale.getColor(point.color)
                                : undefined
                        return {
                            position: new PointVector(
                                Math.floor(placeX(point.x)),
                                Math.floor(placeY(point.y))
                            ),
                            color: scaleColor ?? series.color,
                            size: this.getPointRadius(point.size),
                            time: point.time,
                            label: point.label,
                        }
                    }
                )

                return {
                    seriesName: series.seriesName,
                    displayKey: "key-" + makeSafeForCSS(series.seriesName),
                    color: series.color,
                    size: R.last(points)!.size,
                    fontSize: this.getLabelFontSize(
                        R.last(series.points)!.size
                    ),
                    points,
                    text: series.label,
                    midLabels: [],
                    allLabels: [],
                    offsetVector: PointVector.zero,
                }
            }),
            (d) => d.size,
            SortOrder.desc
        )
    }

    @computed private get renderSeries(): ScatterRenderSeries[] {
        // Draw the largest points first so that smaller ones can sit on top of them
        // Shallow-copy so that the cached initialRenderSeries isn't mutated
        // and observer children receive new series objects when hover or
        // focus changes
        const renderData = this.initialRenderSeries.map((series) => ({
            ...series,
        }))

        for (const series of renderData) {
            series.isHover = this.hoveredSeriesNames.includes(series.seriesName)
            series.isFocus = this.focusedSeriesNames.includes(series.seriesName)
            series.isTooltip = this.tooltipSeriesName === series.seriesName
            series.isForeground = series.isHover || series.isFocus
            if (series.isHover) series.size += 1
        }

        for (const series of renderData) {
            series.startLabel = makeStartLabel(
                series,
                this.isSubtleForeground,
                this.hideConnectedScatterLines,
                this.baseFontSize
            )
            series.midLabels = makeMidLabels(
                series,
                this.isSubtleForeground,
                this.hideConnectedScatterLines,
                this.baseFontSize
            )
            series.endLabel = makeEndLabel(
                series,
                this.isSubtleForeground,
                this.hideConnectedScatterLines,
                this.baseFontSize
            )
            series.allLabels = [series.startLabel]
                .concat(series.midLabels)
                .concat([series.endLabel])
                .filter((x) => x) as ScatterLabel[]
        }

        const labels = renderData.flatMap((series) => series.allLabels)

        // Ensure labels fit inside bounds
        // Must do before collision detection since it'll change the positions
        this.moveLabelsInsideChartBounds(labels, this.bounds)

        const labelsByPriority = sortNumeric(
            labels,
            (l) => labelPriority(l),
            SortOrder.desc
        )
        if (this.focusedSeriesNames.length > 0) {
            this.hideUnselectedLabels(labelsByPriority)
        }
        if (this.hideScatterLabels) {
            this.hideLabels(labelsByPriority, this.hoveredSeriesNames.length)
        }
        if (this.hideEntityLabels) {
            this.hideEndLabels(labelsByPriority)
        }

        this.hideCollidingLabelsByPriority(labelsByPriority)

        return renderData
    }

    private hideLabels(
        labelsByPriority: ScatterLabel[],
        nHoveredLabels: number
    ): void {
        labelsByPriority
            .filter((label) => !(label.series.isHover && nHoveredLabels === 1))
            .forEach((label) => (label.isHidden = true))
    }

    private hideEndLabels(labelsByPriority: ScatterLabel[]): void {
        labelsByPriority
            .filter((label) => label.isEnd)
            .forEach((label) => (label.isHidden = true))
    }

    private hideUnselectedLabels(labelsByPriority: ScatterLabel[]): void {
        labelsByPriority
            .filter((label) => !label.series.isFocus && !label.series.isHover)
            .forEach((label) => (label.isHidden = true))
    }

    private hideCollidingLabelsByPriority(
        labelsByPriority: ScatterLabel[]
    ): void {
        for (let i = 0; i < labelsByPriority.length; i++) {
            const higherPriorityLabel = labelsByPriority[i]
            if (higherPriorityLabel.isHidden) continue

            for (let j = i + 1; j < labelsByPriority.length; j++) {
                const lowerPriorityLabel = labelsByPriority[j]
                if (lowerPriorityLabel.isHidden) continue

                const isHighlightedEndLabelOfEqualPriority =
                    lowerPriorityLabel.isEnd &&
                    (lowerPriorityLabel.series.isHover ||
                        lowerPriorityLabel.series.isFocus) &&
                    higherPriorityLabel.series.isHover ===
                        lowerPriorityLabel.series.isHover &&
                    higherPriorityLabel.series.isFocus ===
                        lowerPriorityLabel.series.isFocus

                if (
                    isHighlightedEndLabelOfEqualPriority
                        ? // For highlighted end labels of equal priority, we want to allow some
                          // overlap – labels are still readable even if they overlap
                          higherPriorityLabel.bounds
                              .pad(6) // allow up to 6px of overlap
                              .intersects(lowerPriorityLabel.bounds)
                        : // For non-highlighted labels we want to leave more space between labels,
                          // partly to have a less noisy chart, and partly to prevent readers from
                          // thinking that "everything is labelled". In the past this has made
                          // readers think that if a label doesn't exist, it isn't plotted on the
                          // chart.
                          higherPriorityLabel.bounds
                              .pad(-6)
                              .intersects(lowerPriorityLabel.bounds)
                ) {
                    lowerPriorityLabel.isHidden = true
                }
            }
        }
    }

    // todo: move this to bounds class with a test
    private moveLabelsInsideChartBounds(
        labels: ScatterLabel[],
        bounds: Bounds
    ): void {
        for (const label of labels) {
            if (label.bounds.left < bounds.left - 1)
                label.bounds = label.bounds.set({
                    x: label.bounds.x + label.bounds.width,
                })
            else if (label.bounds.right > bounds.right + 1)
                label.bounds = label.bounds.set({
                    x: label.bounds.x - label.bounds.width,
                })

            if (label.bounds.top < bounds.top - 1)
                label.bounds = label.bounds.set({ y: bounds.top })
            else if (label.bounds.bottom > bounds.bottom + 1)
                label.bounds = label.bounds.set({
                    y: bounds.bottom - label.bounds.height,
                })
        }
    }

    // Use a hybrid approach to mouseover:
    // If the mouse is near the centroid of an element, that is prioritized
    // Otherwise we fall back to the dot that the cursor is currently hovering over (if any)

    @action.bound onPointMouseEnter(seriesName: string): void {
        this.overSeries = this.seriesArray.find(
            (series) => series.seriesName === seriesName
        )
        // only select if we're not already close to another point's center
        if (this.overSeries && !this.nearSeries)
            this.props.onMouseEnter?.(this.overSeries)
    }

    @action.bound onPointMouseLeave(): void {
        this.overSeries = undefined
        if (!this.nearSeries) this.props.onMouseLeave?.()
    }

    @action.bound onMouseMove(ev: React.MouseEvent<SVGGElement>): void {
        if (this.base.current) {
            const { x, y } = getRelativeMouse(this.base.current, ev)

            // be more fine grained about finding nearby points when the cursor is
            // already hovering over a larger dot in the background
            const range = this.overSeries
                ? SCATTER_POINT_HOVER_TARGET_RANGE / 4
                : SCATTER_POINT_HOVER_TARGET_RANGE

            // search for closest point to cursor position within range
            const quadtree = this.props.getQuadtree?.()
            const nearbySeries = quadtree?.find(x, y, range)?.[2]
            if (nearbySeries) {
                // only trigger listener if the selection has changed
                if (nearbySeries.seriesName !== this.nearSeries?.seriesName) {
                    this.props.onMouseEnter?.(nearbySeries)
                }
            } else if (this.nearSeries) {
                // if we've just moved out of range of a nearbySeries point, fall back to
                // the currently hovered-over dot (if there is one)
                this.props.onMouseLeave?.()
                if (this.overSeries) {
                    this.props.onMouseEnter?.(this.overSeries)
                }
            }
            this.nearSeries = nearbySeries
        }
    }

    @action.bound onMouseLeave(): void {
        // hide tooltip and clear hover state when leaving the chart's bounds
        this.nearSeries = undefined
        this.overSeries = undefined
        if (this.props.onMouseLeave) this.props.onMouseLeave()
    }

    @action.bound onClick(): void {
        if (this.props.onClick) this.props.onClick()
    }

    @computed get backgroundSeries(): ScatterRenderSeries[] {
        return this.renderSeries.filter((series) => !series.isForeground)
    }

    @computed get foregroundSeries(): ScatterRenderSeries[] {
        return this.renderSeries.filter((series) => !!series.isForeground)
    }

    private renderBackgroundSeries(): React.ReactElement | null {
        const { backgroundSeries, isLayerMode, hideConnectedScatterLines } =
            this

        if (hideConnectedScatterLines) return null

        return (
            <g id={makeFigmaId("points")}>
                {backgroundSeries.map((series) => (
                    <ScatterLine
                        key={series.seriesName}
                        series={series}
                        isLayerMode={isLayerMode}
                        onMouseEnter={this.onPointMouseEnter}
                        onMouseLeave={this.onPointMouseLeave}
                    />
                ))}
            </g>
        )
    }

    private renderBackgroundLabels(): React.ReactElement {
        const { isLayerMode } = this
        return (
            <g
                id={makeFigmaId("labels")}
                className="backgroundLabels"
                fill={!isLayerMode ? "#333" : "#aaa"}
            >
                {this.backgroundSeries.map((series) => {
                    return series.allLabels
                        .filter((label) => !label.isHidden)
                        .map((label) => (
                            <Halo
                                key={series.displayKey + "-endLabel"}
                                id={makeFigmaId("outline", series.seriesName)}
                                fontSize={label.fontSize}
                            >
                                <text
                                    id={makeFigmaId("label", label.text)}
                                    x={roundForSvg(label.bounds.x)}
                                    y={roundForSvg(
                                        label.bounds.y + label.bounds.height
                                    )}
                                    fontSize={label.fontSize}
                                    fontWeight={label.fontWeight}
                                    fill={isLayerMode ? "#aaa" : label.color}
                                    style={{ pointerEvents: "none" }}
                                >
                                    {label.text}
                                </text>
                            </Halo>
                        ))
                })}
            </g>
        )
    }

    private renderForegroundSeries(): React.ReactElement {
        const { isSubtleForeground, hideConnectedScatterLines } = this
        return (
            <g id={makeFigmaId("points")}>
                {this.foregroundSeries.map((series) => {
                    const lastPoint = R.last(series.points)!
                    const strokeWidth =
                        (hideConnectedScatterLines
                            ? 3
                            : series.isHover
                              ? 3
                              : isSubtleForeground
                                ? 1.5
                                : 2) +
                        lastPoint.size / 2

                    if (series.points.length === 1)
                        return (
                            <ScatterPoint
                                key={series.displayKey}
                                series={series}
                                hideFocusRing={this.props.hideFocusRing}
                                onMouseEnter={this.onPointMouseEnter}
                                onMouseLeave={this.onPointMouseLeave}
                            />
                        )

                    const firstValue = R.first(series.points)
                    const opacity = isSubtleForeground ? 0.9 : 1
                    const radius = hideConnectedScatterLines
                        ? strokeWidth
                        : strokeWidth / 2 + 1
                    let rotation = PointVector.angle(
                        series.offsetVector,
                        PointVector.up
                    )
                    if (series.offsetVector.x < 0) rotation = -rotation
                    return (
                        <g
                            id={makeFigmaId("time-scatter", series.displayKey)}
                            key={series.displayKey}
                            className={series.displayKey}
                        >
                            {!hideConnectedScatterLines && (
                                <MultiColorPolyline
                                    points={series.points.map((point) => ({
                                        x: point.position.x,
                                        y: point.position.y,
                                        color: point.color,
                                    }))}
                                    strokeWidth={roundForSvg(strokeWidth)}
                                    opacity={opacity}
                                />
                            )}
                            {(series.isFocus || hideConnectedScatterLines) &&
                                firstValue && (
                                    <circle
                                        cx={roundForSvg(firstValue.position.x)}
                                        cy={roundForSvg(firstValue.position.y)}
                                        r={roundForSvg(radius)}
                                        fill={firstValue.color}
                                        opacity={opacity}
                                        stroke={firstValue.color}
                                        strokeOpacity={0.6}
                                    />
                                )}
                            {(series.isHover || hideConnectedScatterLines) &&
                                series.points
                                    .slice(
                                        1,
                                        hideConnectedScatterLines
                                            ? undefined
                                            : -1
                                    )
                                    .map((v, index) => (
                                        <circle
                                            key={index}
                                            cx={roundForSvg(v.position.x)}
                                            cy={roundForSvg(v.position.y)}
                                            r={roundForSvg(radius)}
                                            fill={v.color}
                                            stroke="none"
                                        />
                                    ))}
                            {!hideConnectedScatterLines && (
                                <Triangle
                                    cx={lastPoint.position.x}
                                    cy={lastPoint.position.y}
                                    r={1.5 + strokeWidth}
                                    rotation={rotation}
                                    fill={lastPoint.color}
                                    opacity={opacity}
                                />
                            )}
                        </g>
                    )
                })}
            </g>
        )
    }

    private renderForegroundLabels(): React.ReactElement {
        return (
            <g id={makeFigmaId("labels")}>
                {this.foregroundSeries.map((series) => {
                    return series.allLabels
                        .filter((label) => !label.isHidden)
                        .map((label, index) => (
                            <Halo
                                id={makeFigmaId("outline", series.seriesName)}
                                key={`${series.displayKey}-label-${index}`}
                                fontSize={label.fontSize}
                            >
                                <text
                                    id={makeFigmaId("label", series.seriesName)}
                                    x={roundForSvg(label.bounds.x)}
                                    y={roundForSvg(
                                        label.bounds.y + label.bounds.height
                                    )}
                                    fontSize={label.fontSize}
                                    fontWeight={label.fontWeight}
                                    fill={label.color}
                                >
                                    {label.text}
                                </text>
                            </Halo>
                        ))
                })}
            </g>
        )
    }

    override render(): React.ReactElement {
        const { bounds, renderSeries, renderUid } = this
        const clipBounds = bounds.pad(-10)

        if (_.isEmpty(renderSeries))
            return (
                <NoDataMessage
                    manager={this.props.noDataMessageManager}
                    bounds={bounds}
                />
            )

        return (
            <g
                ref={this.base}
                id={makeFigmaId("scatter-points")}
                className="PointsWithLabels clickable"
                clipPath={`url(#scatterBounds-${renderUid})`}
                onMouseMove={this.onMouseMove}
                onMouseLeave={this.onMouseLeave}
                onClick={this.onClick}
            >
                <rect
                    key="background"
                    x={roundForSvg(bounds.x)}
                    y={roundForSvg(bounds.y)}
                    width={roundForSvg(bounds.width)}
                    height={roundForSvg(bounds.height)}
                    fill="rgba(255,255,255,0)"
                />
                <defs>
                    <clipPath id={`scatterBounds-${renderUid}`}>
                        <rect
                            x={roundForSvg(clipBounds.x)}
                            y={roundForSvg(clipBounds.y)}
                            width={roundForSvg(clipBounds.width)}
                            height={roundForSvg(clipBounds.height)}
                        />
                    </clipPath>
                </defs>
                {this.renderBackgroundSeries()}
                {this.renderBackgroundLabels()}
                {this.renderForegroundSeries()}
                {this.renderForegroundLabels()}
            </g>
        )
    }
}
