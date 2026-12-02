import { describe, expect, it } from "vitest"

import { NO_FILTERS, type Filters } from "./filterHelpers.js"
import {
    addChipKind,
    getFlagUrl,
    selectChips,
    type Chip,
} from "./searchFieldHelpers.js"

const BOTH_CHIPS: Filters = {
    ...NO_FILTERS,
    text: "eagle",
    place: { kind: "country", name: "Italy" },
}

describe(selectChips, () => {
    it("orders the chips as they were added, each with its filter", () => {
        expect(selectChips(BOTH_CHIPS, null, ["place", "text"])).toEqual([
            { kind: "place", place: { kind: "country", name: "Italy" } },
            { kind: "text", text: "eagle" },
        ])
    })

    it("adds a chip naming the open species", () => {
        expect(selectChips(NO_FILTERS, "Tiger", [])).toEqual([
            { kind: "species", name: "Tiger" },
        ])
    })

    it("makes the last-added chip the last kind, which Backspace removes", () => {
        const chipOrder = addChipKind(["text", "place"], "text")
        expect(selectChips(BOTH_CHIPS, null, chipOrder).at(-1)?.kind).toBe(
            "text"
        )
    })

    it("drops kinds that are not in the filters", () => {
        expect(
            kindsOf(selectChips(NO_FILTERS, null, ["text", "place"]))
        ).toEqual([])
        expect(
            kindsOf(
                selectChips({ ...NO_FILTERS, text: "eagle" }, null, [
                    "place",
                    "text",
                ])
            )
        ).toEqual(["text"])
    })

    it("appends present kinds missing from the order, text before place", () => {
        expect(kindsOf(selectChips(BOTH_CHIPS, null, []))).toEqual([
            "text",
            "place",
        ])
        expect(kindsOf(selectChips(BOTH_CHIPS, null, ["place"]))).toEqual([
            "place",
            "text",
        ])
    })
})

describe(addChipKind, () => {
    it("moves an existing kind to the end", () => {
        expect(addChipKind(["text", "place"], "text")).toEqual([
            "place",
            "text",
        ])
    })

    it("appends a new kind", () => {
        expect(addChipKind(["place"], "text")).toEqual(["place", "text"])
    })
})

describe(getFlagUrl, () => {
    it("gives a country with a code its flag", () => {
        expect(getFlagUrl({ kind: "country", name: "Italy" })).toBe(
            "https://ourworldindata.org/images/flags/ITA.svg"
        )
    })

    it("gives a region, and a country with no code, no flag", () => {
        expect(getFlagUrl({ kind: "region", name: "Europe" })).toBeUndefined()
        expect(
            getFlagUrl({ kind: "country", name: "International Waters" })
        ).toBeUndefined()
    })
})

function kindsOf(chips: Chip[]): Chip["kind"][] {
    return chips.map((chip) => chip.kind)
}
