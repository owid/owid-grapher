import { GRAY_70 } from "@ourworldindata/grapher/src/color/ColorConstants.js"
import { OwidDistinctColors } from "@ourworldindata/grapher/src/color/CustomSchemes.js"
import type { WorldMapInsets } from "../../../../components/WorldMap/WorldMapHelpers.js"
import type { TrendClass } from "./populationHelpers.js"

export type VariantName = "map"

export const SPECIES_PHOTOS_URL =
    "https://owid-public.owid.io/bespoke/living-planet-database/images"

export const FLAG_IMAGES_URL = "https://ourworldindata.org/images/flags"

export const TREND_COLORS: Record<TrendClass, string> = {
    declining: OwidDistinctColors.RustyOrange,
    littleChange: "#8c8d95",
    increasing: OwidDistinctColors.Teal,
}

export const SPARKLINE_TREND_COLORS: Record<TrendClass, string> = {
    declining: TREND_COLORS.declining,
    littleChange: "#a1a1a1",
    increasing: TREND_COLORS.increasing,
}

export const DETAIL_TREND_COLORS: Record<TrendClass, string> = {
    declining: TREND_COLORS.declining,
    littleChange: "#5b5b5b",
    increasing: TREND_COLORS.increasing,
}

export const MAP_TREND_COLORS: Record<TrendClass, string> = {
    declining: "#a33d1e",
    littleChange: GRAY_70,
    increasing: TREND_COLORS.increasing,
}

export const OPEN_SPECIES_COLOR = OwidDistinctColors.Denim

export const MAX_MAP_ZOOM = 24

/** 15px clear of the search panel above and the zoom controls below, sizes from their SCSS */
export const SIDE_BY_SIDE_GLOBE_INSETS: WorldMapInsets = {
    topInsetPx: 112,
    bottomInsetPx: 92,
}

export const STACKED_GLOBE_INSETS: WorldMapInsets = {}
