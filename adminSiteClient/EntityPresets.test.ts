import { describe, expect, it } from "vitest"
import { getAggregatesInRegionSet } from "@ourworldindata/utils"
import {
    getAvailablePresets,
    pickFirstAvailablePreset,
} from "./EntityPresets.js"

const oecdMembers = getAggregatesInRegionSet("oecd_members").map((r) => r.name)

describe(getAvailablePresets, () => {
    it("offers a two-group membership set when both groups are available", () => {
        expect(oecdMembers).toHaveLength(2)

        const presetIds = getAvailablePresets([...oecdMembers, "France"]).map(
            ({ preset }) => preset.id
        )

        expect(presetIds).toContain("oecd_members")
    })

    it("doesn't offer a two-group membership set with a group missing", () => {
        const presetIds = getAvailablePresets([oecdMembers[0], "France"]).map(
            ({ preset }) => preset.id
        )

        expect(presetIds).not.toContain("oecd_members")
    })
})

describe(pickFirstAvailablePreset, () => {
    it("doesn't auto-select a two-group membership set", () => {
        expect(
            pickFirstAvailablePreset([...oecdMembers, "France"])
        ).toBeUndefined()
    })
})
