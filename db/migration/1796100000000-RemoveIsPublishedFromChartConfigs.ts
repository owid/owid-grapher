import { MigrationInterface, QueryRunner } from "typeorm"

const V012 = "https://files.ourworldindata.org/schemas/grapher-schema.012.json"
const V013 = "https://files.ourworldindata.org/schemas/grapher-schema.013.json"

const configTables = [
    {
        table: "chart_configs",
        chartsJoin:
            "chart_configs.id IN (charts.configId, charts.patchConfigId)",
    },
    {
        table: "chart_revisions",
        chartsJoin: "charts.id = chart_revisions.chartId",
    },
]

export class RemoveIsPublishedFromChartConfigs1796100000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        for (const { table } of configTables) {
            await queryRunner.query(`-- sql
                UPDATE ${table}
                SET config = JSON_SET(
                    JSON_REMOVE(config, '$.isPublished'),
                    '$.$schema',
                    '${V013}'
                )`)
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        for (const { table, chartsJoin } of configTables) {
            await queryRunner.query(`-- sql
                UPDATE ${table}
                SET config = JSON_SET(config, '$.$schema', '${V012}')`)
            await queryRunner.query(`-- sql
                UPDATE ${table}
                JOIN charts ON ${chartsJoin}
                SET ${table}.config = JSON_SET(
                    ${table}.config,
                    '$.isPublished',
                    IF(charts.published, CAST('true' AS JSON), CAST('false' AS JSON))
                )`)
        }
    }
}
