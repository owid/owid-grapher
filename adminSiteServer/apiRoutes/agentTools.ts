/**
 * The part of the admin API that agents get as tools. Each tool is one entry in
 * `agentTools`: the Zod schema validates its requests and is also what
 * `/agent/tools.json` publishes as the tool's input schema.
 *
 * Only add operations a person could do to a single chart in the admin. Nothing
 * here deletes, publishes, or changes several charts at once.
 */
import * as _ from "lodash-es"
import * as z from "zod"
import { DbChartTagJoin, JsonError } from "@ourworldindata/types"
import * as db from "../../db/db.js"
import { getChartConfigById, setChartTags } from "../../db/model/Chart.js"
import { latestGrapherSchema } from "../../db/grapherConfigValidation.js"
import { Request } from "../authentication.js"
import { FunctionalRouter, HandlerResponse } from "../FunctionalRouter.js"
import { validateNewGrapherSlug } from "../validation.js"
import {
    expectChartById,
    getChartRedirectsJson,
    getChartTagsJson,
    saveGrapher,
} from "./charts.js"
import { handlePostNewChartRedirect } from "./redirects.js"
import { getAllTags } from "./tags.js"

interface Context {
    req: Request
    res: HandlerResponse
    trx: db.KnexReadWriteTransaction
}

interface AgentTool {
    name: string
    description: string
    method: "GET" | "POST" | "PATCH"
    /** Express path below the admin API; its params are part of the input */
    path: string
    input: z.ZodType
    /** Overrides the JSON Schema derived from `input` */
    inputSchema?: Record<string, unknown>
    run(rawInput: unknown, context: Context): Promise<unknown>
}

function defineTool<Input extends z.ZodType>(
    tool: Omit<AgentTool, "input" | "run"> & {
        input: Input
        run(input: z.output<Input>, context: Context): Promise<unknown>
    }
): AgentTool {
    return {
        ...tool,
        run: (rawInput, context) => {
            const parsed = tool.input.safeParse(rawInput)
            if (!parsed.success)
                throw new JsonError(
                    `Invalid input:\n${z.prettifyError(parsed.error)}`,
                    400
                )
            return tool.run(parsed.data, context)
        },
    }
}

// Path and query params arrive as strings
const chartId = z.coerce.number().int().positive().describe("Numeric chart id")

/** Where the agent sends a link to the conversation that led to an edit */
const CONVERSATION_URL_HEADER = "x-agent-conversation"

/** The link ends up in the admin UI, so only the agents server's are accepted */
function getConversationUrl(req: Request): string | undefined {
    const url = req.get(CONVERSATION_URL_HEADER)
    if (!url) return undefined
    const parsed = z
        .url({ protocol: /^https$/, hostname: /^agents\.owid\.io$/ })
        .max(512)
        .safeParse(url)
    if (!parsed.success)
        throw new JsonError(`Invalid ${CONVERSATION_URL_HEADER} header`, 400)
    return parsed.data
}

/** Config keys that the server owns */
const SERVER_MANAGED_KEYS = ["$schema", "id", "version", "isPublished"]

/** RFC 7386 JSON merge patch: objects merge, `null` removes, the rest replaces */
export function applyMergePatch(target: unknown, patch: unknown): unknown {
    if (!_.isPlainObject(patch)) return patch
    const result: Record<string, unknown> = _.isPlainObject(target)
        ? { ...(target as Record<string, unknown>) }
        : {}
    for (const [key, value] of Object.entries(
        patch as Record<string, unknown>
    )) {
        if (value === null) delete result[key]
        else result[key] = applyMergePatch(result[key], value)
    }
    return result
}

const editChartInput = z.strictObject({
    chartId,
    expectedVersion: z
        .number()
        .int()
        .describe("The `version` of the config your edit is based on"),
    patch: z
        .record(z.string(), z.unknown())
        .refine((patch) => Object.keys(patch).length > 0, "must not be empty")
        .refine(
            (patch) => !SERVER_MANAGED_KEYS.some((key) => key in patch),
            `must not contain ${SERVER_MANAGED_KEYS.join(", ")}`
        ),
})

const configProperties = _.omit(
    latestGrapherSchema.properties,
    SERVER_MANAGED_KEYS
)
const configKeys = Object.keys(configProperties)

/**
 * `editChartInput`, with the names of the config properties. Their schemas are
 * too large to send with every request, so `get_config_schema` serves them.
 */
function editChartInputSchema(): Record<string, unknown> {
    const schema = z.toJSONSchema(editChartInput, {
        io: "input",
        target: "draft-7",
    }) as unknown as { properties: Record<string, unknown> }
    schema.properties.patch = {
        type: "object",
        description:
            "The parts of the config to change. Objects are merged into the current config, arrays and other values replace it, and null removes a key. Call get_config_schema to see what a property accepts.",
        properties: _.mapValues(configProperties, () => ({})),
        additionalProperties: false,
        minProperties: 1,
    }
    return schema
}

/** The schema of the given config properties, with the `$defs` they refer to */
function configSchemaFor(keys: string[]): Record<string, unknown> {
    const properties = _.pick(configProperties, keys)
    const allDefs = (latestGrapherSchema.$defs ?? {}) as Record<string, unknown>
    const defs: Record<string, unknown> = {}
    const addReferencedDefs = (schema: unknown): void => {
        const refs = JSON.stringify(schema).matchAll(/"#\/\$defs\/([^"/]+)/g)
        for (const [, name] of refs) {
            if (name in defs) continue
            defs[name] = allDefs[name]
            addReferencedDefs(allDefs[name])
        }
    }
    addReferencedDefs(properties)
    return { properties, $defs: defs }
}

export const agentTools: AgentTool[] = [
    defineTool({
        name: "list_charts",
        description:
            "Find charts by title, slug or id, most recently edited first.",
        method: "GET",
        path: "/agent/charts",
        input: z.strictObject({
            search: z
                .string()
                .optional()
                .describe("Part of a title or slug, or a chart id"),
            limit: z.coerce.number().int().min(1).max(100).default(20),
        }),
        run: async ({ search, limit }, { trx }) => {
            const pattern = `%${(search ?? "").replace(/[\\%_]/g, "\\$&")}%`
            const charts = await db.knexRaw(
                trx,
                `-- sql
                    SELECT
                        c.id,
                        cc.config ->> "$.title" AS title,
                        cc.slug,
                        c.published AS isPublished,
                        c.lastEditedAt
                    FROM charts c
                    JOIN chart_configs cc ON cc.id = c.configId
                    WHERE ? IS NULL
                        OR c.id = ?
                        OR cc.slug LIKE ?
                        OR cc.config ->> "$.title" COLLATE utf8mb4_0900_ai_ci LIKE ?
                    ORDER BY c.lastEditedAt DESC
                    LIMIT ?
                `,
                [search ?? null, search ?? null, pattern, pattern, limit]
            )
            return { charts }
        },
    }),
    defineTool({
        name: "get_chart",
        description:
            "Get a chart's full config. Its `version` is needed to edit the chart.",
        method: "GET",
        path: "/agent/charts/:chartId",
        input: z.strictObject({ chartId }),
        run: async ({ chartId }, { trx }) => {
            const chart = await getChartConfigById(trx, chartId)
            if (!chart)
                throw new JsonError(`No chart found for id ${chartId}`, 404)
            return { published: chart.published, config: chart.config }
        },
    }),
    defineTool({
        name: "get_config_schema",
        description:
            "Get the JSON Schema of chart config properties, to see what edit_chart accepts for them.",
        method: "GET",
        path: "/agent/config-schema",
        input: z.strictObject({
            // A query param that's given once arrives as a string
            properties: z.preprocess(
                (value) => (typeof value === "string" ? [value] : value),
                z.array(z.enum(configKeys)).min(1)
            ),
        }),
        run: async ({ properties }) => configSchemaFor(properties),
    }),
    defineTool({
        name: "edit_chart",
        description:
            "Change the config of one chart. Edits to a published chart go live. Call get_chart first.",
        method: "PATCH",
        path: "/agent/charts/:chartId",
        input: editChartInput,
        inputSchema: editChartInputSchema(),
        run: async ({ chartId, expectedVersion, patch }, { req, res, trx }) => {
            // Lock the chart, so that two edits can't both pass the version check
            await db.knexRaw(
                trx,
                `SELECT id FROM charts WHERE id = ? FOR UPDATE`,
                [chartId]
            )
            const chart = await getChartConfigById(trx, chartId)
            if (!chart)
                throw new JsonError(`No chart found for id ${chartId}`, 404)
            if (chart.config.version !== expectedVersion)
                throw new JsonError(
                    `Chart ${chartId} is at version ${chart.config.version}, not ${expectedVersion}. Get it again and redo your edit.`,
                    409
                )
            await saveGrapher(trx, {
                user: res.locals.user,
                newConfig: applyMergePatch(chart.config, patch) as object,
                existingChart: chart,
                agent: { conversationUrl: getConversationUrl(req) },
            })
            return { config: await expectChartById(trx, chartId) }
        },
    }),
    defineTool({
        name: "list_tags",
        description: "List all tags and their ids.",
        method: "GET",
        path: "/agent/tags",
        input: z.strictObject({}),
        run: (_input, { req, res, trx }) => getAllTags(req, res, trx),
    }),
    defineTool({
        name: "get_chart_tags",
        description: "List the tags of one chart.",
        method: "GET",
        path: "/agent/charts/:chartId/tags",
        input: z.strictObject({ chartId }),
        run: (_input, { req, res, trx }) => getChartTagsJson(req, res, trx),
    }),
    defineTool({
        name: "add_chart_tags",
        description: "Add tags to a chart. Its other tags stay.",
        method: "POST",
        path: "/agent/charts/:chartId/tags",
        input: z.strictObject({
            chartId,
            tagIds: z.array(z.number().int().positive()).min(1),
        }),
        run: async ({ chartId, tagIds }, { res, trx }) => {
            await expectChartById(trx, chartId)
            const existing = await db.knexRaw<DbChartTagJoin>(
                trx,
                `SELECT tagId AS id, keyChartLevel, isApproved FROM chart_tags WHERE chartId = ? FOR UPDATE`,
                [chartId]
            )
            const added = _.uniq(tagIds)
                .filter((id) => !existing.some((tag) => tag.id === id))
                .map((id) => ({ id, isApproved: true }) as DbChartTagJoin)
            if (added.length > 0)
                await setChartTags(
                    trx,
                    chartId,
                    [...existing, ...added],
                    res.locals.user.id
                )
            return { addedTagIds: added.map((tag) => tag.id) }
        },
    }),
    defineTool({
        name: "list_chart_redirects",
        description: "List the old slugs that redirect to a chart.",
        method: "GET",
        path: "/agent/charts/:chartId/redirects",
        input: z.strictObject({ chartId }),
        run: (_input, { req, res, trx }) =>
            getChartRedirectsJson(req, res, trx),
    }),
    defineTool({
        name: "add_chart_redirect",
        description:
            "Redirect a slug that no chart uses to this chart. It goes live with the next deploy.",
        method: "POST",
        path: "/agent/charts/:chartId/redirects",
        input: z.strictObject({
            chartId,
            slug: z.string().describe("The slug to redirect from"),
            targetQueryParam: z
                .string()
                .optional()
                .describe("Query string to add to the target, e.g. tab=map"),
        }),
        run: async ({ chartId, slug }, { req, res, trx }) => {
            await expectChartById(trx, chartId)
            await validateNewGrapherSlug(trx, slug)
            return handlePostNewChartRedirect(req, res, trx)
        },
    }),
]

const toolManifest = agentTools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    method: tool.method,
    path: tool.path,
    inputSchema:
        tool.inputSchema ??
        z.toJSONSchema(tool.input, { io: "input", target: "draft-7" }),
}))

export function registerAgentRoutes(router: FunctionalRouter): void {
    router.get("/agent/tools.json", async () => ({ tools: toolManifest }))

    const register = {
        GET: router.get.bind(router),
        POST: router.post.bind(router),
        PATCH: router.patch.bind(router),
    }
    for (const tool of agentTools) {
        register[tool.method](tool.path, (req, res) => {
            const run = (trx: db.KnexReadonlyTransaction) =>
                tool.run(
                    { ...req.query, ...req.body, ...req.params },
                    { req, res, trx: trx as db.KnexReadWriteTransaction }
                )
            // Reads get a read-only transaction, and never write
            return tool.method === "GET"
                ? db.knexReadonlyTransaction(run)
                : db.knexReadWriteTransaction(run)
        })
    }
}
