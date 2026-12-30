import * as _ from "lodash-es"
import * as z from "zod"
import {
    JsonError,
    OwidGdocType,
    PostsGdocsTableName,
    PostsGdocsXTagsTableName,
} from "@ourworldindata/types"
import * as db from "../../../db/db.js"
import {
    createOrLoadGdocById,
    getGdocBaseObjectById,
    setTagsForGdoc,
} from "../../../db/model/Gdoc/GdocFactory.js"
import { createDataInsightGDoc } from "../dataInsights.js"
import {
    assertWritableText,
    createGdocFromArchieMl,
    getGdocArchieMl,
} from "../gdocArchieMl.js"
import {
    AgentTool,
    asRequest,
    defineTool,
    likePattern,
    limit,
    offset,
    search,
} from "./defineTool.js"

const gdocId = z
    .string()
    .regex(/^[\w-]+$/)
    .describe("The id in the doc's URL: docs.google.com/document/d/<id>/edit")

const previewPath = (id: string) => `/admin/gdocs/${id}/preview`

export const gdocTools: AgentTool[] = [
    defineTool({
        name: "list_gdocs",
        description:
            "Find Google Docs registered in the admin, most recently updated first.",
        method: "GET",
        path: "/agent/gdocs",
        input: z.strictObject({
            search: search.describe("Part of a title or slug, or a doc id"),
            type: z.enum(OwidGdocType).optional(),
            published: z
                .preprocess(
                    (value) =>
                        value === "true"
                            ? true
                            : value === "false"
                              ? false
                              : value,
                    z.boolean()
                )
                .optional(),
            limit,
            offset,
        }),
        run: async (input, { trx }) => {
            const pattern = likePattern(input.search)
            const gdocs = await db.knexRaw(
                trx,
                `-- sql
                    SELECT
                        id,
                        content ->> "$.title" AS title,
                        slug,
                        type,
                        published,
                        publishedAt,
                        updatedAt
                    FROM posts_gdocs
                    WHERE (
                            ? IS NULL
                            OR id = ?
                            OR slug LIKE ?
                            OR content ->> "$.title" COLLATE utf8mb4_0900_ai_ci LIKE ?
                        )
                        AND (? IS NULL OR type = ?)
                        AND (? IS NULL OR published = ?)
                    ORDER BY updatedAt DESC
                    LIMIT ? OFFSET ?
                `,
                [
                    input.search ?? null,
                    input.search ?? null,
                    pattern,
                    pattern,
                    input.type ?? null,
                    input.type ?? null,
                    input.published ?? null,
                    input.published ?? null,
                    input.limit,
                    input.offset,
                ]
            )
            return { gdocs }
        },
    }),
    defineTool({
        name: "register_gdoc",
        description:
            "Add an existing Google Doc to the admin, unpublished. The doc needs a `type` in its front matter and has to be shared with the admin's service account.",
        method: "POST",
        path: "/agent/gdocs/:gdocId/register",
        input: z.strictObject({ gdocId }),
        run: async ({ gdocId }, { trx }) => {
            const alreadyRegistered = Boolean(
                await getGdocBaseObjectById(trx, gdocId, false)
            )
            // Loading a registered doc again would be a different operation
            if (!alreadyRegistered) await createOrLoadGdocById(trx, gdocId)
            return { alreadyRegistered, previewPath: previewPath(gdocId) }
        },
    }),
    defineTool({
        name: "validate_gdoc",
        description:
            "Check a registered Google Doc as it is now: the errors that would block publishing, and warnings.",
        method: "GET",
        path: "/agent/gdocs/:gdocId/validation",
        input: z.strictObject({ gdocId }),
        run: async ({ gdocId }, { res, trx }) => {
            const { report, published } = await getGdocArchieMl(
                asRequest({ params: { id: gdocId } }),
                res,
                trx
            )
            return { published, ...report, previewPath: previewPath(gdocId) }
        },
    }),
    defineTool({
        name: "create_gdoc",
        description:
            "Create a new Google Doc from ArchieML text (front matter with `type` and `title`, then the body), share it and register it, unpublished.",
        method: "POST",
        path: "/agent/gdocs",
        input: z.strictObject({
            archieMl: z.string().min(1),
            email: z
                .string()
                .optional()
                .describe(
                    "Who to share the doc with. Defaults to the person you act for."
                ),
            folderId: z
                .string()
                .optional()
                .describe("Drive folder to create it in, if not the default"),
        }),
        // Holds no transaction across the Google API calls
        ownsTransactions: true,
        run: async ({ archieMl, email, folderId }, { res }) => {
            const { id, ...created } = await createGdocFromArchieMl(
                () => {
                    assertWritableText(archieMl)
                    return archieMl
                },
                { email: email ?? res.locals.user.email, folderId }
            )
            // Named like the input of the other gdoc tools
            return { gdocId: id, ...created }
        },
    }),
    defineTool({
        name: "add_gdoc_tags",
        description: "Add topic tags to a Google Doc. Its other tags stay.",
        method: "POST",
        path: "/agent/gdocs/:gdocId/tags",
        input: z.strictObject({
            gdocId,
            tagIds: z.array(z.number().int().positive()).min(1),
        }),
        run: async ({ gdocId, tagIds }, { trx }) => {
            // Lock the doc, so that concurrent additions don't drop each other
            const doc = await db.knexRawFirst(
                trx,
                `SELECT id FROM ${PostsGdocsTableName} WHERE id = ? FOR UPDATE`,
                [gdocId]
            )
            if (!doc)
                throw new JsonError(`No Google Doc with id ${gdocId}`, 404)
            const existing = (
                await db.knexRaw<{ tagId: number }>(
                    trx,
                    `SELECT tagId FROM ${PostsGdocsXTagsTableName} WHERE gdocId = ?`,
                    [gdocId]
                )
            ).map((row) => row.tagId)
            const addedTagIds = _.difference(_.uniq(tagIds), existing)
            if (addedTagIds.length > 0)
                await setTagsForGdoc(
                    trx,
                    gdocId,
                    [...existing, ...addedTagIds].map((id) => ({ id }))
                )
            return { addedTagIds }
        },
    }),
    defineTool({
        name: "create_data_insight",
        description:
            "Start a data insight from the template, in the Drive folder of the person you act for.",
        method: "POST",
        path: "/agent/data-insights",
        input: z.strictObject({
            title: z.string().min(1),
            authors: z.string().optional(),
            grapherUrl: z.string().optional(),
            narrativeChart: z
                .string()
                .optional()
                .describe("Name of a narrative chart"),
            figmaUrl: z.string().optional(),
            filename: z
                .string()
                .optional()
                .describe("Filename of an uploaded image"),
        }),
        run: async (input, { res, trx }) => {
            const { email, dataInsightFolderId } = res.locals.user
            if (!dataInsightFolderId)
                throw new JsonError(
                    `${email} has no data insight folder set up in the admin`,
                    400
                )
            const { gdocId } = await createDataInsightGDoc(
                asRequest({ body: input }),
                res,
                trx
            )
            return {
                gdocId,
                url: `https://docs.google.com/document/d/${gdocId}/edit`,
                previewPath: previewPath(gdocId),
            }
        },
    }),
]
