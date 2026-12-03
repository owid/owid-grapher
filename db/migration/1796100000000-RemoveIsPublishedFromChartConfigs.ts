import { MigrationInterface, QueryRunner } from "typeorm"

const V012 = "https://files.ourworldindata.org/schemas/grapher-schema.012.json"
const V013 = "https://files.ourworldindata.org/schemas/grapher-schema.013.json"

const configColumns = [
    { table: "chart_configs", column: "config" },
    { table: "chart_revisions", column: "config" },
]

export class RemoveIsPublishedFromChartConfigs1796100000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        for (const { table, column } of configColumns) {
            await queryRunner.query(`-- sql
                UPDATE ${table}
                SET ${column} = JSON_REMOVE(${column}, '$.isPublished')
                WHERE JSON_CONTAINS_PATH(${column}, 'one', '$.isPublished')`)
            await queryRunner.query(`-- sql
                UPDATE ${table}
                SET ${column} = JSON_SET(${column}, '$.$schema', '${V013}')`)
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        for (const { table, column } of configColumns) {
            await queryRunner.query(`-- sql
                UPDATE ${table}
                SET ${column} = JSON_SET(${column}, '$.$schema', '${V012}')`)
        }
    }
}
