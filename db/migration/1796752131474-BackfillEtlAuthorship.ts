import { MigrationInterface, QueryRunner } from "typeorm"

import {
    CHART_EDITORS,
    DATASET_CREATORS,
    DATASET_EDITORS,
    MULTI_DIM_EDITORS,
} from "./data/etlAuthorshipBackfill.js"

// Credits the people behind the ETL pushes that were recorded as "ETL" (user
// 74) before the ETL started crediting them itself (owid/etl#7589).
//
// Editors: a dataset, chart or multi-dim whose edit time falls within the
// "Build ETL" job of an ETL deploy was pushed by that deploy. It is credited
// as the ETL now credits its pushes: to the author of the PR the deploy
// shipped, or of the commit when it went straight to master. Charts can also
// be written by the "Sync charts to production" job that follows, which
// copies the editor from the PR's staging server, where the ETL was credited
// too. Automatic updates have no PR and stay "ETL", as do edits from before
// September 2025, the oldest deploys whose job timings are still available.
//
// Creators: a dataset the ETL created is credited to the author of the PR
// that first added its ETL step.
//
// Also corrects two multi-dims that BackfillMultiDimAuthorship1796735665244
// matched to the wrong deploy.
//
// Only replaces "ETL" (or, for those two, the previous backfill's value), and
// only while the edit time is still the one the editor was inferred from, so
// anything changed since keeps its own editor. Keeps updatedAt as it is.

const ETL_USER_ID = 74

export class BackfillEtlAuthorship1796752131474 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        // A dataset's data and metadata are pushed together, so one push can
        // credit both columns
        for (const [id, userId, editedAt] of DATASET_EDITORS) {
            for (const column of ["data", "metadata"]) {
                await queryRunner.query(
                    `-- sql
                    UPDATE datasets
                    SET ${column}EditedByUserId = ?, updatedAt = updatedAt
                    WHERE id = ? AND ${column}EditedByUserId = ? AND ${column}EditedAt = ?`,
                    [userId, id, ETL_USER_ID, editedAt]
                )
            }
        }
        for (const [id, userId] of DATASET_CREATORS) {
            await queryRunner.query(
                `-- sql
                UPDATE datasets
                SET createdByUserId = ?, updatedAt = updatedAt
                WHERE id = ? AND createdByUserId = ?`,
                [userId, id, ETL_USER_ID]
            )
        }
        for (const [id, userId, lastEditedAt] of CHART_EDITORS) {
            await queryRunner.query(
                `-- sql
                UPDATE charts
                SET lastEditedByUserId = ?
                WHERE id = ? AND lastEditedByUserId = ? AND lastEditedAt = ?`,
                [userId, id, ETL_USER_ID, lastEditedAt]
            )
        }
        for (const [
            id,
            userId,
            updatedAt,
            previousUserId,
        ] of MULTI_DIM_EDITORS) {
            await queryRunner.query(
                `-- sql
                UPDATE multi_dim_data_pages
                SET lastEditedByUserId = ?, updatedAt = updatedAt
                WHERE id = ? AND lastEditedByUserId = ? AND updatedAt = ?`,
                [userId, id, previousUserId, updatedAt]
            )
        }
    }

    // Restores only what still holds the backfilled values
    public async down(queryRunner: QueryRunner): Promise<void> {
        for (const [id, userId, editedAt] of DATASET_EDITORS) {
            for (const column of ["data", "metadata"]) {
                await queryRunner.query(
                    `-- sql
                    UPDATE datasets
                    SET ${column}EditedByUserId = ?, updatedAt = updatedAt
                    WHERE id = ? AND ${column}EditedByUserId = ? AND ${column}EditedAt = ?`,
                    [ETL_USER_ID, id, userId, editedAt]
                )
            }
        }
        for (const [id, userId] of DATASET_CREATORS) {
            await queryRunner.query(
                `-- sql
                UPDATE datasets
                SET createdByUserId = ?, updatedAt = updatedAt
                WHERE id = ? AND createdByUserId = ?`,
                [ETL_USER_ID, id, userId]
            )
        }
        for (const [id, userId, lastEditedAt] of CHART_EDITORS) {
            await queryRunner.query(
                `-- sql
                UPDATE charts
                SET lastEditedByUserId = ?
                WHERE id = ? AND lastEditedByUserId = ? AND lastEditedAt = ?`,
                [ETL_USER_ID, id, userId, lastEditedAt]
            )
        }
        for (const [
            id,
            userId,
            updatedAt,
            previousUserId,
        ] of MULTI_DIM_EDITORS) {
            await queryRunner.query(
                `-- sql
                UPDATE multi_dim_data_pages
                SET lastEditedByUserId = ?, updatedAt = updatedAt
                WHERE id = ? AND lastEditedByUserId = ? AND updatedAt = ?`,
                [previousUserId, id, userId, updatedAt]
            )
        }
    }
}
