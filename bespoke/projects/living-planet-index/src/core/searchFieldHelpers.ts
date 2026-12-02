import { getRegionByName } from "@ourworldindata/utils"

import { FLAG_IMAGES_URL } from "./constants.js"
import type { ChipKind, Filters, Place } from "./filterHelpers.js"
import type { RedListCategory } from "./livingPlanetDataHelpers.js"

export type Chip =
    | { kind: "text"; text: string }
    | { kind: "place"; place: Place }
    | { kind: "status"; status: RedListCategory }
    | { kind: "species"; name: string }

export function selectChips(
    filters: Filters,
    openSpeciesName: string | null,
    chipOrder: readonly ChipKind[]
): Chip[] {
    const presentChips: Chip[] = []
    if (filters.text !== "")
        presentChips.push({ kind: "text", text: filters.text })
    if (filters.place)
        presentChips.push({ kind: "place", place: filters.place })
    if (filters.status)
        presentChips.push({ kind: "status", status: filters.status })
    if (openSpeciesName !== null)
        presentChips.push({ kind: "species", name: openSpeciesName })
    const rank = (chip: Chip): number => {
        const index = chipOrder.indexOf(chip.kind)
        return index === -1 ? chipOrder.length : index
    }
    return presentChips.sort((a, b) => rank(a) - rank(b))
}

export function addChipKind(
    chipOrder: readonly ChipKind[],
    kind: ChipKind
): ChipKind[] {
    return [...chipOrder.filter((other) => other !== kind), kind]
}

export function getFlagUrl(place: Place): string | undefined {
    if (place.kind !== "country") return undefined
    const code = getRegionByName(place.name)?.code
    return code ? `${FLAG_IMAGES_URL}/${code}.svg` : undefined
}
