import { expect, it, describe } from "vitest"
import { StitchedIndicator } from "@ourworldindata/types"
import { shouldShowIndicatorList } from "./stitchedIndicatorList.js"

describe(shouldShowIndicatorList, () => {
    it("leaves out a list of titles alone", () => {
        expect(
            shouldShowIndicatorList([
                { title: "Coal" },
                { title: "Gas" },
                { title: "Oil" },
            ])
        ).toBe(false)
    })

    it.each<[string, StitchedIndicator[]]>([
        [
            "age group",
            [
                { title: "Ages 0-4", descriptionShort: "Deaths aged 0-4." },
                { title: "Ages 5-9", descriptionShort: "Deaths aged 5-9." },
            ],
        ],
        [
            "energy source",
            [
                { title: "Coal", descriptionShort: "Electricity from coal." },
                { title: "Gas", descriptionShort: "Electricity from gas." },
            ],
        ],
        [
            "having one or not",
            [
                { title: "Coal", descriptionShort: "Electricity from coal." },
                { title: "Gas" },
            ],
        ],
    ])(
        "lists indicators whose short descriptions differ by %s",
        (_case, indicators) => {
            expect(shouldShowIndicatorList(indicators)).toBe(true)
        }
    )

    it.each<[string, Partial<StitchedIndicator>]>([
        ["unit", { unit: "births" }],
        ["'What you should know'", { descriptionKey: "Excludes stillbirths." }],
        ["title variant", { titleVariant: "projections" }],
    ])("lists indicators whose %s differs", (_field, difference) => {
        expect(
            shouldShowIndicatorList([
                { title: "Births", ...difference },
                { title: "Deaths" },
            ])
        ).toBe(true)
    })
})
