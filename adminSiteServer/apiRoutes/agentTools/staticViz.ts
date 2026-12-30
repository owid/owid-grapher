import * as z from "zod"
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
        run: (input, { res, trx }) =>
            createStaticViz(asRequest({ body: input }), res, trx),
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
        run: ({ staticVizId, ...body }, { res, trx }) =>
            updateStaticViz(
                asRequest({
                    params: { staticVizId: String(staticVizId) },
                    body,
                }),
                res,
                trx
            ),
    }),
]
