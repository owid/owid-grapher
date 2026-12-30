import { MigrationInterface, QueryRunner } from "typeorm"

export class AddAgentAttributionToChartRevisions1797500000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`-- sql
            ALTER TABLE chart_revisions
                ADD COLUMN isAgentEdit TINYINT(1) NOT NULL DEFAULT 0 AFTER userId,
                ADD COLUMN agentConversationUrl VARCHAR(512) DEFAULT NULL AFTER isAgentEdit
        `)
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`-- sql
            ALTER TABLE chart_revisions
                DROP COLUMN agentConversationUrl,
                DROP COLUMN isAgentEdit
        `)
    }
}
