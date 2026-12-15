import { MigrationInterface, QueryRunner } from "typeorm"

export class CreateAnalyticsSlotOrdersTable1797400000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        // The analytics service writes this table on prod. This copies the
        // DDL that owid/analytics owns in analytics/export_to_mysql/schemas.yml
        // so that the bake can read it everywhere, including databases built
        // from migrations alone
        await queryRunner.query(`-- sql
            CREATE TABLE IF NOT EXISTS analytics_slot_orders (
                surface VARCHAR(64) NOT NULL,
                day DATE NOT NULL,
                slot TINYINT UNSIGNED NOT NULL,
                item VARCHAR(512) NOT NULL,
                version VARCHAR(64) NOT NULL,
                PRIMARY KEY (surface, day, slot)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_cs`)
    }

    public async down(): Promise<void> {
        // Nothing to undo: where the table existed, `up` left it alone, and
        // dropping it would delete the analytics service's data
    }
}
