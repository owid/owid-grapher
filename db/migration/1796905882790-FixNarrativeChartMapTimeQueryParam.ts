import { grapherConfigToQueryParams } from "@ourworldindata/grapher"
import {
    GrapherInterface,
    GrapherQueryParams,
    TimeBoundValueStr,
} from "@ourworldindata/types"
import { MigrationInterface, QueryRunner } from "typeorm"

interface MapTabNarrativeChartRow {
    id: number
    queryParamsForParentChart: string
    patchConfig: string
    fullConfig: string
}

interface NarrativeChartConfigs {
    patchConfig: GrapherInterface
    fullConfig: GrapherInterface
}

export class FixNarrativeChartMapTimeQueryParam1796905882790 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await rewriteTimeParam(queryRunner, ({ fullConfig }) => {
            return grapherConfigToQueryParams({
                tab: "map",
                map: {
                    time:
                        fullConfig.map?.time ??
                        TimeBoundValueStr.unboundedRight,
                    startTime: fullConfig.map?.startTime,
                },
            }).time
        })
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await rewriteTimeParam(queryRunner, ({ patchConfig }) => {
            const { minTime, maxTime } = patchConfig
            if (minTime === maxTime) return minTime?.toString()
            return `${minTime ?? TimeBoundValueStr.unboundedLeft}..${maxTime ?? TimeBoundValueStr.unboundedRight}`
        })
    }
}

async function rewriteTimeParam(
    queryRunner: QueryRunner,
    computeTimeParam: (configs: NarrativeChartConfigs) => string | undefined
): Promise<void> {
    const rows: MapTabNarrativeChartRow[] = await queryRunner.query(`-- sql
        SELECT
            nc.id,
            nc.queryParamsForParentChart,
            patch.config AS patchConfig,
            full.config AS fullConfig
        FROM narrative_charts nc
        JOIN chart_configs patch ON patch.id = nc.patchConfigId
        JOIN chart_configs full ON full.id = nc.chartConfigId
        WHERE patch.config ->> '$.tab' = 'map'
    `)

    for (const row of rows) {
        const queryParams: GrapherQueryParams = JSON.parse(
            row.queryParamsForParentChart
        )
        const { time: _staleTime, ...otherParams } = queryParams
        const time = computeTimeParam({
            patchConfig: JSON.parse(row.patchConfig),
            fullConfig: JSON.parse(row.fullConfig),
        })
        const updatedParams =
            time === undefined ? otherParams : { ...otherParams, time }

        await queryRunner.query(
            `UPDATE narrative_charts SET queryParamsForParentChart = ? WHERE id = ?`,
            [JSON.stringify(updatedParams), row.id]
        )
    }
}
