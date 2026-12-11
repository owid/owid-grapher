import { MigrationInterface, QueryRunner } from "typeorm"

/** Delete chart redirects from the slug their chart currently has */
export class DeleteChartSelfRedirects1796909719947 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`-- sql
            DELETE r FROM chart_slug_redirects r
            JOIN charts c ON c.id = r.chart_id
            JOIN chart_configs cc ON cc.id = c.configId
            WHERE r.slug = cc.slug
        `)
    }

    public async down(): Promise<void> {
        // Deleted rows can't be brought back
    }
}
