import { describe, expect, it } from "vitest"
import { MultiDimDataPageConfigEnriched } from "@ourworldindata/types"
import { MultiDimDataPageConfig } from "@ourworldindata/utils"
import { resolveMultiDimTransition } from "./multiDimSettings.js"

const CONFIG = MultiDimDataPageConfig.fromObject({
    title: { title: "Animal welfare" },
    dimensions: [
        {
            slug: "metric",
            name: "Metric",
            choices: [
                { slug: "count", name: "Count" },
                { slug: "fur_farming", name: "Fur farming" },
            ],
        },
        {
            slug: "per_capita",
            name: "Per capita",
            choices: [
                { slug: "total", name: "Total" },
                { slug: "per_person", name: "Per person" },
            ],
        },
    ],
    views: [
        {
            dimensions: { metric: "count", per_capita: "total" },
            indicators: { y: [{ id: 1 }] },
            fullConfigId: "view-1",
        },
        {
            dimensions: { metric: "count", per_capita: "per_person" },
            indicators: { y: [{ id: 2 }] },
            fullConfigId: "view-2",
        },
        {
            dimensions: { metric: "fur_farming", per_capita: null },
            indicators: { y: [{ id: 3 }] },
            fullConfigId: "view-3",
        },
    ],
} satisfies MultiDimDataPageConfigEnriched)

describe(resolveMultiDimTransition, () => {
    it("remembers choices from currentChoices even when previousChoices started empty", () => {
        // E.g. hydrated URL ?metric=count&per_capita=per_person before any
        // prior switch has been recorded.
        const hidden = resolveMultiDimTransition({
            config: CONFIG,
            previousChoices: {},
            currentChoices: { metric: "count", per_capita: "per_person" },
            requested: { metric: "fur_farming", per_capita: "per_person" },
        })
        expect(hidden.selectedChoices).toEqual({
            metric: "fur_farming",
            per_capita: null,
        })

        const restored = resolveMultiDimTransition({
            config: CONFIG,
            previousChoices: hidden.previousChoices,
            currentChoices: hidden.selectedChoices,
            requested: { metric: "count", per_capita: null },
        })
        expect(restored.selectedChoices).toEqual({
            metric: "count",
            per_capita: "per_person",
        })
    })

    it("refreshes stale remembered choices from currentChoices before hiding them", () => {
        // E.g. browser back/forward moved to per_person after earlier memory
        // held total.
        const hidden = resolveMultiDimTransition({
            config: CONFIG,
            previousChoices: { metric: "count", per_capita: "total" },
            currentChoices: { metric: "count", per_capita: "per_person" },
            requested: { metric: "fur_farming", per_capita: "per_person" },
        })
        expect(hidden.selectedChoices).toEqual({
            metric: "fur_farming",
            per_capita: null,
        })

        const restored = resolveMultiDimTransition({
            config: CONFIG,
            previousChoices: hidden.previousChoices,
            currentChoices: hidden.selectedChoices,
            requested: { metric: "count", per_capita: null },
        })
        expect(restored.selectedChoices).toEqual({
            metric: "count",
            per_capita: "per_person",
        })
    })

    it("remembers choices from currentChoices across a partial guided-chart request", () => {
        // Guided chart link ?metric=fur_farming omits per_capita.
        const hidden = resolveMultiDimTransition({
            config: CONFIG,
            previousChoices: {},
            currentChoices: { metric: "count", per_capita: "per_person" },
            requested: { metric: "fur_farming" },
        })
        expect(hidden.selectedChoices).toEqual({
            metric: "fur_farming",
            per_capita: null,
        })

        const restored = resolveMultiDimTransition({
            config: CONFIG,
            previousChoices: hidden.previousChoices,
            currentChoices: hidden.selectedChoices,
            requested: { metric: "count", per_capita: null },
        })
        expect(restored.selectedChoices).toEqual({
            metric: "count",
            per_capita: "per_person",
        })
    })
})
