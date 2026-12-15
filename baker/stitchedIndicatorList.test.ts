import { expect, it, describe } from "vitest"
import { StitchedIndicator } from "@ourworldindata/types"
import { shouldShowIndicatorList } from "./stitchedIndicatorList.js"

describe(shouldShowIndicatorList, () => {
    it("hides a list of titles alone", () => {
        expect(
            shouldShowIndicatorList([
                { title: "Coal" },
                { title: "Gas" },
                { title: "Oil" },
            ])
        ).toBe(false)
    })

    // A slice by age, sex or year included: the pane drops what differs, so
    // the list is the only place it appears
    it("shows the list of an age slice whose short descriptions differ", () => {
        expect(
            shouldShowIndicatorList(
                ["0-4", "5-9", "10-14"].map((age) => ({
                    title: `Ages ${age}`,
                    descriptionShort: `Deaths among people aged ${age} years.`,
                }))
            )
        ).toBe(true)
    })

    it.each<[string, Partial<StitchedIndicator>]>([
        ["unit", { unit: "births" }],
        ["'What you should know'", { descriptionKey: "Excludes stillbirths." }],
        ["title variant", { titleVariant: "projections" }],
    ])("shows the list when a %s differs", (_field, difference) => {
        expect(
            shouldShowIndicatorList([
                { title: "Births", ...difference },
                { title: "Deaths" },
            ])
        ).toBe(true)
    })
})
