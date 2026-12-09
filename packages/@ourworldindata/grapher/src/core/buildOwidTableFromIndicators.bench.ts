// Benchmarks for building a chart's table from fetched variable data.
// Run with `yarn testBenchmarks buildOwidTableFromIndicators`; `yarn test` skips them.
//
// Times include Vite's module-runner overhead, which bundled code doesn't have,
// so compare runs against each other (e.g. this branch vs master on the same
// machine) rather than reading them as production timings.

import { test } from "vitest"
import { buildOwidTableFromIndicators } from "./buildOwidTableFromIndicators"
import { benchmarkFixtures } from "./buildOwidTableFromIndicators.fixtures"

for (const fixture of benchmarkFixtures) {
    test(fixture.name, async ({ bench }) => {
        // Build the input once, outside the measured function
        const json = fixture.json()
        await bench(fixture.name, () => {
            const table = buildOwidTableFromIndicators(
                json,
                fixture.dimensions,
                fixture.selectedEntityColors
            )
            // OwidTable computes lazily, so make it build what charts read
            // first
            void table.columnStore
            void table.numRows
            void table.timeColumn.valuesIncludingErrorValues
        }).run()
    })
}
