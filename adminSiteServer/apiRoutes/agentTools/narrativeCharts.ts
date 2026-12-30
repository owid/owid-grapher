import crypto from "crypto"
import * as z from "zod"
import { JsonError, NarrativeChartsTableName } from "@ourworldindata/types"
import * as db from "../../../db/db.js"
import { getChartConfigByUuid } from "../../../db/model/ChartConfigs.js"
import { HandlerResponse } from "../../FunctionalRouter.js"
import { expectChartById } from "../charts.js"
import {
    createNarrativeChart,
    getNarrativeChartById,
    getNarrativeCharts,
    updateNarrativeChart,
} from "../narrativeCharts.js"
import { applyMergePatch, configKeys, configPatch } from "./chartConfig.js"
import {
    AgentTool,
    asRequest,
    defineTool,
    expectSuccess,
    id,
    limit,
    matches,
    offset,
    search,
} from "./defineTool.js"

const narrativeChartId = id("Numeric narrative chart id")

const patch = configPatch
    .refine(
        (patch) => Object.keys(patch).every((key) => configKeys.includes(key)),
        "has an unknown config property"
    )
    .describe(
        "How it differs from what it has now: the same properties and merge rules as edit_chart's patch"
    )

async function getNarrativeChart(
    trx: db.KnexReadonlyTransaction,
    res: HandlerResponse,
    narrativeChartId: number
) {
    const chart = await getNarrativeChartById(
        asRequest({ params: { id: String(narrativeChartId) } }),
        res,
        trx
    )
    const configHash = crypto
        .createHash("sha256")
        .update(JSON.stringify(chart.configFull))
        .digest("hex")
        .slice(0, 12)
    return { ...chart, configHash }
}

export const narrativeChartTools: AgentTool[] = [
    defineTool({
        name: "list_narrative_charts",
        description:
            "Find narrative charts (named variants of a chart, for use in articles) by name or title.",
        method: "GET",
        path: "/agent/narrative-charts",
        input: z.strictObject({ search, limit, offset }),
        run: async ({ search, limit, offset }, { req, res, trx }) => {
            const { narrativeCharts } = await getNarrativeCharts(req, res, trx)
            const found = narrativeCharts.filter((chart) =>
                matches(search, chart.name, chart.title, chart.parent.title)
            )
            return {
                total: found.length,
                narrativeCharts: found.slice(offset, offset + limit),
            }
        },
    }),
    defineTool({
        name: "get_narrative_chart",
        description:
            "Get a narrative chart's config. Its `configHash` is needed to edit it.",
        method: "GET",
        path: "/agent/narrative-charts/:narrativeChartId",
        input: z.strictObject({ narrativeChartId }),
        run: async ({ narrativeChartId }, { res, trx }) => {
            const { parentConfigFull: _, ...chart } = await getNarrativeChart(
                trx,
                res,
                narrativeChartId
            )
            return chart
        },
    }),
    defineTool({
        name: "create_narrative_chart",
        description:
            "Create a narrative chart from a chart or a multi-dim view. Give exactly one of parentChartId and parentViewConfigId.",
        method: "POST",
        path: "/agent/narrative-charts",
        input: z
            .strictObject({
                name: z.string().describe("Unique, kebab-case"),
                parentChartId: z.number().int().positive().optional(),
                parentViewConfigId: z
                    .string()
                    .optional()
                    .describe(
                        "The fullConfigId of a multi-dim view, from admin_read_multidim"
                    ),
                patch: patch.optional(),
            })
            .refine(
                (input) =>
                    (input.parentChartId === undefined) !==
                    (input.parentViewConfigId === undefined),
                "Give exactly one of parentChartId and parentViewConfigId"
            ),
        run: async (input, { res, trx }) => {
            const { name, parentChartId, parentViewConfigId } = input
            let parent
            if (parentChartId !== undefined) {
                parent = await expectChartById(trx, parentChartId)
            } else {
                parent = await getChartConfigByUuid(trx, parentViewConfigId!)
                if (!parent)
                    throw new JsonError(
                        `No multi-dim view with config id ${parentViewConfigId}`,
                        404
                    )
            }
            const config = applyMergePatch(parent, input.patch ?? {})
            const body =
                parentChartId !== undefined
                    ? { type: "chart", name, parentChartId, config }
                    : {
                          type: "multiDim",
                          name,
                          parentChartConfigId: parentViewConfigId,
                          config,
                      }
            return expectSuccess(
                await createNarrativeChart(asRequest({ body }), res, trx)
            )
        },
    }),
    defineTool({
        name: "edit_narrative_chart",
        description:
            "Change a narrative chart. Published pages that use it change too. Call get_narrative_chart first.",
        method: "PATCH",
        path: "/agent/narrative-charts/:narrativeChartId",
        input: z.strictObject({
            narrativeChartId,
            expectedConfigHash: z.string(),
            patch,
        }),
        run: async (input, { res, trx }) => {
            const { narrativeChartId } = input
            // Lock the row, so that two edits can't both pass the hash check
            await db.knexRaw(
                trx,
                `SELECT id FROM ${NarrativeChartsTableName} WHERE id = ? FOR UPDATE`,
                [narrativeChartId]
            )
            const chart = await getNarrativeChart(trx, res, narrativeChartId)
            if (chart.configHash !== input.expectedConfigHash)
                throw new JsonError(
                    `Narrative chart ${narrativeChartId} has changed. Get it again and redo your edit.`,
                    409
                )
            const config = applyMergePatch(chart.configFull, input.patch)
            return expectSuccess(
                await updateNarrativeChart(
                    asRequest({
                        params: { id: String(narrativeChartId) },
                        body: { config },
                    }),
                    res,
                    trx
                )
            )
        },
    }),
]
