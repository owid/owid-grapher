import * as R from "remeda"

import {
    COUNTRY_COLOR_ROTATION,
    REGION_COLORS,
    WORLD_COLOR,
    WORLD_ENTITY_NAME,
} from "./constants.js"
import {
    aggregateByRegion,
    computeCountrySeries,
    DENSITY_GRID,
    estimateLogDensity,
    stackSeries,
    type DensityGrid,
} from "./density.js"
import { tailFades, type TailFades } from "./tails.js"
import { type IncomeDistributionYear, type Region, type View } from "./types.js"

/** One drawable area of the chart */
export interface ChartSeries {
    /** Entity name: a country or a region */
    key: string
    region: Region
    color: string
    /** Lower and upper edge at each grid point; y0 is all zeros for unstacked curves */
    y0: number[]
    y1: number[]
    /** Countries view: tails to fade out, see tails.ts */
    fades?: TailFades
}

export interface IncomeDistributionChartModel {
    grid: DensityGrid
    /** Bottom-most first; drawn in order */
    series: ChartSeries[]
    /** True for the global view (regions stacked on top of each other), false for countries side by side */
    isStacked: boolean
    /** Largest y1 across `series` */
    yMax: number
    /** Legend entries in display order: regions (global) or the selected countries (countries view) */
    legend: { key: string; color: string }[]
}

/**
 * Builds everything the chart draws from the year's data and the current
 * selection. Global view: every country's population, stacked into one band
 * per World Bank region. Countries view: unstacked per-capita densities of
 * `selectedCountries` (unknown names ignored), coloured with
 * `assignCountryColors`.
 */
export function buildChartModel(args: {
    year: IncomeDistributionYear
    view: View
    selectedCountries: string[]
}): IncomeDistributionChartModel {
    const isStacked = args.view === "global"
    const { series, legend } = isStacked
        ? buildGlobal(args.year)
        : buildCountries(args.year, args.selectedCountries)

    return {
        grid: DENSITY_GRID,
        series,
        isStacked,
        yMax: series.reduce(
            (max, s) => s.y1.reduce((m, y) => Math.max(m, y), max),
            0
        ),
        legend,
    }
}

type ChartModelParts = Pick<IncomeDistributionChartModel, "series" | "legend">

function buildGlobal(year: IncomeDistributionYear): ChartModelParts {
    const countrySeries = computeCountrySeries(year)
    const stack = stackSeries(aggregateByRegion(countrySeries))

    const series = stack.map((s): ChartSeries => ({
        key: s.key,
        region: s.region,
        color: REGION_COLORS[s.region],
        y0: s.y0,
        y1: s.y1,
    }))

    // `series` is bottom-to-top (reverse REGIONS order), so reversing gives REGIONS order
    const legend = series
        .toReversed()
        .map((s) => ({ key: s.key, color: s.color }))

    return { series, legend }
}

function buildCountries(
    year: IncomeDistributionYear,
    selectedCountries: string[]
): ChartModelParts {
    const known = R.unique(
        selectedCountries.filter((name) => year.byName.has(name))
    )
    const names = sortAlphabetically(known)
    // Colours follow the order countries were picked in, so adding one
    // doesn't recolour the rest
    const colors = assignCountryColors(known)
    const zeros = new Array<number>(DENSITY_GRID.incomes.length).fill(0)

    const series = names.map((name): ChartSeries => {
        const country = year.byName.get(name)!
        const y1 = estimateLogDensity(country.avgs)
        return {
            key: name,
            region: country.region,
            color: colors.get(name)!,
            y0: zeros,
            // Per capita, so countries of any size are comparable
            y1,
            fades: tailFades(country.avgs, {
                incomes: DENSITY_GRID.incomes,
                y: y1,
            }),
        }
    })

    const legend = series.map((s) => ({ key: s.key, color: s.color }))
    return { series, legend }
}

/** COUNTRY_COLOR_ROTATION by position in the selection (duplicates ignored), plus WORLD_COLOR for WORLD_ENTITY_NAME */
export function assignCountryColors(countries: string[]): Map<string, string> {
    const colors = new Map<string, string>()
    // The world has its own colour, so it doesn't take a slot in the rotation
    const names = R.unique(
        countries.filter((name) => name !== WORLD_ENTITY_NAME)
    )
    names.forEach((name, i) =>
        colors.set(
            name,
            COUNTRY_COLOR_ROTATION[i % COUNTRY_COLOR_ROTATION.length]
        )
    )
    colors.set(WORLD_ENTITY_NAME, WORLD_COLOR)
    return colors
}

function sortAlphabetically(names: string[]): string[] {
    return names.toSorted((a, b) => a.localeCompare(b, "en"))
}
