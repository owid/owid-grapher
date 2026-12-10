import { MigrationInterface, QueryRunner } from "typeorm"

export class CreatePostsGdocsMigrationTargetsTable1796917641657 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`-- sql
            CREATE TABLE posts_gdocs_migration_targets (
                migrationName VARCHAR(255) NOT NULL,
                gdocId VARCHAR(255) NOT NULL,
                migratedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (migrationName, gdocId),
                INDEX idx_gdocId (gdocId),
                FOREIGN KEY (gdocId) REFERENCES posts_gdocs(id) ON DELETE CASCADE ON UPDATE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_cs
        `)
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`-- sql
            DROP TABLE posts_gdocs_migration_targets
        `)
    }
}
