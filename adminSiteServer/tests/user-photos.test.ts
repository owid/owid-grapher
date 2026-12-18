import { afterEach, describe, expect, it } from "vitest"
import { ImagesTableName, UsersTableName } from "@ourworldindata/types"
import { knexReadonlyTransaction, TransactionCloseMode } from "../../db/db.js"
import { getUserPhotos, UserPhoto } from "../../db/model/User.js"
import { getLinkedAuthorsForOwners } from "../../baker/DatapageHelpers.js"
import { getAdminTestEnv } from "./testEnv.js"

const env = getAdminTestEnv()

const IMAGE_UPDATED_AT = new Date("2026-01-15T00:00:00Z")

const IMAGE_REPLACED_AT = new Date("2026-06-01T00:00:00Z")

async function seedImage(
    filename: string,
    { version = 0, updatedAt = IMAGE_UPDATED_AT } = {}
): Promise<number> {
    const [id] = await env.testKnex(ImagesTableName).insert({
        filename,
        version,
        originalWidth: 400,
        originalHeight: 400,
        cloudflareId: `${filename}-${version}-cloudflare-id`,
        hash: `${filename}-${version}-hash`,
        updatedAt: updatedAt.getTime(),
    })
    return id
}

/** Uploads a new version of an image, as the Images page does */
async function replaceImage(id: number, filename: string): Promise<number> {
    const newId = await seedImage(filename, {
        version: 1,
        updatedAt: IMAGE_REPLACED_AT,
    })
    await env
        .testKnex(ImagesTableName)
        .where({ id })
        .update({ replacedBy: newId })
    return newId
}

const saveUser = (fields: { photo?: string }): Promise<{ success: boolean }> =>
    env.request({
        method: "PUT",
        path: `/users/${env.userId}`,
        body: JSON.stringify({ fullName: "Admin", isActive: true, ...fields }),
    })

const savePhoto = (photo: string): Promise<{ success: boolean }> =>
    saveUser({ photo })

const savedPhoto = async (): Promise<string | null> =>
    (await env.testKnex(UsersTableName).where({ id: env.userId }).first()).photo

const userPhotos = (): Promise<UserPhoto[]> =>
    knexReadonlyTransaction(
        getUserPhotos,
        TransactionCloseMode.KeepOpen,
        env.testKnex
    )

describe("User photos", { timeout: 10000 }, () => {
    afterEach(async () => {
        // The harness keeps users between tests
        await env.testKnex(UsersTableName).update({ photo: null })
    })

    it("only saves a photo that is among the images", async () => {
        expect(await savePhoto("missing.jpg")).toMatchObject({ success: false })
        expect(await savedPhoto()).toBeNull()

        await seedImage("admin.jpg")
        expect(await savePhoto(" admin.jpg ")).toEqual({ success: true })
        expect(await savedPhoto()).toBe("admin.jpg")
    })

    it("keeps the photo when a save leaves it out, and clears it when emptied", async () => {
        await seedImage("admin.jpg")
        await savePhoto("admin.jpg")

        expect(await saveUser({})).toEqual({ success: true })
        expect(await savedPhoto()).toBe("admin.jpg")

        expect(await savePhoto("")).toEqual({ success: true })
        expect(await savedPhoto()).toBeNull()
    })

    it("dates a photo by its image, and drops it once the image is deleted", async () => {
        const imageId = await seedImage("admin.jpg")
        await savePhoto("admin.jpg")

        expect(await userPhotos()).toEqual([
            {
                fullName: "Admin",
                photo: "admin.jpg",
                updatedAt: IMAGE_UPDATED_AT,
            },
        ])

        await env.testKnex(ImagesTableName).where({ id: imageId }).delete()
        expect(await userPhotos()).toEqual([])
    })

    it("follows the image when it is replaced", async () => {
        const imageId = await seedImage("admin.jpg")
        await savePhoto("admin.jpg")
        const newImageId = await replaceImage(imageId, "admin.jpg")

        expect(await userPhotos()).toEqual([
            {
                fullName: "Admin",
                photo: "admin.jpg",
                updatedAt: IMAGE_REPLACED_AT,
            },
        ])
        const { usage } = await env.fetchJson("/images/usage")
        expect(usage[imageId]).toBeUndefined()
        expect(usage[newImageId]).toHaveLength(1)
    })

    it("gives a data manager without an author page their photo, except on archived pages", async () => {
        await seedImage("admin.jpg")
        await savePhoto("admin.jpg")
        const linkedAuthors = (options?: { skipUserPhotos: boolean }) =>
            knexReadonlyTransaction(
                (trx) => getLinkedAuthorsForOwners(trx, ["Ádmin"], options),
                TransactionCloseMode.KeepOpen,
                env.testKnex
            )

        expect(await linkedAuthors()).toEqual([
            {
                name: "Ádmin",
                slug: "",
                featuredImage: "admin.jpg",
                updatedAt: IMAGE_UPDATED_AT,
            },
        ])
        expect(await linkedAuthors({ skipUserPhotos: true })).toEqual([])
    })

    it("counts as a use of the image", async () => {
        const imageId = await seedImage("admin.jpg")
        await savePhoto("admin.jpg")

        const { usage } = await env.fetchJson("/images/usage")
        expect(usage[imageId]).toEqual([
            {
                title: "Admin",
                id: `user-${env.userId}`,
                url: `/admin/users/${env.userId}`,
            },
        ])
    })
})
