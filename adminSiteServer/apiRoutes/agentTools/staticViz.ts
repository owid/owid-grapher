import * as z from "zod"
import {
    DbRawImage,
    ImagesTableName,
    JsonError,
    StaticVizTableName,
} from "@ourworldindata/types"
import * as db from "../../../db/db.js"
import { isSlugUsedInOtherGrapher } from "../../validation.js"
import {
    createStaticViz,
    getStaticVizByIdHandler,
    getStaticVizListHandler,
    updateStaticViz,
} from "../staticViz.js"
import {
    AgentTool,
    asRequest,
    defineTool,
    id,
    limit,
    matches,
    offset,
    search,
} from "./defineTool.js"

const staticVizId = id("Numeric static visualization id")
const imageId = z.number().int().positive().describe("Id of an uploaded image")

const fields = {
    name: z.string().min(1).describe("Unique name that docs refer to it by"),
    description: z.string().nullable().optional(),
    grapherSlug: z
        .string()
        .nullable()
        .optional()
        .describe("The chart it is based on"),
    sourceUrl: z
        .string()
        .nullable()
        .optional()
        .describe("Its source, if not an OWID chart"),
    imageId,
    mobileImageId: imageId.nullable().optional(),
}

/** Replaced images are never re-pointed again, so nothing may start using one */
async function assertCurrentImages(
    trx: db.KnexReadonlyTransaction,
    imageIds: (number | null | undefined)[]
) {
    const ids = imageIds.filter((id) => typeof id === "number")
    const replaced = await trx<DbRawImage>(ImagesTableName)
        .whereIn("id", ids)
        .whereNotNull("replacedBy")
        .first()
    if (replaced)
        throw new JsonError(
            `Image ${replaced.id} was replaced by image ${replaced.replacedBy}`,
            400
        )
}

/** Published docs refer to a static viz by name, so renaming would break them */
async function assertCanRename(
    trx: db.KnexReadonlyTransaction,
    staticVizId: number,
    name: string
) {
    const used = await db.knexRawFirst<{ slug: string }>(
        trx,
        `-- sql
            SELECT pg.slug
            FROM ${StaticVizTableName} sv
            JOIN posts_gdocs_links pgl
                ON pgl.target = sv.name AND pgl.linkType = 'static-viz'
            JOIN posts_gdocs pg ON pg.id = pgl.sourceId
            WHERE sv.id = ? AND sv.name != ? AND pg.published
        `,
        [staticVizId, name]
    )
    if (used)
        throw new JsonError(
            `The static viz can't be renamed: the published doc "${used.slug}" refers to it by name`,
            400
        )
}

export const staticVizTools: AgentTool[] = [
    defineTool({
        name: "list_static_viz",
        description: "Find static visualizations by name or description.",
        method: "GET",
        path: "/agent/static-viz",
        input: z.strictObject({ search, limit, offset }),
        run: async ({ search, limit, offset }, { req, res, trx }) => {
            const staticViz = await getStaticVizListHandler(req, res, trx)
            const found = staticViz.filter((viz) =>
                matches(search, viz.name, viz.description, viz.grapherSlug)
            )
            return {
                total: found.length,
                staticViz: found.slice(offset, offset + limit),
            }
        },
    }),
    defineTool({
        name: "get_static_viz",
        description: "Get one static visualization with its images.",
        method: "GET",
        path: "/agent/static-viz/:staticVizId",
        input: z.strictObject({ staticVizId }),
        run: ({ staticVizId }, { res, trx }) =>
            getStaticVizByIdHandler(
                asRequest({ params: { staticVizId: String(staticVizId) } }),
                res,
                trx
            ),
    }),
    defineTool({
        name: "create_static_viz",
        description:
            "Register a static visualization. Upload its images first. Give grapherSlug or sourceUrl.",
        method: "POST",
        path: "/agent/static-viz",
        input: z.strictObject(fields),
        run: async (input, { res, trx }) => {
            await assertCurrentImages(trx, [input.imageId, input.mobileImageId])
            return createStaticViz(asRequest({ body: input }), res, trx)
        },
    }),
    defineTool({
        name: "update_static_viz",
        description:
            "Change a static visualization. Published pages that use it change with the next deploy.",
        method: "PATCH",
        path: "/agent/static-viz/:staticVizId",
        input: z.strictObject({
            staticVizId,
            ...fields,
            name: fields.name.optional(),
            imageId: imageId.optional(),
        }),
        run: async ({ staticVizId, ...body }, { res, trx }) => {
            await assertCurrentImages(trx, [body.imageId, body.mobileImageId])
            if (body.name) await assertCanRename(trx, staticVizId, body.name)
            if (
                body.grapherSlug &&
                !(await isSlugUsedInOtherGrapher(trx, body.grapherSlug))
            )
                throw new JsonError(
                    `Grapher with slug "${body.grapherSlug}" does not exist`,
                    400
                )
            return updateStaticViz(
                asRequest({
                    params: { staticVizId: String(staticVizId) },
                    body,
                }),
                res,
                trx
            )
        },
    }),
]
