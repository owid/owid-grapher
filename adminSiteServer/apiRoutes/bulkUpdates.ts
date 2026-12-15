import {
    DbPlainChart,
    DbRawChartConfig,
    GrapherInterface,
    JsonError,
} from "@ourworldindata/types"
import { parseIntOrUndefined } from "@ourworldindata/utils"
import {
    BulkGrapherConfigResponse,
    chartBulkUpdateAllowedColumnNamesAndTypes,
    GrapherConfigPatch,
} from "../../adminShared/AdminSessionTypes.js"
import { applyPatch } from "../../adminShared/patchHelper.js"
import {
    OperationContext,
    parseToOperation,
} from "../../adminShared/SqlFilterSExpression.js"
import { saveGrapher } from "./charts.js"
import { parseAndMigrateChartConfig } from "../../db/model/ChartConfigs.js"
import {
    tryIngestGrapherConfig,
    formatGrapherConfigIssues,
    type GrapherConfigValidationIssue,
} from "../../db/grapherConfigValidation.js"
import * as db from "../../db/db.js"
import * as lodash from "lodash-es"
import { Request } from "../authentication.js"
import { HandlerResponse } from "../FunctionalRouter.js"

const MAX_REPORTED_REJECTED_CHARTS = 5

export async function getChartBulkUpdate(
    req: Request,
    _res: HandlerResponse,
    trx: db.KnexReadonlyTransaction
): Promise<BulkGrapherConfigResponse> {
    const context: OperationContext = {
        grapherConfigFieldName: "chart_configs.config",
        whitelistedColumnNamesAndTypes:
            chartBulkUpdateAllowedColumnNamesAndTypes,
    }
    const { filter } = req.query
    // A repeated query param (`?filter=a&filter=b`) arrives as an array
    if (filter !== undefined && typeof filter !== "string")
        throw new JsonError("The filter parameter must be a single string", 400)
    const filterSExpr =
        typeof filter === "string"
            ? parseToOperation(filter, context)
            : undefined

    const offset = parseIntOrUndefined(req.query.offset as string) ?? 0

    // Note that our DSL generates sql here that we splice directly into the SQL as text
    // This is a potential for a SQL injection attack but we control the DSL and are
    // careful there to only allow carefully guarded vocabularies from being used, not
    // arbitrary user input
    const whereClause = filterSExpr?.toSql() ?? "true"
    const resultsWithStringGrapherConfigs = await db.knexRaw(
        trx,
        `-- sql
                SELECT
                    charts.id as id,
                    chart_configs.config as config,
                    charts.createdAt as createdAt,
                    charts.updatedAt as updatedAt,
                    charts.lastEditedAt as lastEditedAt,
                    charts.publishedAt as publishedAt,
                    lastEditedByUser.fullName as lastEditedByUser,
                    publishedByUser.fullName as publishedByUser
                FROM charts
                LEFT JOIN chart_configs ON chart_configs.id = charts.configId
                LEFT JOIN users lastEditedByUser ON lastEditedByUser.id=charts.lastEditedByUserId
                LEFT JOIN users publishedByUser ON publishedByUser.id=charts.publishedByUserId
                WHERE ${whereClause}
                ORDER BY charts.id DESC
                LIMIT 50
                OFFSET ${offset.toString()}
            `
    )

    const results = resultsWithStringGrapherConfigs.map((row: any) => ({
        ...row,
        config: lodash.isNil(row.config)
            ? null
            : parseAndMigrateChartConfig(row.config),
    }))
    const resultCount = await db.knexRaw<{ count: number }>(
        trx,
        `-- sql
                SELECT count(*) as count
                FROM charts
                JOIN chart_configs ON chart_configs.id = charts.configId
                WHERE ${whereClause}
            `
    )
    return { rows: results, numTotalRows: resultCount[0].count }
}

export async function updateBulkChartConfigs(
    req: Request,
    res: HandlerResponse,
    trx: db.KnexReadWriteTransaction
) {
    const patchesList = req.body as GrapherConfigPatch[]
    const chartIds = new Set(patchesList.map((patch) => patch.id))

    const configsAndIds = await db.knexRaw<
        Pick<DbPlainChart, "id" | "published"> & {
            config: DbRawChartConfig["config"]
        }
    >(
        trx,
        `-- sql
            SELECT c.id, c.published, cc.config as config
            FROM charts c
            JOIN chart_configs cc ON cc.id = c.configId
            WHERE c.id IN (?)
        `,
        [chartIds.values().toArray()]
    )
    const existingChartById = new Map<
        number,
        { config: GrapherInterface; published: boolean }
    >(
        configsAndIds.map((item) => [
            item.id,
            {
                // make sure that the id is set, otherwise the update behaviour is weird
                // TODO: discuss if this has unintended side effects
                config: item.config
                    ? {
                          ...parseAndMigrateChartConfig(item.config),
                          id: item.id,
                      }
                    : {},
                published: Boolean(item.published),
            },
        ])
    )
    const configMap = new Map(
        existingChartById.entries().map(([id, chart]) => [id, chart.config])
    )
    // console.log("ids", configsAndIds.map((item : any) => item.id))
    for (const patchSet of patchesList) {
        const config = configMap.get(patchSet.id)
        configMap.set(patchSet.id, applyPatch(patchSet, config))
    }

    const validatedConfigMap = ingestEveryChartOrThrow(configMap)
    for (const [id, newConfig] of validatedConfigMap.entries()) {
        await saveGrapher(trx, {
            user: res.locals.user,
            newConfig,
            existingChart: existingChartById.get(id),
        })
    }

    return { success: true }
}

function ingestEveryChartOrThrow(
    configMap: Map<number, GrapherInterface>
): Map<number, GrapherInterface> {
    const validatedConfigMap = new Map<number, GrapherInterface>()
    const rejectedCharts: RejectedChart[] = []
    for (const [id, patchedConfig] of configMap.entries()) {
        const ingestResult = tryIngestGrapherConfig(patchedConfig)
        if (ingestResult.isValid)
            validatedConfigMap.set(id, ingestResult.config)
        else rejectedCharts.push({ id, issues: ingestResult.issues })
    }
    if (rejectedCharts.length > 0)
        throw new JsonError(describeRejectedCharts(rejectedCharts), 400)
    return validatedConfigMap
}

interface RejectedChart {
    id: number
    issues: GrapherConfigValidationIssue[]
}

function describeRejectedCharts(rejected: RejectedChart[]): string {
    const reported = rejected
        .slice(0, MAX_REPORTED_REJECTED_CHARTS)
        .map(
            ({ id, issues }) =>
                `Chart ${id}: ${formatGrapherConfigIssues(issues)}`
        )
    const unreported = rejected.length - reported.length
    if (unreported > 0) reported.push(`... and ${unreported} more`)
    return [
        `No chart was changed: this update would leave ${rejected.length} chart(s) invalid.`,
        ...reported,
    ].join("\n")
}
