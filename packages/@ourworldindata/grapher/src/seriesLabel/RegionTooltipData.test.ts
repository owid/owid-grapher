import { expect, it } from "vitest"
import * as R from "remeda"
import { MapRegionName } from "@ourworldindata/utils"
import {
    customRegionDisplayOrder,
    getMapRegionForKey,
    getRegionsForKey,
} from "./RegionTooltipData"

it.each(R.entries(customRegionDisplayOrder))(
    "orders every region of %s exactly once",
    (key, displayOrder) => {
        const names = getRegionsForKey(key).map((region) => region.name)
        expect(new Set(displayOrder)).toEqual(new Set(names))
        expect(displayOrder).toHaveLength(names.length)
    }
)

it("zooms the EU hover map to Europe and keeps the others on the world", () => {
    expect(getMapRegionForKey("eu_members")).toBe(MapRegionName.Europe)
    expect(getMapRegionForKey("oecd_members")).toBe(MapRegionName.World)
    expect(getMapRegionForKey("wb")).toBe(MapRegionName.World)
})
