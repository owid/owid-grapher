import * as z from "zod"
import sharp from "sharp"
import {
    DbEnrichedImage,
    ImagesTableName,
    JsonError,
} from "@ourworldindata/types"
import * as db from "../../../db/db.js"
import { makeImageSrc } from "../../../adminSiteClient/imagesHelpers.js"
import {
    patchImageHandler,
    postImageHandler,
    putImageHandler,
} from "../images.js"
import {
    AgentTool,
    asRequest,
    defineTool,
    expectSuccess,
    fileInputSchema,
    id,
    likePattern,
    limit,
    offset,
    search,
} from "./defineTool.js"

const imageId = id("Numeric image id")

/** Extensions by the format that sharp detects */
const EXTENSIONS_BY_FORMAT: Record<string, string[]> = {
    jpeg: ["jpg", "jpeg"],
    png: ["png"],
    webp: ["webp"],
    heif: ["avif"],
    gif: ["gif"],
}

const MIME_TYPES: Record<string, string> = {
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    heif: "image/avif",
    gif: "image/gif",
}

const fileContent = z.base64()
const FILE_DESCRIPTION = "Path of the image file in your working directory"

/**
 * The payload of the image routes, with the type read from the content and
 * checked against the filename it is stored under.
 */
async function toImagePayload(filename: string, content: string) {
    const format = await sharp(Buffer.from(content, "base64"))
        .metadata()
        .then(({ format, compression }) =>
            // AVIF and HEIC share a container, which we only accept for AVIF
            format === "heif" && compression !== "av1" ? undefined : format
        )
        .catch(() => undefined)
    const extensions = format ? EXTENSIONS_BY_FORMAT[format] : undefined
    if (!format || !extensions)
        throw new JsonError("The file is not a JPEG, PNG, WebP, AVIF or GIF")
    const extension = filename.split(".").pop()?.toLowerCase() ?? ""
    if (!extensions.includes(extension))
        throw new JsonError(
            `The file is a ${format} image, so the filename ${filename} has to end in .${extensions.join(" or .")}`,
            400
        )
    return { filename, content, type: MIME_TYPES[format] }
}

/** The image, locked, as long as it hasn't been replaced by another one */
async function expectCurrentImage(
    trx: db.KnexReadWriteTransaction,
    imageId: number
): Promise<DbEnrichedImage> {
    const image = await trx<DbEnrichedImage>(ImagesTableName)
        .where({ id: imageId })
        .forUpdate()
        .first()
    if (!image) throw new JsonError(`No image found for id ${imageId}`, 404)
    if (image.replacedBy)
        throw new JsonError(
            `Image ${imageId} was replaced by image ${image.replacedBy}`,
            409
        )
    return image
}

const uploadImageInput = z.strictObject({
    filename: z
        .string()
        .regex(/^[^/\\]+\.[A-Za-z]+$/)
        .describe(
            "The name docs refer to the image by. Unique, with an extension."
        ),
    file: fileContent,
})

const replaceImageInput = z.strictObject({
    imageId,
    expectedVersion: z
        .number()
        .int()
        .describe("The `version` of the image you are replacing"),
    file: fileContent,
})

export const imageTools: AgentTool[] = [
    defineTool({
        name: "list_images",
        description:
            "Find images by filename, alt text or the text in them, most recently updated first.",
        method: "GET",
        path: "/agent/images",
        input: z.strictObject({ search, limit, offset }),
        run: async ({ search, limit, offset }, { trx }) => {
            const pattern = likePattern(search)
            const rows = await db.knexRaw<
                DbEnrichedImage & { cloudflareId: string }
            >(
                trx,
                `-- sql
                    SELECT *
                    FROM images
                    WHERE replacedBy IS NULL
                        AND (
                            ? IS NULL
                            OR filename COLLATE utf8mb4_0900_ai_ci LIKE ?
                            OR defaultAlt COLLATE utf8mb4_0900_ai_ci LIKE ?
                            OR extractedText COLLATE utf8mb4_0900_ai_ci LIKE ?
                        )
                    ORDER BY updatedAt DESC
                    LIMIT ? OFFSET ?
                `,
                [search ?? null, pattern, pattern, pattern, limit, offset]
            )
            return {
                images: rows.map((image) => ({
                    id: image.id,
                    filename: image.filename,
                    altText: image.defaultAlt,
                    width: image.originalWidth,
                    height: image.originalHeight,
                    version: image.version,
                    url: makeImageSrc(image.cloudflareId, "public"),
                })),
            }
        },
    }),
    defineTool({
        name: "get_image_usage",
        description:
            "List the Google Docs, slideshows and static visualizations that use an image.",
        method: "GET",
        path: "/agent/images/:imageId/usage",
        input: z.strictObject({ imageId }),
        run: async ({ imageId }, { trx }) => {
            const usage = await db.getImageUsage(trx)
            const staticViz = await db.knexRaw<{ id: number; name: string }>(
                trx,
                `SELECT id, name FROM static_viz WHERE imageId = ? OR mobileImageId = ?`,
                [imageId, imageId]
            )
            return { docsAndSlideshows: usage[imageId] ?? [], staticViz }
        },
    }),
    defineTool({
        name: "set_image_alt_text",
        description:
            "Set an image's default alt text. Pages that use the image show it after the next deploy.",
        method: "PATCH",
        path: "/agent/images/:imageId",
        input: z.strictObject({ imageId, altText: z.string() }),
        run: async ({ imageId, altText }, { res, trx }) => {
            await expectCurrentImage(trx, imageId)
            await patchImageHandler(
                asRequest({
                    params: { id: String(imageId) },
                    body: { defaultAlt: altText },
                }),
                res,
                trx
            )
            return { success: true }
        },
    }),
    defineTool({
        name: "upload_image",
        description:
            "Upload a new image. To change an existing one, use replace_image.",
        method: "POST",
        path: "/agent/images",
        input: uploadImageInput,
        inputSchema: fileInputSchema(uploadImageInput, {
            file: FILE_DESCRIPTION,
        }),
        fileInputs: ["file"],
        run: async ({ filename, file }, { res, trx }) => {
            const body = await toImagePayload(filename, file)
            const result = expectSuccess(
                await postImageHandler(asRequest({ body }), res, trx)
            )
            return { image: result.image }
        },
    }),
    defineTool({
        name: "replace_image",
        description:
            "Replace an image's file, keeping its filename and alt text. Every page that uses it changes, including published ones. Check get_image_usage first.",
        method: "POST",
        path: "/agent/images/:imageId/replace",
        input: replaceImageInput,
        inputSchema: fileInputSchema(replaceImageInput, {
            file: FILE_DESCRIPTION,
        }),
        fileInputs: ["file"],
        run: async ({ imageId, expectedVersion, file }, { res, trx }) => {
            const image = await expectCurrentImage(trx, imageId)
            if (image.version !== expectedVersion)
                throw new JsonError(
                    `Image ${imageId} is at version ${image.version}, not ${expectedVersion}`,
                    409
                )
            const body = await toImagePayload(image.filename, file)
            const result = expectSuccess(
                await putImageHandler(
                    asRequest({ params: { id: String(imageId) }, body }),
                    res,
                    trx
                )
            )
            return { image: result.image }
        },
    }),
]
