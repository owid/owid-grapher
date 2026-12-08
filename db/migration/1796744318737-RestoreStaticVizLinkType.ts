import { MigrationInterface, QueryRunner } from "typeorm"

/**
 * StaticVizLinkType (1751646349658) added 'static-viz' to
 * posts_gdocs_links.linkType, but GuidedChartLinkType (1754483577468) has a
 * later timestamp and redefines the enum without it (and without NOT NULL).
 * Databases that ran the migrations in timestamp order (fresh dev setups,
 * `make dbtest`) therefore can't store static-viz links. Databases that ran
 * them in merge order (prod) already have this exact definition, so there
 * this migration is a no-op.
 */
export class RestoreStaticVizLinkType1796744318737 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`-- sql
            ALTER TABLE posts_gdocs_links
            MODIFY linkType ENUM('gdoc','url','grapher','explorer','narrative-chart','dod','guided-chart','static-viz') NOT NULL
        `)
    }

    public async down(): Promise<void> {
        // Intentionally a no-op: this migration only restores the definition
        // that StaticVizLinkType introduced, so reverting it must not drop
        // 'static-viz' again. Reverting StaticVizLinkType itself does that.
    }
}
