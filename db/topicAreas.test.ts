import { describe, expect, it, vi } from "vitest"
import { TagGraphTag } from "@ourworldindata/types"
import { TagGraph } from "@ourworldindata/utils"
import { getTopicAreaNamesByChartId, KnexReadonlyTransaction } from "./db.js"

const ROOT_ID = 1

const tag = (id: number, name: string, isTopic: boolean): TagGraphTag => ({
    id,
    name,
    slug: isTopic ? name.toLowerCase() : null,
    isTopic,
    isSearchable: isTopic,
})

// Energy
// Health > Disease > Vaccination
const tagGraph = new TagGraph({
    rootId: ROOT_ID,
    tags: [
        tag(2, "Energy", true),
        tag(3, "Health", false),
        tag(4, "Disease", true),
        tag(5, "Vaccination", true),
    ],
    edges: [
        { parentId: ROOT_ID, childId: 2, weight: 100 },
        { parentId: ROOT_ID, childId: 3, weight: 100 },
        { parentId: 3, childId: 4, weight: 100 },
        { parentId: 4, childId: 5, weight: 100 },
    ],
})

describe(getTopicAreaNamesByChartId, () => {
    it("uses all tags of the first y indicator, then falls back to chart tags", async () => {
        const raw = vi
            .fn()
            .mockResolvedValueOnce([
                [
                    { chartId: 1, variableId: 10, tagName: "Energy" },
                    { chartId: 1, variableId: 10, tagName: "Vaccination" },
                    { chartId: 2, variableId: 20, tagName: "Energy" },
                    { chartId: 2, variableId: 21, tagName: "Vaccination" },
                    { chartId: 3, variableId: 30, tagName: null },
                    { chartId: 3, variableId: 31, tagName: "Energy" },
                ],
            ])
            .mockResolvedValueOnce([
                [
                    { chartId: 2, tagName: "Vaccination" },
                    { chartId: 3, tagName: "Energy" },
                    { chartId: 3, tagName: "Vaccination" },
                    { chartId: 4, tagName: "Unknown" },
                ],
            ])
        const trx = { raw } as unknown as KnexReadonlyTransaction
        expect(await getTopicAreaNamesByChartId(trx, tagGraph)).toEqual({
            1: "Health",
            2: "Energy",
            3: "Health",
        })
    })

    it("does not query when no charts are requested", async () => {
        const raw = vi.fn()
        const trx = { raw } as unknown as KnexReadonlyTransaction
        expect(await getTopicAreaNamesByChartId(trx, tagGraph, [])).toEqual({})
        expect(raw).not.toHaveBeenCalled()
    })
})
