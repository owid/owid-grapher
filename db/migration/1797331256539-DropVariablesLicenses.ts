import { MigrationInterface, QueryRunner } from "typeorm"

// The ETL stores each license in its origin (origins.license), and no longer
// writes this older list of licenses per variable.
export class DropVariablesLicenses1797331256539 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`-- sql
            ALTER TABLE variables DROP COLUMN licenses
        `)
    }

    // Restores the column, but not the values it held.
    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`-- sql
            ALTER TABLE variables ADD COLUMN licenses JSON AFTER descriptionProcessing
        `)
    }
}
