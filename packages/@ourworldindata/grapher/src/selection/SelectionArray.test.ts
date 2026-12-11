import { observable } from "mobx"
import { expect, it } from "vitest"

import { SelectionArray } from "./SelectionArray"

it("can create a selection", () => {
    const selection = new SelectionArray()
    expect(selection.hasSelection).toEqual(false)

    selection.setSelectedEntities(["USA", "Canada"])
    expect(selection.hasSelection).toEqual(true)
    expect(selection.selectedEntityNames).toEqual(["USA", "Canada"])
})

it("hides selected names the data lacks without deselecting them", () => {
    const selection = new SelectionArray(
        ["USA", "Canada", "Atlantis"],
        () => new Set(["USA", "Canada", "Mexico"])
    )

    expect(selection.selectedEntityNames).toEqual(["USA", "Canada"])
    expect(selection.selectedEntityNamesIncludingUnavailable).toEqual([
        "USA",
        "Canada",
        "Atlantis",
    ])
    expect(selection.has("Atlantis")).toEqual(false)
    expect(selection.has("USA")).toEqual(true)
    expect(selection.has("Mexico")).toEqual(false)
    expect(selection.numSelectedEntities).toEqual(2)
    expect(selection.selectedSet).toEqual(new Set(["USA", "Canada"]))
})

it("reports an empty selection when no selected name is available", () => {
    const selection = new SelectionArray(["Atlantis"], () => new Set(["USA"]))

    expect(selection.hasSelection).toEqual(false)
    expect(selection.isEmpty).toEqual(true)
    expect(selection.selectedEntityNamesIncludingUnavailable).toEqual([
        "Atlantis",
    ])
})

it("passes reads through while the provider returns undefined", () => {
    const selection = new SelectionArray(["USA", "Atlantis"], () => undefined)

    expect(selection.selectedEntityNames).toEqual(["USA", "Atlantis"])
    expect(selection.has("Atlantis")).toEqual(true)
    expect(selection.numSelectedEntities).toEqual(2)
    expect(selection.isEmpty).toEqual(false)
})

it("mutates the store when toggling a filtered-out name", () => {
    const selection = new SelectionArray(
        ["USA", "Atlantis"],
        () => new Set(["USA"])
    )

    selection.toggleSelection("Atlantis")
    expect(selection.selectedEntityNamesIncludingUnavailable).toEqual(["USA"])

    selection.toggleSelection("Atlantis")
    expect(selection.selectedEntityNamesIncludingUnavailable).toEqual([
        "USA",
        "Atlantis",
    ])
    expect(selection.selectedEntityNames).toEqual(["USA"])
    expect(selection.has("Atlantis")).toEqual(false)
})

it("re-filters when the set behind the provider changes", () => {
    const available = observable.box<ReadonlySet<string>>(new Set(["USA"]))
    const selection = new SelectionArray(["USA", "Canada"], () =>
        available.get()
    )
    expect(selection.selectedEntityNames).toEqual(["USA"])

    available.set(new Set(["USA", "Canada"]))
    expect(selection.selectedEntityNames).toEqual(["USA", "Canada"])
})
