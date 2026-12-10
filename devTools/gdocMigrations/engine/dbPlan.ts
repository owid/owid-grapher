import {
    DbMigrationDirection,
    DbRowChange,
    planGdocMigrationDb,
} from "../../../db/gdocMigrations/dbApplier.js"
import { GdocMigration, SqlQueryFn } from "../types.js"
import { describeJsonDiff, diffShape, JsonDiffLine } from "./jsonDiff.js"
import {
    createDbQuery,
    formatIdSample,
    printShapeGroups,
    runDiscoverQuery,
} from "./runner.js"

export interface DbPlanRunnerOptions {
    migration: GdocMigration
    /** Restrict to these posts_gdocs ids (default: every row) */
    ids?: string[]
    /** How many changed docs to print in full */
    limit: number
    direction: DbMigrationDirection
}

/**
 * Dry-runs the migration's DB side (dbTransform / frontmatter ops) against
 * the local posts_gdocs table and prints what would change, grouped by diff
 * shape like the gdoc plan report. Nothing is written. Also cross-checks the
 * changed set against the migration's discover query, since both are meant
 * to describe the same docs.
 */
export async function runDbPlan(options: DbPlanRunnerOptions): Promise<void> {
    const query = createDbQuery()
    console.log(
        `Planning the DB side of "${options.migration.name}" (${options.direction})` +
            (options.ids ? ` for ${options.ids.length} doc(s)` : "") +
            "…"
    )
    const plan = await planGdocMigrationDb({ query }, options.migration, {
        ids: options.ids,
        direction: options.direction,
    })
    const changes = plan.changes.map((change) => ({
        ...change,
        diff: describeJsonDiff(change.before, change.after),
    }))

    console.log(
        `\nDB plan: scanned ${plan.scanned} posts_gdocs row(s), ${changes.length} would change`
    )

    printShapeGroups(
        changes.map((change) => ({
            id: change.id,
            shape: diffShape(change.diff),
        }))
    )

    if (changes.length > 0) {
        const shown = changes.slice(0, options.limit)
        console.log(
            `\nDetails for ${shown.length} of ${changes.length} doc(s) (--limit <n> to show more):`
        )
        for (const change of shown) printChange(change)
    }

    // discover describes the *forward* migration's docs
    if (!options.ids && options.direction === "up")
        await printDiscoverCrossCheck(query, options.migration, changes)
}

function printChange(change: DbRowChange & { diff: JsonDiffLine[] }): void {
    console.log(`\n  ${change.id}`)
    for (const line of change.diff) console.log(`    ${line.detail}`)
}

/**
 * The discover query drives the gdoc side and dbTransform drives the DB
 * side; they should agree on which docs are affected. A doc that changes
 * in the DB but isn't discovered means the gdoc run would miss it; a
 * discovered doc that doesn't change in the DB is usually fine (discover
 * only needs to be a superset) but worth a look.
 */
async function printDiscoverCrossCheck(
    query: SqlQueryFn,
    migration: GdocMigration,
    changes: DbRowChange[]
): Promise<void> {
    const discovered = new Set(
        await runDiscoverQuery(query, migration.discover)
    )
    const changed = new Set(changes.map((change) => change.id))
    const changedNotDiscovered = [...changed].filter(
        (id) => !discovered.has(id)
    )
    const discoveredNotChanged = [...discovered].filter(
        (id) => !changed.has(id)
    )

    console.log(
        `\nDiscover query: ${discovered.size} doc(s); DB plan: ${changed.size} doc(s)`
    )
    if (changedNotDiscovered.length > 0) {
        console.log(
            `  ✗ ${changedNotDiscovered.length} doc(s) change in the DB but are NOT returned by discover — the gdoc run would miss them:`
        )
        console.log(`    ${changedNotDiscovered.join(", ")}`)
    }
    if (discoveredNotChanged.length > 0) {
        console.log(
            `  · ${discoveredNotChanged.length} discovered doc(s) don't change in the DB (fine if discover is a deliberate superset):`
        )
        console.log(`    ${formatIdSample(discoveredNotChanged)}`)
    }
    if (changedNotDiscovered.length === 0 && discoveredNotChanged.length === 0)
        console.log("  ✓ discover and the DB plan agree exactly")
}
