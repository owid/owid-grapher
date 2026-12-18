import { ContinentColors } from "@ourworldindata/grapher/src/color/CustomSchemes.js"
import {
    GRAPHER_DENIM,
    GRAY_80,
} from "@ourworldindata/grapher/src/color/ColorConstants.js"

import type { IndexKey, OutcomeKey, SeriesKey } from "./types.js"
import type { Scale } from "./axis.js"

// ------------------------------------------------------------------------------------------------
// Colors: grapher's ContinentColors, so the dots match every other chart on the site
// ------------------------------------------------------------------------------------------------
export function continentColor(continent: string): string {
    return (ContinentColors as Record<string, string>)[continent] ?? GRAY_80
}

/** INACTIVE_SCATTER_POINT_COLOR */
export const INACTIVE_POINT_COLOR = "#e2e2e2"
export const POINT_STROKE = "#666"
export const POINT_STROKE_HOVER = "#333"
/** TICK_COLOR, SOLID_TICK_COLOR */
export const TICK_COLOR = "#ddd"
export const FAINT_TICK_COLOR = "#eee"
export const SOLID_TICK_COLOR = "#999"
export const TICK_LABEL_COLOR = GRAY_80

// ------------------------------------------------------------------------------------------------
// Sizes
// ------------------------------------------------------------------------------------------------
/** SCATTER_POINT_DEFAULT_RADIUS */
export const POINT_RADIUS = 3
/** SCATTER_POINT_MIN_RADIUS */
export const POINT_MIN_RADIUS = 2
/** The largest bubble when sized by population; grapher scales area with a sqrt scale from 0 */
export const POINT_MAX_RADIUS = 14
export const PANEL_MARGIN = { top: 8, right: 10, bottom: 26 }
/** Below this width the four panels stack in one column */
export const SINGLE_COLUMN_BREAKPOINT = 640

/** Countries with fewer people than this are hidden unless the reader asks for them */
export const SMALL_COUNTRY_POP = 500_000

/**
 * A chart that says "2025" should show the most recent estimate rather than an empty panel, so an
 * indicator that carries no tolerance of its own gets a short one here: three years for child
 * mortality (IGME publishes annually), five for population.
 */
export const TOLERANCE_MIN: Partial<Record<SeriesKey, number>> = {
    child_mortality: 3,
    population: 5,
}

// ------------------------------------------------------------------------------------------------
// The x axis: which democracy index, how it reads, how it formats
// ------------------------------------------------------------------------------------------------
export interface XVar {
    key: IndexKey
    /** The dropdown's label */
    label: string
    axisLabel: string
    domain: [number, number]
    ticks: number[]
    fmtTick: (v: number) => string
    fmt: (v: number) => string
    tooltipName: string
    /**
     * The main subtitle; `name` is set in bold. The second sentence is the standalone chart's own, and
     * `[term](#dod:id)` marks a detail on demand, as in Grapher's markdown.
     */
    subtitle: { pre: string; name: string; post: string }
    /** How the empty corners describe the countries at the right of the axis */
    wedgeSubject: string
    /** Legs of the empty-corner triangle, as fractions of the plot, one per panel */
    wedgeLeg: Record<OutcomeKey, number>
}

const fmtOneDecimal = (v: number): string => v.toFixed(1).replace(/\.0$/, "")

// One leg per index and panel, each chosen against every year the index covers (small countries
// excluded, as in the default view) so that the corner is empty or brushed only marginally. The
// indices differ because they place the same countries differently: the Electoral Democracy Index
// sits countries further right than the Liberal one, and Freedom House compresses democracies into
// 80-100, so their empty corners are smaller. Poverty is always the smallest: at $10 a day, several
// democracies (India, Ghana, Benin) have most people below the line.
export const X_VARS: Record<IndexKey, XVar> = {
    libdem: {
        key: "libdem",
        label: "V-Dem's Liberal Democracy Index",
        axisLabel: "Liberal Democracy Index (V-Dem)",
        domain: [0, 1],
        ticks: [0, 0.2, 0.4, 0.6, 0.8, 1],
        fmtTick: fmtOneDecimal,
        fmt: (v) => v.toFixed(2),
        tooltipName: "Liberal Democracy Index",
        subtitle: {
            pre: "Each dot is a country, placed by its score on ",
            name: "[V-Dem](#dod:v-dem)'s Liberal Democracy Index",
            post: ", from 0 (least democratic) to 1 (most democratic). Expert estimates of the extent of voting rights, the freedom and fairness of elections, freedoms of association and expression, civil liberties, and executive constraints.",
        },
        wedgeSubject: "highly democratic countries",
        wedgeLeg: {
            gdp: 0.55,
            child_mortality: 0.55,
            poverty10: 0.4,
            eys: 0.55,
        },
    },
    electdem: {
        key: "electdem",
        label: "V-Dem's Electoral Democracy Index",
        axisLabel: "Electoral Democracy Index (V-Dem)",
        domain: [0, 1],
        ticks: [0, 0.2, 0.4, 0.6, 0.8, 1],
        fmtTick: fmtOneDecimal,
        fmt: (v) => v.toFixed(2),
        tooltipName: "Electoral Democracy Index",
        subtitle: {
            pre: "Each dot is a country, placed by its score on ",
            name: "[V-Dem](#dod:v-dem)'s Electoral Democracy Index",
            post: ", from 0 (least democratic) to 1 (most democratic). Expert estimates of the extent to which political leaders are elected under comprehensive voting rights in free and fair elections, and freedoms of association and expression are guaranteed.",
        },
        wedgeSubject: "highly democratic countries",
        wedgeLeg: {
            gdp: 0.44,
            child_mortality: 0.44,
            poverty10: 0.28,
            eys: 0.44,
        },
    },
    fh: {
        key: "fh",
        label: "Freedom House's Freedom Score",
        axisLabel: "Freedom Score (Freedom House)",
        domain: [0, 100],
        ticks: [0, 25, 50, 75, 100],
        fmtTick: (v) => String(v),
        fmt: (v) => String(v),
        tooltipName: "Freedom Score",
        subtitle: {
            pre: "Each dot is a country, placed by its score on ",
            name: "[Freedom House](#dod:freedom-house)'s Freedom Score",
            post: ", from 0 (least free) to 100 (most free). The score captures the extent of free and fair elections, political pluralism and participation, a functioning government, freedom of expression and association, the rule of law, and personal autonomy.",
        },
        wedgeSubject: "highly free countries",
        wedgeLeg: {
            gdp: 0.38,
            child_mortality: 0.38,
            poverty10: 0.2,
            eys: 0.38,
        },
    },
}

// ------------------------------------------------------------------------------------------------
// The y axes: the four development measures. Higher is better in every panel, so the two shares
// that count bad outcomes (child mortality, poverty) are shown as their complements; `transform` is
// applied wherever the indicator's value is drawn or read (dots, axis, tooltip), the source
// indicator is unchanged. No panel has an author minimum: every axis is the year's own extent, so
// the bottom edge of each plot is the worst-performing country that year -- which is what gives the
// shaded corners a single meaning.
// ------------------------------------------------------------------------------------------------
export interface YVar {
    key: OutcomeKey
    title: string
    /** The panel subtitle, from the standalone chart; `[term](#dod:id)` marks a detail on demand */
    unit: string
    scale: Scale
    authorMin?: number
    authorMax?: number
    transform?: (v: number) => number
    fmtTick: (v: number) => string
    fmt: (v: number) => string
    tooltipName: string
    tooltipUnit: string
    /** What the empty corner says no country at the right of the axis has, after "countries" */
    wedgePredicate: string
    /** Cite the source by its short name, as the standalone chart does */
    citeShortName?: boolean
}

function fmtNum(v: number): string {
    return Math.abs(v) >= 1000
        ? Math.round(v).toLocaleString("en-US")
        : String(+v.toFixed(6))
}
const fmtDollars = (v: number): string =>
    "$" + Math.round(v).toLocaleString("en-US")

export const Y_VARS: Record<OutcomeKey, YVar> = {
    gdp: {
        key: "gdp",
        title: "Incomes: GDP per capita",
        unit: "GDP per capita is a country's [gross domestic product](#dod:gdp) divided by its population. This data is adjusted for inflation and differences in living costs between countries.",
        scale: "log",
        fmtTick: fmtDollars,
        fmt: fmtDollars,
        tooltipName: "GDP per capita",
        tooltipUnit: "international-$ in 2021 prices",
        wedgePredicate: "that have low incomes",
    },
    child_mortality: {
        key: "child_mortality",
        title: "Health: Children surviving to age 5",
        unit: "Estimated share of newborns who survive to age 5: 100% minus the share who die before age 5.",
        scale: "linear",
        transform: (v) => 100 - v,
        fmtTick: (v) => fmtNum(v) + "%",
        fmt: (v) => v.toFixed(1) + "%",
        tooltipName: "Children surviving to age 5",
        tooltipUnit: "share of newborns",
        wedgePredicate: "with high child mortality",
        citeShortName: true,
    },
    poverty10: {
        key: "poverty10",
        title: "Poverty: People above the poverty line",
        unit: "Share of people living on more than $10 a day: 100% minus the share living on less. This data is adjusted for inflation and differences in living costs between countries.",
        scale: "linear",
        transform: (v) => 100 - v,
        fmtTick: (v) => fmtNum(v) + "%",
        fmt: (v) => v.toFixed(1) + "%",
        tooltipName: "People living on more than $10 a day",
        tooltipUnit: "share of population",
        wedgePredicate: "that have high poverty rates",
    },
    eys: {
        key: "eys",
        title: "Education: Expected years of schooling",
        unit: "For each year, this shows how many years a child starting school then can expect to spend in education across all levels, from pre-primary through tertiary if current enrollment patterns stay the same. It includes repeated grades.",
        scale: "linear",
        fmtTick: fmtNum,
        fmt: (v) => v.toFixed(1) + " years",
        tooltipName: "Expected years of schooling",
        tooltipUnit: "years",
        wedgePredicate: "that provide little education",
    },
}

/** Denim, as a transparent tint */
export const WEDGE_FILL = GRAPHER_DENIM
export const WEDGE_FILL_OPACITY = 0.1
export const WEDGE_STROKE_OPACITY = 0.28

/** The default title: a question about the year shown */
export function chartTitle(year: number): string {
    return `How incomes, health, poverty, and education compare between more and less democratic countries in ${year}`
}

export const TOLERANCE_NOTE =
    "Where an outcome has no value for the year selected, the closest year within a few years is shown."
export const SMALL_COUNTRIES_NOTE = `Countries with fewer than ${SMALL_COUNTRY_POP.toLocaleString("en-US")} people are not shown.`

/** The empty corner's sentence, and the same without "There are" for a corner too small for it */
export function wedgeLabels(x: XVar, y: YVar): { full: string; short: string } {
    return {
        full: `There are no ${x.wedgeSubject} ${y.wedgePredicate}`,
        short: `No ${x.wedgeSubject} ${y.wedgePredicate}`,
    }
}
