import {
    DbPlainUser,
    DbInsertUser,
    UsersTableName,
} from "@ourworldindata/types"
import { KnexReadWriteTransaction, KnexReadonlyTransaction } from "../db.js"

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

/** The users with a photo, as names, photo filenames and when they changed */
export async function getUserPhotos(
    knex: KnexReadonlyTransaction
): Promise<Pick<DbPlainUser, "fullName" | "photo" | "updatedAt">[]> {
    return knex<DbPlainUser>(UsersTableName)
        .whereNotNull("photo")
        .select("fullName", "photo", "updatedAt")
}
