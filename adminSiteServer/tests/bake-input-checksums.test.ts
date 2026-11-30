import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest"
import knex, { Knex } from "knex"
import {
    ChartConfigsTableName,
    ChartDimensionsTableName,
    ChartsTableName,
    ChartTagsTableName,
    ContentGraphLinkType,
    DatasetsTableName,
    DimensionProperty,
    GrapherInterface,
    MultiDimDataPagesTableName,
    MultiDimRedirectsTableName,
    PostsGdocsLinksTableName,
    PostsGdocsTableName,
    RelatedChartsTableName,
    TagsTableName,
    UsersTableName,
    VariablesTableName,
} from "@ourworldindata/types"
import { dbTestConfig } from "../../db/tests/dbTestConfig.js"
import { cleanTestDb, insertTestChart } from "../../db/tests/testHelpers.js"
import { knexReadonlyTransaction, TransactionCloseMode } from "../../db/db.js"
import {
    getChartPageInputChecksums,
    getChecksumInputs,
    getGdocPostInputChecksums,
} from "../../baker/bakeInputChecksums.js"
import { PageInputChecksums } from "../../baker/bakeState.js"

// An incremental bake re-renders exactly the pages whose input checksum
// changed, so these tests edit one input at a time and check which pages'
// checksums change. A page missing from the expected set would go stale
// without an error; an extra one only costs a re-render.

let testKnex: Knex<any, unknown[]>

const userId = 1
const datasetId = 1
// Charts 1 and 2 share indicator A, and chart 2's data page lists chart 1 as
// a related chart (a coview); chart 3 shows indicator B
const indicatorA = 1
const indicatorB = 2
const tagId = 1
const linkingArticle = "article-linking-chart-1"
const otherArticle = "unrelated-article"
let chartIds: Record<"chart1" | "chart2" | "chart3", number>
let chartConfigIds: Record<"chart1" | "chart2" | "chart3", string>

const chartConfig = (
    slug: string,
    title: string,
    variableId: number
): GrapherInterface => ({
    slug,
    title,
    isPublished: true,
    dimensions: [{ variableId, property: DimensionProperty.y }],
})

async function insertChart(
    slug: string,
    variableId: number
): Promise<{ chartId: number; configId: string }> {
    const { chartId, configId } = await insertTestChart(testKnex, {
        config: chartConfig(slug, `Title of ${slug}`, variableId),
        lastEditedByUserId: userId,
    })
    await testKnex(ChartDimensionsTableName).insert({
        chartId,
        variableId,
        property: "y",
        order: 0,
    })
    await testKnex(ChartTagsTableName).insert({ chartId, tagId })
    return { chartId, configId }
}

async function insertArticle(slug: string, title: string): Promise<void> {
    await testKnex(PostsGdocsTableName).insert({
        id: slug,
        slug,
        content: JSON.stringify({ title, type: "article", body: [] }),
        published: 1,
        publishedAt: new Date("2026-01-01"),
        createdAt: new Date("2026-01-01"),
        updatedAt: new Date("2026-01-01"),
    })
}

async function cleanUp(): Promise<void> {
    await testKnex(ChartTagsTableName).delete()
    await cleanTestDb(testKnex)
}

async function takeChecksums(): Promise<{
    charts: PageInputChecksums
    gdocs: PageInputChecksums
}> {
    return knexReadonlyTransaction(
        async (trx) => {
            const inputs = await getChecksumInputs(trx)
            return {
                charts: await getChartPageInputChecksums(trx, inputs),
                gdocs: await getGdocPostInputChecksums(trx, inputs),
            }
        },
        TransactionCloseMode.KeepOpen,
        testKnex
    )
}

/** The keys of the pages whose checksum differs between the two */
function changedKeys(
    before: PageInputChecksums,
    after: PageInputChecksums
): string[] {
    const keys = new Set([...Object.keys(before), ...Object.keys(after)])
    return [...keys].filter((key) => before[key] !== after[key]).sort()
}

/** Runs `edit` and returns which chart and gdoc pages it changes */
async function pagesChangedBy(edit: () => Promise<unknown>): Promise<{
    charts: string[]
    gdocs: string[]
}> {
    const before = await takeChecksums()
    await edit()
    const after = await takeChecksums()
    return {
        charts: changedKeys(before.charts, after.charts),
        gdocs: changedKeys(before.gdocs, after.gdocs),
    }
}

async function retitleChart(
    chart: keyof typeof chartConfigIds,
    slug: string,
    variableId: number
): Promise<void> {
    await testKnex(ChartConfigsTableName)
        .where({ id: chartConfigIds[chart] })
        .update({
            config: JSON.stringify(
                chartConfig(slug, "A new title", variableId)
            ),
        })
}

beforeAll(() => {
    testKnex = knex(dbTestConfig)
})

beforeEach(async () => {
    await cleanUp()
    await testKnex(UsersTableName).insert({
        id: userId,
        email: "admin@example.com",
        fullName: "Admin",
    })
    await testKnex(DatasetsTableName).insert({
        id: datasetId,
        name: "Dataset",
        description: "",
        namespace: "owid",
        createdByUserId: userId,
        metadataEditedAt: new Date(),
        metadataEditedByUserId: userId,
        dataEditedAt: new Date(),
        dataEditedByUserId: userId,
    })
    await testKnex(VariablesTableName).insert(
        [indicatorA, indicatorB].map((id) => ({
            id,
            unit: "",
            coverage: "",
            timespan: "",
            datasetId,
            display: "{}",
            metadataChecksum: "metadata-v1",
            dataChecksum: "data-v1",
        }))
    )
    await testKnex(TagsTableName).insert({ id: tagId, name: "Topic" })

    const chart1 = await insertChart("chart-1", indicatorA)
    const chart2 = await insertChart("chart-2", indicatorA)
    const chart3 = await insertChart("chart-3", indicatorB)
    chartIds = {
        chart1: chart1.chartId,
        chart2: chart2.chartId,
        chart3: chart3.chartId,
    }
    chartConfigIds = {
        chart1: chart1.configId,
        chart2: chart2.configId,
        chart3: chart3.configId,
    }
    await testKnex(RelatedChartsTableName).insert({
        chartId: chart2.chartId,
        relatedChartId: chart1.chartId,
        label: "good",
        reviewer: "production",
        score: 1,
    })

    await insertArticle(linkingArticle, "Linking article")
    await insertArticle(otherArticle, "Unrelated article")
    await testKnex(PostsGdocsLinksTableName).insert({
        sourceId: linkingArticle,
        target: "chart-1",
        linkType: ContentGraphLinkType.Grapher,
        componentType: "chart",
        text: "",
        queryString: "",
        hash: "",
    })
})

afterAll(async () => {
    await cleanUp()
    await testKnex.destroy()
})

describe("bake input checksums", () => {
    it("are stable when nothing changed", async () => {
        expect(await pagesChangedBy(() => Promise.resolve())).toEqual({
            charts: [],
            gdocs: [],
        })
    })

    it("retitling a chart changes it, the data pages listing it and the gdocs embedding it", async () => {
        expect(
            await pagesChangedBy(() =>
                retitleChart("chart1", "chart-1", indicatorA)
            )
        ).toEqual({
            charts: [chartIds.chart1, chartIds.chart2].map(String).sort(),
            gdocs: [linkingArticle],
        })
    })

    it("retitling a chart nothing lists or embeds changes only that chart", async () => {
        expect(
            await pagesChangedBy(() =>
                retitleChart("chart3", "chart-3", indicatorB)
            )
        ).toEqual({ charts: [String(chartIds.chart3)], gdocs: [] })
    })

    it("an indicator's metadata change re-renders the charts that show it", async () => {
        expect(
            await pagesChangedBy(() =>
                testKnex(VariablesTableName)
                    .where({ id: indicatorA })
                    .update({ metadataChecksum: "metadata-v2" })
            )
        ).toEqual({
            charts: [chartIds.chart1, chartIds.chart2].map(String).sort(),
            gdocs: [],
        })
    })

    it("a data-only update changes no page, since none of these quote data values", async () => {
        expect(
            await pagesChangedBy(() =>
                testKnex(VariablesTableName)
                    .whereIn("id", [indicatorA, indicatorB])
                    .update({ dataChecksum: "data-v2" })
            )
        ).toEqual({ charts: [], gdocs: [] })
    })

    it("retitling an article changes it and the chart pages that list it as referencing", async () => {
        expect(
            await pagesChangedBy(() =>
                testKnex(PostsGdocsTableName)
                    .where({ id: linkingArticle })
                    .update({
                        content: JSON.stringify({
                            title: "A new title",
                            type: "article",
                            body: [],
                        }),
                    })
            )
        ).toEqual({
            charts: [String(chartIds.chart1)],
            gdocs: [linkingArticle],
        })
    })

    it("unpublishing a chart removes its key and changes the pages listing or embedding it", async () => {
        expect(
            await pagesChangedBy(async () => {
                await testKnex(ChartConfigsTableName)
                    .where({ id: chartConfigIds.chart1 })
                    .update({
                        config: JSON.stringify({
                            ...chartConfig(
                                "chart-1",
                                "Title of chart-1",
                                indicatorA
                            ),
                            isPublished: false,
                        }),
                    })
                await testKnex(ChartsTableName)
                    .where({ id: chartIds.chart1 })
                    .update({ published: false })
            })
        ).toEqual({
            charts: [chartIds.chart1, chartIds.chart2].map(String).sort(),
            gdocs: [linkingArticle],
        })
        const { charts } = await takeChecksums()
        expect(Object.keys(charts)).not.toContain(String(chartIds.chart1))
    })

    it("editing a multi-dim re-renders the gdocs linking it through a redirect from an unpublished chart's slug", async () => {
        // A chart migrated to a multi-dim keeps its slug when unpublished, and
        // links to that slug resolve to the multi-dim through the redirect
        await insertTestChart(testKnex, {
            config: { slug: "migrated-chart", isPublished: false },
            lastEditedByUserId: userId,
        })
        const [multiDimId] = await testKnex(MultiDimDataPagesTableName).insert({
            slug: "multi-dim",
            catalogPath: "test/catalog#multi_dim",
            config: JSON.stringify({ title: { title: "Multi-dim" } }),
            published: true,
        })
        await testKnex(MultiDimRedirectsTableName).insert({
            source: "/grapher/migrated-chart",
            multiDimId,
        })
        await testKnex(PostsGdocsLinksTableName).insert({
            sourceId: otherArticle,
            target: "migrated-chart",
            linkType: ContentGraphLinkType.Grapher,
            componentType: "chart",
            text: "",
            queryString: "",
            hash: "",
        })

        expect(
            await pagesChangedBy(() =>
                testKnex(MultiDimDataPagesTableName)
                    .where({ id: multiDimId })
                    .update({
                        config: JSON.stringify({
                            title: { title: "A new title" },
                        }),
                    })
            )
        ).toEqual({ charts: [], gdocs: [otherArticle] })
    })
})
