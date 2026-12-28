import { describe, it, expect } from "vitest"
import {
    checkTableView,
    viewToDataTableSort,
    viewToExtraColumns,
    type ConfigureWithAiView,
} from "./configureWithAiView.js"

const ranked: ConfigureWithAiView = {
    label: "Largest high-income economies, 2022",
    note: null,
    closestMatch: false,
    facts: null,
    tab: "line",
    entities: ["United States", "Japan"],
    time: "1990..2022",
    mapRegion: null,
    tableSort: null,
    tableFilter: null,
    checkTable: {
        time: "2022",
        tableSort: { column: "gdp", order: "desc" },
        extraColumns: ["region", "gdp", "gdpPerCapita"],
        tableFilter: "countries",
        columnFilters: [
            { kind: "extra", column: "gdpPerCapita", op: "gt", value: 30000 },
        ],
        n: 2,
    },
}

describe("the table behind a view ranked on GDP", () => {
    it("is sorted by the GDP column and shows the columns it uses", () => {
        const table = checkTableView(ranked)!
        expect(viewToDataTableSort(table)).toMatchObject({
            dimIndex: -2,
            extraColumn: "gdp",
            order: "desc",
        })
        expect(viewToExtraColumns(table)).toEqual([
            "region",
            "gdp",
            "gdpPerCapita",
        ])
    })
})
