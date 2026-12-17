import {
    ChartConfigType,
    GRAPHER_QUERY_PARAM_KEYS,
    GRAPHER_TAB_CONFIG_OPTIONS,
    GrapherTabConfigOption,
    joinTitleFragments,
    LinkedChart,
    LinkedIndicator,
    MultiDimDataPageConfigEnriched,
    OwidGdocErrorMessage,
    OwidGdocErrorMessageType,
} from "@ourworldindata/types"
import { JsonError, merge, Url } from "@ourworldindata/utils"
import type { KnexReadonlyTransaction } from "../../db.js"
import { getChartConfigBySlug } from "../Chart.js"
import { getChartConfigByUuid } from "../ChartConfigs.js"
import { getMultiDimDataPageBySlug } from "../MultiDimDataPage.js"
import {
    getDatapageIndicatorId,
    getVariableTitleMetadataByIds,
} from "../Variable.js"
import { findSingleIndicatorView } from "./findSingleIndicatorView.js"

interface KeyIndicatorAttachments {
    indicators: Record<string, LinkedIndicator>
    errors: OwidGdocErrorMessage[]
}

interface ResolvedKeyIndicator {
    url: string
    indicatorId: number
    chartTitle: string
    tab: GrapherTabConfigOption
    metadataOverrides?: MultiDimDataPageConfigEnriched["metadata"]
}

async function resolveGrapherIndicator(
    knex: KnexReadonlyTransaction,
    slug: string,
    url: string
): Promise<ResolvedKeyIndicator | undefined> {
    let chart
    try {
        chart = await getChartConfigBySlug(knex, slug)
    } catch (error) {
        if (error instanceof JsonError && error.status === 404) return undefined
        throw error
    }
    const indicatorId = await getDatapageIndicatorId(knex, chart.config)
    if (!indicatorId) return undefined
    return {
        url,
        indicatorId,
        chartTitle: chart.config.title ?? "",
        tab: chart.config.tab ?? GRAPHER_TAB_CONFIG_OPTIONS.chart,
    }
}

/**
 * Resolve each authored URL separately: two cards can link to different views
 * of the same multi-dim. Fetch their variable metadata in one batch.
 */
export async function loadKeyIndicators(
    knex: KnexReadonlyTransaction,
    urls: string[],
    linkedCharts: Record<string, LinkedChart>
): Promise<KeyIndicatorAttachments> {
    if (!urls.length) return { indicators: {}, errors: [] }

    const resolved: ResolvedKeyIndicator[] = []
    const errors: OwidGdocErrorMessage[] = []
    const report = (
        message: string,
        type = OwidGdocErrorMessageType.Error
    ): void => {
        errors.push({ property: "body", type, message })
    }

    for (const url of urls) {
        const { slug: originalSlug, queryParams } = Url.fromURL(url)
        if (!originalSlug) {
            report(`Key indicator's datapageUrl is not valid: ${url}`)
            continue
        }
        const chart = linkedCharts[originalSlug]
        if (!chart) continue // Missing charts are reported by general link validation.

        // As in useLinkedChart, the link's own params override redirect defaults.
        const target = Url.fromURL(chart.resolvedUrl).updateQueryParams(
            queryParams
        )
        if (!target.slug) {
            report(`Key indicator's datapageUrl is not valid: ${url}`)
            continue
        }
        if (chart.configType !== ChartConfigType.MultiDim) {
            const indicator =
                chart.configType === ChartConfigType.Grapher
                    ? await resolveGrapherIndicator(knex, target.slug, url)
                    : undefined
            if (indicator) resolved.push(indicator)
            else
                report(
                    `Grapher chart with slug ${originalSlug} is not a datapage`
                )
            continue
        }

        // A misspelled dimension is silently ignored by the embed, potentially
        // showing the default indicator instead of the one the author intended.
        const allowedParams = new Set<string>([
            ...GRAPHER_QUERY_PARAM_KEYS,
            ...(chart.dimensionSlugs ?? []),
            "hideControls",
        ])
        for (const key of Object.keys(queryParams)) {
            if (key && !allowedParams.has(key)) {
                report(
                    `Key indicator's datapageUrl contains invalid query parameter "${key}": ${url}`,
                    OwidGdocErrorMessageType.Warning
                )
            }
        }

        const multiDim = await getMultiDimDataPageBySlug(knex, target.slug)
        const result =
            multiDim &&
            findSingleIndicatorView(
                multiDim.config,
                new URLSearchParams(target.queryStr)
            )
        if (!result || result.status === "not-found") {
            report(
                `Key indicator's datapageUrl does not match any view of this multi-dim: ${url}`
            )
            continue
        }
        if (result.status === "multiple-indicators") {
            report(
                `Key indicator's datapageUrl must open a multi-dim view with a single indicator: ${url}`
            )
            continue
        }
        const { view } = result
        const config = await getChartConfigByUuid(knex, view.fullConfigId)
        resolved.push({
            url,
            indicatorId: view.indicators.y[0].id,
            chartTitle: config?.title ?? chart.title,
            tab: config?.tab ?? GRAPHER_TAB_CONFIG_OPTIONS.chart,
            metadataOverrides: merge(
                multiDim?.config.metadata ?? {},
                view.metadata ?? {}
            ),
        })
    }

    return { indicators: await loadIndicatorMetadata(knex, resolved), errors }
}

async function loadIndicatorMetadata(
    knex: KnexReadonlyTransaction,
    resolved: ResolvedKeyIndicator[]
): Promise<Record<string, LinkedIndicator>> {
    const metadataById = await getVariableTitleMetadataByIds(
        knex,
        resolved.map(({ indicatorId }) => indicatorId)
    )
    const indicators: Record<string, LinkedIndicator> = {}
    for (const {
        url,
        indicatorId,
        chartTitle,
        tab,
        metadataOverrides,
    } of resolved) {
        const variableMetadata = metadataById.get(indicatorId)
        if (!variableMetadata)
            throw new Error(`Variable with id ${indicatorId} not found`)
        const metadata = merge(variableMetadata, metadataOverrides ?? {})
        const title =
            metadata.presentation?.titlePublic ||
            chartTitle ||
            metadata.display?.name ||
            metadata.name ||
            ""
        const attributionShort = joinTitleFragments(
            metadata.presentation?.attributionShort,
            metadata.presentation?.titleVariant
        )
        indicators[url] = { id: indicatorId, title, attributionShort, tab }
    }
    return indicators
}
