// Constants for a/b experiments

export const EXPERIMENT_ARM_SEPARATOR = "--"
export const EXPERIMENT_PREFIX = "exp"

// Raw id (without the `exp-` prefix) of the /latest sticky filters experiment.
// Shared between the experiment config, the /latest React components (to
// gate the reveal-on-scroll behaviour) and the analytics layer (to tag the
// /latest events with the visitor's arm).
export const LATEST_STICKY_FILTERS_EXPERIMENT_ID = "latest-sticky-filters-v1"
export const LATEST_STICKY_FILTERS_ARMS = {
    notSticky: "not-sticky",
    revealOnScrollUp: "reveal-on-scroll-up",
    fullySticky: "fully-sticky",
} as const

// Raw id (without the `exp-` prefix) of the latest data insights layout
// experiment (homepage and data insight pages). Shared between the experiment
// config and the component that renders one layout per arm
// (site/gdocs/components/LatestDataInsightsExperiment).
export const LATEST_DATA_INSIGHTS_EXPERIMENT_ID = "latest-data-insights-v1"
export const LATEST_DATA_INSIGHTS_ARMS = {
    /** A: the current carousel. */
    carousel: "carousel",
    /** B: grid of thumbnail + date + title, as on /search. */
    grid: "grid",
} as const
export type LatestDataInsightsArm =
    (typeof LATEST_DATA_INSIGHTS_ARMS)[keyof typeof LATEST_DATA_INSIGHTS_ARMS]

// Raw id (without the `exp-` prefix) of the data perspectives beta: a panel
// of titled views of a data page's chart, and/or a chosen "lead" view the
// chart opens on. Visitors are assigned within each page. Shared between the
// experiment config and site/dataPerspectives.
export const DATA_PERSPECTIVES_EXPERIMENT_ID = "data-perspectives-v1"
export const DATA_PERSPECTIVES_ARMS = {
    /** The page as it is today. */
    control: "control",
    /** The panel next to the chart; the chart opens on its usual view. */
    panel: "panel",
    /** No panel; the chart opens on the page's lead perspective. */
    leadDefault: "lead-default",
    /** The panel, and the chart opens on the lead perspective. */
    panelLeadDefault: "panel-lead-default",
} as const
export type DataPerspectivesArm =
    (typeof DATA_PERSPECTIVES_ARMS)[keyof typeof DATA_PERSPECTIVES_ARMS]

/**
 * Grapher slugs of the data pages in the data perspectives beta. This is the
 * one list to edit when pages are added or dropped: the experiment's `paths`
 * derive from it, and each slug needs perspectives in
 * site/dataPerspectives/perspectivePages.ts (a test checks they match).
 */
export const DATA_PERSPECTIVES_BETA_SLUGS: readonly string[] = [
    "population-density",
    "human-development-index",
    "life-expectancy",
    "children-born-per-woman",
    "share-of-population-urban",
    "share-of-individuals-using-the-internet",
    "share-of-adults-who-smoke",
    "cross-country-literacy-rates",
    "homicide-rate-unodc",
    "daily-per-capita-caloric-supply",
    "number-of-natural-disaster-events",
    "installed-solar-pv-capacity",
]

/**
 * Launch switch for the data perspectives beta. While false, the experiment
 * has no paths, so no visitor is assigned an arm and every page renders as
 * usual (the panel is baked into the beta pages but stays hidden).
 *
 * It is a switch rather than a 100% control arm on purpose: an arm cookie
 * lasts until the experiment expires, so visitors assigned to control before
 * launch would stay in control afterwards and skew the split.
 */
export const DATA_PERSPECTIVES_BETA_IS_LIVE: boolean = false
