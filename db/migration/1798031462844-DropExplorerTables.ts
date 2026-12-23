import { MigrationInterface, QueryRunner } from "typeorm"
import {
    createChartReferencesView,
    REFERENCE_SOURCES,
} from "../chartReferencesViewHelper.js"

// Explorers were replaced by multi-dims, and no code uses their tables any
// more. `jobs` goes too: its only job type refreshed explorer views.
export class DropExplorerTables1798031462844 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        // The view counts the explorers a chart is used in
        await createChartReferencesView(queryRunner, [
            REFERENCE_SOURCES.gdocs,
            REFERENCE_SOURCES.staticViz,
        ])

        // Every explorer view owns a config that nothing else uses. Without
        // explorer_views there is no way to tell which ones they are.
        await queryRunner.query(`-- sql
            DELETE FROM chart_configs
            WHERE id IN (
                SELECT chartConfigId
                FROM explorer_views
                WHERE chartConfigId IS NOT NULL
            )
        `)

        // Tables with a foreign key to explorers go first
        await queryRunner.query(`DROP TABLE explorer_views`)
        await queryRunner.query(`DROP TABLE explorer_view_dimensions`)
        await queryRunner.query(`DROP TABLE explorer_charts`)
        await queryRunner.query(`DROP TABLE explorer_variables`)
        await queryRunner.query(`DROP TABLE explorer_tags`)
        await queryRunner.query(`DROP TABLE explorers`)
        await queryRunner.query(`DROP TABLE archived_explorer_versions`)
        await queryRunner.query(`DROP TABLE jobs`)
    }

    // Brings back the empty tables. The data can only come from a backup.
    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`-- sql
            CREATE TABLE explorers (
                slug varchar(150) NOT NULL,
                config json NOT NULL,
                configMd5 char(24) GENERATED ALWAYS AS (to_base64(unhex(md5(config)))) STORED NOT NULL,
                createdAt datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updatedAt datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                lastEditedByUserId int DEFAULT NULL,
                lastEditedAt datetime DEFAULT NULL,
                commitMessage varchar(255) DEFAULT NULL,
                tsv longtext NOT NULL,
                isPublished tinyint(1) GENERATED ALWAYS AS (tsv LIKE '%isPublished\\ttrue%') VIRTUAL,
                viewsRefreshStatus enum('clean','queued','refreshing','failed') NOT NULL DEFAULT 'clean',
                lastViewsRefreshAt datetime DEFAULT NULL,
                PRIMARY KEY (slug)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_cs
        `)
        await queryRunner.query(`-- sql
            CREATE TABLE explorer_charts (
                id int NOT NULL AUTO_INCREMENT,
                explorerSlug varchar(150) NOT NULL,
                chartId int NOT NULL,
                PRIMARY KEY (id),
                KEY explorerSlug (explorerSlug),
                KEY chartId (chartId),
                CONSTRAINT explorer_charts_ibfk_1 FOREIGN KEY (explorerSlug) REFERENCES explorers (slug) ON DELETE CASCADE ON UPDATE CASCADE,
                CONSTRAINT explorer_charts_ibfk_2 FOREIGN KEY (chartId) REFERENCES charts (id) ON DELETE RESTRICT ON UPDATE RESTRICT
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_cs
        `)
        await queryRunner.query(`-- sql
            CREATE TABLE explorer_tags (
                id int NOT NULL AUTO_INCREMENT,
                explorerSlug varchar(150) NOT NULL,
                tagId int NOT NULL,
                PRIMARY KEY (id),
                UNIQUE KEY explorerSlug (explorerSlug, tagId),
                KEY tagId (tagId),
                CONSTRAINT explorer_tags_ibfk_1 FOREIGN KEY (tagId) REFERENCES tags (id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_cs
        `)
        await queryRunner.query(`-- sql
            CREATE TABLE explorer_variables (
                id int NOT NULL AUTO_INCREMENT,
                explorerSlug varchar(150) NOT NULL,
                variableId int NOT NULL,
                PRIMARY KEY (id),
                KEY explorerSlug (explorerSlug),
                KEY variableId (variableId),
                CONSTRAINT explorer_variables_ibfk_1 FOREIGN KEY (explorerSlug) REFERENCES explorers (slug) ON DELETE CASCADE ON UPDATE CASCADE,
                CONSTRAINT explorer_variables_ibfk_2 FOREIGN KEY (variableId) REFERENCES variables (id) ON DELETE RESTRICT ON UPDATE RESTRICT
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_cs
        `)
        await queryRunner.query(`-- sql
            CREATE TABLE explorer_views (
                id int NOT NULL AUTO_INCREMENT,
                explorerSlug varchar(255) NOT NULL,
                dimensions json NOT NULL,
                chartConfigId char(36) DEFAULT NULL,
                error text,
                viewId varchar(512) NOT NULL,
                PRIMARY KEY (id),
                KEY fk_explorer_views_chart_config_id (chartConfigId),
                KEY fk_explorer_views_explorer_slug (explorerSlug),
                CONSTRAINT fk_explorer_views_chart_config_id FOREIGN KEY (chartConfigId) REFERENCES chart_configs (id) ON DELETE CASCADE,
                CONSTRAINT fk_explorer_views_explorer_slug FOREIGN KEY (explorerSlug) REFERENCES explorers (slug) ON DELETE CASCADE ON UPDATE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_cs
        `)
        await queryRunner.query(`-- sql
            CREATE TABLE explorer_view_dimensions (
                id int unsigned NOT NULL AUTO_INCREMENT,
                chartConfigId char(36) NOT NULL,
                dimensions json NOT NULL,
                PRIMARY KEY (id),
                UNIQUE KEY chartConfigId (chartConfigId)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_cs
        `)
        await queryRunner.query(`-- sql
            CREATE TABLE archived_explorer_versions (
                id int NOT NULL AUTO_INCREMENT,
                archivalTimestamp timestamp NOT NULL,
                explorerSlug varchar(150) NOT NULL,
                hashOfInputs varchar(255) NOT NULL,
                manifest json DEFAULT NULL,
                PRIMARY KEY (id),
                UNIQUE KEY idx_explorerSlug_archivalTimestamp (explorerSlug, archivalTimestamp),
                KEY idx_timestamp (archivalTimestamp),
                KEY idx_hashOfInputs (hashOfInputs)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_cs
        `)
        await queryRunner.query(`-- sql
            CREATE TABLE jobs (
                id bigint NOT NULL AUTO_INCREMENT,
                type varchar(64) NOT NULL,
                payload json NOT NULL,
                state enum('queued','running','done','failed') NOT NULL DEFAULT 'queued',
                attempts int NOT NULL DEFAULT '0',
                lastError text,
                createdAt datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updatedAt datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                PRIMARY KEY (id),
                KEY idx_jobs_type_state_id (type, state, id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_cs
        `)

        await createChartReferencesView(queryRunner, [
            REFERENCE_SOURCES.gdocs,
            REFERENCE_SOURCES.explorer,
            REFERENCE_SOURCES.staticViz,
        ])
    }
}
