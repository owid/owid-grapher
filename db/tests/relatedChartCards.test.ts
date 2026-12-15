import { expect, beforeAll, afterAll, test } from "vitest"

import knex, { Knex } from "knex"
import {
    ChartTagsTableName,
    DbInsertRelatedChart,
    RelatedChartsTableName,
    TagGraphRootName,
    TagGraphTableName,
    TagsTableName,
    UsersTableName,
} from "@ourworldindata/types"
import { dbTestConfig } from "./dbTestConfig.js"
import { cleanTestDb, insertTestChart } from "./testHelpers.js"
import { knexReadonlyTransaction, TransactionCloseMode } from "../db.js"
import { getRelatedChartCards } from "../model/RelatedChartCards.js"
import { getRelatedChartsForChart } from "../model/Chart.js"

// The order of the tiers is covered by the unit tests in
// db/model/RelatedChartCards.test.ts. This runs their queries against MySQL.

let knexInstance: Knex<any, unknown[]> | undefined = undefined

const USER_ID = 1

// Tag graph used by this test:
//
//   tag-graph-root
//   └── Energy and Environment   (area)
//       ├── CO2 Emissions        <- the page's primary topic
//       │   └── CO2 by Sector    <- not one of the page's topics
//       └── Energy               <- the page's second topic (not on the chart)
//   Unlisted                     (not in the graph)
const TAG_IDS = {
    root: 900,
    energyAndEnvironment: 901,
    co2Emissions: 902,
    co2BySector: 903,
    energy: 904,
    unlisted: 905,
}

/** Chart ids by role, populated in beforeAll */
const charts: Record<string, number> = {}

beforeAll(async () => {
    knexInstance = knex(dbTestConfig)
    await cleanTestDb(knexInstance)

    // charts.lastEditedByUserId is a required foreign key
    await knexInstance(UsersTableName).insert({
        id: USER_ID,
        email: "admin@example.com",
        fullName: "Admin",
        createdAt: new Date(),
        updatedAt: new Date(),
    })

    await knexInstance(TagsTableName).insert([
        { id: TAG_IDS.root, name: TagGraphRootName },
        { id: TAG_IDS.energyAndEnvironment, name: "Energy and Environment" },
        { id: TAG_IDS.co2Emissions, name: "CO2 Emissions" },
        { id: TAG_IDS.co2BySector, name: "CO2 by Sector" },
        { id: TAG_IDS.energy, name: "Energy" },
        { id: TAG_IDS.unlisted, name: "Unlisted" },
    ])
    await knexInstance(TagGraphTableName).insert([
        { parentId: TAG_IDS.root, childId: TAG_IDS.energyAndEnvironment },
        {
            parentId: TAG_IDS.energyAndEnvironment,
            childId: TAG_IDS.co2Emissions,
        },
        { parentId: TAG_IDS.co2Emissions, childId: TAG_IDS.co2BySector },
        { parentId: TAG_IDS.energyAndEnvironment, childId: TAG_IDS.energy },
    ])

    const specs: {
        role: string
        tagIds: number[]
        isPublished?: boolean
    }[] = [
        { role: "page", tagIds: [TAG_IDS.co2Emissions] },
        { role: "coviewed", tagIds: [] },
        { role: "co2Popular", tagIds: [TAG_IDS.co2Emissions] },
        { role: "co2Niche", tagIds: [TAG_IDS.co2Emissions] },
        { role: "energy", tagIds: [TAG_IDS.energy] },
        { role: "co2BySector", tagIds: [TAG_IDS.co2BySector] },
        {
            role: "co2Unlisted",
            tagIds: [TAG_IDS.co2Emissions, TAG_IDS.unlisted],
        },
        {
            role: "co2Draft",
            tagIds: [TAG_IDS.co2Emissions],
            isPublished: false,
        },
    ]
    for (const { role, tagIds, isPublished = true } of specs) {
        const { chartId } = await insertTestChart(knexInstance, {
            config: { slug: role, title: role },
            published: isPublished,
            lastEditedByUserId: USER_ID,
        })
        charts[role] = chartId
        for (const tagId of tagIds)
            await knexInstance(ChartTagsTableName).insert({ chartId, tagId })
    }

    const good = (
        chartId: number,
        relatedChartId: number,
        score: number
    ): DbInsertRelatedChart => ({
        chartId,
        relatedChartId,
        label: "good",
        reviewer: "production",
        score,
    })
    await knexInstance(RelatedChartsTableName).insert([
        // the page's only coview recommendation
        good(charts.page, charts.coviewed, 0.9),
        // aggregate coview scores, received from other pages: co2Popular is
        // recommended more than co2Niche, and the excluded charts most of all
        good(charts.coviewed, charts.co2Popular, 0.8),
        good(charts.coviewed, charts.co2Niche, 0.3),
        good(charts.coviewed, charts.co2Unlisted, 5),
        good(charts.coviewed, charts.co2Draft, 5),
        // a self-reference doesn't count towards the aggregate
        good(charts.co2Niche, charts.co2Niche, 10),
    ])
})

afterAll(async () => {
    // Leaves the database empty: everything in it was created by this file
    if (knexInstance) await cleanTestDb(knexInstance)
    await Promise.allSettled([knexInstance?.destroy()])
})

test("coviews, then topics ranked by aggregate coview score, then any chart, never unpublished, unlisted or the page's own", async () => {
    const cards = await knexReadonlyTransaction(
        async (trx) =>
            (
                await getRelatedChartCards(trx, charts.page, [
                    "CO2 Emissions",
                    "Energy",
                ])
            ).map((c) => [c.slug, c.tier]),
        TransactionCloseMode.KeepOpen,
        knexInstance
    )
    expect(cards).toEqual([
        ["coviewed", "coviews"],
        ["co2Popular", "primary-topic"],
        ["co2Niche", "primary-topic"],
        ["energy", "other-topics"],
        ["co2BySector", "site-wide"],
    ])
})

test("a learned ranking orders a page's related charts over coview score, and names its version", async () => {
    const readRelated = (): Promise<unknown[]> =>
        knexReadonlyTransaction(
            async (trx) =>
                (await getRelatedChartsForChart(trx, charts.coviewed)).map(
                    (c) => [c.slug, c.rankingVersion]
                ),
            TransactionCloseMode.KeepOpen,
            knexInstance
        )
    expect(await readRelated()).toEqual([
        ["co2Popular", null],
        ["co2Niche", null],
    ])

    // The ranking puts the lower-scored chart first, with a negative score
    const rank = (
        relatedChartId: number,
        rankingScore: number
    ): Promise<number> =>
        knexInstance!(RelatedChartsTableName)
            .where({ chartId: charts.coviewed, relatedChartId })
            .update({ rankingScore, rankingVersion: "clogit-20261216" })
    await rank(charts.co2Popular, -1.2)
    await rank(charts.co2Niche, -0.4)

    expect(await readRelated()).toEqual([
        ["co2Niche", "clogit-20261216"],
        ["co2Popular", "clogit-20261216"],
    ])
})
