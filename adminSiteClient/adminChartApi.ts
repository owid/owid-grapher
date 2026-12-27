import * as _ from "lodash-es"
import {
    getParentIndicatorIdFromChartConfig,
    GrapherInterface,
    Json,
    mergeGrapherConfigs,
    PostReference,
} from "@ourworldindata/utils"
import { ContentGraphLinkType } from "@ourworldindata/types"
import { migrateGrapherConfigToLatestVersion } from "@ourworldindata/grapher"
import { Admin } from "./Admin.js"
import { DataInsightMinimalInformation } from "../adminShared/AdminTypes.js"
import { BAKED_GRAPHER_URL, ENV } from "../settings/clientSettings.mjs"

export interface Log {
    userId: number
    userName: string
    config: Json
    createdAt: string
    isAgentEdit?: number
    agentConversationUrl?: string | null
}

export interface MapColorScaleEdit {
    userName: string
    createdAt: string
}

export function findLastMapColorScaleEdit(
    logsNewestFirst: Log[]
): MapColorScaleEdit | undefined {
    for (let i = 0; i < logsNewestFirst.length - 1; i++) {
        const current = logsNewestFirst[i].config?.map?.colorScale
        const previous = logsNewestFirst[i + 1].config?.map?.colorScale

        if (!_.isEqual(current, previous)) {
            return {
                userName: logsNewestFirst[i].userName,
                createdAt: logsNewestFirst[i].createdAt,
            }
        }
    }

    return undefined
}

/** The config a chart's patch is saved against */
export function makeChartBaseConfig({
    indicatorConfig,
    etlConfig,
    isInheritanceEnabled,
}: {
    indicatorConfig: GrapherInterface | undefined
    etlConfig: GrapherInterface | undefined
    isInheritanceEnabled: boolean
}): GrapherInterface {
    const inheritedConfig = isInheritanceEnabled ? indicatorConfig : undefined
    return mergeGrapherConfigs(inheritedConfig ?? {}, etlConfig ?? {})
}

/** The indicator whose config a chart inherits, given its ETL layer and patch */
export function findChartParentIndicatorId(
    etlConfig: GrapherInterface | undefined,
    patchConfig: GrapherInterface
): number | undefined {
    return getParentIndicatorIdFromChartConfig(
        mergeGrapherConfigs(etlConfig ?? {}, patchConfig)
    )
}

const REVISION_RESTORE_KEPT_KEYS = [
    "id",
    "version",
    "slug",
] as const satisfies readonly (keyof GrapherInterface)[]

export function makeRestoredPatchConfig(
    revisionConfig: Json,
    currentPatchConfig: GrapherInterface
): GrapherInterface {
    const migrated = migrateGrapherConfigToLatestVersion(revisionConfig)
    return {
        ..._.omit(migrated, REVISION_RESTORE_KEPT_KEYS),
        ..._.pick(currentPatchConfig, REVISION_RESTORE_KEPT_KEYS),
    }
}

export interface StaticVizReference {
    id: number
    name: string
    grapherSlug?: string | null
    type: ContentGraphLinkType.StaticViz
}

export interface NarrativeChartMinimalInformation {
    id: number
    name: string
    title: string
    /** Slugs of the published gdocs that use the narrative chart */
    publishedIn: string[]
}

export interface References {
    postsGdocs?: PostReference[]
    explorers?: string[]
    narrativeCharts?: NarrativeChartMinimalInformation[]
    dataInsights?: DataInsightMinimalInformation[]
    staticViz?: StaticVizReference[]
}

export const getFullReferencesCount = (references: References): number => {
    const allRefs = Object.values(
        references
    ).flat() as References[keyof References][]
    const uniqueRefs = new Set(
        allRefs.map((ref) => {
            if (typeof ref === "string") return `string:${ref}`
            if (!ref || typeof ref !== "object") {
                return `unknown:${String(ref)}`
            }
            const typedRef = ref as {
                type?: string
                slug?: string
                id?: string | number
            }
            const type = typedRef.type ?? "unknown"
            const slug = typedRef.slug ?? typedRef.id ?? "unknown"
            return `${type}:${slug}`
        })
    )
    return uniqueRefs.size
}

export function makePublishConfirmMessage(slug: string): string {
    return `Publish chart at ${BAKED_GRAPHER_URL}/${slug}?`
}

export function makeUnpublishConfirmMessage(references?: References): string {
    return references && getFullReferencesCount(references) > 0
        ? "WARNING: This chart might be referenced from public posts, please double check before unpublishing. Try to remove the chart anyway?"
        : "Are you sure you want to unpublish this chart?"
}

export async function fetchChartConfigByIndicatorId(
    admin: Admin,
    indicatorId: number
): Promise<GrapherInterface | undefined> {
    const indicatorChart = await admin.getJSON(
        `/api/variables/${indicatorId}.config.json`
    )
    return _.isEmpty(indicatorChart) ? undefined : indicatorChart
}

export async function deleteChart(params: {
    admin: Admin
    chartId?: number
    chartSlug?: string
    references?: References
    onSuccess?: () => void
}): Promise<void> {
    const { admin, chartId, chartSlug, references, onSuccess } = params

    if (chartId === undefined || chartId === 0) return

    const chartName = chartSlug || `#${chartId}`

    const { narrativeCharts = [], ...otherReferences } = references ?? {}
    const otherReferencesCount = getFullReferencesCount(otherReferences)
    if (otherReferencesCount > 0) {
        window.alert(
            `Cannot delete chart ${chartName} because it is used in ${otherReferencesCount} places. See the references tab in the chart editor for details.`
        )
        return
    }

    const publishedNarrativeCharts = narrativeCharts.filter(
        (nc) => nc.publishedIn.length > 0
    )
    if (publishedNarrativeCharts.length > 0) {
        window.alert(
            `Cannot delete chart ${chartName} because the following narrative charts based on it are used in published content:\n${publishedNarrativeCharts
                .map(
                    (nc) =>
                        `• ${nc.name} (used in ${nc.publishedIn.join(", ")})`
                )
                .join("\n")}`
        )
        return
    }

    let confirmMessage = `Delete the chart ${chartName}? This action cannot be undone!`
    if (narrativeCharts.length > 0) {
        confirmMessage += `\n\nThe following narrative charts based on this chart will be deleted too:\n${narrativeCharts
            .map((nc) => `• ${nc.name}`)
            .join("\n")}`
    }
    if (ENV === "staging") {
        confirmMessage +=
            "\n\n⚠️ WARNING: You are on a staging server. Deleted charts are NOT synced to production servers. If this chart exists on production, it will remain there even after deletion here."
    }
    if (!window.confirm(confirmMessage)) return

    const json = await admin.requestJSON(`/api/charts/${chartId}`, {}, "DELETE")

    if (json.success) onSuccess?.()
}
