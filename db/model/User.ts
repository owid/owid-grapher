import {
    DbPlainUser,
    DbInsertUser,
    UsersTableName,
} from "@ourworldindata/types"
import {
    KnexReadWriteTransaction,
    KnexReadonlyTransaction,
    knexRaw,
} from "../db.js"

export async function getUserById(
    knex: KnexReadonlyTransaction,
    id: number
): Promise<DbPlainUser | undefined> {
    return knex<DbPlainUser>(UsersTableName).where({ id }).first()
}

export async function getUserByEmail(
    knex: KnexReadonlyTransaction,
    email: string
): Promise<DbPlainUser | undefined> {
    return knex<DbPlainUser>(UsersTableName).where({ email }).first()
}

export async function insertUser(
    knex: KnexReadWriteTransaction,
    user: DbInsertUser
): Promise<number[]> {
    return knex(UsersTableName).insert(user)
}

export async function updateUser(
    knex: KnexReadWriteTransaction,
    id: number,
    user: Partial<DbInsertUser>
): Promise<void> {
    return knex(UsersTableName).where({ id }).update(user)
}

export async function deleteUser(
    knex: KnexReadWriteTransaction,
    id: number
): Promise<void> {
    return knex(UsersTableName).where({ id }).delete()
}

export interface UserPhoto {
    fullName: string
    /** Filename of an image */
    photo: string
    /** When the image last changed */
    updatedAt: Date
}

/**
 * The photos of the users who have one, leaving out photos whose image has
 * since been deleted. The date is the image's: the user's own updatedAt
 * changes every time they use the admin.
 */
export async function getUserPhotos(
    knex: KnexReadonlyTransaction
): Promise<UserPhoto[]> {
    const rows = await knexRaw<{
        fullName: string
        photo: string
        updatedAt: number | null
    }>(
        knex,
        `-- sql
            SELECT u.fullName, u.photo, i.updatedAt
            FROM users u
            JOIN images i ON i.filename = u.photo AND i.replacedBy IS NULL
            ORDER BY u.id`
    )
    return rows.map((row) => ({
        ...row,
        updatedAt: new Date(row.updatedAt ?? 0),
    }))
}
