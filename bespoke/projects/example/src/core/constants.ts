import {
    faAppleWhole,
    faLemon,
    faCarrot,
    faPepperHot,
} from "@fortawesome/free-solid-svg-icons"
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core"

import { OwidDistinctColors } from "@ourworldindata/grapher/src/color/CustomSchemes.js"

export type VariantName =
    | "picker"
    | "display"
    | "chart"
    | "map"
    | "interactive-map"

export const COLOR_KEYS = [
    OwidDistinctColors.Denim,
    OwidDistinctColors.Maroon,
    OwidDistinctColors.OliveGreen,
    OwidDistinctColors.RustyOrange,
    OwidDistinctColors.Copper,
] as const

export const FOOD_KEYS = ["Apple", "Lemon", "Carrot", "Pepper"] as const

export type ColorKey = (typeof COLOR_KEYS)[number]
export type FoodKey = (typeof FOOD_KEYS)[number]

export const foodIconByKey: Record<FoodKey, IconDefinition> = {
    Apple: faAppleWhole,
    Lemon: faLemon,
    Carrot: faCarrot,
    Pepper: faPepperHot,
}

export const WORLD_MAP_DEMO_CITIES = [
    { name: "Nairobi", longitude: 36.82, latitude: -1.29 },
    { name: "Singapore", longitude: 103.82, latitude: 1.35 },
    { name: "São Paulo", longitude: -46.63, latitude: -23.55 },
    { name: "Reykjavík", longitude: -21.94, latitude: 64.15 },
    { name: "Wellington", longitude: 174.78, latitude: -41.29 },
    { name: "Los Angeles", longitude: -118.24, latitude: 34.05 },
    { name: "Frankfurt am Main", longitude: 8.68, latitude: 50.11 },
]
