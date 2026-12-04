import {
    EntityName,
    GRAPHER_CHART_TYPES,
    GrapherChartType,
} from "@ourworldindata/types"
import { Bounds, isTouchDevice } from "@ourworldindata/utils"
import { defaultGrapherConfig } from "../schema/defaultGrapherConfig.js"

export const GRAPHER_PROD_URL = "https://ourworldindata.org"

export const GRAPHER_EMBEDDED_FIGURE_ATTR = "data-grapher-src"

export const GRAPHER_NARRATIVE_CHART_CONFIG_FIGURE_ATTR =
    "data-grapher-narrative-chart-config"

export const GRAPHER_ROUTE_FOLDER = "grapher"

export const GRAPHER_PAGE_BODY_CLASS = "StandaloneGrapherOrExplorerPage"
export const GRAPHER_IS_IN_IFRAME_CLASS = "IsInIframe"
export const GRAPHER_TIMELINE_CLASS = "GrapherTimeline"
export const GRAPHER_SIDE_PANEL_CLASS = "side-panel"
export const GRAPHER_SETTINGS_CLASS = "GrapherSettingsPopover"

// The Figma plugin uses these class names to identify sections of the chart
export const GRAPHER_CHART_AREA_CLASS = "chart-area"
export const GRAPHER_HEADER_CLASS = "header"
export const GRAPHER_FOOTER_CLASS = "footer"

export const DEFAULT_GRAPHER_ENTITY_TYPE = "country or region"
export const DEFAULT_GRAPHER_ENTITY_TYPE_PLURAL = "countries and regions"

export const DEFAULT_GRAPHER_WIDTH = 850
export const DEFAULT_GRAPHER_HEIGHT = 600

// Keep in sync with $grapher-thumbnail-width and $grapher-thumbnail-height in Grapher.scss
export const GRAPHER_THUMBNAIL_WIDTH = 300
export const GRAPHER_THUMBNAIL_HEIGHT = 160

// Image widths used for generating srcSet (1x and 2x for high-DPI displays)
export const GRAPHER_IMAGE_WIDTH_1X = 850
export const GRAPHER_IMAGE_WIDTH_2X = 1700

export const GRAPHER_SQUARE_SIZE = 540

export const DEFAULT_GRAPHER_BOUNDS = new Bounds(
    0,
    0,
    DEFAULT_GRAPHER_WIDTH,
    DEFAULT_GRAPHER_HEIGHT
)

export const DEFAULT_GRAPHER_BOUNDS_SQUARE = new Bounds(
    0,
    0,
    GRAPHER_SQUARE_SIZE,
    GRAPHER_SQUARE_SIZE
)

export const NARROW_CHART_WIDTH = 320

export const GRAPHER_FRAME_PADDING_VERTICAL = 16
export const GRAPHER_FRAME_PADDING_HORIZONTAL = 16

export const STATIC_EXPORT_DETAIL_SPACING = 8

export const GRAPHER_OPACITY_MUTED = 0.5
export const GRAPHER_THUMBNAIL_OPACITY_MUTED = 0.3

export const GRAPHER_AREA_OPACITY_DEFAULT = 0.8
export const GRAPHER_AREA_OPACITY_MUTED = 0.3
export const GRAPHER_AREA_OPACITY_HIGHLIGHTED = 1

export const BASE_FONT_SIZE = 16

// keep in sync with $max-tooltip-width in Tooltip.scss
export const GRAPHER_MAX_TOOLTIP_WIDTH = 400

/** Minimum width and height of a pointer target, per WCAG 2.5.8 and 2.5.5 */
export function getMinHitAreaSize(): number {
    return isTouchDevice() ? 44 : 24
}

export const latestGrapherConfigSchema = defaultGrapherConfig.$schema

export enum CookieKey {
    isAdmin = "isAdmin",
}

export const WORLD_ENTITY_NAME = "World"

export const isWorldEntityName = (entityName: EntityName): boolean =>
    entityName === WORLD_ENTITY_NAME

export const CONTINENTS_INDICATOR_ID = 900801 // "Countries Continent"

export const isContinentsVariableId = (id: string | number): boolean =>
    id.toString() === CONTINENTS_INDICATOR_ID.toString()

// ETL paths are composed of channel/namespace/version/dataset/table#columnname
// We want to identify the any version of these two columns (added whitespaces for readability):
// grapher / demography / ANY VERSION / population / population # population
// grapher / demography / ANY VERSION / population / historical # population_historical
const population_regex =
    /^grapher\/demography\/[\d-]+\/population\/(population#population|historical#population_historical)$/

/**
 * Manually configured list of institutions that publish geographic regions,
 * but that the ETL's regions file doesn't know about yet.
 *
 * By convention, entities are named with the format 'RegionName (Publisher)',
 * such as 'Africa (PIP)' or 'Africa (GCP)'.
 *
 * These identifiers are used to compile groups of regions for the filter
 * dropdown in the entity selector and on the data tab.
 *
 * Ideally, all regions would be defined in the ETL's regions file,
 * but currently we need to maintain this manual configuration until the
 * regions file is more complete. Publishers that *are* in the regions file
 * don't belong here.
 */
export const ADDITIONAL_REGION_PUBLISHERS = [
    "pip",
    "gcp",
    "niaid",
    "unicef",
    "unaids",
    "undp",
    "oecd",
    "unsd",
] as const

export type AdditionalRegionPublisher =
    (typeof ADDITIONAL_REGION_PUBLISHERS)[number]

export const isPopulationVariableETLPath = (path: string): boolean => {
    return population_regex.test(path)
}

export enum Patterns {
    /** No-data hatch used by legends, chart elements and the globe */
    noDataPattern = "noDataPattern",
    /** Viewport-scaled no-data hatch used by 2D maps */
    noDataPatternForMap = "noDataPatternForMap",
    /** Not-applicable hatch used by legends and the globe */
    inapplicablePattern = "inapplicablePattern",
    /** Viewport-scaled not-applicable hatch used by 2D maps */
    inapplicablePatternForMap = "inapplicablePatternForMap",
    /** Dot pattern for maps and the globe */
    projectedDataPattern = "projectedDataPattern",
    /** Dot pattern for the legend */
    projectedDataPatternForLegend = "projectedDataPatternForLegend",
}

/**
 * SVG ids are resolved document-wide, so every grapher on a page needs its own
 * pattern ids. Otherwise, `url(#id)` resolves to the pattern of the first
 * grapher on the page, which doesn't render if that grapher is hidden (e.g.
 * inside a collapsed accordion or an inactive tab).
 */
export function makePatternId(baseId: string, idSuffix?: string): string {
    return idSuffix ? `${baseId}-${idSuffix}` : baseId
}

/**
 * Set as the `font-family` attribute rather than inside `style`: otherwise,
 * the font will not get picked up by Figma correctly.
 */
export const SVG_FONT_FAMILY =
    "Lato, 'Helvetica Neue', Helvetica, Arial, 'Liberation Sans', sans-serif"

export const SVG_STYLE_PROPS: React.CSSProperties = {
    fontFeatureSettings: '"liga", "kern", "calt", "lnum"', // keep in sync with typography.scss$default-font-features
    textRendering: "geometricPrecision",
    WebkitFontSmoothing: "antialiased",
}

export enum GrapherModal {
    Sources = "sources",
    Download = "download",
    Embed = "embed",
    Screenshot = "screenshot",
}

export enum ActionMenu {
    Share = "share",
    Screenshot = "screenshot",
}

export const CHART_TYPES_THAT_SHOW_ALL_ENTITIES: GrapherChartType[] = [
    GRAPHER_CHART_TYPES.ScatterPlot,
    GRAPHER_CHART_TYPES.Marimekko,
]

export interface FontSettings {
    fontSize: number
    fontWeight: number
    lineHeight: number
}
