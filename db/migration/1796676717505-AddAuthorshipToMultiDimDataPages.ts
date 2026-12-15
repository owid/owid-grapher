import { MigrationInterface, QueryRunner } from "typeorm"

// Mirrors the charts columns, so the admin can show who last edited and who
// published a multi-dim. Existing rows stay NULL: there is no record of who
// edited or published them.
export class AddAuthorshipToMultiDimDataPages1796676717505 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`-- sql
            ALTER TABLE multi_dim_data_pages
                ADD COLUMN lastEditedByUserId INT NULL,
                ADD COLUMN publishedAt DATETIME NULL,
                ADD COLUMN publishedByUserId INT NULL,
                ADD CONSTRAINT multi_dim_data_pages_lastEditedByUserId
                    FOREIGN KEY (lastEditedByUserId) REFERENCES users (id)
                    ON DELETE RESTRICT ON UPDATE RESTRICT,
                ADD CONSTRAINT multi_dim_data_pages_publishedByUserId
                    FOREIGN KEY (publishedByUserId) REFERENCES users (id)
                    ON DELETE RESTRICT ON UPDATE RESTRICT
        `)
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`-- sql
            ALTER TABLE multi_dim_data_pages
                DROP FOREIGN KEY multi_dim_data_pages_lastEditedByUserId,
                DROP FOREIGN KEY multi_dim_data_pages_publishedByUserId
        `)
        await queryRunner.query(`-- sql
            ALTER TABLE multi_dim_data_pages
                DROP COLUMN lastEditedByUserId,
                DROP COLUMN publishedAt,
                DROP COLUMN publishedByUserId
        `)
    }
}
