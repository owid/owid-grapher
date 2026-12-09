import { expect, beforeAll, afterAll, test } from "vitest"
import knex, { Knex } from "knex"
import { DataSource } from "typeorm"
import {
    ChartConfigsTableName,
    ChartRevisionsTableName,
    ChartsTableName,
    DimensionProperty,
    GrapherInterface,
    UsersTableName,
} from "@ourworldindata/types"
import { dbTestConfig } from "./dbTestConfig.js"
import { cleanTestDb, insertTestChartConfig } from "./testHelpers.js"
import { DropMapColumnSlugFromChartConfigs1796830584077 } from "../migration/1796830584077-DropMapColumnSlugFromChartConfigs.js"

const V013 = "https://files.ourworldindata.org/schemas/grapher-schema.013.json"
const V014 = "https://files.ourworldindata.org/schemas/grapher-schema.014.json"

const USER_ID = 1

const LISTED_CHART_ID = 2997
const LISTED_MAP_INDICATOR = 1130235
const LISTED_CHART_EDITED_SINCE_ID = 6917
const UNLISTED_CHART_ID = 1

let knexInstance: Knex<any, unknown[]>
let revisionId: number
const chartConfigIds: Record<
    number,
    { configId: string; patchConfigId: string }
> = {}

const dataSource = new DataSource({
    type: "mysql",
    ...dbTestConfig.connection,
    username: dbTestConfig.connection.user,
    extra: { jsonStrings: true },
})

const yDimensions = (
    variableIds: number[]
): NonNullable<GrapherInterface["dimensions"]> =>
    variableIds.map((variableId) => ({
        property: DimensionProperty.y,
        variableId,
    }))

const config013 = (
    variableIds: number[],
    mapColumnSlug?: string
): GrapherInterface =>
    ({
        $schema: V013,
        dimensions: yDimensions(variableIds),
        map: mapColumnSlug ? { columnSlug: mapColumnSlug } : {},
    }) as GrapherInterface

async function insertChart(
    id: number,
    config: GrapherInterface
): Promise<void> {
    const configId = await insertTestChartConfig(knexInstance, config)
    const patchConfigId = await insertTestChartConfig(knexInstance, config)
    await knexInstance(ChartsTableName).insert({
        id,
        configId,
        patchConfigId,
        lastEditedAt: new Date(),
        lastEditedByUserId: USER_ID,
    })
    chartConfigIds[id] = { configId, patchConfigId }
}

async function readConfig(id: string): Promise<GrapherInterface> {
    const row = await knexInstance(ChartConfigsTableName)
        .where({ id })
        .first<{ config: string }>()
    return JSON.parse(row.config)
}

async function readChartLayers(chartId: number): Promise<GrapherInterface[]> {
    const { configId, patchConfigId } = chartConfigIds[chartId]
    return [await readConfig(configId), await readConfig(patchConfigId)]
}

beforeAll(async () => {
    knexInstance = knex(dbTestConfig)
    await cleanTestDb(knexInstance)
    await knexInstance(UsersTableName).insert({
        id: USER_ID,
        email: "admin@example.com",
        fullName: "Admin",
    })

    await insertChart(
        LISTED_CHART_ID,
        config013([LISTED_MAP_INDICATOR, LISTED_MAP_INDICATOR + 1])
    )
    await insertChart(LISTED_CHART_EDITED_SINCE_ID, config013([500, 501]))
    await insertChart(UNLISTED_CHART_ID, config013([600, 601], "601"))
    ;[revisionId] = await knexInstance(ChartRevisionsTableName).insert({
        chartId: UNLISTED_CHART_ID,
        userId: USER_ID,
        config: JSON.stringify(config013([600, 601], "601")),
    })

    await dataSource.initialize()
    const queryRunner = dataSource.createQueryRunner()
    const migration = new DropMapColumnSlugFromChartConfigs1796830584077()
    await migration.up(queryRunner)
    await migration.up(queryRunner)
    await queryRunner.release()
})

afterAll(async () => {
    await Promise.allSettled([knexInstance?.destroy(), dataSource.destroy()])
})

test("a listed chart gets one map dimension in its config and its patch, however often the migration runs", async () => {
    for (const config of await readChartLayers(LISTED_CHART_ID)) {
        expect(config.$schema).toBe(V014)
        expect(config.dimensions).toEqual([
            ...yDimensions([LISTED_MAP_INDICATOR, LISTED_MAP_INDICATOR + 1]),
            {
                property: DimensionProperty.map,
                variableId: LISTED_MAP_INDICATOR,
            },
        ])
    }
})

test("a listed chart that no longer has the indicator keeps its dimensions", async () => {
    for (const config of await readChartLayers(LISTED_CHART_EDITED_SINCE_ID)) {
        expect(config.$schema).toBe(V014)
        expect(config.dimensions).toEqual(yDimensions([500, 501]))
    }
})

test("an unlisted chart only loses its map.columnSlug", async () => {
    for (const config of await readChartLayers(UNLISTED_CHART_ID)) {
        expect(config.$schema).toBe(V014)
        expect(config.map).toEqual({})
        expect(config.dimensions).toEqual(yDimensions([600, 601]))
    }
})

test("a revision goes through the runtime step", async () => {
    const row = await knexInstance(ChartRevisionsTableName)
        .where({ id: revisionId })
        .first<{ config: string }>()
    const config: GrapherInterface = JSON.parse(row.config)
    expect(config.$schema).toBe(V014)
    expect(config.map).toEqual({})
    expect(config.dimensions).toEqual([
        ...yDimensions([600, 601]),
        { property: DimensionProperty.map, variableId: 601 },
    ])
})
