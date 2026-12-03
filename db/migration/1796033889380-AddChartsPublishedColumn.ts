import { MigrationInterface, QueryRunner } from "typeorm"

export class AddChartsPublishedColumn1796033889380 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`-- sql
            ALTER TABLE charts
            ADD COLUMN published TINYINT(1) NOT NULL DEFAULT 0 AFTER publishedByUserId
        `)
        await queryRunner.query(`-- sql
            UPDATE charts c
            JOIN chart_configs cc ON cc.id = c.configId
            SET c.published = COALESCE(cc.config->>'$.isPublished' = 'true', FALSE)
        `)
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`-- sql
            ALTER TABLE charts DROP COLUMN published
        `)
    }
}
