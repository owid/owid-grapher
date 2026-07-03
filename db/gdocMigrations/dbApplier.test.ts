import { describe, expect, it } from "vitest"
import {
    applyGdocMigrationToDb,
    ContentQueryRunner,
    planGdocMigrationDb,
    revertGdocMigrationInDb,
} from "./dbApplier.js"
import {
    mapValue,
    removeKey,
    renameEnrichedProperty,
    renameKey,
    setValue,
} from "./helpers.js"
import { defineGdocMigration, EnrichedBlockJson } from "./types.js"

interface FakeRow {
    id: string
    content: string
}

interface CapturedUpdate {
    id: string
    content: string
}

function fakeQueryRunner(rows: FakeRow[]): {
    runner: ContentQueryRunner
    updates: CapturedUpdate[]
    sqls: string[]
} {
    const updates: CapturedUpdate[] = []
    const sqls: string[] = []
    const runner: ContentQueryRunner = {
        query: async (sql: string, parameters?: unknown[]) => {
            sqls.push(sql)
            if (sql.startsWith("SELECT")) {
                const sorted = [...rows].sort((a, b) =>
                    a.id.localeCompare(b.id)
                )
                if (sql.includes("AND id IN")) {
                    const idSet = new Set((parameters ?? []).map(String))
                    return sorted.filter((row) => idSet.has(row.id))
                }
                if (sql.includes("AND id > ?")) {
                    const [afterId, limit] = parameters as [string, number]
                    return sorted
                        .filter((row) => row.id > afterId)
                        .slice(0, limit)
                }
                if (sql.includes("LIMIT ?")) {
                    const [limit] = parameters as [number]
                    return sorted.slice(0, limit)
                }
                return sorted
            }
            if (sql.startsWith("UPDATE")) {
                const [content, id] = parameters!
                updates.push({
                    id: String(id),
                    content: String(content),
                })
                return undefined
            }
            throw new Error(`unexpected sql: ${sql}`)
        },
    }
    return { runner, updates, sqls }
}

const captionSpans = [{ spanType: "span-simple-text", text: "A caption" }]

const migration = defineGdocMigration({
    name: "test-db-rename",
    mode: "component",
    blockType: "chart",
    discover: "SELECT 1",
    transform: (block) => block,
    dbTransform: renameEnrichedProperty("caption", "subtitle"),
})

describe(planGdocMigrationDb, () => {
    it("reports the changes without writing anything", async () => {
        const content = {
            body: [
                {
                    type: "chart",
                    url: "https://x.org/a",
                    caption: captionSpans,
                },
            ],
        }
        const { runner, updates, sqls } = fakeQueryRunner([
            { id: "doc-1", content: JSON.stringify(content) },
            { id: "doc-2", content: JSON.stringify({ body: [] }) },
        ])
        const plan = await planGdocMigrationDb(runner, migration)
        expect(plan.scanned).toBe(2)
        expect(plan.changes).toHaveLength(1)
        expect(plan.changes[0].id).toBe("doc-1")
        expect(plan.changes[0].before).toEqual(content)
        expect((plan.changes[0].after as typeof content).body[0]).toEqual({
            type: "chart",
            url: "https://x.org/a",
            subtitle: captionSpans,
        })
        expect(updates).toEqual([])
        expect(sqls.every((sql) => sql.startsWith("SELECT"))).toBe(true)
    })

    it("restricts the scan to the given ids", async () => {
        const { runner, sqls } = fakeQueryRunner([])
        await planGdocMigrationDb(runner, migration, { ids: ["a", "b"] })
        expect(sqls[0]).toContain("AND id IN (?,?)")
        expect(
            await planGdocMigrationDb(runner, migration, { ids: [] })
        ).toEqual({ scanned: 0, changes: [] })
    })

    it("paginates full-table scans in batches using keyset pagination", async () => {
        const makeRow = (id: string): FakeRow => ({
            id,
            content: JSON.stringify({
                body: [{ type: "chart", caption: captionSpans }],
            }),
        })
        const { runner, sqls } = fakeQueryRunner([
            makeRow("doc-1"),
            makeRow("doc-2"),
            makeRow("doc-3"),
            makeRow("doc-4"),
            makeRow("doc-5"),
        ])
        const plan = await planGdocMigrationDb(runner, migration, {
            batchSize: 2,
        })
        expect(plan.scanned).toBe(5)
        expect(plan.changes.map((c) => c.id)).toEqual([
            "doc-1",
            "doc-2",
            "doc-3",
            "doc-4",
            "doc-5",
        ])
        expect(sqls).toHaveLength(3)
        expect(sqls[0]).toContain("ORDER BY id LIMIT ?")
        expect(sqls[1]).toContain("AND id > ? ORDER BY id LIMIT ?")
    })
})

describe(revertGdocMigrationInDb, () => {
    const reversible = defineGdocMigration({
        name: "test-db-reversible",
        mode: "component",
        blockType: "chart",
        discover: "SELECT 1",
        transform: (block) => block,
        dbTransform: renameEnrichedProperty("caption", "subtitle"),
        dbDownTransform: renameEnrichedProperty("subtitle", "caption"),
    })

    it("applies dbDownTransform, undoing the forward migration", async () => {
        const migrated = {
            body: [{ type: "chart", subtitle: captionSpans }],
        }
        const { runner, updates } = fakeQueryRunner([
            { id: "doc-1", content: JSON.stringify(migrated) },
        ])
        const result = await revertGdocMigrationInDb(runner, reversible)
        expect(result).toEqual({ scanned: 1, updated: 1 })
        expect(JSON.parse(updates[0].content).body[0]).toEqual({
            type: "chart",
            caption: captionSpans,
        })
    })

    it("can be planned with direction down", async () => {
        const { runner, updates } = fakeQueryRunner([
            {
                id: "doc-1",
                content: JSON.stringify({
                    body: [{ type: "chart", subtitle: captionSpans }],
                }),
            },
        ])
        const plan = await planGdocMigrationDb(runner, reversible, {
            direction: "down",
        })
        expect(plan.changes).toHaveLength(1)
        expect(updates).toEqual([])
    })

    it("refuses migrations without a reverse", async () => {
        const { runner } = fakeQueryRunner([])
        await expect(
            revertGdocMigrationInDb(runner, migration)
        ).rejects.toThrow("not reversible")
        const frontmatter = defineGdocMigration({
            name: "test-fm-irreversible",
            mode: "frontmatter",
            discover: "SELECT 1",
            ops: [removeKey("old")],
        })
        await expect(
            revertGdocMigrationInDb(runner, frontmatter)
        ).rejects.toThrow("not reversible")
    })

    it("applies downOps for frontmatter migrations", async () => {
        const rename = defineGdocMigration({
            name: "test-fm-reversible",
            mode: "frontmatter",
            discover: "SELECT 1",
            ops: [renameKey("old-key", "new-key")],
            downOps: [renameKey("new-key", "old-key")],
        })
        const { runner, updates } = fakeQueryRunner([
            { id: "doc-1", content: JSON.stringify({ "new-key": true }) },
        ])
        await revertGdocMigrationInDb(runner, rename)
        expect(JSON.parse(updates[0].content)).toEqual({ "old-key": true })
    })
})

describe(applyGdocMigrationToDb, () => {
    it("renames the property on matching blocks, including nested ones", async () => {
        const content = {
            title: "My article",
            body: [
                { type: "text", value: [] },
                {
                    type: "chart",
                    url: "https://x.org/a",
                    caption: captionSpans,
                },
                {
                    type: "sticky-right",
                    left: [{ type: "chart", caption: captionSpans }],
                    right: [{ type: "chart", url: "https://x.org/b" }],
                },
            ],
        }
        const { runner, updates } = fakeQueryRunner([
            { id: "doc-1", content: JSON.stringify(content) },
        ])

        const result = await applyGdocMigrationToDb(runner, migration)
        expect(result).toEqual({ scanned: 1, updated: 1 })
        expect(updates).toHaveLength(1)

        const updated = JSON.parse(updates[0].content)
        expect(updated.body[1].subtitle).toEqual(captionSpans)
        expect(updated.body[1].caption).toBeUndefined()
        expect(updated.body[2].left[0].subtitle).toEqual(captionSpans)
        // untouched parts survive byte-identically
        expect(updated.title).toEqual("My article")
        expect(updated.body[2].right[0]).toEqual({
            type: "chart",
            url: "https://x.org/b",
        })
    })

    it("does not write rows without matches", async () => {
        const content = {
            body: [{ type: "chart", url: "https://x.org/a" }],
        }
        const { runner, updates } = fakeQueryRunner([
            { id: "doc-1", content: JSON.stringify(content) },
        ])
        const result = await applyGdocMigrationToDb(runner, migration)
        expect(result).toEqual({ scanned: 1, updated: 0 })
        expect(updates).toEqual([])
    })

    it("removes blocks from arrays when dbTransform returns null", async () => {
        const removal = defineGdocMigration({
            name: "test-db-remove",
            mode: "component",
            blockType: "chart",
            discover: "SELECT 1",
            transform: () => null,
            dbTransform: () => null,
        })
        const content = {
            body: [
                { type: "text", value: [] },
                { type: "chart", url: "https://x.org/a" },
            ],
        }
        const { runner, updates } = fakeQueryRunner([
            { id: "doc-1", content: JSON.stringify(content) },
        ])
        await applyGdocMigrationToDb(runner, removal)
        expect(JSON.parse(updates[0].content).body).toEqual([
            { type: "text", value: [] },
        ])
    })

    it("supports async dbTransforms with context", async () => {
        const contextual = defineGdocMigration({
            name: "test-db-context",
            mode: "component",
            blockType: "chart",
            discover: "SELECT 1",
            transform: (block) => block,
            dbTransform: async (
                block,
                context
            ): Promise<EnrichedBlockJson> => ({
                ...block,
                source: context.gdocId,
            }),
        })
        const { runner, updates } = fakeQueryRunner([
            {
                id: "doc-42",
                content: JSON.stringify({ body: [{ type: "chart" }] }),
            },
        ])
        await applyGdocMigrationToDb(runner, contextual)
        expect(JSON.parse(updates[0].content).body[0].source).toEqual("doc-42")
    })

    it("throws when the migration has no dbTransform", async () => {
        const withoutDb = defineGdocMigration({
            name: "test-no-db",
            mode: "component",
            blockType: "chart",
            discover: "SELECT 1",
            transform: (block) => block,
        })
        const { runner } = fakeQueryRunner([])
        await expect(applyGdocMigrationToDb(runner, withoutDb)).rejects.toThrow(
            /no dbTransform/
        )
    })

    it("throws instead of silently clobbering when renameEnrichedProperty collides", async () => {
        const content = {
            body: [
                {
                    type: "chart",
                    caption: captionSpans,
                    subtitle: captionSpans,
                },
            ],
        }
        const { runner } = fakeQueryRunner([
            { id: "doc-1", content: JSON.stringify(content) },
        ])
        await expect(applyGdocMigrationToDb(runner, migration)).rejects.toThrow(
            /already exists/
        )
    })
})

describe("frontmatter mode", () => {
    it("applies ops to top-level content fields, case-insensitively", async () => {
        const frontmatter = defineGdocMigration({
            name: "test-fm",
            mode: "frontmatter",
            discover: "SELECT 1",
            ops: [
                renameKey("hide-subscribe-banner", "hide-newsletter-banner"),
                setValue("sidebar-toc", "true"),
                removeKey("atom-title"),
            ],
        })
        const content = {
            title: "My article",
            "hide-subscribe-banner": true,
            "atom-title": "Old atom title",
            body: [{ type: "chart", caption: captionSpans }],
        }
        const { runner, updates } = fakeQueryRunner([
            { id: "doc-1", content: JSON.stringify(content) },
        ])
        const result = await applyGdocMigrationToDb(runner, frontmatter)
        expect(result).toEqual({ scanned: 1, updated: 1 })

        const updated = JSON.parse(updates[0].content)
        expect(updated["hide-newsletter-banner"]).toBe(true)
        expect(updated["hide-subscribe-banner"]).toBeUndefined()
        expect(updated["sidebar-toc"]).toBe(true) // "true" coerced like the parser
        expect(updated["atom-title"]).toBeUndefined()
        expect(updated.body).toEqual(content.body) // body untouched
    })

    it("only updates content when type changes (type is a generated column)", async () => {
        const frontmatter = defineGdocMigration({
            name: "test-fm-type",
            mode: "frontmatter",
            discover: "SELECT 1",
            ops: [
                mapValue("type", (value) =>
                    value === "linear-topic-page" ? "topic-page" : value
                ),
            ],
        })
        const { runner, updates, sqls } = fakeQueryRunner([
            {
                id: "doc-1",
                content: JSON.stringify({ type: "linear-topic-page" }),
            },
        ])
        await applyGdocMigrationToDb(runner, frontmatter)
        expect(JSON.parse(updates[0].content).type).toEqual("topic-page")
        const updateSql = sqls.find((sql) => sql.startsWith("UPDATE"))
        expect(updateSql).not.toContain("`type`")
        expect(updateSql).not.toContain("`authors`")
        expect(updateSql).toContain("updatedAt = updatedAt")
    })

    it("does not write rows whose frontmatter is already correct", async () => {
        const frontmatter = defineGdocMigration({
            name: "test-fm-noop",
            mode: "frontmatter",
            discover: "SELECT 1",
            ops: [renameKey("byline", "authors")],
        })
        const { runner, updates } = fakeQueryRunner([
            { id: "doc-1", content: JSON.stringify({ authors: ["Jane"] }) },
        ])
        const result = await applyGdocMigrationToDb(runner, frontmatter)
        expect(result).toEqual({ scanned: 1, updated: 0 })
        expect(updates).toEqual([])
    })

    it("throws instead of silently clobbering when frontmatter renameKey collides", async () => {
        const frontmatter = defineGdocMigration({
            name: "test-fm-collision",
            mode: "frontmatter",
            discover: "SELECT 1",
            ops: [renameKey("byline", "authors")],
        })
        const { runner } = fakeQueryRunner([
            {
                id: "doc-1",
                content: JSON.stringify({
                    byline: "Old",
                    Authors: ["Jane"],
                }),
            },
        ])
        await expect(
            applyGdocMigrationToDb(runner, frontmatter)
        ).rejects.toThrow(/already exists/)
    })
})
