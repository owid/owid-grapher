import { describe, expect, it } from "vitest"
import { buildOwidTableFromIndicators } from "./buildOwidTableFromIndicators"
import {
    benchmarkFixtures,
    edgeCaseFixtures,
} from "./buildOwidTableFromIndicators.fixtures"

// The joined table can share arrays with the fetched data, so building it must
// never write into its input, and every column must cover every row
describe.each([...edgeCaseFixtures, ...benchmarkFixtures])(
    "$name",
    (fixture) => {
        it("leaves the input untouched and fills every column", () => {
            const json = fixture.json()
            const table = buildOwidTableFromIndicators(
                json,
                fixture.dimensions,
                fixture.selectedEntityColors
            )

            expect(json).toEqual(fixture.json())
            for (const slug of table.columnSlugs)
                expect(
                    table.get(slug).valuesIncludingErrorValues,
                    slug
                ).toHaveLength(table.numRows)
        })
    }
)
