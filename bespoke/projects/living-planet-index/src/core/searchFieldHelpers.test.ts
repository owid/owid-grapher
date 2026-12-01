import { describe, expect, it } from "vitest"

import { NO_FILTERS, type Filters } from "./filterHelpers.js"
import { addChipKind, selectChips, type Chip } from "./searchFieldHelpers.js"

const BOTH_CHIPS: Filters = {
    ...NO_FILTERS,
    text: "eagle",
    place: { kind: "country", name: "Italy" },
}

describe(selectChips, () => {
    it("orders the chips as they were added, each with its filter", () => {
        expect(selectChips(BOTH_CHIPS, ["place", "text"])).toEqual([
            { kind: "place", place: { kind: "country", name: "Italy" } },
            { kind: "text", text: "eagle" },
        ])
    })

    it("makes the last-added chip the last kind, which Backspace removes", () => {
        const chipOrder = addChipKind(["text", "place"], "text")
        expect(selectChips(BOTH_CHIPS, chipOrder).at(-1)?.kind).toBe("text")
    })

    it("drops kinds that are not in the filters", () => {
        expect(kindsOf(selectChips(NO_FILTERS, ["text", "place"]))).toEqual([])
        expect(
            kindsOf(
                selectChips({ ...NO_FILTERS, text: "eagle" }, ["place", "text"])
            )
        ).toEqual(["text"])
    })

    it("appends present kinds missing from the order, text before place", () => {
        expect(kindsOf(selectChips(BOTH_CHIPS, []))).toEqual(["text", "place"])
        expect(kindsOf(selectChips(BOTH_CHIPS, ["place"]))).toEqual([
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

function kindsOf(chips: Chip[]): Chip["kind"][] {
    return chips.map((chip) => chip.kind)
}
