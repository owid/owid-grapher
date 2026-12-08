import { afterEach, describe, expect, it } from "vitest"
import { ImagesTableName, UsersTableName } from "@ourworldindata/types"
import { knexReadonlyTransaction, TransactionCloseMode } from "../../db/db.js"
import { getUserPhotos, UserPhoto } from "../../db/model/User.js"
import { getAdminTestEnv } from "./testEnv.js"

const env = getAdminTestEnv()

const IMAGE_UPDATED_AT = new Date("2026-01-15T00:00:00Z")

async function seedImage(filename: string): Promise<number> {
    const [id] = await env.testKnex(ImagesTableName).insert({
        filename,
        originalWidth: 400,
        originalHeight: 400,
        cloudflareId: `${filename}-cloudflare-id`,
        hash: `${filename}-hash`,
        updatedAt: IMAGE_UPDATED_AT.getTime(),
    })
    return id
}

const savePhoto = (photo: string, expectStatus?: number): Promise<unknown> =>
    env.request({
        method: "PUT",
        path: `/users/${env.userId}`,
        body: JSON.stringify({ fullName: "Admin", isActive: true, photo }),
        expectStatus,
    })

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
        await savePhoto("missing.jpg", 400)

        await seedImage("admin.jpg")
        await savePhoto(" admin.jpg ")

        const user = await env
            .testKnex(UsersTableName)
            .where({ id: env.userId })
            .first()
        expect(user.photo).toBe("admin.jpg")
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
