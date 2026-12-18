import { MigrationInterface, QueryRunner } from "typeorm"

/**
 * A user's photo is the filename of an image on the Images page. Data pages
 * show it beside the datasets the user manages when they have no author page
 * photo. BackfillUserPhotos1796767658000 fills it in for the current team.
 */
export class AddPhotoToUsers1796319148063 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`-- sql
            ALTER TABLE users ADD COLUMN photo VARCHAR(255) NULL`)
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE users DROP COLUMN photo`)
    }
}
