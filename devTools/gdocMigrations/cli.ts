import fs from "fs"
import path from "path"
import { fileURLToPath, pathToFileURL } from "url"
import { parseArgs } from "node:util"
import { GdocMigration } from "./types.js"
import {
    runApply,
    runPlan,
    runStatus,
    runVerify,
    teardownDb,
} from "./engine/runner.js"
import { runDbPlan } from "./engine/dbPlan.js"
import { runCreateTestDoc } from "./engine/testDoc.js"

const moduleDir = path.dirname(fileURLToPath(import.meta.url))
const migrationsDir = path.join(moduleDir, "../../db/gdocMigrations/migrations")
const defaultJournalDir = path.join(moduleDir, "runs")

function printHelp(): void {
    console.log(`Run a gdoc migration against source Google Docs.

Usage:
    yarn gdocMigration <command> --migration <name> [options]

Commands (gdoc side):
    plan      Fetch candidate docs, compute edits, print a grouped report.
              Writes the journal but never writes to Google or the DB.
    apply     Re-plan each doc against a fresh fetch and apply the edits,
              guarded by the doc's revisionId. Verifies each doc afterwards.
              Resumable: docs already verified are skipped (see --force).
              Writes to the source Google Docs: without --id it refuses to
              run unless --all is passed, since discovery targets every
              matching production doc.
    verify    Re-check docs: the migration must be a no-op everywhere.
    status    Print the journal summary.

Commands (authoring a migration):
    db-plan          Dry-run the DB side (dbTransform / frontmatter ops)
                     against the local posts_gdocs table and print what
                     would change, grouped by diff shape. Writes nothing.
    create-test-doc  Create a Google Doc filled with real samples of the
                     migration's target (one per distinct shape, copied
                     from discovered docs) to plan/apply/verify against.

Options:
    --migration, -m <name>   Migration name (a file in migrations/).
    --id <docId>             Target specific doc id(s); repeatable. Skips SQL
                             discovery, so it works for docs not in the DB
                             (e.g. a personal test doc). For create-test-doc:
                             the docs to sample from.
    --all                    apply: confirm writing to every discovered doc.
                             Required when no --id is given; ignored otherwise.
    --published-only         Restrict discovered docs to published gdocs.
    --concurrency <n>        Max concurrent docs/API calls (default: 4).
    --journal-dir <path>     Where journals live (default: devTools/gdocMigrations/runs).
    --force                  Re-process docs the journal considers done.
    --limit <n>              db-plan: changed docs to print in full (default: 5).
    --down                   db-plan: plan the reverse (dbDownTransform / downOps).
    --sample-docs <n>        create-test-doc: source docs to fetch (default: 15).
    --max-samples <n>        create-test-doc: distinct samples to keep (default: 12).
    --folder <driveFolderId> create-test-doc: where to create the doc
                             (default: GDOCS_MIGRATION_TEST_FOLDER).
    --share <email>          create-test-doc: share the doc with this address
                             as an editor; repeatable.
    --dry-run                create-test-doc: print the ArchieML, create nothing.
    -h, --help               Show this message.
`)
}

function isGdocMigration(value: unknown): value is GdocMigration {
    const migration = value as Record<string, unknown> | null
    if (
        typeof migration?.name !== "string" ||
        typeof migration.discover !== "string"
    ) {
        return false
    }
    if (migration.mode === "component") {
        return (
            typeof migration.blockType === "string" &&
            typeof migration.transform === "function"
        )
    }
    if (migration.mode === "frontmatter") {
        return Array.isArray(migration.ops)
    }
    return false
}

async function loadMigration(name: string): Promise<GdocMigration> {
    if (name.includes("/") || name.includes("\\") || name.includes("..")) {
        throw new Error(`invalid migration name "${name}"`)
    }
    const filePath = path.join(migrationsDir, `${name}.ts`)
    if (!fs.existsSync(filePath)) {
        throw new Error(
            `no migration file "${name}.ts" found in ${migrationsDir}`
        )
    }
    const imported = (await import(pathToFileURL(filePath).href)) as {
        default?: unknown
    }
    if (!isGdocMigration(imported.default)) {
        throw new Error(
            `${name}.ts must default-export a defineGdocMigration(...) definition`
        )
    }
    if (imported.default.name !== name) {
        throw new Error(
            `${name}.ts exports migration name "${imported.default.name}", expected "${name}"`
        )
    }
    return imported.default
}

interface CliOptions {
    command: string
    migrationName: string
    ids?: string[]
    all: boolean
    publishedOnly: boolean
    concurrency: number
    journalDir: string
    force: boolean
    limit: number
    down: boolean
    sampleDocs: number
    maxSamples: number
    folder?: string
    shareWith: string[]
    dryRun: boolean
}

const COMMANDS = [
    "plan",
    "apply",
    "verify",
    "status",
    "db-plan",
    "create-test-doc",
]

function positiveInteger(
    value: string | undefined,
    flag: string,
    fallback: number
): number {
    const number = value === undefined ? fallback : Number(value)
    if (!Number.isInteger(number) || number <= 0) {
        throw new Error(`${flag} must be a positive integer`)
    }
    return number
}

function parseCli(): CliOptions | null {
    const { values, positionals } = parseArgs({
        args: process.argv.slice(2),
        strict: true,
        allowPositionals: true,
        options: {
            migration: { type: "string", short: "m" },
            id: { type: "string", multiple: true },
            all: { type: "boolean", default: false },
            "published-only": { type: "boolean", default: false },
            concurrency: { type: "string" },
            "journal-dir": { type: "string" },
            force: { type: "boolean", default: false },
            limit: { type: "string" },
            down: { type: "boolean", default: false },
            "sample-docs": { type: "string" },
            "max-samples": { type: "string" },
            folder: { type: "string" },
            share: { type: "string", multiple: true },
            "dry-run": { type: "boolean", default: false },
            help: { type: "boolean", short: "h", default: false },
        },
    })
    if (values.help || positionals.length === 0) {
        printHelp()
        return null
    }
    if (positionals.length > 1) {
        throw new Error(
            `unexpected extra arguments: ${positionals.slice(1).join(" ")}`
        )
    }
    const command = positionals[0]
    if (!COMMANDS.includes(command)) {
        throw new Error(`unknown command "${command}" — see --help`)
    }
    const migrationName = values.migration
    if (!migrationName) {
        throw new Error("--migration <name> is required")
    }
    const ids = values.id
    const all = values.all
    if (command === "apply" && !ids?.length && !all) {
        throw new Error(
            "apply without --id would write to every doc the migration discovers in production. Pass --id <docId> to target specific docs, or --all to confirm."
        )
    }
    return {
        command,
        migrationName,
        ids,
        all,
        publishedOnly: values["published-only"],
        concurrency: positiveInteger(values.concurrency, "--concurrency", 4),
        journalDir: values["journal-dir"] ?? defaultJournalDir,
        force: values.force,
        limit: positiveInteger(values.limit, "--limit", 5),
        down: values.down,
        sampleDocs: positiveInteger(values["sample-docs"], "--sample-docs", 15),
        maxSamples: positiveInteger(values["max-samples"], "--max-samples", 12),
        folder: values.folder,
        shareWith: values.share ?? [],
        dryRun: values["dry-run"],
    }
}

async function main(): Promise<void> {
    try {
        const options = parseCli()
        if (!options) return
        const migration = await loadMigration(options.migrationName)
        const runnerOptions = {
            migration,
            ids: options.ids,
            publishedOnly: options.publishedOnly,
            concurrency: options.concurrency,
            journalDir: options.journalDir,
            force: options.force,
        }
        switch (options.command) {
            case "plan":
                await runPlan(runnerOptions)
                break
            case "apply":
                await runApply(runnerOptions)
                break
            case "verify":
                await runVerify(runnerOptions)
                break
            case "status":
                runStatus(runnerOptions)
                break
            case "db-plan":
                await runDbPlan({
                    migration,
                    ids: options.ids,
                    limit: options.limit,
                    direction: options.down ? "down" : "up",
                })
                break
            case "create-test-doc":
                await runCreateTestDoc({
                    migration,
                    ids: options.ids,
                    publishedOnly: options.publishedOnly,
                    concurrency: options.concurrency,
                    sampleDocs: options.sampleDocs,
                    maxSamples: options.maxSamples,
                    folder: options.folder,
                    shareWith: options.shareWith,
                    dryRun: options.dryRun,
                })
                break
        }
    } catch (error) {
        console.error(error)
        process.exitCode = 1
    } finally {
        await teardownDb()
    }
}

void main()
