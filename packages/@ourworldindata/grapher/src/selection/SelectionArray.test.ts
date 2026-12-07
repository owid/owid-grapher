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

it("drops names the provider does not list from reads but keeps them raw", () => {
    const selection = new SelectionArray(["USA", "Canada", "Atlantis"])
    selection.setAvailableEntityNamesProvider(
        () => new Set(["USA", "Canada", "Mexico"])
    )

    expect(selection.selectedEntityNames).toEqual(["USA", "Canada"])
    expect(selection.rawSelectedEntityNames).toEqual([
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
    const selection = new SelectionArray(["Atlantis"])
    selection.setAvailableEntityNamesProvider(() => new Set(["USA"]))

    expect(selection.hasSelection).toEqual(false)
    expect(selection.isEmpty).toEqual(true)
    expect(selection.rawSelectedEntityNames).toEqual(["Atlantis"])
})

it("passes reads through while the provider returns undefined", () => {
    const selection = new SelectionArray(["USA", "Atlantis"])
    selection.setAvailableEntityNamesProvider(() => undefined)

    expect(selection.selectedEntityNames).toEqual(["USA", "Atlantis"])
    expect(selection.has("Atlantis")).toEqual(true)
    expect(selection.numSelectedEntities).toEqual(2)
    expect(selection.isEmpty).toEqual(false)
})

it("mutates the raw store when toggling a filtered-out name", () => {
    const selection = new SelectionArray(["USA", "Atlantis"])
    selection.setAvailableEntityNamesProvider(() => new Set(["USA"]))

    selection.toggleSelection("Atlantis")
    expect(selection.rawSelectedEntityNames).toEqual(["USA"])

    selection.toggleSelection("Atlantis")
    expect(selection.rawSelectedEntityNames).toEqual(["USA", "Atlantis"])
    expect(selection.selectedEntityNames).toEqual(["USA"])
    expect(selection.has("Atlantis")).toEqual(false)
})

it("re-filters when the set behind the provider changes", () => {
    const available = observable.box<ReadonlySet<string>>(new Set(["USA"]))
    const selection = new SelectionArray(["USA", "Canada"])
    selection.setAvailableEntityNamesProvider(() => available.get())
    expect(selection.selectedEntityNames).toEqual(["USA"])

    available.set(new Set(["USA", "Canada"]))
    expect(selection.selectedEntityNames).toEqual(["USA", "Canada"])
})
