import * as _ from "lodash-es"
import { scaleLog, scaleLinear, ScaleLinear, ScaleLogarithmic } from "d3-scale"
import { observable, computed, makeObservable } from "mobx"
import {
    rollingMap,
    numberMagnitude,
    Bounds,
    AxisAlign,
    HorizontalAlign,
    Position,
    ScaleType,
    VerticalAlign,
    TickFormattingOptions,
    Tickmark,
    ValueRange,
    OwidVariableRoundingMode,
    isSubYearly,
    excludeUndefined,
} from "@ourworldindata/utils"
import { ComparisonLineConfig, TimeInterval } from "@ourworldindata/types"
import { AxisConfig, AxisManager } from "./AxisConfig"
import {
    buildDecadeAxisTicks,
    buildSubYearlyAxisTicks,
    getDiscreteSubYearlyTickOptions,
} from "./timeAxisTicks.js"
import { match, P } from "ts-pattern"
import { MarkdownTextWrap, TextWrapGroup } from "@ourworldindata/components"
import { CoreColumn, TimeColumn } from "@ourworldindata/core-table"
import { DEFAULT_GRAPHER_BOUNDS } from "../core/GrapherConstants.js"
import { makeAxisLabel } from "./AxisUtils.js"
import * as R from "remeda"
import { ComparisonLines } from "../comparisonLine/ComparisonLines"
import { scaleFontSize } from "../chart/ChartUtils"

interface TickLabelPlacement {
    value: number
    formattedValue: string
    x: number
    y: number
    width: number
    height: number
    xAlign?: HorizontalAlign
    yAlign?: VerticalAlign
    isHidden: boolean
}

type Scale = ScaleLinear<number, number> | ScaleLogarithmic<number, number>

const OUTER_PADDING = 4

// An axis never shows more labels than this
const MAX_TICK_LABEL_COUNT = 50

const doIntersect = (bounds: Bounds, bounds2: Bounds): boolean => {
    return bounds.intersects(bounds2)
}

const boundsFromLabelPlacement = (label: TickLabelPlacement): Bounds => {
    const { x, y, width, height, xAlign, yAlign } = label
    const xShift =
        xAlign === HorizontalAlign.center
            ? -width / 2
            : xAlign === HorizontalAlign.right
              ? -width
              : 0
    const yShift =
        yAlign === VerticalAlign.middle
            ? -height / 2
            : yAlign === VerticalAlign.bottom
              ? -height
              : 0
    return new Bounds(x + xShift, y + yShift, width, height)
}

abstract class AbstractAxis {
    config: AxisConfig
    axisManager?: AxisManager

    domain: ValueRange
    formatColumn: CoreColumn | undefined = undefined // Pass the column purely for formatting reasons. Might be a better way to do this.
    hideFractionalTicks = false
    range: ValueRange = [0, 0]
    private _scaleType: ScaleType | undefined = undefined
    private _label: string | undefined = undefined

    constructor(config: AxisConfig, axisManager?: AxisManager) {
        makeObservable<AbstractAxis, "_scaleType" | "_label">(this, {
            domain: observable.ref,
            formatColumn: observable,
            hideFractionalTicks: observable,
            range: observable.struct,
            _scaleType: observable,
            _label: observable,
        })
        this.config = config
        this.domain = [config.domain[0], config.domain[1]]
        this.axisManager = axisManager
    }

    /**
     * The orthogonal size of the axis.
     * For horizontal axes, this is the height.
     * For vertical axes, this is the width.
     */
    abstract get size(): number
    abstract get orient(): Position
    abstract get labelMaxWidth(): number

    abstract placeTickLabel(value: number): TickLabelPlacement
    abstract get tickLabels(): TickLabelPlacement[]
    abstract get endpointTickLabels(): TickLabelPlacement[]

    @computed get hideAxis(): boolean {
        return this.config.hideAxis ?? false
    }

    @computed get hideGridlines(): boolean {
        return this.config.hideGridlines ?? false
    }

    @computed get tickPadding(): number {
        return this.config.tickPadding ?? 5
    }

    @computed get labelPadding(): number {
        return this.config.labelPadding ?? 10
    }

    @computed get nice(): boolean {
        return this.config.nice ?? false
    }

    @computed get shouldOffsetTickLabelAtStart(): boolean {
        return this.config.shouldOffsetTickLabelAtStart ?? true
    }

    @computed get shouldOffsetTickLabelAtEnd(): boolean {
        return this.config.shouldOffsetTickLabelAtEnd ?? true
    }

    @computed get isDomainEndExclusive(): boolean {
        return this.config.isDomainEndExclusive ?? false
    }

    @computed get fontSize(): number {
        return this.config.fontSize
    }

    @computed protected get minTicks(): number {
        return 2
    }

    @computed private get maxTicks(): number {
        return this.config.maxTicks ?? 6
    }

    @computed get canChangeScaleType(): boolean | undefined {
        return this.config.canChangeScaleType
    }

    @computed get scaleType(): ScaleType {
        return this._scaleType ?? this.config.scaleType ?? ScaleType.linear
    }

    set scaleType(value: ScaleType) {
        this._scaleType = value
    }

    @computed get isLogScale(): boolean {
        return this.scaleType === ScaleType.log
    }

    @computed get label(): string {
        return this._label ?? this.config.label ?? ""
    }

    set label(value: string) {
        this._label = value
    }

    contains(value: number): boolean {
        const [min, max] = this.domain
        return value >= min && value <= max
    }

    // This will expand the domain but never shrink.
    // This will change the min unless the user's min setting is less
    // This will change the max unless the user's max setting is greater
    // Undefined values are ignored
    updateDomainPreservingUserSettings(
        domain: [number | undefined, number | undefined]
    ): this {
        const left =
            domain[0] !== undefined
                ? _.min([this.domain[0], domain[0]])
                : this.domain[0]
        const right =
            domain[1] !== undefined
                ? _.max([this.domain[1], domain[1]])
                : this.domain[1]
        this.domain = [left ?? 0, right ?? 0]
        return this
    }

    // todo: refactor. switch to a parent pattern?
    _update(parentAxis: AbstractAxis): this {
        this.formatColumn = parentAxis.formatColumn
        this.domain = parentAxis.domain.slice() as ValueRange
        this.hideFractionalTicks = parentAxis.hideFractionalTicks
        this.range = parentAxis.range.slice() as ValueRange
        this._scaleType = parentAxis._scaleType
        this._label = parentAxis._label
        return this
    }

    private static calculateBandWidth({
        values,
        scale,
    }: {
        values: number[]
        scale: Scale
    }): number {
        const range = scale.range()
        const rangeSize = Math.abs(range[1] - range[0])
        const maxBandWidth = 0.4 * rangeSize

        if (values.length < 2) return maxBandWidth

        // the band width is the smallest distance between
        // two adjacent values placed on the axis
        const sortedValues = _.sortBy(values)
        const positions = sortedValues.map((value) => scale(value))
        const diffs = positions
            .slice(1)
            .map((pos, index) => pos - positions[index])
        const bandWidth = _.min(diffs) ?? 0

        return _.min([bandWidth, maxBandWidth]) ?? 0
    }

    /**
     * Maximum width a single value can take up on the axis.
     * Not meaningful if no band values are given.
     */
    @computed get bandWidth(): number | undefined {
        const { bandValues } = this.config
        if (!bandValues) return undefined
        return AbstractAxis.calculateBandWidth({
            values: bandValues,
            scale: this.d3_scale,
        })
    }

    private static makeScaleNice(
        scale: ScaleLinear<number, number>,
        totalTicksTarget: number
    ): { scale: ScaleLinear<number, number>; ticks?: number[] } {
        let ticks = scale.ticks(totalTicksTarget)

        // use d3's nice function when there is only one tick
        if (ticks.length < 2) return { scale: scale.nice(totalTicksTarget) }

        const tickStep = ticks[1] - ticks[0]
        const firstTick = ticks[0]
        const lastTick = R.last(ticks)!

        // if the the max or min value exceeds the last grid line by more than 25%,
        // expand the domain to include an additional grid line
        const [minValue, maxValue] = scale.domain()
        if (maxValue > lastTick + 0.25 * tickStep) {
            scale.domain([scale.domain()[0], lastTick + tickStep])
            ticks = [...ticks, lastTick + tickStep]
        }
        if (minValue < firstTick - 0.25 * tickStep) {
            scale.domain([firstTick - tickStep, scale.domain()[1]])
            ticks = [firstTick - tickStep, ...ticks]
        }

        return { scale, ticks }
    }

    private niceTicks?: number[]
    @computed private get d3_scale(): Scale {
        const d3Scale = this.isLogScale ? scaleLog : scaleLinear
        let scale = d3Scale().domain(this.domain).range(this.range)

        if (this.nice && !this.isLogScale) {
            const { scale: niceScale, ticks: niceTicks } =
                AbstractAxis.makeScaleNice(scale, this.totalTicksTarget)
            scale = niceScale
            this.niceTicks = niceTicks
        } else {
            this.niceTicks = undefined
        }

        if (this.config.bandValues) {
            // compute bandwidth and adjust the scale
            const bandWidth = AbstractAxis.calculateBandWidth({
                values: this.config.bandValues,
                scale,
            })
            const offset = bandWidth / 2 + OUTER_PADDING
            const r = scale.range()
            return scale.range([r[0] + offset, r[1] - offset])
        } else {
            return scale
        }
    }

    @computed get rangeSize(): number {
        return Math.abs(this.range[1] - this.range[0])
    }

    @computed get rangeMax(): number {
        return Math.max(this.range[1], this.range[0])
    }

    @computed get rangeMin(): number {
        return Math.min(this.range[1], this.range[0])
    }

    @computed get rangeCenter(): number {
        return this.rangeMin + this.rangeSize / 2
    }

    /** The number of ticks we should _aim_ to show, not necessarily a strict target. */
    @computed private get totalTicksTarget(): number {
        // Chose 1.8 here by trying a bunch of different faceted charts and figuring out what
        // a reasonable lower bound is.
        // NOTE: This setting is used between both log & linear axes, check both when tweaking.
        // -@danielgavrilov, 2021-06-15
        return Math.round(
            R.clamp(this.rangeSize / (this.fontSize * 1.8), {
                min: this.minTicks,
                max: this.maxTicks,
            })
        )
    }

    /**
     * The time interval of a time axis, or `undefined` if the column isn't a
     * time column or the ticks are author-supplied
     */
    @computed protected get timeTickInterval(): TimeInterval | undefined {
        const column = this.formatColumn
        if (this.config.ticks || !column?.isTimeColumn) return undefined
        return column.timeInterval
    }

    /**
     * Interval-aware ticks (values + labels) for time axes that support them;
     * `undefined` otherwise, so the axis falls through to the generic pipeline.
     */
    @computed protected get timeAxisTicks(): Tickmark[] | undefined {
        const interval = this.timeTickInterval
        if (interval === undefined) return undefined

        const { domain, totalTicksTarget: targetCount } = this
        const { bandValues } = this.config

        return match(interval)
            .with(TimeInterval.Year, () => undefined)
            .with(TimeInterval.Decade, () =>
                bandValues
                    ? undefined
                    : buildDecadeAxisTicks({ domain, targetCount })
            )
            .with(
                P.union(
                    TimeInterval.Day,
                    TimeInterval.Week,
                    TimeInterval.Month,
                    TimeInterval.Quarter
                ),
                (interval) =>
                    buildSubYearlyAxisTicks({
                        interval,
                        domain,
                        targetCount,
                        bandValues,
                    })
            )
            .exhaustive()
    }

    /** One labelled tick per discrete band */
    @computed private get bandTicks(): Tickmark[] | undefined {
        const { bandValues } = this.config
        if (!bandValues) return undefined
        return bandValues.map((value) => ({ value, priority: 2 }))
    }

    getTickValues(): Tickmark[] {
        return this.getCandidateTickValues().filter((tick) =>
            this.isBeforeExclusiveDomainEnd(tick.value)
        )
    }

    private getCandidateTickValues(): Tickmark[] {
        const { d3_scale, timeAxisTicks } = this

        if (timeAxisTicks) return timeAxisTicks

        let ticks: Tickmark[]

        const manualTicks = this.config.ticks ?? this.bandTicks
        if (manualTicks) {
            // If custom ticks are supplied, use them without any transformations or additions.
            const [minValue, maxValue] = d3_scale.domain()
            const processedTicks = manualTicks
                // replace ±Infinity with minimum/maximum
                .map((tick) => {
                    if (tick.value === -Infinity)
                        return { ...tick, value: minValue }
                    if (tick.value === Infinity)
                        return { ...tick, value: maxValue }
                    return tick
                })
                // filter out custom ticks outside the plottable area
                .filter(
                    (tick) => tick.value >= minValue && tick.value <= maxValue
                )

            return _.uniqBy(processedTicks, (tick) => tick.value)
        } else if (this.isLogScale) {
            // Show a bit more ticks for log axes
            const maxLabelledTicks = Math.round(this.totalTicksTarget * 1.25)
            const maxTicks = Math.round(this.totalTicksTarget * 3)

            // This is a wild heuristic that decides how many tick lines and grid lines we want to
            // show for log charts.
            //
            // It tries to achive multiple goals:
            // * make it obvious for the user which values they're looking at
            // * ideally, make it very clear that this is a log axis by looking like log paper
            // * (but) don't overwhelm the user
            // * avoid cases where only one tick is shown for the whole axis (we had those!)
            //
            // This code roughly works as follows:
            // First, we let d3 generate ticks for the axis. d3 gives values of the form `y * 10^x`,
            // with 0 < y < 10.
            // We then assign priorities to these values:
            // * priority 1 (highest) to values of the form `1 * 10^x` (e.g. 100)
            // * priority 2 to values of the form `2 * 10^x` or `5 * 10^x` (e.g. 5, 2000)
            // * priority 3 (lowest) to all other ("in-between") values (e.g. 70, 300)
            //
            // We then decide depending on the number of tick candidates what to do:
            // * if we have less than `maxLabelledTicks`, just show all
            // * if we have between `maxLabelledTicks` and `maxTicks`, show all "in-between" lines
            //   as faint grid lines without labels to give the chart that log paper look.
            //   We also show all priority 1 and 2 lines with labels, because there aren't too many
            //   of them.
            // * otherwise, remove priority 3 and, if necessary, priority 2 labels until we're below
            //   `maxLabelledTicks` labels overall
            //
            // -@MarcelGerber, 2020-08-07
            const tickCandidates = d3_scale.ticks(maxLabelledTicks)
            ticks = tickCandidates.map((value) => {
                // 10^x
                if (Math.fround(Math.log10(value)) % 1 === 0)
                    return { value, priority: 1 }
                // 5 * 10^x
                else if (Math.fround(Math.log10(value * 2)) % 1 === 0)
                    return { value, priority: 2 }
                // 2 * 10^x
                else if (Math.fround(Math.log10(value / 2)) % 1 === 0)
                    return { value, priority: 2 }
                return { value, priority: 3 }
            })

            if (ticks.length > maxLabelledTicks) {
                if (ticks.length <= maxTicks) {
                    // Convert all "in-between" lines to faint grid lines without labels,
                    // but only do so if there are at least 2 labelled ticks
                    const priorityTicks = ticks.filter((t) => t.priority < 3)
                    if (priorityTicks.length >= 2) {
                        ticks = ticks.map((tick) =>
                            tick.priority === 3
                                ? { ...tick, faint: true, gridLineOnly: true }
                                : tick
                        )
                    }
                } else {
                    // Remove some tickmarks again because the chart would get too overwhelming
                    // otherwise
                    for (let priority = 3; priority > 1; priority--) {
                        if (ticks.length > maxLabelledTicks)
                            ticks = ticks.filter(
                                (tick) => tick.priority < priority
                            )
                    }
                }
            }
        } else {
            const d3_ticks =
                this.niceTicks ?? d3_scale.ticks(this.totalTicksTarget)

            // Only use priority 2 here because we want the start / end ticks
            // to be priority 1
            ticks = d3_ticks.map((tickValue) => ({
                value: tickValue,
                priority: 2,
            }))
        }

        if (this.hideFractionalTicks)
            ticks = ticks.filter((t) => t.value % 1 === 0)

        // mark value=0 ticks as solid for non-time columns
        if (!this.formatColumn?.isTimeColumn) {
            ticks = ticks.map((tick) =>
                tick.value === 0 ? { ...tick, solid: true } : tick
            )
        }

        return _.uniq(ticks)
    }

    @computed private get tickFormattingOptions(): TickFormattingOptions {
        const options: TickFormattingOptions = {
            ...this.config.tickFormattingOptions,
            roundingMode: OwidVariableRoundingMode.decimalPlaces,
        }

        // The chart's tick formatting function is used by default to format axis ticks. This means
        // that the chart's `numDecimalPlaces` is also used by default to format the axis ticks.
        //
        // However, the author-specified decimal places are not always appropriate for rendering
        // ticks, because:
        // 1. Subsets of the data may require higher fidelity, e.g. users can use the timeline to
        //    end up in a subset of the dataset where values happen to be much lower than usual.
        // 2. Ticks may be rendered at granularities that may not exist in the data, e.g. the data
        //    may only contain 0 and 1, but we may show ticks in between those values.
        //
        // Therefore, when formatting ticks, we determine the `numDecimalPlaces` automatically, by
        // finding the smallest difference between any pair of ticks and making sure that we have
        // sufficient decimal places to express the difference to the first significant figure (the
        // first non-zero digit).
        //
        // One significant figure is sufficient because we use D3's ticks() and that creates
        // "uniformly-spaced, nicely-rounded values [...] where each value is a power of ten
        // multiplied by 1, 2 or 5"
        // See: https://github.com/d3/d3-array/blob/master/README.md#ticks
        //
        // -@danielgavrilov, 2020-05-27
        const minDist = _.min(
            rollingMap(this.baseTicks, (a, b) => Math.abs(a.value - b.value))
        )
        if (minDist !== undefined) {
            // Find the decimal places required to reach the first non-zero digit
            const dp = -numberMagnitude(minDist) + 1
            if (dp >= 0) {
                options.numDecimalPlaces = dp
            }

            // The same requirement expressed in significant figures, for
            // abbreviated ticks (e.g. 10.02M) whose precision counts from the
            // value's leading digit rather than from the decimal point. Only
            // set when it exceeds the formatter's default of 3, e.g. for a
            // narrow domain at a high magnitude like [10.02M, 10.08M]
            if (!this.isLogScale) {
                const maxAbs = _.max(
                    this.baseTicks.map((tick) => Math.abs(tick.value))
                )
                if (maxAbs) {
                    const sigFigs =
                        numberMagnitude(maxAbs) - numberMagnitude(minDist) + 1
                    if (sigFigs > 3) {
                        options.abbreviationSignificantFigures = sigFigs
                    }
                }
            }
        }
        return options
    }

    /**
     * Returns a performant function that places values on this axis.
     * It reads the MobX observables once upfront, and then constructs a
     * simple (non-reactive) function that places points on the axis.
     * This is >10x faster than the alternative of reading the observable
     * state every single time.
     * Use it whenever you need to place 10+ points in a loop.
     */
    @computed get placer(): (value: number) => number {
        const { range, isLogScale } = this
        if (!range) {
            return (value: number): number => {
                console.error(
                    "Can't place value on scale without a defined output range"
                )
                return value
            }
        }

        const rejectNonPositive = (value: number): number => {
            console.error(`Can't have ${value} which is <= 0 on a log scale`)
            return value
        }

        const { domain } = this
        if (domain[0] === domain[1]) {
            // When the domain is a single value, the D3 scale will by default place
            // the value at the middle of the range.
            // We instead want to customize what happens - sometimes we want to place the point
            // at the start of the range instead.
            // see https://github.com/owid/owid-grapher/pull/1367#issuecomment-1090845181.
            //
            // -@marcelgerber, 2022-04-12
            const placedValue = this.placeOnSingleValueDomain(range)
            if (placedValue !== undefined)
                return (value: number): number =>
                    isLogScale && value <= 0
                        ? rejectNonPositive(value)
                        : placedValue
        }

        const scale = this.d3_scale
        return (value: number): number => {
            if (isLogScale && value <= 0) return rejectNonPositive(value)
            const placedValue = scale(value)
            if (placedValue === undefined) {
                console.error(`Placed value is undefined for ${value}`)
                return value
            }
            return placedValue
        }
    }

    private placeOnSingleValueDomain(range: ValueRange): number | undefined {
        switch (this.config.singleValueAxisPointAlign) {
            case AxisAlign.start:
                return range[0]
            case AxisAlign.end:
                return range[1]
            case AxisAlign.middle:
            case undefined:
                return (range[0] + range[1]) / 2
        }
        return undefined
    }

    place(value: number): number {
        return this.placer(value)
    }

    /** This function returns the inverse of place - i.e. given a screen space
     *  coordinate, it returns the corresponding domain value. This is useful
     *  for cases where you want to make sure that something is at least one pixel high.
     */
    invert(value: number): number {
        return this.d3_scale.invert(value)
    }

    @computed get tickFontSize(): number {
        return this.config.tickFontSize
    }

    @computed protected get baseTicks(): Tickmark[] {
        return this.getTickValues().filter((tick) => !tick.gridLineOnly)
    }

    private isBeforeExclusiveDomainEnd(value: number): boolean {
        return !this.isDomainEndExclusive || value < this.domain[1]
    }

    formatTick(
        tick: number,
        formattingOptionsOverride?: TickFormattingOptions
    ): string {
        const tickFormattingOptions: TickFormattingOptions = {
            ...this.tickFormattingOptions,
            ...formattingOptionsOverride,
        }
        return (
            this.formatColumn?.formatForTick(tick, tickFormattingOptions) ??
            tick.toString()
        )
    }

    @computed get labelFontSize(): number {
        return this.config.labelFontSize
    }

    @computed get labelTextWrap():
        | MarkdownTextWrap
        | TextWrapGroup
        | undefined {
        if (!this.label) return

        const textWrapProps = {
            maxWidth: this.labelMaxWidth,
            fontSize: this.labelFontSize,
            lineHeight: 1,
            detailsOrderedByReference:
                this.axisManager?.detailsOrderedByReference,
        }

        const { mainLabel, unit: labelUnit } = makeAxisLabel({
            label: this.label,
            displayUnit: this.formatColumn?.displayUnit,
        })
        const unit = this.config.hideLabelUnit ? undefined : labelUnit

        const mainLabelFragment = {
            text: mainLabel,
            fontWeight: 700,
            markdown: true,
        }

        const logScaleNotice = this.config.shortenLabelLogNotice
            ? "log axis"
            : "plotted on a logarithmic axis"

        if (unit) {
            const secondaryText = this.isLogScale
                ? `(${unit}; ${logScaleNotice})`
                : `(${unit})`
            return new TextWrapGroup({
                fragments: [mainLabelFragment, { text: secondaryText }],
                ...textWrapProps,
            })
        }

        if (this.isLogScale) {
            return new TextWrapGroup({
                fragments: [mainLabelFragment, { text: `(${logScaleNotice})` }],
                ...textWrapProps,
            })
        }

        return new MarkdownTextWrap({
            text: mainLabel,
            fontWeight: 700,
            ...textWrapProps,
        })
    }

    @computed get labelHeight(): number {
        return this.labelTextWrap
            ? this.labelTextWrap.height + this.labelPadding
            : 0
    }
}

export class HorizontalAxis extends AbstractAxis {
    constructor(config: AxisConfig, axisManager?: AxisManager) {
        super(config, axisManager)

        makeObservable(this)
    }

    clone(): HorizontalAxis {
        return new HorizontalAxis(this.config, this.axisManager)._update(this)
    }

    @computed get orient(): Position {
        // Default to `bottom` unless overriden to `top`.
        return this.config.orient === Position.top
            ? Position.top
            : Position.bottom
    }

    @computed get labelOffset(): number {
        return this.labelHeight
    }

    @computed get labelMaxWidth(): number {
        return this.rangeSize
    }

    @computed get height(): number {
        const {
            hideAxis,
            labelOffset,
            tickPadding,
            config: { minSize = 0 },
        } = this

        if (hideAxis) return 0

        const paddedTickHeight = this.hasTickLabels
            ? this.tickFontSize + tickPadding
            : 0

        return Math.max(paddedTickHeight + labelOffset, minSize)
    }

    @computed get size(): number {
        return this.height
    }

    @computed get endpointTickLabels(): TickLabelPlacement[] {
        const { formatColumn } = this

        // For time columns, ticks sit on calendar-nice values that don't
        // necessarily include the endpoints, so use the domain instead
        if (formatColumn?.isTimeColumn) {
            const [start, end] = this.domain

            const startLabel = Number.isFinite(start)
                ? this.placeTickLabel(
                      start,
                      formatColumn.formatTimeShort(start)
                  )
                : undefined

            const lastTime =
                this.isDomainEndExclusive && formatColumn instanceof TimeColumn
                    ? formatColumn.addPeriods(end, -1)
                    : end

            const endLabel =
                Number.isFinite(end) && lastTime !== start
                    ? this.placeTickLabel(
                          end,
                          // Include the full plotted range for sub-yearly data
                          formatColumn.formatTimeShortEnd(lastTime)
                      )
                    : undefined

            return hideOverlappingTickLabels(
                excludeUndefined([startLabel, endLabel]),
                { padding: 3 }
            )
        }

        return pickOutermostTickLabels(this.tickLabels, (label) => label.x)
    }

    protected override get baseTicks(): Tickmark[] {
        if (this.timeAxisTicks) return this.getTickValues()

        let ticks = this.getTickValues().filter(
            (tick): boolean => !tick.gridLineOnly
        )
        const { domain } = this

        // Make sure the start and end values are present, if they're whole numbers
        const startEndPrio = this.isLogScale ? 2 : 1
        if (domain[0] % 1 === 0)
            ticks = [
                {
                    value: domain[0],
                    priority: startEndPrio,
                },
                ...ticks,
            ]
        if (
            domain[1] % 1 === 0 &&
            this.hideFractionalTicks &&
            !this.isDomainEndExclusive
        )
            ticks = [
                ...ticks,
                {
                    value: domain[1],
                    priority: startEndPrio,
                },
            ]

        // sort by value, then priority.
        // this way, we don't end up with two ticks of the same value but different priorities.
        // instead, we deduplicate by choosing the highest priority (i.e. lowest priority value).
        const sortedTicks = _.sortBy(ticks, [
            (t): number => t.value,
            (t): number => t.priority,
        ])
        return _.sortedUniqBy(sortedTicks, (t) => t.value)
    }

    /**
     * Whether the axis shows any tick labels. Mirrors the branches of
     * `tickLabels` without placing them, so callers that only need to know
     * whether there are labels don't pay for the layout computation.
     */
    @computed private get hasTickLabels(): boolean {
        if (this.config.hideTickLabels) return false

        // A sub-yearly time axis picks its ticks before the generic
        // pipeline below gets a say
        const interval = this.timeTickInterval
        if (interval !== undefined && isSubYearly(interval)) {
            // A discrete axis labels its band values and nothing else: each
            // labeling option it chooses from labels at least one band, and if
            // none of them fit it falls back to one label per band
            if (this.config.bandValues) return this.config.bandValues.length > 0

            // A continuous axis usually has labels, either because it is labelled
            // via the calendar ticks code path, or because that code path returns
            // `undefined` and then we fall back to the same `baseTicks` logic
            // that otherwise runs, and we then know that `domain[0]` is a whole
            // number and thus there is at least this one tick.
        }

        // The generic pipeline keeps the domain start whenever it's a whole
        // number, so any such domain has at least one tick.
        if (this.domain[0] % 1 === 0) return true

        return this.baseTicks.length > 0
    }

    @computed get tickLabels(): TickLabelPlacement[] {
        // A discrete (band) time axis shows a single evenly-spaced labeling:
        // the finest one that fits (every day, then week, month, quarter, year, …)
        const interval = this.timeTickInterval
        if (
            interval !== undefined &&
            isSubYearly(interval) &&
            this.config.bandValues
        ) {
            const options = getDiscreteSubYearlyTickOptions({
                interval,
                bandValues: this.config.bandValues,
            })
            for (const option of options) {
                // Denser options can't fit, so don't bother measuring them
                if (option.length > MAX_TICK_LABEL_COUNT) continue

                const placedTickLabels = option.map((tick) =>
                    this.placeTickLabel(tick.value, tick.label)
                )
                if (labelsFit(placedTickLabels, { padding: 3 }))
                    return placedTickLabels
            }
            // If no evenly-spaced option fits, fall through to the greedy labeling below
        }

        // Otherwise: place all ticks greedily, then drop individual overlaps.
        const placedTickLabels = _.sortBy(
            this.baseTicks,
            (tick) => tick.priority
        ).map((tick) => this.placeTickLabel(tick.value, tick.label))
        return hideOverlappingTickLabels(placedTickLabels, { padding: 3 })
    }

    placeTickLabel(value: number, label?: string): TickLabelPlacement {
        const formattedValue = label ?? this.formatTick(value)
        const { width, height } = Bounds.forText(formattedValue, {
            fontSize: this.tickFontSize,
        })
        let x = this.place(value)
        let xAlign = HorizontalAlign.center
        const left = x - width / 2
        const right = x + width / 2
        const offset = this.bandWidth ? this.bandWidth / 2 + OUTER_PADDING : 0
        if (
            this.shouldOffsetTickLabelAtStart &&
            left < this.rangeMin - offset
        ) {
            x = this.rangeMin
            xAlign = HorizontalAlign.left
        }
        if (this.shouldOffsetTickLabelAtEnd && right > this.rangeMax + offset) {
            x = this.rangeMax
            xAlign = HorizontalAlign.right
        }
        return {
            value,
            formattedValue,
            x,
            y: 0,
            width,
            height,
            xAlign,
            isHidden: false,
        }
    }

    // Add some padding before checking for intersection
    protected doIntersect(bounds: Bounds, bounds2: Bounds): boolean {
        return bounds.intersects(bounds2.padWidth(-5))
    }
}

export class VerticalAxis extends AbstractAxis {
    constructor(config: AxisConfig, axisManager?: AxisManager) {
        super(config, axisManager)

        makeObservable(this)
    }

    clone(): VerticalAxis {
        return new VerticalAxis(this.config, this.axisManager)._update(this)
    }

    @computed get orient(): Position {
        return Position.left
    }

    @computed get labelMaxWidth(): number {
        return this.axisManager?.axisBounds?.width ?? Infinity
    }

    @computed get labelOffsetTop(): number {
        return this.labelHeight
    }

    @computed get width(): number {
        const {
            hideAxis,
            tickPadding,
            config: { minSize = 0 },
        } = this

        if (hideAxis) return 0
        if (this.config.hideTickLabels) return minSize

        const maxTickWidth = _.max(this.tickLabels.map((tick) => tick.width))
        const paddedTickWidth = maxTickWidth ? maxTickWidth + tickPadding : 0

        return Math.max(paddedTickWidth, minSize)
    }

    @computed get height(): number {
        return this.rangeSize
    }

    @computed get size(): number {
        return this.width
    }

    @computed get endpointTickLabels(): TickLabelPlacement[] {
        return pickOutermostTickLabels(this.tickLabels, (label) => label.y)
    }

    @computed get tickLabels(): TickLabelPlacement[] {
        const { domain } = this

        const tickLabels = _.sortBy(
            this.baseTicks,
            (tick) => tick.priority
        ).map((tick) => this.placeTickLabel(tick.value))

        // hide overlapping ticks, and allow for some padding
        let visibleTicks = hideOverlappingTickLabels(tickLabels, { padding: 3 })

        // if we end up with too few ticks, try again with less padding
        if (visibleTicks.length < this.minTicks) {
            visibleTicks = hideOverlappingTickLabels(tickLabels, { padding: 1 })
        }

        // if we still have too few ticks, de-prioritize the zero tick
        // if it's a start or end value and drawn as a solid line
        if (visibleTicks.length < this.minTicks) {
            const updatedBaseTicks = _.cloneDeep(this.baseTicks)
            if (domain[0] === 0 || domain[1] === 0) {
                const zeroIndex = updatedBaseTicks
                    .map((tick) => tick.value)
                    .indexOf(0)
                if (zeroIndex >= 0 && updatedBaseTicks[zeroIndex].solid) {
                    updatedBaseTicks[zeroIndex] = {
                        value: 0,
                        priority: 3,
                    }
                }
            }

            const tickLabels = _.sortBy(
                updatedBaseTicks,
                (tick) => tick.priority
            ).map((tick) => this.placeTickLabel(tick.value))
            visibleTicks = hideOverlappingTickLabels(tickLabels, { padding: 1 })
        }

        return visibleTicks
    }

    placeTickLabel(value: number): TickLabelPlacement {
        const formattedValue = this.formatTick(value)
        const { width, height } = Bounds.forText(formattedValue, {
            fontSize: this.tickFontSize,
        })
        const y = this.place(value)
        return {
            value,
            formattedValue,
            x: 0,
            y,
            width,
            height,
            xAlign: HorizontalAlign.right,
            yAlign: VerticalAlign.middle,
            isHidden: false,
        }
    }

    @computed get shouldShowLogNotice(): boolean {
        return this.isLogScale && !this.labelTextWrap
    }

    @computed get logNoticeTextWrap(): MarkdownTextWrap | undefined {
        if (!this.shouldShowLogNotice) return undefined

        const fontSize = scaleFontSize(10.75, this.fontSize)

        return new MarkdownTextWrap({
            text: "log axis",
            maxWidth: Infinity, // No line breaks
            fontSize,
        })
    }

    @computed get logNoticeWidth(): number {
        return this.logNoticeTextWrap ? this.logNoticeTextWrap.width : 0
    }

    @computed get logNoticeHeight(): number {
        const padding = this.tickFontSize
        return this.logNoticeTextWrap
            ? this.logNoticeTextWrap.height + padding
            : 0
    }
}

interface DualAxisProps {
    bounds?: Bounds
    horizontalAxis: HorizontalAxis
    verticalAxis: VerticalAxis
    comparisonLines?: ComparisonLineConfig[]
}

// DualAxis has the important task of coordinating two axes so that they work together!
// There is a *two-way dependency* between the bounding size of each axis.
// e.g. if the y axis becomes wider because a label is present, the x axis then has less
// space to work with, and vice versa
export class DualAxis {
    private readonly props: DualAxisProps

    constructor(props: DualAxisProps) {
        makeObservable(this)
        this.props = props
    }

    @computed get horizontalAxis(): HorizontalAxis {
        const axis = this.props.horizontalAxis.clone()
        axis.range = this.innerBounds.xRange()
        return axis
    }

    @computed get verticalAxis(): VerticalAxis {
        const axis = this.props.verticalAxis.clone()
        axis.range = this.innerBounds.yRange()
        return axis
    }

    // We calculate an initial height from the range of the input bounds
    @computed private get horizontalAxisSize(): number {
        const axis = this.props.horizontalAxis.clone()
        axis.range = [0, this.bounds.width - this.verticalAxisSize]
        return axis.size
    }

    // We calculate an initial width from the range of the input bounds
    @computed private get verticalAxisSize(): number {
        const axis = this.props.verticalAxis.clone()
        axis.range = [0, this.bounds.height]
        return axis.size
    }

    // Now we can determine the "true" inner bounds of the dual axis
    @computed get innerBounds(): Bounds {
        return (
            this.bounds
                // Add padding to account for the width of the vertical axis
                // and the height of the horizontal axis
                .pad({
                    [this.props.horizontalAxis.orient]: this.horizontalAxisSize,
                    [this.props.verticalAxis.orient]: this.verticalAxisSize,
                })
                // Make space for the y-axis label if plotted above the axis
                .padTop(this.props.verticalAxis.labelOffsetTop)
                // Make space for vertical comparison line labels if any
                .padTop(this.comparisonLines.topPadding)
                .padTop(
                    this.shouldShowLogNotice
                        ? this.props.verticalAxis.logNoticeHeight
                        : 0
                )
        )
    }

    @computed get bounds(): Bounds {
        return this.props.bounds ?? DEFAULT_GRAPHER_BOUNDS
    }

    @computed get comparisonLines(): ComparisonLines {
        return new ComparisonLines(this.props.comparisonLines ?? [], {
            dualAxis: this,
            baseFontSize: this.props.verticalAxis.fontSize,
        })
    }

    @computed private get shouldShowLogNotice(): boolean {
        return (
            this.props.verticalAxis.shouldShowLogNotice &&
            // Only show the notice if it fits in the margin
            this.props.verticalAxis.logNoticeWidth <= this.verticalAxisSize
        )
    }
}

/**
 * Whether no two labels overlap, keeping at least `padding` of space between them.
 *
 * Expects `tickLabels` in the order they appear on the axis, so that it suffices
 * to compare neighbours.
 */
function labelsFit(
    tickLabels: TickLabelPlacement[],
    { padding = 0 }: { padding?: number } = {}
): boolean {
    for (let i = 0; i < tickLabels.length - 1; i++) {
        if (
            doIntersect(
                // Expand bounds so that labels aren't too close together
                boundsFromLabelPlacement(tickLabels[i]).expand(padding),
                boundsFromLabelPlacement(tickLabels[i + 1]).expand(padding)
            )
        )
            return false
    }
    return true
}

function pickOutermostTickLabels(
    tickLabels: TickLabelPlacement[],
    position: (label: TickLabelPlacement) => number
): TickLabelPlacement[] {
    if (tickLabels.length < 2) return tickLabels
    return [_.minBy(tickLabels, position)!, _.maxBy(tickLabels, position)!]
}

/**
 * Drops each label that overlaps an earlier (higher-priority) one, returning the
 * survivors. `padding` is the minimum space kept between them.
 */
function hideOverlappingTickLabels(
    tickLabels: TickLabelPlacement[],
    { padding = 0 }: { padding?: number } = {}
): TickLabelPlacement[] {
    for (let i = 0; i < tickLabels.length; i++) {
        for (let j = i + 1; j < tickLabels.length; j++) {
            const t1 = tickLabels[i],
                t2 = tickLabels[j]
            if (t1 === t2 || t1.isHidden || t2.isHidden) continue
            if (
                doIntersect(
                    // Expand bounds so that labels aren't too close together
                    boundsFromLabelPlacement(t1).expand(padding),
                    boundsFromLabelPlacement(t2).expand(padding)
                )
            )
                t2.isHidden = true
        }
    }
    return tickLabels.filter((tick) => !tick.isHidden)
}
