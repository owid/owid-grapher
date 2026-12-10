import { MigrationInterface, QueryRunner } from "typeorm"

export class AddChartsSlugColumn1796911531936 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`-- sql
            ALTER TABLE charts
            ADD COLUMN slug VARCHAR(255) NULL AFTER published
        `)
        await queryRunner.query(`-- sql
            UPDATE charts c
            JOIN chart_configs cc ON cc.id = c.configId
            SET c.slug = cc.slug
        `)
        await queryRunner.query(`-- sql
            ALTER TABLE charts ADD UNIQUE INDEX idx_charts_slug (slug)
        `)
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`-- sql
            ALTER TABLE charts DROP COLUMN slug
        `)
    }
}
