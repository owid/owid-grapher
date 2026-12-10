export const PostsGdocsMigrationTargetsTableName =
    "posts_gdocs_migration_targets"

export interface DbInsertPostGdocMigrationTarget {
    migrationName: string
    gdocId: string
    migratedAt?: Date
}

export type DbPlainPostGdocMigrationTarget =
    Required<DbInsertPostGdocMigrationTarget>
