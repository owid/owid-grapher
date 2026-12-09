import { MigrationInterface, QueryRunner } from "typeorm"
import { migrateGrapherConfigToLatestVersion } from "@ourworldindata/grapher"

import {
    CHART_MAP_DIMENSIONS_TO_ADD,
    MULTI_DIM_VIEW_MAP_DIMENSIONS_TO_ADD,
    NARRATIVE_CHART_MAP_DIMENSIONS_TO_ADD,
} from "./data/mapDimensionsForDroppedMapColumnSlug.js"

const V013 = "https://files.ourworldindata.org/schemas/grapher-schema.013.json"
const V014 = "https://files.ourworldindata.org/schemas/grapher-schema.014.json"

export class DropMapColumnSlugFromChartConfigs1796830584077 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        for (const [chartId, variableId] of CHART_MAP_DIMENSIONS_TO_ADD)
            await addMissingMapDimension(queryRunner, variableId, {
                join: "JOIN charts owner ON cc.id IN (owner.configId, owner.patchConfigId)",
                where: "owner.id = ?",
                ownerId: chartId,
            })
        for (const [
            narrativeChartId,
            variableId,
        ] of NARRATIVE_CHART_MAP_DIMENSIONS_TO_ADD)
            await addMissingMapDimension(queryRunner, variableId, {
                join: "JOIN narrative_charts owner ON cc.id IN (owner.chartConfigId, owner.patchConfigId)",
                where: "owner.id = ?",
                ownerId: narrativeChartId,
            })
        for (const [
            chartConfigId,
            variableId,
        ] of MULTI_DIM_VIEW_MAP_DIMENSIONS_TO_ADD)
            await addMissingMapDimension(queryRunner, variableId, {
                join: "",
                where: "cc.id = ?",
                ownerId: chartConfigId,
            })

        await queryRunner.query(`-- sql
            UPDATE chart_configs
            SET config = JSON_SET(
                JSON_REMOVE(config, '$.map.columnSlug'),
                '$.$schema',
                '${V014}'
            )`)

        const revisions: { id: number; config: string }[] =
            await queryRunner.query(`-- sql
                SELECT id, config FROM chart_revisions
                WHERE config -> '$.map.columnSlug' IS NOT NULL`)
        for (const revision of revisions) {
            const config = migrateGrapherConfigToLatestVersion(
                JSON.parse(revision.config)
            )
            await queryRunner.query(
                `UPDATE chart_revisions SET config = ? WHERE id = ?`,
                [JSON.stringify(config), revision.id]
            )
        }
        await queryRunner.query(`-- sql
            UPDATE chart_revisions
            SET config = JSON_SET(config, '$.$schema', '${V014}')`)
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        for (const table of ["chart_configs", "chart_revisions"]) {
            await queryRunner.query(`-- sql
                UPDATE ${table}
                SET config = JSON_SET(config, '$.$schema', '${V013}')`)
        }
    }
}

async function addMissingMapDimension(
    queryRunner: QueryRunner,
    variableId: number,
    owner: { join: string; where: string; ownerId: number | string }
): Promise<void> {
    await queryRunner.query(
        `-- sql
            UPDATE chart_configs cc
            ${owner.join}
            SET cc.config = JSON_ARRAY_APPEND(
                cc.config,
                '$.dimensions',
                JSON_OBJECT('property', 'map', 'variableId', ?)
            )
            WHERE ${owner.where}
                AND JSON_CONTAINS(
                    cc.config,
                    JSON_OBJECT('variableId', ?),
                    '$.dimensions'
                )
                AND NOT JSON_CONTAINS(
                    cc.config,
                    JSON_OBJECT('property', 'map'),
                    '$.dimensions'
                )`,
        [variableId, owner.ownerId, variableId]
    )
}
