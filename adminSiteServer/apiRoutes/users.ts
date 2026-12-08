import * as _ from "lodash-es"
import { DbPlainUser, UsersTableName, JsonError } from "@ourworldindata/types"
import { parseIntOrUndefined } from "@ourworldindata/utils"
import { getUserById, updateUser, insertUser } from "../../db/model/User.js"
import { getImagesByFilenames } from "../../db/model/Image.js"
import { expectInt } from "../../serverUtils/serverUtil.js"
import * as db from "../../db/db.js"
import { Request } from "../authentication.js"
import { HandlerResponse } from "../FunctionalRouter.js"
export async function getUsers(
    req: Request,
    _res: HandlerResponse,
    trx: db.KnexReadonlyTransaction
) {
    return {
        users: await trx
            .select(
                "id" satisfies keyof DbPlainUser,
                "email" satisfies keyof DbPlainUser,
                "fullName" satisfies keyof DbPlainUser,
                "isActive" satisfies keyof DbPlainUser,
                "isSuperuser" satisfies keyof DbPlainUser,
                "createdAt" satisfies keyof DbPlainUser,
                "updatedAt" satisfies keyof DbPlainUser,
                "lastLogin" satisfies keyof DbPlainUser,
                "lastSeen" satisfies keyof DbPlainUser,
                "photo" satisfies keyof DbPlainUser
            )
            .from<DbPlainUser>(UsersTableName)
            .orderBy("lastSeen", "desc"),
    }
}

export async function getUserByIdHandler(
    req: Request,
    _res: HandlerResponse,
    trx: db.KnexReadonlyTransaction
) {
    const id = parseIntOrUndefined(req.params.userId)
    if (!id) throw new JsonError("No user id given")
    const user = await getUserById(trx, id)
    return { user }
}

export async function deleteUser(
    req: Request,
    res: HandlerResponse,
    trx: db.KnexReadWriteTransaction
) {
    if (!res.locals.user.isSuperuser)
        throw new JsonError("Permission denied", 403)

    const userId = expectInt(req.params.userId)
    await db.knexRaw(trx, `DELETE FROM users WHERE id=?`, [userId])

    return { success: true }
}

export async function updateUserHandler(
    req: Request,
    res: HandlerResponse,
    trx: db.KnexReadWriteTransaction
) {
    if (!res.locals.user.isSuperuser)
        throw new JsonError("Permission denied", 403)

    const userId = parseIntOrUndefined(req.params.userId)
    const user = userId !== undefined ? await getUserById(trx, userId) : null
    if (!user || userId === undefined) throw new JsonError("No such user", 404)

    user.fullName = req.body.fullName
    user.isActive = req.body.isActive
    if (req.body.photo !== undefined) {
        user.photo = req.body.photo?.trim() || null
        if (
            user.photo &&
            (await getImagesByFilenames(trx, [user.photo])).length === 0
        )
            return {
                success: false,
                errorMessage: `There is no image named "${user.photo}" on the Images page`,
            }
    }

    await updateUser(
        trx,
        userId,
        _.pick(user, ["fullName", "isActive", "photo"])
    )

    return { success: true }
}

export async function addUser(
    req: Request,
    res: HandlerResponse,
    trx: db.KnexReadWriteTransaction
) {
    if (!res.locals.user.isSuperuser)
        throw new JsonError("Permission denied", 403)

    const { email, fullName } = req.body

    await insertUser(trx, {
        email,
        fullName,
    })

    return { success: true }
}

export async function addImageToUser(
    req: Request,
    _res: HandlerResponse,
    trx: db.KnexReadWriteTransaction
) {
    const userId = expectInt(req.params.userId)
    const imageId = expectInt(req.params.imageId)
    await trx("images").where({ id: imageId }).update({ userId })
    return { success: true }
}

export async function removeUserImage(
    req: Request,
    _res: HandlerResponse,
    trx: db.KnexReadWriteTransaction
) {
    const userId = expectInt(req.params.userId)
    const imageId = expectInt(req.params.imageId)
    await trx("images").where({ id: imageId, userId }).update({ userId: null })
    return { success: true }
}
