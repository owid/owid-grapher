import { useMemo } from "react"
import type { ScaleLinear, ScaleLogarithmic } from "d3-scale"

import { Bounds } from "@ourworldindata/utils"

import type { IncomeDistributionChartModel } from "../../core/chartModel.js"
import type { PlotRect } from "../../core/chartGeometry.js"
import {
    placeCurveLabels,
    type CurveLabelCandidate,
    type CurveLabelLayout,
    type LabelBox,
} from "../../core/curveLabels.js"
import { displayEntityName } from "../../core/entityLabels.js"
import {
    layoutPovertyLineLabel,
    povertyLineMaxBallY,
} from "../../core/povertyLineLabel.js"
import {
    placeRegionLabels,
    type RegionBandPixels,
    type RegionLabel,
} from "../../core/regionLabels.js"
import { COUNTRY_LABEL_FONT_WEIGHT } from "./AreaLayer.js"
import type { PovertyLineText } from "./PovertyLine.js"

const REGION_LABEL_FONT_SIZES = [14, 13, 12, 11, 10, 9] as const
const REGION_LABEL_FONT_SIZES_NARROW = [13, 12, 11, 10, 9] as const

const COUNTRY_LABEL_FONT_SIZE = 12
const COUNTRY_LABEL_FONT_SIZE_NARROW = 11
/** Line height of a country label as a multiple of its font size, for its box */
const COUNTRY_LABEL_LINE_HEIGHT = 1.2
/**
 * Countries view: room kept between the plot's top and the tallest peak for
 * the label above it, which mustn't run into the poverty line's label
 */
export const COUNTRY_LABEL_HEADROOM = 30
/** More countries than this are labelled directly only up to it; the rest go to the legend */
const MAX_COUNTRY_LABELS = 6
const MAX_COUNTRY_LABELS_NARROW = 4
/** Country labels stay this far below the plot's top, clear of the poverty line's label */
const COUNTRY_LABEL_TOP_INSET = 9
/** Room kept between the country labels and the poverty line's label, in px */
const POVERTY_LINE_LABEL_MARGIN = 4

/**
 * The labels drawn on the data: the regions' names inside their bands
 * (global view), or the countries' names above their curves (countries
 * view), the latter keeping clear of whatever floats over the plot and of
 * the poverty line's label.
 */
export function useChartLabels({
    model,
    xScale,
    yScale,
    plot,
    width,
    isNarrow,
    showSeriesLabels,
    ghostSeries,
    lineForLabels,
    hasClearButton,
    obstacles,
    legendBox,
    curveTopAt,
}: {
    model: IncomeDistributionChartModel
    xScale: ScaleLogarithmic<number, number>
    yScale: ScaleLinear<number, number>
    plot: PlotRect
    /** The chart's width, which the labels stay within */
    width: number
    isNarrow: boolean
    showSeriesLabels: boolean
    ghostSeries: boolean
    /** The poverty line's label the country labels keep clear of (see dragStartLine) */
    lineForLabels: PovertyLineText | null
    /** Whether that label has a × after it */
    hasClearButton: boolean
    obstacles: LabelBox[] | undefined
    legendBox: LabelBox | undefined
    /** What's drawn, which the poverty line's label covers as little as it can */
    curveTopAt: (x: number) => number
}): {
    regionLabels: RegionLabel[]
    countryLabels: CurveLabelLayout | undefined
    countryLabelFontSize: number
} {
    const incomes = model.grid.incomes
    const { isStacked } = model
    const {
        left: plotLeft,
        right: plotRight,
        top: plotTop,
        bottom: plotBottom,
    } = plot

    const regionLabels = useMemo(() => {
        if (!isStacked || !showSeriesLabels || ghostSeries) return []
        const bands: RegionBandPixels[] = model.series.map((band) => ({
            region: band.region,
            points: incomes.map((income, i) => ({
                x: xScale(income),
                top: yScale(band.y1[i]),
                bottom: yScale(band.y0[i]),
            })),
        }))
        return placeRegionLabels(bands, {
            fontSizes: isNarrow
                ? REGION_LABEL_FONT_SIZES_NARROW
                : REGION_LABEL_FONT_SIZES,
            // Measured rather than estimated from the character count, so
            // the label is as large as its band really allows
            measureAspect: (label) =>
                Bounds.forText(displayEntityName(label), {
                    fontSize: 16,
                    fontWeight: 700,
                }).width / 16,
        })
    }, [
        isStacked,
        model.series,
        incomes,
        xScale,
        yScale,
        isNarrow,
        showSeriesLabels,
        ghostSeries,
    ])

    const povertyLineLabelBox = useMemo((): LabelBox | undefined => {
        if (isStacked || !lineForLabels) return undefined
        const { box } = layoutPovertyLineLabel({
            x: xScale(lineForLabels.income),
            ballY: plotTop,
            maxBallY: povertyLineMaxBallY(plotTop, plotBottom),
            width,
            title: lineForLabels.title,
            label: lineForLabels.label,
            hint: lineForLabels.hint,
            hasClear: hasClearButton,
            curveTopAt,
            // As the line's own label (see IncomeDistributionChart)
            obstacles: povertyLineObstacles(obstacles, legendBox),
        })
        const m = POVERTY_LINE_LABEL_MARGIN
        return {
            left: box.left - m,
            right: box.right + m,
            top: box.top - m,
            bottom: box.bottom + m,
        }
    }, [
        curveTopAt,
        isStacked,
        lineForLabels,
        xScale,
        plotTop,
        plotBottom,
        width,
        hasClearButton,
        obstacles,
        legendBox,
    ])

    const countryLabelFontSize = isNarrow
        ? COUNTRY_LABEL_FONT_SIZE_NARROW
        : COUNTRY_LABEL_FONT_SIZE
    const countryLabels = useMemo((): CurveLabelLayout | undefined => {
        if (isStacked || !showSeriesLabels) return undefined
        const candidates = model.series.map((s): CurveLabelCandidate => ({
            key: s.key,
            width: Bounds.forText(s.key, {
                fontSize: countryLabelFontSize,
                fontWeight: COUNTRY_LABEL_FONT_WEIGHT,
            }).width,
            points: incomes.map((income, i) => ({
                x: xScale(income),
                y: yScale(s.y1[i]),
            })),
        }))
        const options = {
            bounds: {
                left: plotLeft,
                right: plotRight,
                top: plotTop + COUNTRY_LABEL_TOP_INSET,
                bottom: plotBottom,
            },
            labelHeight: countryLabelFontSize * COUNTRY_LABEL_LINE_HEIGHT,
            maxLabels: isNarrow
                ? MAX_COUNTRY_LABELS_NARROW
                : MAX_COUNTRY_LABELS,
            obstacles: [
                ...(obstacles ?? []),
                ...(legendBox ? [legendBox] : []),
                ...(povertyLineLabelBox ? [povertyLineLabelBox] : []),
            ],
        }
        return placeCurveLabels(candidates, options)
    }, [
        isStacked,
        model.series,
        incomes,
        xScale,
        yScale,
        countryLabelFontSize,
        isNarrow,
        plotLeft,
        plotRight,
        plotTop,
        plotBottom,
        obstacles,
        legendBox,
        povertyLineLabelBox,
        showSeriesLabels,
    ])

    return { regionLabels, countryLabels, countryLabelFontSize }
}

/**
 * What the poverty line's label keeps clear of: the boxes over the plot and
 * the overlay legend
 */
export function povertyLineObstacles(
    obstacles: LabelBox[] | undefined,
    legendBox: LabelBox | undefined
): LabelBox[] {
    return [...(obstacles ?? []), ...(legendBox ? [legendBox] : [])]
}
