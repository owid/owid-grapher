import { QueryClient, useQuery, UseQueryResult } from "@tanstack/react-query"

import { fetchJson } from "@ourworldindata/utils"
import type { BespokeMetadata } from "@ourworldindata/types"

import { parseBespokeMetadata } from "../../../../components/MetadataModal/bespokeMetadata.js"

import { AiModel } from "./constants.js"

export const queryClient = new QueryClient()

/**
 * The feed written by ETL's `viz://bespoke/artificial_intelligence/latest/ai_training_compute`
 * step: the provenance fields of `BespokeMetadata` at the top level, and the
 * models as parallel arrays, one entry per model with a training compute figure
 */
export interface RawFeed {
    models: {
        model: string[]
        /** Publication date, `YYYY-MM-DD` */
        date: string[]
        trainingComputeFlop: number[]
        reporting: (string | null)[]
        developer: (string | null)[]
        confidence: (string | null)[]
    }
}

export interface ChartData {
    models: AiModel[]
    /** The feed's provenance, for the source line and modal */
    metadata?: BespokeMetadata
}

/**
 * Entities in Epoch's data that track the running record rather than a
 * model: each row repeats the record-holding model's value and date, so
 * keeping them would draw that model twice under the wrong name.
 */
const RECORD_ENTITIES = new Set([
    "Maximum compute",
    "Maximum data",
    "Maximum parameters",
])

export function parseFeed(feed: RawFeed): ChartData {
    const {
        model,
        date,
        trainingComputeFlop,
        reporting,
        developer,
        confidence,
    } = feed.models
    const models = model.flatMap((name, i): AiModel[] => {
        const value = trainingComputeFlop[i]
        const published = new Date(`${date[i]}T00:00:00Z`)
        if (RECORD_ENTITIES.has(name)) return []
        if (!(value > 0) || Number.isNaN(published.getTime())) return []
        return [
            {
                model: name,
                date: published,
                year: toFractionalYear(published),
                trainingComputeFlop: value,
                reporting: reporting[i] ?? undefined,
                developer: developer[i] ?? undefined,
                confidence: confidence[i] ?? undefined,
            },
        ]
    })
    return { models, metadata: parseBespokeMetadata(feed) }
}

export function toFractionalYear(date: Date): number {
    const year = date.getUTCFullYear()
    const start = Date.UTC(year, 0, 1)
    const end = Date.UTC(year + 1, 0, 1)
    return year + (date.getTime() - start) / (end - start)
}

export function useChartData(feedUrl: string): UseQueryResult<ChartData> {
    return useQuery({
        queryKey: ["ai-training-compute", feedUrl],
        queryFn: async () => parseFeed(await fetchJson<RawFeed>(feedUrl)),
        staleTime: Infinity,
    })
}
