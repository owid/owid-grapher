import { MigrationInterface, QueryRunner } from "typeorm"

export class AddRankingToRelatedCharts1797400000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`-- sql
            ALTER TABLE related_charts
                ADD COLUMN rankingScore DOUBLE DEFAULT NULL AFTER score,
                ADD COLUMN rankingVersion VARCHAR(32) DEFAULT NULL AFTER rankingScore
        `)
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`-- sql
            ALTER TABLE related_charts
                DROP COLUMN rankingVersion,
                DROP COLUMN rankingScore
        `)
    }
}
