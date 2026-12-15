import { describe, expect, it } from "vitest"
import type { AttributeSchema } from "@turbopuffer/turbopuffer"
import {
    contentHash,
    isMassDelete,
    planWrites,
    withContentHash,
    type ExistingRow,
} from "./incremental.js"

const SCHEMA: Record<string, AttributeSchema> = {
    title: { type: "string", full_text_search: true },
    popularity: "float",
}
const VOLATILE = ["popularity"]

const row = (
    id: string,
    title: string,
    popularity: number
): { id: string; title: string; popularity: number; indexed_at: number } => ({
    id,
    title,
    popularity,
    indexed_at: 2,
})

describe(contentHash, () => {
    it("ignores the volatile attributes, the run's timestamp and key order", () => {
        const hash = contentHash(row("a", "GDP", 0.5), SCHEMA, VOLATILE)
        expect(
            contentHash(
                { indexed_at: 9, popularity: 0.9, title: "GDP", id: "a" },
                SCHEMA,
                VOLATILE
            )
        ).toBe(hash)
        expect(
            contentHash(row("a", "GDP per capita", 0.5), SCHEMA, VOLATILE)
        ).not.toBe(hash)
    })

    it("changes with the schema, so a schema change rewrites every row", () => {
        expect(
            contentHash(
                row("a", "GDP", 0.5),
                { ...SCHEMA, title: "string" },
                VOLATILE
            )
        ).not.toBe(contentHash(row("a", "GDP", 0.5), SCHEMA, VOLATILE))
    })
})

describe(planWrites, () => {
    // What the namespace holds after an earlier run
    const previous = withContentHash(
        [
            row("same", "Population", 0.5),
            row("popular", "Life expectancy", 0.5),
            row("retitled", "CO2", 0.5),
            row("gone", "Old chart", 0.5),
        ],
        SCHEMA,
        VOLATILE
    )
    const existing = new Map<string, ExistingRow>(
        previous.map(({ id, content_hash, popularity }) => [
            id,
            { content_hash, popularity },
        ])
    )
    const built = withContentHash(
        [
            row("same", "Population", 0.5),
            row("popular", "Life expectancy", 0.7),
            row("retitled", "CO2 emissions", 0.5),
            row("new", "Child mortality", 0.1),
        ],
        SCHEMA,
        VOLATILE
    )

    it("upserts new and changed rows, patches volatile changes and deletes what's gone", () => {
        const plan = planWrites(built, existing, VOLATILE)
        expect(plan.upserts.map((r) => r.id)).toEqual(["retitled", "new"])
        expect(plan.patches).toEqual([
            { id: "popular", popularity: 0.7, indexed_at: 2 },
        ])
        expect(plan.deletes).toEqual(["gone"])
        expect(plan.unchanged).toBe(1)
    })

    it("writes nothing when nothing changed", () => {
        const plan = planWrites(previous, existing, VOLATILE)
        expect(plan).toEqual({
            upserts: [],
            patches: [],
            deletes: [],
            unchanged: 4,
        })
    })

    it("upserts every row of a namespace written before hashes existed", () => {
        const unhashed = new Map<string, ExistingRow>(
            previous.map(({ id, popularity }) => [id, { popularity }])
        )
        expect(planWrites(built, unhashed, VOLATILE).upserts).toHaveLength(4)
    })

    it("upserts every row with full, and still deletes what's gone", () => {
        const plan = planWrites(built, existing, VOLATILE, { full: true })
        expect(plan.upserts).toHaveLength(4)
        expect(plan.patches).toEqual([])
        expect(plan.deletes).toEqual(["gone"])
    })
})

describe(isMassDelete, () => {
    it("flags deleting more than a tenth of a namespace, past a floor", () => {
        expect(isMassDelete(2_000, 15_000)).toBe(true)
        expect(isMassDelete(1_000, 15_000)).toBe(false)
        // Small namespaces can lose most rows: a staging copy, a test
        expect(isMassDelete(400, 1_000)).toBe(false)
    })
})
