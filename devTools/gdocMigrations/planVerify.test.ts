import fs from "fs"
import os from "os"
import path from "path"
import { type docs_v1 } from "@googleapis/docs"
import { describe, expect, it } from "vitest"
import { planDocumentPatch } from "./engine/planDoc.js"
import {
    buildExpectedLines,
    compareToExpectedLines,
} from "./engine/verifyDoc.js"
import {
    collectSuggestedRanges,
    rangesIntersect,
} from "./engine/suggestions.js"
import { gdocToSourceMappedLines } from "./engine/sourceMap.js"
import { Journal } from "./engine/journal.js"
import { resolveIdsWithQuery, runVerify } from "./engine/runner.js"
import {
    RevisionMismatchError,
    ThrottledDocsClient,
} from "./engine/throttledDocsClient.js"
import {
    composeTransforms,
    removeProperty,
    renameProperty,
} from "../../db/gdocMigrations/helpers.js"
import { defineGdocMigration, GdocMigration } from "./types.js"
import {
    buildDoc,
    docFromPlainText,
    para,
    simulateRequests,
} from "./testUtils.js"

const renameMigration = defineGdocMigration({
    name: "test-rename",
    mode: "component",
    blockType: "chart",
    discover: "SELECT 1",
    transform: renameProperty("caption", "subtitle"),
})

describe(planDocumentPatch, () => {
    it("plans a rename with summaries and the doc's revision id", async () => {
        const document = buildDoc([
            "[+body]",
            "{.chart}",
            "url: https://x.org/a",
            "caption: first",
            "{}",
            "[]",
        ])
        const plan = await planDocumentPatch("doc-1", document, renameMigration)
        expect(plan.flags).toEqual([])
        expect(plan.requests.length).toBeGreaterThan(0)
        expect(plan.revisionId).toEqual("rev-1")
        expect(plan.editSummaries).toEqual([
            `{.chart}: rename "caption" → "subtitle"`,
        ])
    })

    it("returns no edits for docs without matching blocks", async () => {
        const document = buildDoc([
            "[+body]",
            "{.image}",
            "filename: a.png",
            "{}",
            "[]",
        ])
        const plan = await planDocumentPatch("doc-1", document, renameMigration)
        expect(plan.requests).toEqual([])
        expect(plan.flags).toEqual([])
    })

    it("fails closed when a pending suggestion overlaps the target block", async () => {
        const document = buildDoc([
            "[+body]",
            "{.chart}",
            "url: https://x.org/a",
            para("caption: ", { text: "first", suggestedInsertion: true }),
            "{}",
            "[]",
        ])
        const plan = await planDocumentPatch("doc-1", document, renameMigration)
        expect(plan.requests).toEqual([])
        expect(plan.flags.map((flag) => flag.reason)).toContain(
            "pending-suggestions-in-target"
        )
    })

    it("ignores suggestions outside the target block", async () => {
        const document = buildDoc([
            para("title: My ", { text: "article", suggestedDeletion: true }),
            "[+body]",
            "{.chart}",
            "url: https://x.org/a",
            "caption: first",
            "{}",
            "[]",
        ])
        const plan = await planDocumentPatch("doc-1", document, renameMigration)
        expect(plan.flags).toEqual([])
        expect(plan.requests.length).toBeGreaterThan(0)
    })

    it("flags non-idempotent transforms at plan time", async () => {
        const badMigration: GdocMigration = defineGdocMigration({
            name: "test-bad",
            mode: "component",
            blockType: "chart",
            discover: "SELECT 1",
            transform: (block) => ({
                ...block,
                value: {
                    ...block.value,
                    caption: `${String(block.value.caption)}!`,
                },
            }),
        })
        const document = buildDoc([
            "[+body]",
            "{.chart}",
            "url: https://x.org/a",
            "caption: first",
            "{}",
            "[]",
        ])
        const plan = await planDocumentPatch("doc-1", document, badMigration)
        expect(plan.requests).toEqual([])
        expect(plan.flags.map((flag) => flag.reason)).toContain(
            "non-idempotent-transform"
        )
    })

    it("flags duplicate property keys inside a target component block", async () => {
        const document = buildDoc([
            "[+body]",
            "{.chart}",
            "url: https://x.org/a",
            "caption: first",
            "caption: second",
            "{}",
            "[]",
        ])
        const plan = await planDocumentPatch("doc-1", document, renameMigration)
        expect(plan.requests).toEqual([])
        expect(plan.flags.map((flag) => flag.reason)).toEqual([
            "duplicate-property-key",
        ])
    })

    it("flags when renameProperty collides with an existing target key", async () => {
        const document = buildDoc([
            "[+body]",
            "{.chart}",
            "url: https://x.org/a",
            "caption: old",
            "subtitle: already here",
            "{}",
            "[]",
        ])
        const plan = await planDocumentPatch("doc-1", document, renameMigration)
        expect(plan.requests).toEqual([])
        expect(plan.flags.map((flag) => flag.reason)).toEqual([
            "duplicate-property-key",
        ])
    })

    it("flags a matched block that ArchieML cannot parse instead of silently skipping it", async () => {
        const document = buildDoc([
            "[+body]",
            para({ text: "{.chart}", bold: true }),
            "caption: hello",
            "{}",
            "[]",
        ])
        const plan = await planDocumentPatch("doc-1", document, renameMigration)
        expect(plan.requests).toEqual([])
        expect(plan.flags.map((flag) => flag.reason)).toEqual([
            "unparseable-block",
        ])
    })
})

describe("post-apply verification", () => {
    const migration = defineGdocMigration({
        name: "test-multi",
        mode: "component",
        blockType: "chart",
        discover: "SELECT 1",
        transform: composeTransforms(
            renameProperty("caption", "subtitle"),
            removeProperty("extra"),
            (block) =>
                "size" in block.value
                    ? block
                    : {
                          ...block,
                          value: { ...block.value, size: "narrow" },
                      }
        ),
    })
    const specs = [
        "[+body]",
        "{.chart}",
        "url: https://x.org/a",
        "caption: first",
        "{}",
        "{.chart}",
        "url: https://x.org/b",
        "extra: gone",
        "caption: second",
        "{}",
        "[]",
    ]

    it("accepts a correctly migrated doc and re-plans to a no-op", async () => {
        const document = buildDoc(specs)
        const plan = await planDocumentPatch("doc-1", document, migration)
        expect(plan.flags).toEqual([])

        const migrated = docFromPlainText(
            simulateRequests(document, plan.requests)
        )
        const mismatches = compareToExpectedLines(
            buildExpectedLines(plan.lines, plan.blockEdits),
            gdocToSourceMappedLines(migrated)
        )
        expect(mismatches).toEqual([])

        const replan = await planDocumentPatch("doc-1", migrated, migration)
        expect(replan.flags).toEqual([])
        expect(replan.requests).toEqual([])
        expect(replan.editSummaries).toEqual([])
    })

    it("detects collateral damage to untouched lines", async () => {
        const document = buildDoc(specs)
        const plan = await planDocumentPatch("doc-1", document, migration)
        const tampered = docFromPlainText(
            simulateRequests(document, plan.requests).replace(
                "url: https://x.org/b",
                "url: https://x.org/CORRUPTED"
            )
        )
        const mismatches = compareToExpectedLines(
            buildExpectedLines(plan.lines, plan.blockEdits),
            gdocToSourceMappedLines(tampered)
        )
        expect(mismatches).toHaveLength(1)
        expect(mismatches[0]).toContain("CORRUPTED")
    })

    it("detects unexpectedly deleted lines via the length check", async () => {
        const document = buildDoc(specs)
        const plan = await planDocumentPatch("doc-1", document, migration)
        const tampered = docFromPlainText(
            simulateRequests(document, plan.requests).replace(
                "url: https://x.org/b\n",
                ""
            )
        )
        const mismatches = compareToExpectedLines(
            buildExpectedLines(plan.lines, plan.blockEdits),
            gdocToSourceMappedLines(tampered)
        )
        expect(mismatches.length).toBeGreaterThan(0)
    })
})

describe("prominent-link migration", async () => {
    const { default: prominentLinkMigration } =
        await import("../../db/gdocMigrations/migrations/2026-07-prominent-link-gdoc-urls.js")
    const fakeQuery = async (
        sql: string,
        parameters?: unknown[]
    ): Promise<unknown> => {
        if (sql.includes("FROM redirects")) return []
        if (
            sql.includes("FROM posts_gdocs") &&
            parameters?.[0] === "life-expectancy"
        ) {
            return [{ id: "gdoc-abc", title: "Life Expectancy" }]
        }
        return []
    }

    it("rewrites resolvable urls as hyperlinked titles and drops explicit metadata, leaving others alone", async () => {
        const document = buildDoc([
            "[+body]",
            "{.prominent-link}",
            "url: https://ourworldindata.org/life-expectancy",
            "title: Life expectancy",
            "filename: life-expectancy.png",
            "{}",
            "{.prominent-link}",
            "url: https://ourworldindata.org/grapher/life-expectancy",
            "title: A grapher page",
            "{}",
            "[]",
        ])
        const plan = await planDocumentPatch(
            "doc-1",
            document,
            prominentLinkMigration,
            fakeQuery
        )
        expect(plan.flags).toEqual([])
        const result = simulateRequests(document, plan.requests)
        expect(result).toEqual(
            [
                "[+body]",
                "{.prominent-link}",
                "url: Life Expectancy",
                "{}",
                "{.prominent-link}",
                "url: https://ourworldindata.org/grapher/life-expectancy",
                "title: A grapher page",
                "{}",
                "[]",
                "",
            ].join("\n")
        )
        const linkStyles = plan.requests.filter(
            (r) =>
                r.updateTextStyle?.textStyle?.link?.url ===
                "https://docs.google.com/document/d/gdoc-abc/edit"
        )
        expect(linkStyles).toHaveLength(1)
    })

    it("writes the plain gdoc URL on the DB side", async () => {
        const block = {
            type: "prominent-link",
            url: "https://ourworldindata.org/life-expectancy",
            title: "Life expectancy",
            thumbnail: "foo.png",
            description: "Keep me",
        }
        const transformed = await prominentLinkMigration.dbTransform(block, {
            gdocId: "doc-1",
            query: fakeQuery,
        })
        expect(transformed).toEqual({
            type: "prominent-link",
            url: "https://docs.google.com/document/d/gdoc-abc/edit",
            description: "Keep me",
        })
    })

    it("is a no-op on already-migrated docs (both plain and hyperlinked)", async () => {
        const document = buildDoc([
            "[+body]",
            "{.prominent-link}",
            "url: https://docs.google.com/document/d/gdoc-abc/edit",
            "{}",
            "{.prominent-link}",
            para(
                "url: ",
                {
                    text: "Life Expectancy",
                    link: "https://docs.google.com/document/d/gdoc-abc/edit",
                },
                ""
            ),
            "{}",
            "[]",
        ])
        const plan = await planDocumentPatch(
            "doc-1",
            document,
            prominentLinkMigration,
            fakeQuery
        )
        expect(plan.flags).toEqual([])
        expect(plan.requests).toEqual([])
    })
})

describe(collectSuggestedRanges, () => {
    it("collects ranges of suggested insertions and deletions", () => {
        const document = buildDoc([
            "plain line",
            para("kept ", { text: "suggested", suggestedInsertion: true }),
        ])
        const ranges = collectSuggestedRanges(document)
        expect(ranges).toHaveLength(1)
        // "plain line\n" occupies 1..12, "kept " occupies 12..17, and the
        // suggested run carries the paragraph's trailing newline (17..27)
        expect(ranges[0]).toEqual({ startIndex: 17, endIndex: 27 })
    })

    it("intersects ranges correctly", () => {
        expect(
            rangesIntersect(
                { startIndex: 1, endIndex: 5 },
                { startIndex: 4, endIndex: 9 }
            )
        ).toBe(true)
        expect(
            rangesIntersect(
                { startIndex: 1, endIndex: 5 },
                { startIndex: 5, endIndex: 9 }
            )
        ).toBe(false)
    })
})

describe(Journal, () => {
    it("persists entries across instances and counts statuses", () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gdoc-migration-"))
        const journal = new Journal(dir, "test-migration")
        journal.update("doc-a", { status: "verified" })
        journal.update("doc-b", {
            status: "flagged",
            flags: [{ reason: "chip-in-target-line", detail: "…" }],
        })

        const reloaded = new Journal(dir, "test-migration")
        expect(reloaded.get("doc-a")?.status).toEqual("verified")
        expect(reloaded.get("doc-b")?.flags).toHaveLength(1)
        expect(reloaded.countByStatus()).toEqual({ verified: 1, flagged: 1 })
        fs.rmSync(dir, { recursive: true, force: true })
    })
})

describe(runVerify, () => {
    it("throws instead of reporting 0 docs clean when the journal is empty", async () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gdoc-verify-"))
        try {
            await expect(
                runVerify({
                    migration: renameMigration,
                    journalDir: dir,
                    concurrency: 1,
                })
            ).rejects.toThrow(/no docs in journal/)
        } finally {
            fs.rmSync(dir, { recursive: true, force: true })
        }
    })
})

describe(resolveIdsWithQuery, () => {
    it("unions recorded migration targets with discover results even when discover is empty post-deploy", async () => {
        const ids = await resolveIdsWithQuery(
            { migration: renameMigration },
            async (sql, parameters) => {
                if (sql.includes("posts_gdocs_migration_targets")) {
                    expect(parameters).toEqual([renameMigration.name])
                    return [{ gdocId: "doc-1" }, { gdocId: "doc-2" }]
                }
                return []
            }
        )
        expect(ids).toEqual(["doc-1", "doc-2"])
    })

    it("deduplicates overlapping ids and filters by publishedOnly", async () => {
        const ids = await resolveIdsWithQuery(
            { migration: renameMigration, publishedOnly: true },
            async (sql, parameters) => {
                if (sql.includes("posts_gdocs_migration_targets")) {
                    return [{ gdocId: "doc-1" }, { gdocId: "doc-2" }]
                }
                if (sql.includes("WHERE published = 1")) {
                    expect(parameters).toEqual(["doc-1", "doc-2", "doc-3"])
                    return [{ id: "doc-1" }, { id: "doc-3" }]
                }
                return [{ gdocId: "doc-2" }, { gdocId: "doc-3" }]
            }
        )
        expect(ids).toEqual(["doc-1", "doc-3"])
    })

    it("falls back to discover when posts_gdocs_migration_targets does not exist yet", async () => {
        const ids = await resolveIdsWithQuery(
            { migration: renameMigration },
            async (sql) => {
                if (sql.includes("posts_gdocs_migration_targets")) {
                    const err = new Error("Table does not exist") as Error & {
                        code: string
                    }
                    err.code = "ER_NO_SUCH_TABLE"
                    throw err
                }
                return [{ gdocId: "doc-only-discovered" }]
            }
        )
        expect(ids).toEqual(["doc-only-discovered"])
    })

    it("returns explicit ids without querying the database", async () => {
        const ids = await resolveIdsWithQuery(
            { migration: renameMigration, ids: ["explicit-1"] },
            async () => {
                throw new Error("should not query DB")
            }
        )
        expect(ids).toEqual(["explicit-1"])
    })
})

describe(ThrottledDocsClient, () => {
    it("turns a 400 with revision mismatch in response.data into RevisionMismatchError", async () => {
        const fakeClient = {
            documents: {
                batchUpdate: async () => {
                    throw {
                        message: "Request failed with status code 400",
                        response: {
                            status: 400,
                            data: {
                                error: {
                                    message:
                                        "The document has changed since the requested requiredRevisionId",
                                },
                            },
                        },
                    }
                },
            },
        } as unknown as docs_v1.Docs
        const client = new ThrottledDocsClient({ client: fakeClient })
        await expect(
            client.batchUpdate("doc-1", [], "rev-1")
        ).rejects.toBeInstanceOf(RevisionMismatchError)
    })
})
