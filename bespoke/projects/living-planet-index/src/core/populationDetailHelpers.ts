import { Bounds, formatValue } from "@ourworldindata/utils"
import { TextWrap } from "@ourworldindata/components/src/TextWrap/TextWrap.js"

import type {
    Population,
    ValuesByYearOffset,
} from "./livingPlanetDataHelpers.js"

export interface Observation {
    year: number
    value: number
}

export interface ValueScale {
    name: string
    factor: number
}

export interface DetailChartLayout {
    yLabelRightPx: number
    plotLeftPx: number
    plotRightPx: number
    plotTopPx: number
    plotBottomPx: number
    xTickLabelBaselinePx: number
    yTicks: { yPx: number; label: string }[]
    xTicks: { year: number; xPx: number; anchor: LabelAnchor }[]
    points: {
        year: number
        value: number
        label: string
        xPx: number
        yPx: number
        yearAnchor: LabelAnchor
    }[]
}

export type LabelAnchor = "start" | "middle" | "end"

export type DetailSource =
    | { status: "loading" }
    | { status: "loaded"; lines: string[] }

export interface DetailText {
    unitsLines: string[]
    source: DetailSource
}

export const DETAIL_CHART_HEIGHT_PX = 113
export const DETAIL_FONT_SIZE_PX = 12
export const DETAIL_HOVER_FONT_SIZE_PX = 11
export const DETAIL_X_TICK_FONT_WEIGHT = 500

export const SOURCE_LABEL = "Source:"

const UNITS_FONT_SIZE_PX = 12
const UNITS_FONT_WEIGHT = 700
const UNITS_LINE_HEIGHT_PX = 14
const UNITS_MARGIN_TOP_PX = -4
const CHART_MARGIN_TOP_PX = 8
const SOURCE_FONT_SIZE_PX = 11
const SOURCE_FONT_WEIGHT = 500
const SOURCE_LINE_HEIGHT_PX = 13
const SOURCE_MARGIN_TOP_PX = 13
const DETAIL_PADDING_BOTTOM_PX = 9

const MARGIN_TOP_PX = 7
const MARGIN_BOTTOM_PX = 19
const MARGIN_RIGHT_PX = 6
const Y_LABEL_GAP_PX = 8
const MAX_Y_TICK_COUNT = 4
const Y_STEPS = [
    { mantissa: 1, extraDecimalCount: 0 },
    { mantissa: 2, extraDecimalCount: 0 },
    { mantissa: 2.5, extraDecimalCount: 1 },
    { mantissa: 5, extraDecimalCount: 0 },
]
const MIN_X_TICK_SPACING_PX = 48
const YEAR_STEPS = [1, 2, 5, 10, 20, 50]
const X_TICK_LABEL_BASELINE_PX = 16

const SMALL_VALUE_LIMIT = 0.01
const SMALL_VALUE_SCALES: readonly ValueScale[] = [
    { name: "thousandths", factor: 1e-3 },
    { name: "millionths", factor: 1e-6 },
    { name: "billionths", factor: 1e-9 },
]

const MISSING_UNITS_TEXT = "Units not recorded"

export function formatUnits({
    units,
    unitNote,
}: Pick<Population, "units" | "unitNote">): string {
    if (!units) return MISSING_UNITS_TEXT
    if (!unitNote) return units
    return `${units} (${unitNote.charAt(0).toLowerCase()}${unitNote.slice(1)})`
}

export function layOutDetailText({
    population,
    values,
    citation,
    widthPx,
}: {
    population: Population
    values: ValuesByYearOffset | undefined
    citation: string | undefined
    widthPx: number
}): DetailText {
    const valueScale = values
        ? getValueScale(getObservations(values, population.firstYear))
        : null
    const unitsText = valueScale
        ? `${formatUnits(population)}, in ${valueScale.name}`
        : formatUnits(population)
    return {
        unitsLines: wrapLines(unitsText, {
            widthPx,
            fontSize: UNITS_FONT_SIZE_PX,
            fontWeight: UNITS_FONT_WEIGHT,
        }),
        source:
            citation === undefined
                ? { status: "loading" }
                : {
                      status: "loaded",
                      lines: wrapLines(`${SOURCE_LABEL} ${citation}`, {
                          widthPx,
                          fontSize: SOURCE_FONT_SIZE_PX,
                          fontWeight: SOURCE_FONT_WEIGHT,
                      }),
                  },
    }
}

export function getDetailHeightPx({ unitsLines, source }: DetailText): number {
    const sourceLineCount =
        source.status === "loading" ? 1 : source.lines.length
    return (
        UNITS_MARGIN_TOP_PX +
        unitsLines.length * UNITS_LINE_HEIGHT_PX +
        CHART_MARGIN_TOP_PX +
        DETAIL_CHART_HEIGHT_PX +
        SOURCE_MARGIN_TOP_PX +
        sourceLineCount * SOURCE_LINE_HEIGHT_PX +
        DETAIL_PADDING_BOTTOM_PX
    )
}

export function getValueScale(
    observations: readonly Observation[]
): ValueScale | null {
    const maxValue = getMaxValue(observations)
    if (maxValue === 0 || maxValue >= SMALL_VALUE_LIMIT) return null
    return (
        SMALL_VALUE_SCALES.find(({ factor }) => maxValue / factor >= 1) ??
        SMALL_VALUE_SCALES[SMALL_VALUE_SCALES.length - 1]
    )
}

export function getObservations(
    values: ValuesByYearOffset,
    firstYear: number
): Observation[] {
    const observations: Observation[] = []
    for (const [offset, value] of values.entries()) {
        if (value === null) continue
        observations.push({ year: firstYear + offset, value })
    }
    return observations
}

export function layOutDetailChart({
    observations,
    widthPx,
}: {
    observations: readonly Observation[]
    widthPx: number
}): DetailChartLayout {
    const maxValue = getMaxValue(observations)
    const valueScale = getValueScale(observations)
    const toScaled = (value: number): number =>
        dropFloatError(value / (valueScale?.factor ?? 1))
    const scaledMax = toScaled(maxValue)
    const { values: yTickValues, decimalCount } = getYTicks(
        scaledMax === 0 ? 1 : scaledMax
    )
    const yAxisTop = yTickValues[yTickValues.length - 1]
    const yLabels = yTickValues.map((value) =>
        formatChartValue(value, decimalCount)
    )
    const widestYLabelPx = Math.max(
        0,
        ...yLabels.map(
            (label) =>
                Bounds.forText(label, { fontSize: DETAIL_FONT_SIZE_PX }).width
        )
    )

    const plotLeftPx = widestYLabelPx + Y_LABEL_GAP_PX
    const plotRightPx = widthPx - MARGIN_RIGHT_PX
    const plotTopPx = MARGIN_TOP_PX
    const plotBottomPx = DETAIL_CHART_HEIGHT_PX - MARGIN_BOTTOM_PX

    const getYPx = (value: number): number =>
        plotBottomPx - (value / yAxisTop) * (plotBottomPx - plotTopPx)

    const years = observations.map(({ year }) => year)
    const firstYear = Math.min(...years)
    const lastYear = Math.max(...years)
    const [startYear, endYear] =
        firstYear === lastYear
            ? [firstYear - 1, lastYear + 1]
            : [firstYear, lastYear]
    const getXPx = (year: number): number =>
        plotLeftPx +
        ((year - startYear) / (endYear - startYear)) *
            (plotRightPx - plotLeftPx)

    const xTickYears = getXTickYears({
        observations,
        startYear,
        endYear,
        plotWidthPx: plotRightPx - plotLeftPx,
    })
    const plotEdges = { plotLeftPx, plotRightPx }

    return {
        yLabelRightPx: widestYLabelPx,
        plotLeftPx,
        plotRightPx,
        plotTopPx,
        plotBottomPx,
        xTickLabelBaselinePx: plotBottomPx + X_TICK_LABEL_BASELINE_PX,
        yTicks: yTickValues.map((value, index) => ({
            yPx: getYPx(value),
            label: yLabels[index],
        })),
        xTicks: xTickYears.map((year) => ({
            year,
            xPx: getXPx(year),
            anchor: getYearLabelAnchor(year, getXPx(year), plotEdges),
        })),
        points: observations.map(({ year, value }) => ({
            year,
            value,
            label: formatChartValue(toScaled(value), decimalCount + 1),
            xPx: getXPx(year),
            yPx: getYPx(toScaled(value)),
            yearAnchor: getYearLabelAnchor(year, getXPx(year), plotEdges),
        })),
    }
}

export function getLabelAnchor(
    xPx: number,
    widthPx: number,
    layout: Pick<DetailChartLayout, "plotLeftPx" | "plotRightPx">
): LabelAnchor {
    if (xPx - widthPx / 2 < layout.plotLeftPx) return "start"
    if (xPx + widthPx / 2 > layout.plotRightPx) return "end"
    return "middle"
}

export function getAnchoredLeftPx(
    xPx: number,
    widthPx: number,
    anchor: LabelAnchor
): number {
    if (anchor === "start") return xPx
    if (anchor === "end") return xPx - widthPx
    return xPx - widthPx / 2
}

function getXTickYears({
    observations,
    startYear,
    endYear,
    plotWidthPx,
}: {
    observations: readonly Observation[]
    startYear: number
    endYear: number
    plotWidthPx: number
}): number[] {
    if (observations.length <= 1) return observations.map(({ year }) => year)
    const yearWidthPx = plotWidthPx / (endYear - startYear)
    const step =
        YEAR_STEPS.find(
            (candidate) => candidate * yearWidthPx >= MIN_X_TICK_SPACING_PX
        ) ?? YEAR_STEPS[YEAR_STEPS.length - 1]
    const years: number[] = []
    for (
        let year = Math.ceil(startYear / step) * step;
        year <= endYear;
        year += step
    )
        years.push(year)
    return years
}

function getYTicks(maxValue: number): {
    values: number[]
    decimalCount: number
} {
    for (let power = Math.floor(Math.log10(maxValue)) - 1; ; power++) {
        for (const { mantissa, extraDecimalCount } of Y_STEPS) {
            const step = dropFloatError(mantissa * 10 ** power)
            const count = Math.ceil(dropFloatError(maxValue / step))
            if (count > MAX_Y_TICK_COUNT) continue
            return {
                values: Array.from({ length: count }, (_, index) =>
                    dropFloatError((index + 1) * step)
                ),
                decimalCount: Math.max(0, extraDecimalCount - power),
            }
        }
    }
}

function formatChartValue(value: number, decimalCount: number): string {
    return formatValue(value, {
        numDecimalPlaces: decimalCount,
        numberAbbreviation: "short",
    })
}

function getYearLabelAnchor(
    year: number,
    xPx: number,
    layout: Pick<DetailChartLayout, "plotLeftPx" | "plotRightPx">
): LabelAnchor {
    const widthPx = Bounds.forText(String(year), {
        fontSize: DETAIL_FONT_SIZE_PX,
        fontWeight: DETAIL_X_TICK_FONT_WEIGHT,
    }).width
    return getLabelAnchor(xPx, widthPx, layout)
}

function getMaxValue(observations: readonly Observation[]): number {
    return Math.max(0, ...observations.map(({ value }) => value))
}

function dropFloatError(value: number): number {
    return Number(value.toPrecision(12))
}

function wrapLines(
    text: string,
    {
        widthPx,
        fontSize,
        fontWeight,
    }: { widthPx: number; fontSize: number; fontWeight: number }
): string[] {
    return new TextWrap({
        text,
        maxWidth: widthPx,
        fontSize,
        fontWeight,
    }).lines.map((line) => line.text)
}
